/**
 * lib/importar/cierre.ts — el cierre de la carga inicial.
 *
 * Cuando el administrador termina de cargar los bloques masivos, cierra la carga.
 * Desde ese momento los importadores responden 409 y la pantalla queda en modo
 * lectura (con «Reabrir» y «Limpiar»). El cierre es un estado de la comunidad en
 * la base, no del navegador: sobrevive a un cambio de equipo o de pestaña.
 *
 * No confundir con el arranque: el arranque mide doce pasos y nunca se persiste;
 * esto es la decisión explícita de terminar la carga inicial.
 */
import type { PrismaClient } from "@prisma/client"
import { jsonError } from "@/lib/api/with-comunidad-scope"

export const MENSAJE_CARGA_CERRADA =
  "La carga inicial está cerrada. Reábrela para volver a importar."

export interface EstadoCierre {
  cerrada: boolean
  /** Día del cierre (AAAA-MM-DD) o null si está abierta. */
  cerradaEn: string | null
}

export async function leerCierre(
  prisma: PrismaClient,
  comunidadId: string,
): Promise<EstadoCierre> {
  const comunidad = await prisma.comunidad.findUnique({
    where: { id: comunidadId },
    select: { cargaInicialCompletada: true, cargaInicialCompletadaEn: true },
  })
  return {
    cerrada: comunidad?.cargaInicialCompletada ?? false,
    cerradaEn: comunidad?.cargaInicialCompletadaEn?.toISOString().slice(0, 10) ?? null,
  }
}

/** Devuelve la respuesta 409 si la carga está cerrada; null si se puede importar. */
export async function rechazarSiCargaCerrada(
  prisma: PrismaClient,
  comunidadId: string,
): Promise<Response | null> {
  const { cerrada } = await leerCierre(prisma, comunidadId)
  return cerrada ? jsonError(409, MENSAJE_CARGA_CERRADA) : null
}
