/**
 * @vitest-environment node
 *
 * Importador CSV del bloque **personal** (ficha laboral):
 * `POST /api/importar/personal` y `GET /api/importar/personal/plantilla`.
 *
 * Prisma real contra la base descartable y cookies Auth.js mintadas, mismo
 * patrón que importar-personas.test.ts. La data lleva el prefijo `imp-per-`.
 *
 * Contratos:
 *   - crea la ficha laboral de una persona que ya está en el padrón y le suma
 *     el rol `personal` sin perder los roles que tenía (administrador dueño)
 *   - resuelve AFP y previsión por nombre contra el catálogo de la comunidad
 *   - segunda corrida idéntica: sin-cambios; un cambio: actualizar
 *   - conserva la ficha médica/horas extras que la planilla no trae
 *   - RUT fuera del padrón, AFP inexistente, RUT repetido: error de esa fila
 *   - `?dryRun=1` no escribe; residente 403 por `pe:ficha`; sin sesión 401
 *   - la plantilla trae los encabezados canónicos y sus filas EJEMPLO- se rechazan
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
const COMUNIDAD = "imp-per-comunidad"
const AFP_ID = "imp-per-afp-habitat"
const SALUD_ID = "imp-per-fonasa"

const CUENTAS = {
  residente: { id: "imp-per-user-residente", email: "imp-per-residente@test.cl", rol: "residente" },
  administrador: { id: "imp-per-user-admin", email: "imp-per-admin@test.cl", rol: "administrador" },
} as const

const cookies: Record<keyof typeof CUENTAS, string> = { residente: "", administrador: "" }

const CSV_VALIDO = [
  "rut,cargo,fecha_ingreso,tipo_contrato,afp,prevision_salud,jornada_horas,sueldo_base,cargas",
  "12.345.678-5,Administrador de la comunidad,2023-03-01,indefinido,AFP Habitat,FONASA,45,1250000,0",
  "13.987.123-5,Conserje turno mañana,2024-01-15,plazo_fijo,AFP Habitat,FONASA,45,780000,2",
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
    await prisma.persona.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.afp.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.previsionSalud.deleteMany({ where: { comunidadId: COMUNIDAD } })
    const ids = Object.values(CUENTAS).map((c) => c.id)
    await prisma.membresia.deleteMany({ where: { usuarioId: { in: ids } } })
    await prisma.usuario.deleteMany({ where: { id: { in: ids } } })
    await prisma.comunidad.deleteMany({ where: { id: COMUNIDAD } })
  } catch {
    // limpieza best-effort
  }
})

describe("POST /api/importar/personal — ficha laboral en bloque", () => {
  let POST: (req: Request) => Promise<Response>
  let plantillaGET: () => Promise<Response>

  beforeAll(async () => {
    process.env.AUTH_SECRET = AUTH_SECRET

    await prisma.comunidad.upsert({
      where: { id: COMUNIDAD },
      update: {},
      create: { id: COMUNIDAD, nombre: "Comunidad Import Personal", slug: COMUNIDAD },
    })

    await prisma.afp.create({
      data: { id: AFP_ID, comunidadId: COMUNIDAD, nombre: "AFP Habitat", tasaCotizacion: 10.58 },
    })
    await prisma.previsionSalud.create({
      data: { id: SALUD_ID, comunidadId: COMUNIDAD, nombre: "FONASA", tipo: "fonasa" },
    })

    // El administrador ya es propietario en el padrón: la planilla no debe
    // borrarle los roles ni duplicar la persona.
    await prisma.persona.create({
      data: {
        id: "imp-per-persona-owner",
        comunidadId: COMUNIDAD,
        rut: "12.345.678-5",
        nombreCompleto: "María Rojas Soto",
        nombres: "María",
        apellidos: "Rojas Soto",
        email: "maria.rojas@test.cl",
        telefonoMovil: "+56 9 6123 4567",
        estadoCuenta: "activa",
        condicionesEspecialesIds: [],
        roles: ["propietario", "residente"],
      },
    })
    await prisma.persona.create({
      data: {
        id: "imp-per-persona-staff",
        comunidadId: COMUNIDAD,
        rut: "13.987.123-5",
        nombreCompleto: "Juan Pérez Díaz",
        nombres: "Juan",
        apellidos: "Pérez Díaz",
        email: "juan.perez@test.cl",
        telefonoMovil: "+56 9 8765 4321",
        estadoCuenta: "activa",
        condicionesEspecialesIds: [],
        roles: ["residente"],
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

    const ruta = await import("@/app/api/importar/personal/route")
    POST = ruta.POST
    const plantilla = await import("@/app/api/importar/personal/plantilla/route")
    plantillaGET = plantilla.GET
  }, 30_000)

  function pedir(rol: keyof typeof CUENTAS | "sin-sesion", cuerpo: string, query = ""): Promise<Response> {
    state.cookie = rol === "sin-sesion" ? "" : cookies[rol]
    return POST(
      new NextRequest(`http://localhost/api/importar/personal${query}`, {
        method: "POST",
        body: cuerpo,
        headers: state.cookie
          ? { "content-type": "text/csv", cookie: state.cookie }
          : { "content-type": "text/csv" },
      }),
    )
  }

  async function ficha(rut: string) {
    return prisma.persona.findFirst({ where: { comunidadId: COMUNIDAD, rut } })
  }

  it("crea la ficha y suma personal sin perder los roles del administrador dueño", async () => {
    const res = await pedir("administrador", CSV_VALIDO)
    expect(res.status).toBe(200)
    const j = (await res.json()) as Reporte

    expect(j.resumen).toEqual({
      total: 2,
      validas: 2,
      conError: 0,
      crear: 2,
      actualizar: 0,
      sinCambios: 0,
    })

    const owner = await ficha("12.345.678-5")
    expect(owner!.roles).toEqual(["propietario", "residente", "personal"])
    const laboral = owner!.datosLaborales as Record<string, unknown>
    expect(laboral.cargo).toBe("Administrador de la comunidad")
    expect(laboral.afpId).toBe(AFP_ID)
    expect(laboral.afp).toBe("AFP Habitat")
    expect(laboral.saludId).toBe(SALUD_ID)
    expect(laboral.prevision).toBe("FONASA")
    expect(laboral.sueldoBase).toBe(1_250_000)
    expect(laboral.jornadaBaseHoras).toBe(45)
    expect(laboral.tipoContrato).toBe("indefinido")
    expect(typeof laboral.id).toBe("string")

    const staff = await ficha("13.987.123-5")
    expect(staff!.roles).toEqual(["residente", "personal"])
    expect((staff!.datosLaborales as Record<string, unknown>).cargas).toBe(2)
    expect((staff!.datosLaborales as Record<string, unknown>).tipoContrato).toBe("plazo_fijo")
  })

  it("segunda corrida idéntica: sin-cambios y no duplica", async () => {
    const antes = await prisma.persona.count({ where: { comunidadId: COMUNIDAD } })
    const res = await pedir("administrador", CSV_VALIDO)
    const j = (await res.json()) as Reporte

    expect(j.resumen.crear).toBe(0)
    expect(j.resumen.sinCambios).toBe(2)
    expect(await prisma.persona.count({ where: { comunidadId: COMUNIDAD } })).toBe(antes)
  })

  it("un cambio de sueldo reporta actualizar y conserva horas extras y ficha médica", async () => {
    const owner = await ficha("12.345.678-5")
    const previo = owner!.datosLaborales as Record<string, unknown>
    await prisma.persona.update({
      where: { id: owner!.id },
      data: {
        datosLaborales: {
          ...previo,
          horasExtras: [{ id: "hx-1", fecha: "2026-10-05", horas: 2, motivo: "Cierre de mes" }],
          fichaMedica: { alergias: "Penicilina" },
        },
      },
    })

    const csv = CSV_VALIDO.replace(",1250000,", ",1300000,")
    const res = await pedir("administrador", csv)
    const j = (await res.json()) as Reporte
    expect(j.filas[0]!.accion).toBe("actualizar")

    const actualizado = await ficha("12.345.678-5")
    const laboral = actualizado!.datosLaborales as Record<string, unknown>
    expect(laboral.sueldoBase).toBe(1_300_000)
    expect(laboral.horasExtras).toEqual([
      { id: "hx-1", fecha: "2026-10-05", horas: 2, motivo: "Cierre de mes" },
    ])
    expect(laboral.fichaMedica).toEqual({ alergias: "Penicilina" })
  })

  it("RUT fuera del padrón: la fila falla y no se escribe", async () => {
    const csv = [
      "rut,cargo,fecha_ingreso,tipo_contrato,afp,prevision_salud,jornada_horas,sueldo_base,cargas",
      "14.222.333-3,Conserje,2024-01-01,indefinido,AFP Habitat,FONASA,45,700000,0",
    ].join("\n")
    const res = await pedir("administrador", csv)
    const j = (await res.json()) as Reporte

    expect(j.resumen.conError).toBe(1)
    expect(j.filas[0]!.errores[0]).toMatch(/padrón/)
    expect(await prisma.persona.count({ where: { comunidadId: COMUNIDAD, rut: "14.222.333-3" } })).toBe(0)
  })

  it("AFP inexistente: la fila falla con el nombre del catálogo", async () => {
    const csv = [
      "rut,cargo,fecha_ingreso,tipo_contrato,afp,prevision_salud,jornada_horas,sueldo_base,cargas",
      "13.987.123-5,Conserje,2024-01-01,indefinido,AFP Inexistente,FONASA,45,700000,0",
    ].join("\n")
    const res = await pedir("administrador", csv)
    const j = (await res.json()) as Reporte

    expect(j.resumen.conError).toBe(1)
    expect(j.filas[0]!.errores[0]).toMatch(/AFP Inexistente/)
    const staff = await ficha("13.987.123-5")
    expect((staff!.datosLaborales as Record<string, unknown>).cargo).toBe("Conserje turno mañana")
  })

  it("RUT repetido en el archivo: la segunda fila es error", async () => {
    const csv = [
      "rut,cargo,fecha_ingreso,tipo_contrato,afp,prevision_salud,jornada_horas,sueldo_base,cargas",
      "13.987.123-5,Conserje,2024-01-01,indefinido,AFP Habitat,FONASA,45,700000,0",
      "13.987.123-5,Nochero,2024-01-01,indefinido,AFP Habitat,FONASA,8,320000,0",
    ].join("\n")
    const res = await pedir("administrador", csv)
    const j = (await res.json()) as Reporte
    expect(j.resumen.conError).toBe(1)
    expect(j.filas[1]!.errores[0]).toMatch(/repetido/)
  })

  it("dryRun no escribe nada", async () => {
    const antes = await ficha("13.987.123-5")
    const csv = CSV_VALIDO.replace("780000", "999999")
    const res = await pedir("administrador", csv, "?dryRun=1")
    const j = (await res.json()) as Reporte
    expect(j.resumen.conError).toBe(0)

    const despues = await ficha("13.987.123-5")
    expect((despues!.datosLaborales as Record<string, unknown>).sueldoBase).toBe(
      (antes!.datosLaborales as Record<string, unknown>).sueldoBase,
    )
  })

  it("residente 403 y sin sesión 401", async () => {
    expect((await pedir("residente", CSV_VALIDO)).status).toBe(403)
    expect((await pedir("sin-sesion", CSV_VALIDO)).status).toBe(401)
  })

  it("la plantilla trae los encabezados canónicos y sus EJEMPLO- se rechazan", async () => {
    state.cookie = cookies.administrador
    const plantillaRes = await plantillaGET()
    expect(plantillaRes.status).toBe(200)
    const plantilla = await plantillaRes.text()
    expect(plantilla).toContain("rut,cargo,fecha_ingreso,tipo_contrato,afp,prevision_salud,jornada_horas,sueldo_base,cargas")

    const res = await pedir("administrador", plantilla)
    const j = (await res.json()) as Reporte
    expect(j.resumen.conError).toBe(3)
    expect(j.filas.every((fila) => fila.errores[0]?.includes("Esta fila es del ejemplo de la plantilla"))).toBe(true)
  })
})
