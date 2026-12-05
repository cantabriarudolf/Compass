/**
 * medidores-fila — las seis columnas opcionales de medidores (agua, luz y gas)
 * que pueden viajar en la planilla de estructura o en el bloque Medidores.
 *
 * Una sola definición de las columnas, los pares cliente+medidor y el mensaje
 * de error. La usan los dos importadores: si la regla cambia, cambia en un solo
 * lugar.
 *
 * `servicios: null` significa «la fila no trae medidores» (todas las celdas
 * vacías). Para el bloque Medidores eso es un error —la fila no sirve—; para
 * Estructura es legítimo: una unidad sin medidores o una planilla vieja de 9
 * columnas no toca los servicios que ya estén cargados.
 */
import type { ErrorFila } from "@/lib/importar/estructura"

export const CAMPOS_MEDIDORES = [
  "agua_cliente",
  "agua_medidor",
  "luz_cliente",
  "luz_medidor",
  "gas_cliente",
  "gas_medidor",
] as const

export type CampoMedidor = (typeof CAMPOS_MEDIDORES)[number]

export type ServicioMedidor = { cliente: string; medidor: string }
export type ServiciosUnidad = {
  agua?: ServicioMedidor
  luz?: ServicioMedidor
  gas?: ServicioMedidor
}

const PARES = [
  { clave: "agua", cliente: "agua_cliente", medidor: "agua_medidor" },
  { clave: "luz", cliente: "luz_cliente", medidor: "luz_medidor" },
  { clave: "gas", cliente: "gas_cliente", medidor: "gas_medidor" },
] as const

const MAXIMO_TEXTO = 120

export interface MedicionDeFila {
  /** `null` = no hay ninguna celda de medidor con valor. */
  servicios: ServiciosUnidad | null
  errores: ErrorFila[]
}

/** Lee y valida las seis columnas opcionales desde los valores de una fila. */
export function leerMedidoresDeFila(valores: Record<string, string>): MedicionDeFila {
  const errores: ErrorFila[] = []
  const servicios: ServiciosUnidad = {}
  let hayValor = false
  let completos = 0

  for (const par of PARES) {
    const cliente = (valores[par.cliente] ?? "").trim()
    const medidor = (valores[par.medidor] ?? "").trim()
    if (cliente !== "" || medidor !== "") hayValor = true
    if (cliente === "" && medidor === "") continue
    if (cliente === "" || medidor === "") {
      errores.push({
        columna: cliente === "" ? par.cliente : par.medidor,
        mensaje: "el cliente y el medidor van juntos: completa los dos o deja el par vacío.",
      })
      continue
    }
    if (cliente.length > MAXIMO_TEXTO || medidor.length > MAXIMO_TEXTO) {
      errores.push({
        columna: cliente.length > MAXIMO_TEXTO ? par.cliente : par.medidor,
        mensaje: `no puede superar los ${MAXIMO_TEXTO} caracteres.`,
      })
      continue
    }
    servicios[par.clave] = { cliente, medidor }
    completos++
  }

  if (!hayValor) return { servicios: null, errores: [] }
  if (errores.length > 0) return { servicios: null, errores }
  if (completos === 0) {
    return {
      servicios: null,
      errores: [
        {
          columna: "agua_cliente",
          mensaje: "completa al menos un par cliente + medidor.",
        },
      ],
    }
  }
  return { servicios, errores: [] }
}
