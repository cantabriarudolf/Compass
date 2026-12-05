/**
 * lib/importar/medidores.ts — importador CSV de **medidores y servicios** por
 * unidad (agua, luz y gas).
 *
 * Por qué existe: la planilla de estructura crea la unidad, pero los medidores
 * se completaban a mano, unidad por unidad. Es el dato más tedioso del onboarding
 * y no tiene por qué viajar en la misma planilla: la estructura tiene un contrato
 * de encabezados exactos y agregarle columnas opcionales rompería las plantillas
 * y los archivos que ya existen.
 *
 * Reglas:
 *   - Clave natural: `rol_sii`. La unidad tiene que existir; este bloque no crea
 *     unidades ni sectores.
 *   - Cada servicio se carga como un **par completo** `cliente + medidor`. Si
 *     viene sólo uno de los dos, la fila falla con el motivo: no se completa a
 *     medias un dato que identifica el suministro.
 *   - El merge **preserva** los servicios que la fila no trae. Una planilla de
 *     sólo agua no borra la luz que ya estaba cargada.
 *   - Idempotente por `rol_sii`; `dryRun` no escribe.
 *
 * Authz: `mp:importar` crear (clave granular, sólo administrador). No usa la
 * raíz `mp` para no heredar el permiso de lectura del padrón.
 */
import type { Prisma, PrismaClient } from "@prisma/client"
import { z } from "zod"
import { serializarCsv, type FilaCsv } from "@/lib/importar/csv"
import {
  CAMPOS_MEDIDORES,
  leerMedidoresDeFila,
  type ServiciosUnidad,
} from "@/lib/importar/medidores-fila"
import {
  MENSAJE_FILA_EJEMPLO,
  columnaFilaEjemplo,
  type AccionFila,
  type ErrorFila,
  type ReporteEstructura,
  type ReporteFila,
  type ResumenEstructura,
} from "@/lib/importar/estructura"

/** Encabezados canónicos del bloque medidores: fuente única de la plantilla. */
export const ENCABEZADOS_MEDIDORES = ["rol_sii", ...CAMPOS_MEDIDORES] as const

export type EncabezadoMedidores = (typeof ENCABEZADOS_MEDIDORES)[number]

/** Filas de ejemplo (el importador las rechaza por el prefijo EJEMPLO-). */
export const FILAS_EJEMPLO_MEDIDORES: Record<EncabezadoMedidores, string>[] = [
  {
    rol_sii: "EJEMPLO-8842-1101",
    agua_cliente: "C-AG-1101",
    agua_medidor: "M-AG-1101",
    luz_cliente: "C-LZ-1101",
    luz_medidor: "M-LZ-1101",
    gas_cliente: "",
    gas_medidor: "",
  },
  {
    rol_sii: "EJEMPLO-8842-9101",
    agua_cliente: "C-AG-L01",
    agua_medidor: "M-AG-L01",
    luz_cliente: "",
    luz_medidor: "",
    gas_cliente: "",
    gas_medidor: "",
  },
]

const textoObligatorio = z.string({
  required_error: "es obligatorio.",
  invalid_type_error: "es obligatorio.",
})

const FilaMedidoresSchema = z.object({
  rol_sii: textoObligatorio,
})

export interface DatosFilaMedidores {
  unidadId: string
  rolSii: string
  /** Sólo los pares que trae la fila; el merge conserva el resto. */
  servicios: ServiciosUnidad
}

export interface UnidadDelInventario {
  id: string
  rolSii: string
  servicios: Record<string, unknown> | null
}

export interface ContextoFilaMedidores {
  resolverUnidad: (rolSii: string) => UnidadDelInventario | null
}

export interface FilaMedidoresValidada {
  linea: number
  datos: DatosFilaMedidores | null
  errores: ErrorFila[]
}

/** Valida cada fila: unidad existente, pares completos y al menos uno. */
export function validarFilasMedidores(
  filas: FilaCsv[],
  contexto: ContextoFilaMedidores,
): FilaMedidoresValidada[] {
  const rolesEnArchivo = new Set<string>()

  return filas.map((fila) => {
    const columnaEjemplo = columnaFilaEjemplo(fila.valores, ["rol_sii"])
    if (columnaEjemplo) {
      return {
        linea: fila.linea,
        datos: null,
        errores: [{ columna: columnaEjemplo, mensaje: MENSAJE_FILA_EJEMPLO }],
      }
    }

    const parsed = FilaMedidoresSchema.safeParse(fila.valores)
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
    const rolSii = v.rol_sii.trim()

    if (rolesEnArchivo.has(rolSii)) {
      errores.push({
        columna: "rol_sii",
        mensaje: "está repetido en el archivo; una fila por unidad.",
      })
    }
    rolesEnArchivo.add(rolSii)

    const unidad = contexto.resolverUnidad(rolSii)
    if (!unidad) {
      errores.push({
        columna: "rol_sii",
        mensaje: "no existe una unidad con ese rol SII en la comunidad; carga primero Estructura.",
      })
    }

    const medicion = leerMedidoresDeFila(fila.valores)
    if (medicion.servicios === null && medicion.errores.length === 0) {
      errores.push({
        columna: "rol_sii",
        mensaje: "la fila no trae ningún medidor: completa al menos un par cliente + medidor.",
      })
    }
    errores.push(...medicion.errores)

    if (!unidad || !medicion.servicios || errores.length > 0) {
      return { linea: fila.linea, datos: null, errores }
    }

    return {
      linea: fila.linea,
      datos: { unidadId: unidad.id, rolSii, servicios: medicion.servicios },
      errores: [],
    }
  })
}

