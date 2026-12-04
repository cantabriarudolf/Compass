"use client"

/**
 * RefrescarArranqueAlVolver — corrige el RSC viejo de `/admin/arranque` en las
 * navegaciones **back/forward**.
 *
 * Por qué existe: Next 16 reutiliza el RSC dinámico en back/forward «sin importar
 * cuán viejo sea» (`ppr-navigations.js`), así que volver con el botón atrás a
 * Arranque muestra los conteos de la visita anterior aunque la base ya tenga los
 * datos. `staleTimes.dynamic: 0` sólo aplica a las navegaciones hacia adelante.
 *
 * El componente vive en el layout raíz (persistente): si viviera dentro de la
 * página, se montaría después del `popstate` y perdería el evento. El listener
 * sólo actúa cuando la URL es de Arranque y pide un refresh después de un tick,
 * para que Next termine de restaurar la ruta antes de volver a medir.
 */
import { useEffect } from "react"
import { useRouter } from "next/navigation"

export function RefrescarArranqueAlVolver() {
  const router = useRouter()

  useEffect(() => {
    let pendiente: number | null = null

    const alVolver = () => {
      if (!window.location.pathname.startsWith("/admin/arranque")) return
      if (pendiente !== null) window.clearTimeout(pendiente)
      pendiente = window.setTimeout(() => {
        pendiente = null
        router.refresh()
      }, 0)
    }

    window.addEventListener("popstate", alVolver)
    return () => {
      window.removeEventListener("popstate", alVolver)
      if (pendiente !== null) window.clearTimeout(pendiente)
    }
  }, [router])

  return null
}
