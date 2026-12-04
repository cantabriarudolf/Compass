/**
 * lib/importar/personal.ts — importador CSV del bloque **personal** (ficha
 * laboral del personal de servicio).
 *
 * Qué resuelve: la carga inicial podía dejar el padrón de personas, pero la
 * ficha laboral (cargo, AFP, previsión, jornada y sueldo) se completaba una por
 * una en `/personas/personal`. Para una comunidad con varios conserjes,
 * nocheros y administración, eso es la parte más lenta del onboarding. Este
 * bloque la carga desde un CSV, con la misma forma que los otros siete:
 * plantilla descargable, validación por fila y vista previa que no escribe.
 *
 * Reglas:
 *   - **Clave natural: `rut`.** La persona tiene que existir ya en el padrón
 *     (bloque Personas): este importador **no crea personas**. Si el RUT no
 *     está, la fila falla con el motivo y nada se escribe.
 *   - **No duplica roles:** suma `personal` a los roles que la persona ya
 *     tiene. Un administrador que además es propietario conserva
 *     `propietario|residente` y queda con `personal` también. Un RUT = una
 *     persona.
 *   - **AFP y previsión se resuelven contra el catálogo del país** por nombre
 *     o id (como los fondos de egresos). Si no existe, la fila falla: el
 *     importador no inventa maestros.
 *   - **No pisa la ficha médica ni las horas extras/evaluaciones** que ya
 *     tenga la persona: el `datosLaborales` existente se conserva y sólo se
 *     actualizan los campos que trae la planilla.
 *   - **No genera nóminas.** Las liquidaciones son una operación mensual con
 *     parámetros legales, no un dato de arranque.
 *   - `dryRun` no escribe nada; la importación real corre en una transacción.
 *
 * Authz: el mismo recurso que gobierna el padrón (`mp` con crear), porque lo
 * que se modifica es la ficha de una persona del padrón.
 */
import { createHash } from "node:crypto"
import type { Prisma, PrismaClient } from "@prisma/client"
import { z } from "zod"
import { serializarCsv, type FilaCsv } from "@/lib/importar/csv"
import {
  MENSAJE_FILA_EJEMPLO,
  columnaFilaEjemplo,
  type AccionFila,
  type ErrorFila,
  type ReporteEstructura,
  type ReporteFila,
  type ResumenEstructura,
} from "@/lib/importar/estructura"
import { MensajeDocumentoInvalido } from "@/lib/schemas"
import { claveDocumento, validarDocumentoIdentidad } from "@/lib/rut"

/** Encabezados canónicos del bloque personal: fuente única de la plantilla. */
export const ENCABEZADOS_PERSONAL = [
  "rut",
  "cargo",
  "fecha_ingreso",
  "tipo_contrato",
  "afp",
  "prevision_salud",
  "jornada_horas",
  "sueldo_base",
  "cargas",
] as const

export type EncabezadoPersonal = (typeof ENCABEZADOS_PERSONAL)[number]

/** Filas de ejemplo de la plantilla (valores realistas del dominio). */
export const FILAS_EJEMPLO_PERSONAL: Record<EncabezadoPersonal, string>[] = [
  {
    rut: "EJEMPLO-12.345.678-5",
    cargo: "Conserje turno mañana",
    fecha_ingreso: "2024-03-01",
    tipo_contrato: "indefinido",
    afp: "AFP Habitat",
    prevision_salud: "FONASA",
    jornada_horas: "45",
    sueldo_base: "780000",
    cargas: "0",
  },
  {
    rut: "EJEMPLO-18.345.678-4",
    cargo: "Nochero de domingo",
    fecha_ingreso: "2024-06-01",
    tipo_contrato: "indefinido",
    afp: "AFP Modelo",
    prevision_salud: "FONASA",
    jornada_horas: "8",
    sueldo_base: "320000",
    cargas: "0",
  },
  {
    rut: "EJEMPLO-13.987.123-5",
    cargo: "Administrador de la comunidad",
    fecha_ingreso: "2023-01-15",
    tipo_contrato: "indefinido",
    afp: "AFP Cuprum",
    prevision_salud: "Isapre Colmena",
    jornada_horas: "45",
    sueldo_base: "1250000",
    cargas: "0",
  },
]

// --- Validación por fila ---

const textoObligatorio = z.string({
  required_error: "es obligatorio.",
  invalid_type_error: "es obligatorio.",
})

/** RUT o pasaporte: misma validación que la ficha de la persona. */
const rutCsv = textoObligatorio.trim().refine(
  (v) => validarDocumentoIdentidad(v),
  MensajeDocumentoInvalido,
)

