"use client"

/**
 * BotonActualizarArranque — salida manual para volver a medir los pasos sin
 * recargar el navegador. Convive con `RefrescarArranqueAlVolver`: el automático
 * cubre el back/forward y este botón cubre cualquier otro caso (un cambio hecho
 * en otra pestaña, un import que terminó mientras mirabas, etc.).
 */
import * as React from "react"
import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@workspace/ui/components/button"
import { IconRefresh } from "@tabler/icons-react"

export function BotonActualizarArranque() {
  const router = useRouter()
  const [pendiente, startTransition] = useTransition()

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-1"
      disabled={pendiente}
      onClick={() => startTransition(() => router.refresh())}
    >
      <IconRefresh className={pendiente ? "size-4 animate-spin" : "size-4"} />
      {pendiente ? "Actualizando…" : "Actualizar"}
    </Button>
  )
}
