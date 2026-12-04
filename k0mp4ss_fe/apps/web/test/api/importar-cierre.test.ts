/**
 * @vitest-environment node
 *
 * Cierre, reapertura y limpieza de la carga inicial.
 *
 *   - cerrar exige estructura/personas/vínculos y desde ahí los importadores
 *     responden 409 (la UI además queda en modo lectura)
 *   - reabrir vuelve a habilitarlos
 *   - limpiar exige el literal LIMPIAR, borra los datos de la carga y conserva
 *     la comunidad, el fondo y las cuentas (sin ficha)
 *   - si hay datos operativos (un elemento de amenities), la limpieza se rechaza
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
const COMUNIDAD = "imp-cie-comunidad"

const CUENTAS = {
  administrador: { id: "imp-cie-user-admin", email: "imp-cie-admin@test.cl", rol: "administrador" },
  residente: { id: "imp-cie-user-residente", email: "imp-cie-residente@test.cl", rol: "residente" },
} as const

const cookies: Record<keyof typeof CUENTAS, string> = { administrador: "", residente: "" }

afterAll(async () => {
  state.cookie = ""
  try {
    await prisma.vinculoUnidad.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.persona.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.unidad.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.elementoRA.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.fondoFI.deleteMany({ where: { comunidadId: COMUNIDAD } })
    const ids = Object.values(CUENTAS).map((c) => c.id)
    await prisma.membresia.deleteMany({ where: { usuarioId: { in: ids } } })
    await prisma.usuario.deleteMany({ where: { id: { in: ids } } })
    await prisma.comunidad.deleteMany({ where: { id: COMUNIDAD } })
  } catch {
    // limpieza best-effort
  }
})

describe("cierre y limpieza de la carga inicial", () => {
  let cerrarPOST: (req: Request) => Promise<Response>
  let reabrirPOST: () => Promise<Response>
  let limpiarPOST: (req: Request) => Promise<Response>
  let estadoGET: () => Promise<Response>
  let estructuraPOST: (req: Request) => Promise<Response>

  beforeAll(async () => {
    process.env.AUTH_SECRET = AUTH_SECRET

    await prisma.comunidad.upsert({
      where: { id: COMUNIDAD },
      update: { cargaInicialCompletada: false, cargaInicialCompletadaEn: null },
      create: { id: COMUNIDAD, nombre: "Comunidad Cierre", slug: COMUNIDAD },
    })
    await prisma.fondoFI.create({
      data: {
        id: "imp-cie-fondo",
        comunidadId: COMUNIDAD,
        nombre: "Fondo de Gasto Común",
        tipo: "gasto_comun",
        activo: true,
      },
    })
    await prisma.unidad.create({
      data: {
        id: "imp-cie-u1",
        comunidadId: COMUNIDAD,
        microSectorId: "imp-cie-micro",
        numero: "1101",
        etiqueta: "Depto",
        tipoUnidadId: "imp-cie-tipo",
        metraje: 55,
        prorrateo: 0.01,
        rolSii: "CIE-U1",
        estadoId: "imp-cie-estado",
        servicios: {},
      },
    })
    await prisma.persona.create({
      data: {
        id: "imp-cie-p1",
        comunidadId: COMUNIDAD,
        rut: "12.345.678-5",
        nombreCompleto: "María Rojas Soto",
        nombres: "María",
        apellidos: "Rojas Soto",
        email: "maria.cierre@test.cl",
        telefonoMovil: "+56 9 6123 4567",
        estadoCuenta: "activa",
        condicionesEspecialesIds: [],
        roles: ["propietario"],
      },
    })
    await prisma.vinculoUnidad.create({
      data: {
        id: "imp-cie-v1",
        comunidadId: COMUNIDAD,
        personaId: "imp-cie-p1",
        unidadId: "imp-cie-u1",
        rol: "propietario",
        fechaInicio: "2024-01-01",
        permiteVerFinanzas: true,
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
    // El administrador con ficha: al limpiar, la cuenta queda sin persona.
    await prisma.usuario.update({
      where: { id: CUENTAS.administrador.id },
      data: { personaId: "imp-cie-p1" },
    })

    const [cerrar, reabrir, limpiar, estado, estructura] = await Promise.all([
      import("@/app/api/importar/cerrar/route"),
      import("@/app/api/importar/reabrir/route"),
      import("@/app/api/importar/limpiar/route"),
      import("@/app/api/importar/estado/route"),
      import("@/app/api/importar/estructura/route"),
    ])
    cerrarPOST = cerrar.POST
    reabrirPOST = reabrir.POST
    limpiarPOST = limpiar.POST
    estadoGET = estado.GET
    estructuraPOST = estructura.POST
  }, 30_000)

  function json(rol: keyof typeof CUENTAS | "sin-sesion", body: unknown): NextRequest {
    state.cookie = rol === "sin-sesion" ? "" : cookies[rol]
    return new NextRequest("http://localhost/api/importar", {
      method: "POST",
      body: JSON.stringify(body),
      headers: state.cookie
        ? { "content-type": "application/json", cookie: state.cookie }
        : { "content-type": "application/json" },
    })
  }

  it("cerrar sin estructura/personas/vínculos se rechaza (aquí ya están: cierra)", async () => {
    state.cookie = cookies.administrador
    const res = await cerrarPOST(json("administrador", { confirmo: "CERRAR" }))
    expect(res.status).toBe(200)
    const j = (await res.json()) as { cerrada: boolean; cerradaEn: string | null }
    expect(j.cerrada).toBe(true)
    expect(j.cerradaEn).toMatch(/^\d{4}-\d{2}-\d{2}$/)

    const estado = (await (estadoGET() as Promise<Response>)).status
    expect(estado).toBe(200)
    const estadoJson = (await (await estadoGET()).json()) as { cerrada: boolean }
    expect(estadoJson.cerrada).toBe(true)
  })

  it("con la carga cerrada, el importador responde 409", async () => {
    state.cookie = cookies.administrador
    const res = await estructuraPOST(
      new NextRequest("http://localhost/api/importar/estructura", {
        method: "POST",
        body: "",
        headers: { "content-type": "text/csv", cookie: cookies.administrador },
      }),
    )
    expect(res.status).toBe(409)
    const j = (await res.json()) as { error: string }
    expect(j.error).toMatch(/carga inicial está cerrada/i)
  })

  it("reabrir vuelve a habilitar los importadores", async () => {
    state.cookie = cookies.administrador
    const res = await reabrirPOST()
    expect(res.status).toBe(200)
    const j = (await res.json()) as { cerrada: boolean }
    expect(j.cerrada).toBe(false)

    const importacion = await estructuraPOST(
      new NextRequest("http://localhost/api/importar/estructura", {
        method: "POST",
        body: "",
        headers: { "content-type": "text/csv", cookie: cookies.administrador },
      }),
    )
    expect(importacion.status).not.toBe(409)
  })

  it("limpiar exige el literal LIMPIAR y rechaza datos operativos", async () => {
    state.cookie = cookies.administrador
    expect((await limpiarPOST(json("administrador", { confirmo: "borrar" }))).status).toBe(400)

    await prisma.elementoRA.create({
      data: {
        id: "imp-cie-amenity",
        comunidadId: COMUNIDAD,
        nombre: "Quincho",
        tipo: "espacio_fisico",
        franja: "bloques_horas",
        tarifaUso: 0,
        garantiaRequerida: 0,
        activo: true,
      },
    })
    const rechazo = await limpiarPOST(json("administrador", { confirmo: "LIMPIAR" }))
    expect(rechazo.status).toBe(409)
    const j = (await rechazo.json()) as { motivos: { modulo: string }[] }
    expect(j.motivos.some((m) => m.modulo.includes("amenities"))).toBe(true)

    await prisma.elementoRA.delete({ where: { id: "imp-cie-amenity" } })
  })

  it("limpiar borra la carga y conserva comunidad, fondo y cuentas", async () => {
    state.cookie = cookies.administrador
    const res = await limpiarPOST(json("administrador", { confirmo: "LIMPIAR" }))
    expect(res.status).toBe(200)

    expect(await prisma.unidad.count({ where: { comunidadId: COMUNIDAD } })).toBe(0)
    expect(await prisma.persona.count({ where: { comunidadId: COMUNIDAD } })).toBe(0)
    expect(await prisma.vinculoUnidad.count({ where: { comunidadId: COMUNIDAD } })).toBe(0)
    expect(await prisma.comunidad.count({ where: { id: COMUNIDAD } })).toBe(1)
    expect(await prisma.fondoFI.count({ where: { comunidadId: COMUNIDAD } })).toBe(1)

    const admin = await prisma.usuario.findUnique({
      where: { id: CUENTAS.administrador.id },
      select: { personaId: true },
    })
    expect(admin?.personaId).toBeNull()

    const comunidad = await prisma.comunidad.findUnique({
      where: { id: COMUNIDAD },
      select: { cargaInicialCompletada: true },
    })
    expect(comunidad?.cargaInicialCompletada).toBe(false)
  })

  it("residente 403 y sin sesión 401", async () => {
    state.cookie = cookies.residente
    expect((await limpiarPOST(json("residente", { confirmo: "LIMPIAR" }))).status).toBe(403)
    state.cookie = ""
    expect((await limpiarPOST(json("sin-sesion", { confirmo: "LIMPIAR" }))).status).toBe(401)
  })
})