/** JSON con claves ordenadas: compara dos `servicios` sin depender del orden. */
function estable(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map(estable).join(",")}]`
  if (typeof valor === "object" && valor !== null) {
    const objeto = valor as Record<string, unknown>
    return `{${Object.keys(objeto)
      .sort()
      .map((clave) => `${JSON.stringify(clave)}:${estable(objeto[clave])}`)
      .join(",")}}`
  }
  return JSON.stringify(valor)
}

function armarReporte(
  filas: { linea: number; accion: AccionFila; errores: string[]; conError: boolean }[],
): ReporteEstructura {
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

export interface EntradaImportarMedidores {
  prisma: PrismaClient
  /** Siempre del scope de la sesión, nunca del archivo. */
  comunidadId: string
  filas: FilaCsv[]
  dryRun: boolean
}

/**
 * importarMedidores — valida y escribe los servicios de cada unidad.
 *
 * `crear` = la unidad no tenía ningún servicio; `actualizar` = cambia algún par;
 * `sin-cambios` = el merge deja el JSON igual. La escritura conserva las claves
 * que la fila no trae.
 */
export async function importarMedidores({
  prisma,
  comunidadId,
  filas,
  dryRun,
}: EntradaImportarMedidores): Promise<ReporteEstructura> {
  const unidades = await prisma.unidad.findMany({
    where: { comunidadId },
    select: { id: true, rolSii: true, servicios: true },
  })
  const unidadPorRol = new Map<string, UnidadDelInventario>()
  for (const unidad of unidades) {
    const servicios =
      typeof unidad.servicios === "object" &&
      unidad.servicios !== null &&
      !Array.isArray(unidad.servicios)
        ? (unidad.servicios as Record<string, unknown>)
        : null
    unidadPorRol.set(unidad.rolSii.trim(), {
      id: unidad.id,
      rolSii: unidad.rolSii,
      servicios,
    })
  }

  const validadas = validarFilasMedidores(filas, {
    resolverUnidad: (rolSii) => unidadPorRol.get(rolSii) ?? null,
  })

  interface FilaProcesada {
    linea: number
    accion: AccionFila
    errores: string[]
    conError: boolean
    unidadId: string
    servicios: Record<string, unknown> | null
  }
  const procesadas: FilaProcesada[] = []

  for (const fila of validadas) {
    const errores = fila.errores.map((e) => `${e.columna}: ${e.mensaje} (línea ${fila.linea})`)
    let accion: AccionFila = "sin-cambios"
    let unidadId = ""
    let servicios: Record<string, unknown> | null = null

    if (fila.datos) {
      const unidad = unidadPorRol.get(fila.datos.rolSii)
      if (!unidad) {
        errores.push(`rol_sii: la unidad no existe (línea ${fila.linea})`)
      } else {
        unidadId = unidad.id
        const previo = unidad.servicios ?? {}
        const siguientes = { ...previo, ...fila.datos.servicios }
        servicios = siguientes
        if (Object.keys(previo).length === 0) accion = "crear"
        else accion = estable(previo) === estable(siguientes) ? "sin-cambios" : "actualizar"
        // Duplicados del mismo rol_sii: la siguiente fila se compara contra lo
        // que esta deja (aunque el duplicado se rechace en la validación).
        unidadPorRol.set(fila.datos.rolSii, { ...unidad, servicios: siguientes })
      }
    }

    procesadas.push({
      linea: fila.linea,
      accion,
      errores,
      conError: errores.length > 0,
      unidadId,
      servicios,
    })
  }

  if (!dryRun) {
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      for (const fila of procesadas) {
        if (fila.conError || !fila.servicios || fila.accion === "sin-cambios") continue
        await tx.unidad.update({
          where: { id: fila.unidadId },
          data: { servicios: fila.servicios as Prisma.InputJsonValue },
        })
      }
    })
  }

  return armarReporte(procesadas)
}

/** Plantilla descargable: encabezados + filas de ejemplo. */
export function construirPlantillaMedidores(): string {
  const ejemplos = FILAS_EJEMPLO_MEDIDORES.map((fila) =>
    ENCABEZADOS_MEDIDORES.map((h) => fila[h]),
  )
  return `\ufeff${serializarCsv([[...ENCABEZADOS_MEDIDORES], ...ejemplos])}\r\n`
}
