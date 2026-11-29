// @vitest-environment jsdom
/**
 * Menú lateral — el rol de la sesión se **normaliza** antes de decidir qué mostrar.
 *
 * Lo que viaja en la sesión es el valor crudo de `membresia.rol` (`lib/auth.ts`), y el
 * resto del sistema lo normaliza con `normalizaRol` (`lib/authz.ts`): `admin`,
 * `directiva`, `personal` son alias que `puede()` acepta. La barra comparaba el valor
 * **crudo** contra el rol canónico del menú, así que una cuenta con alias veía el
 * dashboard completo —el perfil se resuelve con `puede()`— y la barra **vacía**, sin
 * forma de volver al menú.
 *
 * Estos casos fijan la regla única: el menú de un alias es el mismo que el de su rol
 * canónico, y cuando no hay ningún rol que abra el menú la barra lo **dice** con el rol
 * recibido y el enlace a la cuenta, en vez de quedar en blanco.
 */
import * as React from "react"
import { cleanup, render, screen } from "@testing-library/react"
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
import { TooltipProvider } from "@workspace/ui/components/tooltip"

function montarSidebar(roles: string[]) {
  return render(
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar roles={roles} />
      </SidebarProvider>
    </TooltipProvider>
  )
}

/**
 * Los grupos que la barra pinta. Se leen los rótulos de grupo y no los enlaces: los
 * subitems viven dentro de un `Collapsible` que solo monta el grupo de la ruta activa,
 * así que en /dashboard el resto de los enlaces no está en el DOM y compararlos daría
 * "dos menús vacíos son iguales".
 */
function gruposDelMenu(): string[] {
  return Array.from(document.querySelectorAll('[data-sidebar="group-label"]'))
    .map((nodo) => (nodo.textContent ?? "").trim())
    .filter(Boolean)
}

// jsdom no implementa matchMedia y el SidebarProvider lo consulta para el modo móvil.
function stubMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (consulta: string) => ({
      matches: false,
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

beforeEach(() => {
  stubMatchMedia()
})

afterEach(() => {
  cleanup()
})

describe("el menú lateral normaliza el rol de la sesión", () => {
  it("una cuenta con el alias «admin» ve el mismo menú que «administrador»", () => {
    montarSidebar(["administrador"])
    const canonico = gruposDelMenu()
    cleanup()

    montarSidebar(["admin"])
    const alias = gruposDelMenu()

    expect(canonico.length).toBeGreaterThan(1)
    expect(alias).toEqual(canonico)
    expect(screen.queryByText("Sin menú")).toBeNull()
  })

  it("una cuenta con el alias «directiva» ve el mismo menú que «comite»", () => {
    montarSidebar(["comite"])
    const canonico = gruposDelMenu()
    cleanup()

    montarSidebar(["directiva"])
    const alias = gruposDelMenu()

    expect(canonico.length).toBeGreaterThan(0)
    expect(alias).toEqual(canonico)
  })

  it("sin ningún rol que abra el menú, la barra lo dice con el rol recibido y la cuenta", () => {
    montarSidebar(["encargado-de-nada"])

    expect(screen.getByText("Sin menú")).toBeTruthy()
    expect(screen.getByText("encargado-de-nada")).toBeTruthy()
    expect(screen.getByRole("link", { name: /Ver mi cuenta/i })).toHaveAttribute(
      "href",
      "/admin/mis-datos"
    )
  })

  it("sin roles, el aviso dice «ninguno» en vez de dejar la barra en blanco", () => {
    montarSidebar([])

    expect(screen.getByText("Sin menú")).toBeTruthy()
    expect(screen.getByText("ninguno")).toBeTruthy()
  })
})
