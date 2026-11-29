/**
 * @vitest-environment node
 *
 * `POST /api/cv/avisos` — la referencia a plantilla se valida al escribir (S3).
 *
 * `AvisoCV.plantillaId` es un `String?` **sin FK** (`prisma/schema.prisma:1497`):
 * es la misma clase de referencia por texto que la guarda de borrados atacó del
 * lado de la baja, pero acá del lado del alta. Sin validación, el aviso podía
 * quedar apuntando a una plantilla inexistente o de **otra comunidad** y nadie
 * lo detectaba al leer.
 *
 * El contrato que fija este archivo:
 *   · plantilla de la propia comunidad → se guarda y la referencia persiste;
 *   · plantilla inexistente          → 400 con el motivo literal y NADA escrito;
 *   · plantilla de otra comunidad    → 400 con el mismo motivo y NADA escrito;
 *   · `plantillaId: ""`              → se guarda con la referencia vacía (nula),
 *                                      nunca con el literal vacío;
 *   · campo ausente                  → comportamiento previo intacto (se guarda
 *                                      con la referencia nula).
 *
 * El último caso no es del hallazgo: es la prueba de que volver `""` un valor
 * aceptado no aflojó el opcional de siempre (ninguna de las dos formas escribe
 * la cadena vacía en la base).
 */
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { NextRequest } from "next/server"
import { prisma } from "@/lib/prisma"

const state = vi.hoisted(() => ({ cookie: "" }))
vi.mock("next/headers", () => ({
  headers: () =>
    Promise.resolve(
      new Headers(
        state.cookie
          ? { cookie: state.cookie, "x-forwarded-proto": "http" }
          : { "x-forwarded-proto": "http" }
      )
    ),
}))

const AUTH_SECRET = "test-secret-12345678"

const COMUNIDAD = "cvap-comunidad-a"
const OTRA_COMUNIDAD = "cvap-comunidad-b"
const emailAdmin = "cvap-admin@test.cl"
const adminId = "cvap-admin"

/** Motivo literal decidido para el rechazo; no interpola ningún valor. */
const MENSAJE =
  "El aviso no puede referenciar una plantilla que no existe en esta comunidad."

const PLANTILLA_PROPIA = "cvap-pl-a"
const PLANTILLA_AJENA = "cvap-pl-b"

type PostHandler = (req: NextRequest) => Promise<Response>

function pedir(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/cv/avisos", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  })
}

async function publicar(body: Record<string, unknown>): Promise<Response> {
  const modulo = (await import("@/app/api/cv/avisos/route")) as unknown as {
    POST: PostHandler
  }
  return modulo.POST(pedir(body))
}

type PutHandler = (
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) => Promise<Response>

