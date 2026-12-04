"use client"

/**
 * useEstadoCarga — conteos por bloque de la carga inicial (`/api/importar/estado`).
 *
 * La pantalla de Carga inicial no tiene estado persistente: la importación se
 * ejecuta en esa pestaña y, al cambiar de menú, las tarjetas volvían en blanco.
 * Este hook lee la base (sólo conteos) y el bloque muestra «En la base: N», así
 * el administrador sabe qué ya cargó aunque haya recargado la página.
 */
import useSWR from "swr"

export interface EstadoCarga {
  bloques: Record<string, number>
  cerrada?: boolean
  cerradaEn?: string | null
}

async function fetcher(url: string): Promise<EstadoCarga> {
  const respuesta = await fetch(url)
  if (!respuesta.ok) {
    throw new Error(`No se pudo leer el estado de la carga (HTTP ${respuesta.status}).`)
  }
  return (await respuesta.json()) as EstadoCarga
}

export function useEstadoCarga() {
  const { data, isLoading, mutate } = useSWR<EstadoCarga>(
    "/api/importar/estado",
    fetcher,
    { revalidateOnFocus: true },
  )

  return {
    estado: data?.bloques ?? null,
    cerrada: data?.cerrada ?? false,
    cerradaEn: data?.cerradaEn ?? null,
    isLoading,
    refrescar: mutate,
  }
}