/** Fecha real (no sólo con forma de fecha): 2024-02-30 no existe. */
function esFechaReal(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
  const [anio, mes, dia] = valor.split("-").map(Number) as [number, number, number]
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  )
}

const fechaCsv = textoObligatorio
  .trim()
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v), "debe tener formato AAAA-MM-DD.")
  .refine(esFechaReal, "no es una fecha real del calendario.")

/** Número CSV ≥ 0: acepta punto o coma decimal (Excel es-CL exporta con coma). */
function numeroCsv(mensaje: string) {
  return textoObligatorio
    .trim()
    .min(1, mensaje)
    .refine((v) => /^-?\d+(?:[.,]\d+)?$/.test(v), mensaje)
    .transform((v) => Number(v.replace(",", ".")))
}

const jornadaCsv = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : Number(v.replace(",", "."))))
  .refine(
    (n) => n === undefined || (Number.isFinite(n) && n > 0 && n <= 80),
    "debe ser un número entre 1 y 80 (o vacío).",
  )

const sueldoCsv = numeroCsv("debe ser un número positivo (ej: 780000).").refine(
  (n) => n > 0,
  "debe ser mayor a cero.",
)

const cargasCsv = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : Number(v)))
  .refine(
    (n) => n === undefined || (Number.isInteger(n) && n >= 0),
    "debe ser un entero mayor o igual a cero (o vacío).",
  )

const TIPOS_CONTRATO = ["indefinido", "plazo_fijo", "honorarios"] as const

const tipoContratoCsv = z
  .string()
  .trim()
  .transform((v) => (v === "" ? undefined : v))
  .refine(
    (v) => v === undefined || (TIPOS_CONTRATO as readonly string[]).includes(v),
    "debe ser indefinido, plazo_fijo u honorarios (o vacío).",
  )

const FilaPersonalSchema = z.object({
  rut: rutCsv,
  cargo: textoObligatorio,
  fecha_ingreso: fechaCsv,
  tipo_contrato: tipoContratoCsv,
  afp: textoObligatorio,
  prevision_salud: textoObligatorio,
  jornada_horas: jornadaCsv,
  sueldo_base: sueldoCsv,
  cargas: cargasCsv,
})

export type DatosFilaPersonal = z.infer<typeof FilaPersonalSchema> & {
  personaId: string
  afpId: string
  afpNombre: string
  saludId: string
  saludNombre: string
  saludTipo: string
}

/** Persona del padrón reducida a lo que la validación necesita. */
export interface PersonaDelPadron {
  id: string
  rut: string
  roles: string[]
  datosLaborales: Record<string, unknown> | null
}

export interface AfpResuelta {
  id: string
  nombre: string
}

export interface PrevisionResuelta {
  id: string
  nombre: string
  tipo: string
}

/** Contexto de la validación: lo que la fila no puede saber sola. */
export interface ContextoFilaPersonal {
  resolverPersona: (rut: string) => PersonaDelPadron | null
  resolverAfp: (referencia: string) => AfpResuelta | null
  resolverPrevision: (referencia: string) => PrevisionResuelta | null
}

export interface FilaPersonalValidada {
  linea: number
  datos: DatosFilaPersonal | null
  errores: ErrorFila[]
}

/** Comparación tolerante: sin mayúsculas, acentos ni espacios dobles. */
function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
}

function esObjetoJson(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor)
}

/** Valida cada fila del CSV de personal (esquema + RUT + catálogos). */
export function validarFilasPersonal(
  filas: FilaCsv[],
  contexto: ContextoFilaPersonal,
): FilaPersonalValidada[] {
  const rutsEnArchivo = new Set<string>()

  return filas.map((fila) => {
    const columnaEjemplo = columnaFilaEjemplo(fila.valores, ["rut", "cargo"])
    if (columnaEjemplo) {
      return {
        linea: fila.linea,
        datos: null,
        errores: [{ columna: columnaEjemplo, mensaje: MENSAJE_FILA_EJEMPLO }],
      }
    }

    const parsed = FilaPersonalSchema.safeParse(fila.valores)
    if (!parsed.success) {
      return {
        linea: fila.linea,
        datos: null,
        errores: parsed.error.issues.map((issue) => ({
          columna: String(issue.path[0] ?? ""),
          mensaje: issue.message,
        })),
      }
    }

    const v = parsed.data
    const errores: ErrorFila[] = []
    const clave = claveDocumento(v.rut)

    if (rutsEnArchivo.has(clave)) {
      errores.push({
        columna: "rut",
        mensaje: "está repetido en el archivo; una persona tiene una sola ficha laboral.",
      })
    }
    rutsEnArchivo.add(clave)

    const persona = contexto.resolverPersona(v.rut)
    if (!persona) {
      errores.push({
        columna: "rut",
        mensaje:
          "no existe en el padrón de la comunidad; carga primero el bloque Personas (el importador no crea personas).",
      })
    }

    const afp = contexto.resolverAfp(v.afp)
    if (!afp) {
      errores.push({
        columna: "afp",
        mensaje: `no existe la AFP «${v.afp}» en el catálogo del país; asegúralo en Maestros Administrativos.`,
      })
    }

    const prevision = contexto.resolverPrevision(v.prevision_salud)
    if (!prevision) {
      errores.push({
        columna: "prevision_salud",
        mensaje: `no existe la previsión «${v.prevision_salud}» en el catálogo del país; asegúrala en Maestros Administrativos.`,
      })
    }

    if (!persona || !afp || !prevision || errores.length > 0) {
      return { linea: fila.linea, datos: null, errores }
    }

    return {
      linea: fila.linea,
      datos: {
        ...v,
        personaId: persona.id,
        afpId: afp.id,
        afpNombre: afp.nombre,
        saludId: prevision.id,
        saludNombre: prevision.nombre,
        saludTipo: prevision.tipo,
      },
      errores: [],
    }
  })
}

