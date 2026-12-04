/**
 * @vitest-environment node
 *
 * `GET /api/importar/estado` — conteos por bloque de la carga inicial.
 *
 * La pantalla de Carga inicial no tiene estado persistente; este endpoint es la
 * fuente del «En la base: N» que ve el administrador al volver. El test fija
 * authz (administrador sí, residente no), 401 sin sesión y que los conteos salen
 * de la base (unidad con servicios, persona con ficha laboral, vínculo vigente).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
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
const COMUNIDAD = "imp-estado-comunidad"

const CUENTAS = {
  administrador: { id: "imp-estado-user-admin", email: "imp-estado-admin@test.cl", rol: "administrador" },
  residente: { id: "imp-estado-user-residente", email: "imp-estado-residente@test.cl", rol: "residente" },
} as const

const cookies: Record<keyof typeof CUENTAS, string> = { administrador: "", residente: "" }

afterAll(async () => {
  state.cookie = ""
  try {
    await prisma.vinculoUnidad.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.persona.deleteMany({ where: { comunidadId: COMUNIDAD } })
    await prisma.unidad.deleteMany({ where: { comunidadId: COMUNIDAD } })
    const ids = Object.values(CUENTAS).map((c) => c.id)
    await prisma.membresia.deleteMany({ where: { usuarioId: { in: ids } } })
    await prisma.usuario.deleteMany({ where: { id: { in: ids } } })
    await prisma.comunidad.deleteMany({ where: { id: COMUNIDAD } })
  } catch {
    // limpieza best-effort
  }
})

describe("GET /api/importar/estado", () => {
  let GET: () => Promise<Response>

  beforeAll(async () => {
    process.env.AUTH_SECRET = AUTH_SECRET
    await prisma.comunidad.upsert({
      where: { id: COMUNIDAD },
      update: {},
      create: { id: COMUNIDAD, nombre: "Comunidad Estado Carga", slug: COMUNIDAD },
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

    await prisma.unidad.create({
      data: {
        id: "imp-estado-u1",
        comunidadId: COMUNIDAD,
        microSectorId: "imp-estado-micro",
        numero: "1101",
        etiqueta: "Depto",
        tipoUnidadId: "imp-estado-tipo",
        metraje: 55,
        prorrateo: 0.01,
        rolSii: "EST-U1",
        estadoId: "imp-estado-estado",
        servicios: { agua: { cliente: "C-AG-1", medidor: "M-AG-1" } },
      },
    })
    await prisma.persona.create({
      data: {
        id: "imp-estado-p1",
        comunidadId: COMUNIDAD,
        rut: "12.345.678-5",
        nombreCompleto: "María Rojas Soto",
        nombres: "María",
        apellidos: "Rojas Soto",
        email: "maria.estado@test.cl",
        telefonoMovil: "+56 9 6123 4567",
        estadoCuenta: "activa",
        condicionesEspecialesIds: [],
        roles: ["propietario", "personal"],
        datosLaborales: { cargo: "Administradora", sueldoBase: 1_000_000 },
      },
    })
    await prisma.vinculoUnidad.create({
      data: {
        id: "imp-estado-v1",
        comunidadId: COMUNIDAD,
        personaId: "imp-estado-p1",
        unidadId: "imp-estado-u1",
        rol: "propietario",
        fechaInicio: "2024-01-01",
        permiteVerFinanzas: true,
      },
    })

    const ruta = await import("@/app/api/importar/estado/route")
    GET = ruta.GET
  }, 30_000)

  it("el administrador ve los conteos de la base", async () => {
    state.cookie = cookies.administrador
    const res = await GET()
    expect(res.status).toBe(200)
    const j = (await res.json()) as { bloques: Record<string, number> }
    expect(j.bloques).toMatchObject({
      estructura: 1,
      medidores: 1,
      personas: 1,
      personal: 1,
      vinculos: 1,
      egresos: 0,
      ingresos: 0,
      saldos: 0,
      "pagos-historicos": 0,
    })
  })

  it("el residente no puede leer el estado", async () => {
    state.cookie = cookies.residente
    const res = await GET()
    expect(res.status).toBe(403)
  })

  it("sin sesión responde 401", async () => {
    state.cookie = ""
    const res = await GET()
    expect(res.status).toBe(401)
  })
})
