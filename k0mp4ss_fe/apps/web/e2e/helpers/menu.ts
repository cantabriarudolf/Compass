// Helper compartido del menú lateral para specs E2E.
//
// Los grupos del sidebar son acordeones: el botón del grupo sólo pliega y despliega,
// no navega. Desde `components/app-sidebar.tsx` arrancan ABIERTOS
// (`<Collapsible defaultOpen>`), así que un clic incondicional sobre el botón —lo que
// hacían los specs de roles para «expandir»— ahora los PLIEGA y saca sus subitems del
// DOM. Ese clic ciego es lo que rompió los casos de roles en la lane.
import { expect, type Page } from "@playwright/test"

/**
 * Abre el grupo del menú lateral si no está abierto; si ya lo está, no lo toca.
 *
 * Mira el estado real que Radix expone en el disparador (`aria-expanded`) y sólo hace
 * clic cuando está cerrado; después espera esa misma condición. Nada de
 * `waitForTimeout`: la espera es el estado, no el reloj.
 */
export async function asegurarGrupoAbierto(
  page: Page,
  grupo: string
): Promise<void> {
  const disparador = page.getByRole("button", { name: grupo, exact: true })

  // `aria-expanded` viaja en el HTML del servidor (`defaultOpen`), así que existe
  // desde el primer render. Si el grupo deja de ser un Collapsible, esto falla
  // ruidosamente en vez de clickear a ciegas y plegarlo.
  await expect(
    disparador,
    `el botón del grupo «${grupo}» debe exponer su estado con aria-expanded`
  ).toHaveAttribute("aria-expanded", /^(true|false)$/, { timeout: 15_000 })

  if ((await disparador.getAttribute("aria-expanded")) === "true") return

  await disparador.click()
  await expect(
    disparador,
    `el grupo «${grupo}» debe quedar abierto`
  ).toHaveAttribute("aria-expanded", "true", { timeout: 10_000 })
}