// --- Import ---

export interface EntradaImportarPersonal {
  prisma: PrismaClient
  /** Siempre del scope de la sesión, nunca del archivo. */
  comunidadId: string
  filas: FilaCsv[]
  dryRun: boolean
}

/** Id determinista para una ficha laboral nueva. */
function idLaboral(comunidadId: string, rut: string): string {
  const hash = createHash("sha256").update(`${comunidadId}|${claveDocumento(rut)}`).digest("hex")
  return `imp-lab-${hash.substring(0, 20)}`
}

function rolesConPersonal(roles: string[]): string[] {
  return roles.includes("personal") ? roles : [...roles, "personal"]
}

/** Campos que administra la planilla, para decidir crear/actualizar/sin cambios. */
function camposIguales(
  previo: Record<string, unknown> | null,
  datos: DatosFilaPersonal,
  roles: string[],
): boolean {
  if (!previo) return false
  if (!roles.includes("personal")) return false
  return (
    previo.cargo === datos.cargo &&
    previo.fechaIngreso === datos.fecha_ingreso &&
    previo.afpId === datos.afpId &&
    previo.saludId === datos.saludId &&
    previo.sueldoBase === datos.sueldo_base &&
    (datos.tipo_contrato === undefined || previo.tipoContrato === datos.tipo_contrato) &&
    (datos.jornada_horas === undefined || previo.jornadaBaseHoras === datos.jornada_horas) &&
    (datos.cargas === undefined || previo.cargas === datos.cargas)
  )
}

function armarReporte(filas: { linea: number; accion: AccionFila; errores: string[]; conError: boolean }[]): ReporteEstructura {
  const reporte: ReporteFila[] = filas.map((f) => ({
    linea: f.linea,
    accion: f.accion,
    errores: f.errores,
  }))
  const resumen: ResumenEstructura = {
    total: filas.length,
    validas: 0,
    conError: 0,
    crear: 0,
    actualizar: 0,
    sinCambios: 0,
  }
  for (const f of filas) {
    if (f.conError) {
      resumen.conError++
      continue
    }
    resumen.validas++
    if (f.accion === "crear") resumen.crear++
    else if (f.accion === "actualizar") resumen.actualizar++
    else resumen.sinCambios++
  }
  return { filas: reporte, resumen }
}

/**
 * importarPersonal — valida las filas y devuelve el reporte fila por fila.
 *
 * Con `dryRun` no escribe nada. Sin `dryRun` actualiza `datosLaborales` y suma
 * el rol `personal` a la persona del padrón; el resto de la ficha (médica,
 * horas extras, evaluaciones) se conserva.
 */