/** Actualización parcial: es el otro camino que escribe la misma referencia. */
async function actualizar(
  id: string,
  body: Record<string, unknown>
): Promise<Response> {
  const modulo = (await import("@/app/api/cv/avisos/[id]/route")) as unknown as {
    PUT: PutHandler
  }
  const req = new NextRequest(`http://localhost/api/cv/avisos/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  })
  return modulo.PUT(req, { params: Promise.resolve({ id }) })
}

/** Cuerpo completo y válido salvo por lo que el caso quiera cambiar. */
function avisoValido(
  overrides: Record<string, unknown> = {}
): Record<string, unknown> {
  return {
    id: "cvap-aviso",
    titulo: "Corte de agua programado",
    cuerpo: "Martes de 10 a 12 hrs, sector norte.",
    tipologia: "info",
    duracionSegundos: 15,
    pantallaCompleta: false,
    tags: ["mantencion"],
    estado: "publicado",
    requiereVistoBueno: false,
    origen: "manual",
    fechaCreacion: "2026-11-27",
    ...overrides,
  }
}

const sembrarPlantilla = (id: string, comunidadId: string): Promise<unknown> =>
  prisma.plantillaCV.create({
    data: {
      id,
      comunidadId,
      titulo: `Plantilla ${id}`,
      cuerpo: "Contenido base de la plantilla",
      tipologia: "info",
      duracionSegundosSugerida: 10,
      pantallaCompleta: false,
      tags: [],
      activa: true,
    },
  })

async function conSesion(fn: () => Promise<void>): Promise<void> {
  const { cookieSesionAuthjs } = await import("../helpers/sesion-authjs")
  state.cookie = await cookieSesionAuthjs({ sub: adminId, email: emailAdmin })
  try {
    await fn()
  } finally {
    state.cookie = ""
  }
}

describe("POST /api/cv/avisos — plantillaId validado contra la comunidad (S3)", () => {
  beforeAll(async () => {
    process.env.AUTH_SECRET = AUTH_SECRET
    for (const [id, slug] of [
      [COMUNIDAD, "cvap-a"],
      [OTRA_COMUNIDAD, "cvap-b"],
    ] as const) {
      await prisma.comunidad.upsert({
        where: { id },
        update: {},
        create: { id, nombre: `Comunidad ${id}`, slug },
      })
    }
    await prisma.usuario.upsert({
      where: { email: emailAdmin },
      update: { activo: true },
      create: { id: adminId, email: emailAdmin, activo: true },
    })
    await prisma.membresia.deleteMany({ where: { usuarioId: adminId } })
    await prisma.membresia.create({
      data: {
        usuarioId: adminId,
        comunidadId: COMUNIDAD,
        rol: "administrador",
      },
    })
  }, 30_000)

  beforeEach(async () => {
    state.cookie = ""
    await prisma.avisoCV.deleteMany({
      where: { comunidadId: { in: [COMUNIDAD, OTRA_COMUNIDAD] } },
    })
    await prisma.plantillaCV.deleteMany({
      where: { comunidadId: { in: [COMUNIDAD, OTRA_COMUNIDAD] } },
    })
    await sembrarPlantilla(PLANTILLA_PROPIA, COMUNIDAD)
    await sembrarPlantilla(PLANTILLA_AJENA, OTRA_COMUNIDAD)
  })

  afterAll(async () => {
    try {
      state.cookie = ""
      await prisma.avisoCV.deleteMany({
        where: { comunidadId: { in: [COMUNIDAD, OTRA_COMUNIDAD] } },
      })
      await prisma.plantillaCV.deleteMany({
        where: { comunidadId: { in: [COMUNIDAD, OTRA_COMUNIDAD] } },
      })
      await prisma.membresia.deleteMany({ where: { usuarioId: adminId } })
      await prisma.usuario.delete({ where: { id: adminId } }).catch(() => {})
      await prisma.comunidad
        .delete({ where: { id: OTRA_COMUNIDAD } })
        .catch(() => {})
      await prisma.comunidad
        .delete({ where: { id: COMUNIDAD } })
        .catch(() => {})
    } catch {
      // limpieza best-effort
    }
  })

  it("plantilla de la propia comunidad → 201 y la referencia persiste", async () => {
    await conSesion(async () => {
      const res = await publicar(
        avisoValido({ id: "cvap-aviso-propia", plantillaId: PLANTILLA_PROPIA })
      )
      expect(res.status).toBe(201)
      expect(((await res.json()) as { plantillaId: string }).plantillaId).toBe(
        PLANTILLA_PROPIA
      )
      const enBd = await prisma.avisoCV.findUnique({
        where: { id: "cvap-aviso-propia" },
      })
      expect(enBd?.plantillaId).toBe(PLANTILLA_PROPIA)
      expect(enBd?.comunidadId).toBe(COMUNIDAD)
    })
  })

  it("plantilla inexistente → 400 con el motivo literal y no escribe el aviso", async () => {
    await conSesion(async () => {
      const res = await publicar(
        avisoValido({
          id: "cvap-aviso-fantasma",
          plantillaId: "cvap-pl-no-existe",
        })
      )
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: MENSAJE })
      expect(
        await prisma.avisoCV.findUnique({
          where: { id: "cvap-aviso-fantasma" },
        })
      ).toBeNull()
    })
  })

  it("plantilla de otra comunidad → 400 con el mismo motivo y no escribe el aviso", async () => {
    await conSesion(async () => {
      const res = await publicar(
        avisoValido({ id: "cvap-aviso-ajena", plantillaId: PLANTILLA_AJENA })
      )
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: MENSAJE })
      expect(
        await prisma.avisoCV.findUnique({ where: { id: "cvap-aviso-ajena" } })
      ).toBeNull()
    })
  })

  it('plantillaId vacío ("") → 201 y la referencia queda nula, no el literal vacío', async () => {
    await conSesion(async () => {
      const res = await publicar(
        avisoValido({ id: "cvap-aviso-vacia", plantillaId: "" })
      )
      expect(res.status).toBe(201)
      const enBd = await prisma.avisoCV.findUnique({
        where: { id: "cvap-aviso-vacia" },
      })
      expect(enBd).not.toBeNull()
      expect(enBd?.plantillaId).toBeNull()
    })
  })

  it("actualizar con una plantilla de otra comunidad → 400 y la referencia no cambia", async () => {
    await conSesion(async () => {
      await publicar(
        avisoValido({ id: "cvap-aviso-put", plantillaId: PLANTILLA_PROPIA })
      )

      const res = await actualizar("cvap-aviso-put", {
        plantillaId: PLANTILLA_AJENA,
      })

      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: MENSAJE })
      const enBd = await prisma.avisoCV.findUnique({
        where: { id: "cvap-aviso-put" },
      })
      expect(enBd?.plantillaId).toBe(PLANTILLA_PROPIA)
    })
  })

  it("actualizar con una plantilla propia → 200 y la referencia queda guardada", async () => {
    await conSesion(async () => {
      await publicar(avisoValido({ id: "cvap-aviso-put-ok" }))

      const res = await actualizar("cvap-aviso-put-ok", {
        plantillaId: PLANTILLA_PROPIA,
      })

      expect(res.status).toBe(200)
      const enBd = await prisma.avisoCV.findUnique({
        where: { id: "cvap-aviso-put-ok" },
      })
      expect(enBd?.plantillaId).toBe(PLANTILLA_PROPIA)
    })
  })

  it("sin el campo plantillaId → 201 y la referencia queda nula (comportamiento previo)", async () => {
    await conSesion(async () => {
      const res = await publicar(avisoValido({ id: "cvap-aviso-sin-campo" }))
      expect(res.status).toBe(201)
      const enBd = await prisma.avisoCV.findUnique({
        where: { id: "cvap-aviso-sin-campo" },
      })
      expect(enBd).not.toBeNull()
      expect(enBd?.plantillaId).toBeNull()
    })
  })
})
