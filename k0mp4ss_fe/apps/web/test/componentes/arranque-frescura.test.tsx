// @vitest-environment jsdom
/**
 * Frescura de /admin/arranque.
 *
 * Next 16 reutiliza el RSC dinámico en back/forward aunque esté viejo
 * (`ppr-navigations.js`), así que la página se ve desactualizada al volver con
 * el botón atrás. El fix es un refresh acotado en `popstate` + un botón manual.
 * Estos casos fijan las dos piezas sin depender de un servidor.
 */
import React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { RefrescarArranqueAlVolver } from "@/components/refrescar-arranque-al-volver"
import { BotonActualizarArranque } from "@/components/boton-actualizar-arranque"

const { refreshFalso } = vi.hoisted(() => ({ refreshFalso: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshFalso }),
}))

beforeEach(() => {
  refreshFalso.mockReset()
  window.history.pushState({}, "", "/")
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("RefrescarArranqueAlVolver", () => {
  it("refresca al volver con el botón atrás estando en /admin/arranque", () => {
    vi.useFakeTimers()
    window.history.pushState({}, "", "/admin/arranque")
    render(<RefrescarArranqueAlVolver />)

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
      vi.advanceTimersByTime(0)
    })

    expect(refreshFalso).toHaveBeenCalledTimes(1)
  })

  it("no refresca si la vuelta cae en otra ruta", () => {
    vi.useFakeTimers()
    window.history.pushState({}, "", "/dashboard")
    render(<RefrescarArranqueAlVolver />)

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
      vi.advanceTimersByTime(0)
    })

    expect(refreshFalso).not.toHaveBeenCalled()
  })

  it("varios popstate seguidos dejan un solo refresh pendiente", () => {
    vi.useFakeTimers()
    window.history.pushState({}, "", "/admin/arranque")
    render(<RefrescarArranqueAlVolver />)

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"))
      window.dispatchEvent(new PopStateEvent("popstate"))
      vi.advanceTimersByTime(0)
    })

    expect(refreshFalso).toHaveBeenCalledTimes(1)
  })
})

describe("BotonActualizarArranque", () => {
  it("pide un refresh al hacer clic", () => {
    render(<BotonActualizarArranque />)

    fireEvent.click(screen.getByRole("button", { name: /actualizar/i }))

    expect(refreshFalso).toHaveBeenCalledTimes(1)
  })
})