export async function importarPersonal({
  prisma,
  comunidadId,
  filas,
  dryRun,
}: EntradaImportarPersonal): Promise<ReporteEstructura> {
  const [personas, afps, previsiones] = await Promise.all([
    prisma.persona.findMany({
      where: { comunidadId },
      select: { id: true, rut: true, roles: true, datosLaborales: true },
    }),
    prisma.afp.findMany({ where: { comunidadId }, select: { id: true, nombre: true } }),
    prisma.previsionSalud.findMany({
      where: { comunidadId },
      select: { id: true, nombre: true, tipo: true },
    }),
  ])

  const personaPorRut = new Map<string, PersonaDelPadron>()
  for (const persona of personas) {
    personaPorRut.set(claveDocumento(persona.rut), {
      id: persona.id,
      rut: persona.rut,
      roles: Array.isArray(persona.roles) ? (persona.roles as string[]) : [],
      datosLaborales: esObjetoJson(persona.datosLaborales) ? persona.datosLaborales : null,
    })
  }

  const afpPorReferencia = new Map<string, AfpResuelta>()
  for (const afp of afps) {
    afpPorReferencia.set(normalizarTexto(afp.id), afp)
    afpPorReferencia.set(normalizarTexto(afp.nombre), afp)
  }
  const previsionPorReferencia = new Map<string, PrevisionResuelta>()
  for (const prevision of previsiones) {
    previsionPorReferencia.set(normalizarTexto(prevision.id), prevision)
    previsionPorReferencia.set(normalizarTexto(prevision.nombre), prevision)
  }

  const contexto: ContextoFilaPersonal = {
    resolverPersona: (rut) => personaPorRut.get(claveDocumento(rut)) ?? null,
    resolverAfp: (referencia) => afpPorReferencia.get(normalizarTexto(referencia)) ?? null,
    resolverPrevision: (referencia) =>
      previsionPorReferencia.get(normalizarTexto(referencia)) ?? null,
  }

  const validadas = validarFilasPersonal(filas, contexto)

  interface FilaProcesada {
    linea: number
    accion: AccionFila
    errores: string[]
    conError: boolean
    personaId: string
    rut: string
    datosLaborales: Record<string, unknown> | null
    roles: string[]
  }
  const filasProcesadas: FilaProcesada[] = []

  for (const fila of validadas) {
    const errores = fila.errores.map(
      (e) => `${e.columna}: ${e.mensaje} (línea ${fila.linea})`,
    )
    let accion: AccionFila = "sin-cambios"
    let personaId = ""
    let datosLaborales: Record<string, unknown> | null = null
    let roles: string[] = []

    if (fila.datos) {
      const v = fila.datos
      const persona = personaPorRut.get(claveDocumento(v.rut))
      if (!persona) {
        // Cubierto por la validación; se deja por si cambia el contexto.
        errores.push(`rut: la persona no existe en el padrón (línea ${fila.linea})`)
      } else {
        personaId = persona.id
        roles = rolesConPersonal(persona.roles)
        const previo = persona.datosLaborales
        datosLaborales = {
          ...(previo ?? {}),
          id:
            typeof previo?.id === "string" && previo.id !== ""
              ? previo.id
              : idLaboral(comunidadId, v.rut),
          cargo: v.cargo,
          fechaIngreso: v.fecha_ingreso,
          afp: v.afpNombre,
          afpId: v.afpId,
          prevision: v.saludNombre,
          saludId: v.saludId,
          sueldoBase: v.sueldo_base,
          ...(v.tipo_contrato !== undefined ? { tipoContrato: v.tipo_contrato } : {}),
          ...(v.jornada_horas !== undefined ? { jornadaBaseHoras: v.jornada_horas } : {}),
          ...(v.cargas !== undefined ? { cargas: v.cargas } : {}),
        }
        if (!previo) accion = "crear"
        else accion = camposIguales(previo, v, persona.roles) ? "sin-cambios" : "actualizar"
        // La siguiente fila con el mismo RUT (rechazada por duplicada) no debe
        // compararse contra el estado anterior: se actualiza el mapa con lo que
        // esta fila deja, igual que en el resto de los importadores.
        personaPorRut.set(claveDocumento(v.rut), {
          ...persona,
          roles,
          datosLaborales,
        })
      }
    }

    filasProcesadas.push({
      linea: fila.linea,
      accion,
      errores,
      conError: errores.length > 0,
      personaId,
      rut: fila.datos ? fila.datos.rut : "",
      datosLaborales,
      roles,
    })
  }

  if (!dryRun) {
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      for (const fila of filasProcesadas) {
        if (fila.conError || !fila.datosLaborales || fila.accion === "sin-cambios") continue
        await tx.persona.update({
          where: { id: fila.personaId },
          data: {
            roles: fila.roles,
            datosLaborales: fila.datosLaborales as Prisma.InputJsonValue,
          },
        })
      }
    })
  }

  return armarReporte(filasProcesadas)
}

/** Arma la plantilla de personal: encabezados + filas de ejemplo. */
export function construirPlantillaPersonal(): string {
  const ejemplos = FILAS_EJEMPLO_PERSONAL.map((fila) =>
    ENCABEZADOS_PERSONAL.map((h) => fila[h]),
  )
  // BOM al inicio: Excel abre el UTF-8 sin corromper los caracteres.
  return `\ufeff${serializarCsv([[...ENCABEZADOS_PERSONAL], ...ejemplos])}\r\n`
}
