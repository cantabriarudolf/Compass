/**
 * @vitest-environment node
 *
 * Importador CSV de **medidores y servicios** por unidad:
 * `POST /api/importar/medidores` y `GET /api/importar/medidores/plantilla`.
 *
 * Prisma real contra la base descartable y cookies Auth.js mintadas. La data
 * lleva el prefijo `imp-med-`.
 *
 * Contratos:
 *   - completa agua/luz de una unidad existente; no crea unidades
 *   - merge: una fila de sólo agua no borra la luz que ya estaba
 *   - segunda corrida idéntica: sin-cambios; un cambio de medidor: actualizar
 *   - par incompleto (cliente sin medidor), unidad inexistente y rol repetido:
 *     error de esa fila y nada se escribe
 *   - `?dryRun=1` no escribe; comité y residente 403 (clave `mp:importar`); sin
 *     sesión 401
 *   - la plantilla trae los encabezados canónicos y sus EJEMPLO- se rechazan
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

const state = vi.hoisted(() => ({ cookie: "" }))
vi.mock("next/headers", () => ({
  headers: () =>
    Promise.resolve(
      new Headers(
        state.cookie
          ? { cookie: state.cookie, "x-forwarded-proto": "http" }
          : { "x-forwarded-proto": "http" },
      ),
    ),
}))

const AUTH_SECRET = "test-secret-12345678"
const COMUNIDAD = "imp-med-comunidad"

const CUENTAS = {
  administrador: { id: "imp-med-user-admin", email: "imp-med-admin@test.cl", rol: "administrador" },
  comite: { id: "imp-med-user-comite", email: "imp-med-comite@test.cl", rol: "comite" },
  residente: { id: "imp-med-user-residente", email: "imp-med-residente@test.cl", rol: "residente" },
} as const

const cookies: Record<keyof typeof CUENTAS, string> = {
  administrador: "",
  comite: "",
  residente: "",
}

const CSV_VALIDO = [
  "rol_sii,agua_cliente,agua_medidor,luz_cliente,luz_medidor,gas_cliente,gas_medidor",
  "MED-U1,C-AG-1,M-AG-1,C-LZ-1,M-LZ-1,,",
  "MED-U2,C-AG-2,M-AG-2,,,,",
].join("\n")

interface ReporteFila {
  linea: number
  accion: "crear" | "actualizar" | "sin-cambios"
  errores: string[]
}
interface Reporte {
  filas: ReporteFila[]
  resumen: {
    total: number
    validas: number
    conError: number
    crear: number
    actualizar: number
    sinCambios: number
  }
}

afterAll(async () => {
  state.cookie = ""
  try {
    await prisma.unidad.deleteMany({ where: { comunidadId: COMUNIDAD } })
    const ids = Object.values(CUENTAS).map((c) => c.id)
    await prisma.membresia.deleteMany({ where: { usuarioId: { in: ids } } })
    await prisma.usuario.deleteMany({ where: { id: { in: ids } } })
    await prisma.comunidad.deleteMany({ where: { id: COMUNIDAD } })
  } catch {
    // limpieza best-effort
  }
})

describe("POST /api/importar/medidores — servicios por unidad", () => {
  let POST: (req: Request) => Promise<Response>
  let plantillaGET: () => Promise<Response>

  beforeAll(async () => {
    process.env.AUTH_SECRET = AUTH_SECRET

    await prisma.comunidad.upsert({
      where: { id: COMUNIDAD },
      update: {},
      create: { id: COMUNIDAD, nombre: "Comunidad Import Medidores", slug: COMUNIDAD },
    })

    await prisma.unidad.create({
      data: {
        id: "imp-med-u1",
        comunidadId: COMUNIDAD,
        microSectorId: "imp-med-micro",
        numero: "1101",
        etiqueta: "Depto",
        tipoUnidadId: "imp-med-tipo",
        metraje: 55,
        prorrateo: 0.01,
        rolSii: "MED-U1",
        estadoId: "imp-med-estado",
        servicios: {},
      },
    })
    await prisma.unidad.create({
      data: {
        id: "imp-med-u2",
        comunidadId: COMUNIDAD,
        microSectorId: "imp-med-micro",
        numero: "1102",
        etiqueta: "Depto",
        tipoUnidadId: "imp-med-tipo",
        metraje: 55,
        prorrateo: 0.01,
        rolSii: "MED-U2",
        estadoId: "imp-med-estado",
        servicios: { luz: { cliente: "C-LZ-2-PREVIO", medidor: "M-LZ-2-PREVIO" } },
      },
    })

    const { cookieSesionAuthjs } = await import("../helpers/sesion-authjs")
    for (const [clave, cuenta] of Object.entries(CUENTAS)) {
      await prisma.usuario.upsert({
        where: { email: cuenta.email },
        update: {},
        create: { id: cuenta.id, email: cuenta.email, activo: true },
      })
      await prisma.membresia.deleteMany({ where: { usuarioId: cuenta.id } })
      await prisma.membresia.create({
        data: { usuarioId: cuenta.id, comunidadId: COMUNIDAD, rol: cuenta.rol },
      })
      cookies[clave as keyof typeof CUENTAS] = await cookieSesionAuthjs({
        sub: cuenta.id,
        email: cuenta.email,
      })
    }

    const ruta = await import("@/app/api/importar/medidores/route")
    POST = ruta.POST
    const plantilla = await import("@/app/api/importar/medidores/plantilla/route")
    plantillaGET = plantilla.GET
  }, 30_000)

  function pedir(
    rol: keyof typeof CUENTAS | "sin-sesion",
    cuerpo: string,
    query = "",
  ): Promise<Response> {
    state.cookie = rol === "sin-sesion" ? "" : cookies[rol]
    return POST(
      new NextRequest(`http://localhost/api/importar/medidores${query}`, {
        method: "POST",
        body: cuerpo,
        headers: state.cookie
          ? { "content-type": "text/csv", cookie: state.cookie }
          : { "content-type": "text/csv" },
      }),
    )
  }

  async function servicios(rolSii: string) {
    const unidad = await prisma.unidad.findFirst({
      where: { comunidadId: COMUNIDAD, rolSii },
      select: { servicios: true },
    })
    return unidad?.servicios as Record<string, unknown>
  }

  it("completa agua y luz sin crear unidades y sin borrar lo que no trae", async () => {
    const res = await pedir("administrador", CSV_VALIDO)
    expect(res.status).toBe(200)
    const j = (await res.json()) as Reporte

    expect(j.resumen).toEqual({
      total: 2,
      validas: 2,
      conError: 0,
      crear: 1,
      actualizar: 1,
      sinCambios: 0,
    })

    expect(await servicios("MED-U1")).toEqual({
      agua: { cliente: "C-AG-1", medidor: "M-AG-1" },
      luz: { cliente: "C-LZ-1", medidor: "M-LZ-1" },
    })
    // U2 traía luz: la fila sólo manda agua y el merge conserva la luz previa.
    expect(await servicios("MED-U2")).toEqual({
      luz: { cliente: "C-LZ-2-PREVIO", medidor: "M-LZ-2-PREVIO" },
      agua: { cliente: "C-AG-2", medidor: "M-AG-2" },
    })
  })

  it("segunda corrida idéntica: sin-cambios", async () => {
    const res = await pedir("administrador", CSV_VALIDO)
    const j = (await res.json()) as Reporte
    expect(j.resumen.crear).toBe(0)
    expect(j.resumen.actualizar).toBe(0)
    expect(j.resumen.sinCambios).toBe(2)
  })

  it("un medidor distinto reporta actualizar", async () => {
    const csv = CSV_VALIDO.replace("M-AG-1", "M-AG-1-NUEVO")
    const res = await pedir("administrador", csv)
    const j = (await res.json()) as Reporte
    expect(j.filas[0]!.accion).toBe("actualizar")
    expect(await servicios("MED-U1")).toMatchObject({
      agua: { cliente: "C-AG-1", medidor: "M-AG-1-NUEVO" },
    })
  })

  it("par incompleto: error de la fila y no escribe", async () => {
    const antes = await servicios("MED-U1")
    const csv = [
      "rol_sii,agua_cliente,agua_medidor,luz_cliente,luz_medidor,gas_cliente,gas_medidor",
      "MED-U1,C-AG-SIN-MEDIDOR,,,,",
    ].join("\n")
    const res = await pedir("administrador", csv)
    const j = (await res.json()) as Reporte
    expect(j.resumen.conError).toBe(1)
    expect(j.filas[0]!.errores[0]).toMatch(/cliente y el medidor van juntos/)
    expect(await servicios("MED-U1")).toEqual(antes)
  })

  it("unidad inexistente y rol repetido: error de esa fila", async () => {
    const csv = [
      "rol_sii,agua_cliente,agua_medidor,luz_cliente,luz_medidor,gas_cliente,gas_medidor",
      "MED-NO-EXISTE,C-A,M-A,,,,",
      "MED-U1,C-A,M-A,,,,",
      "MED-U1,C-B,M-B,,,",
    ].join("\n")
    const res = await pedir("administrador", csv)
    const j = (await res.json()) as Reporte
    expect(j.resumen.conError).toBe(2)
    expect(j.filas[0]!.errores[0]).toMatch(/no existe una unidad/)
    expect(j.filas[2]!.errores[0]).toMatch(/repetido/)
  })

  it("dryRun no escribe nada", async () => {
    const antes = await servicios("MED-U2")
    const csv = CSV_VALIDO.replace("C-AG-2", "C-AG-2-DRY")
    const res = await pedir("administrador", csv, "?dryRun=1")
    const j = (await res.json()) as Reporte
    expect(j.resumen.conError).toBe(0)
    expect(await servicios("MED-U2")).toEqual(antes)
  })

  it("comité y residente 403; sin sesión 401", async () => {
    expect((await pedir("comite", CSV_VALIDO)).status).toBe(403)
    expect((await pedir("residente", CSV_VALIDO)).status).toBe(403)
    expect((await pedir("sin-sesion", CSV_VALIDO)).status).toBe(401)
  })

  it("la plantilla trae los encabezados y sus EJEMPLO- se rechazan", async () => {
    state.cookie = cookies.administrador
    const plantillaRes = await plantillaGET()
    expect(plantillaRes.status).toBe(200)
    const plantilla = await plantillaRes.text()
    expect(plantilla).toContain(
      "rol_sii,agua_cliente,agua_medidor,luz_cliente,luz_medidor,gas_cliente,gas_medidor",
    )

    const res = await pedir("administrador", plantilla)
    const j = (await res.json()) as Reporte
    expect(j.resumen.conError).toBe(2)
    expect(
      j.filas.every((fila) =>
        fila.errores[0]?.includes("Esta fila es del ejemplo de la plantilla"),
      ),
    ).toBe(true)
  })
})
