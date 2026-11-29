// @vitest-environment jsdom
/**
 * Menú lateral — navegación usable.
 *
 * Tres trampas que se veían en pantalla (capturas en `odd/capturas/menu-2026-11-29/`):
 *
 *  1. Los grupos arrancaban **plegados** y el nombre del grupo no navega: para ver
 *     qué hay había que abrir seis acordeones a mano. Ahora arrancan abiertos.
 *  2. En el teléfono el panel se abría **sin botón de cerrar** (el `SheetContent`
 *     ocultaba su propio cierre y bajo 640px el `SidebarRail` tampoco se ve).
 *  3. Contraída, la barra entraba en modo **icono** y al tocar un grupo no se pintaba
 *     nada (los subitems existen y llevan `group-data-[collapsible=icon]:hidden`).
 *     Ahora la barra se esconde entera (`offcanvas`) y el disparador la trae de vuelta.
 */
import * as React from "react"
import { cleanup, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }))
vi.mock("@/lib/api/use-configuracion", () => ({
  useComunidadActual: () => ({
    nombre: "Comunidad Test",
    logoUrl: undefined,
    isLoading: false,
    error: null,
  }),
}))

import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider } from "@workspace/ui/components/sidebar"
import { SidebarToggle } from "@/components/sidebar-toggle"
import { TooltipProvider } from "@workspace/ui/components/tooltip"

/**
 * jsdom no implementa matchMedia y su `innerWidth` es 1024, así que hay que fijar las
 * dos cosas: `useIsMobile` se suscribe al media query pero **lee** `window.innerWidth`.
 */
function stubMatchMedia(esMovil: boolean) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: esMovil ? 390 : 1280,
  })
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (consulta: string) => ({
      matches: esMovil && consulta.includes("max-width"),
      media: consulta,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  })
}

function montar() {
  return render(
    <TooltipProvider>
      <SidebarProvider>
        <SidebarToggle />
        <AppSidebar roles={["administrador"]} />
      </SidebarProvider>
    </TooltipProvider>
  )
}

afterEach(() => {
  cleanup()
})

describe("el menú lateral se puede recorrer sin abrir acordeones", () => {
  beforeEach(() => {
    stubMatchMedia(false)
  })

  it("los grupos arrancan abiertos: un ítem de un grupo que no es la ruta activa ya se ve", async () => {
    montar()

    // «Finanzas» no es la ruta activa (/dashboard) y aun así su primera entrada está
    // en el documento sin tocar nada.
    expect(await screen.findByRole("link", { name: /Gastos Comunes/i })).toBeTruthy()
  })

  it("la barra ya no entra en modo icono: contraída queda fuera del lienzo", async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole("button", { name: /Contraer menú lateral/i }))

    await waitFor(() => {
      expect(document.querySelector('[data-collapsible="icon"]')).toBeNull()
    })
    expect(document.querySelector('[data-collapsible="offcanvas"]')).not.toBeNull()
  })
})

describe("el panel del teléfono se puede cerrar", () => {
  beforeEach(() => {
    stubMatchMedia(true)
    // Radix mide el contenido del panel con ResizeObserver, que jsdom no trae.
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    })
  })

  it("abre con un botón de cerrar visible", async () => {
    const usuario = userEvent.setup()
    montar()

    await usuario.click(screen.getByRole("button", { name: /menú lateral/i }))

    const dialogo = await screen.findByRole("dialog")
    expect(dialogo).toBeTruthy()
    expect(
      within(dialogo).getByRole("button", { name: /close|cerrar/i })
    ).toBeTruthy()
    // El botón tiene que estar VISIBLE: la regresión era la clase que oculta todo
    // hijo `button` del panel. `getByRole` no aplica CSS, así que se fija la clase.
    expect(dialogo.className).not.toMatch(/\[&>button\]:hidden/)
  })
})
