#!/usr/bin/env -S npx vite-node
/**
 * generar-set2-carga — escribe las nueve planillas del Set 2 de carga.
 *
 * Los archivos destino son los que se suben a `/admin/carga-inicial` en este
 * orden: estructura, personas, vínculos, egresos, ingresos, saldos de apertura y
 * pagos históricos. El contenido no se escribe a mano: sale de
 * `set2-escenario.ts`, la misma fuente que usa el seed de complementos, así que
 * los siete archivos no pueden quedar incoherentes entre sí.
 *
 * Uso (desde k0mp4ss_fe/apps/web):
 *   npm run set2:csv                 # escribe en apps/web/data/set2-carga/
 *   npm run set2:csv -- --salida=/ruta/alternativa
 *
 * No toca la base ni requiere conexión: sólo valida el escenario y escribe.
 */
/* global process, console */
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import {
  csvsDelEscenario,
  resumenDelEscenario,
  verificarEscenario,
  type ArchivoCarga,
} from "./set2-escenario"

const ORDEN: ArchivoCarga[] = [
  "01-estructura.csv",
  "02-personas.csv",
  "03-personal.csv",
  "04-vinculos.csv",
  "05-egresos.csv",
  "06-ingresos.csv",
  "07-saldos.csv",
  "08-pagos-historicos.csv",
  "09-medidores.csv",
]

/** Raíz del repo: `apps/web/scripts` → cuatro niveles arriba. */
const RAIZ_REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..")

function rutaSalida(): string {
  const desdeFlag = process.argv
    .find((argumento) => argumento.startsWith("--salida="))
    ?.substring("--salida=".length)
    .trim()
  // `odd/` está fuera del repositorio (gitignore): las planillas que se suben a
  // la pantalla viven en `data/`, versionadas, para que el dueño las reciba en
  // un clone y el guardián del test las pueda leer en CI.
  return desdeFlag ? resolve(desdeFlag) : resolve(RAIZ_REPO, "k0mp4ss_fe/apps/web/data/set2-carga")
}

function main(): void {
  verificarEscenario()
  const salida = rutaSalida()
  mkdirSync(salida, { recursive: true })

  const csvs = csvsDelEscenario()
  for (const archivo of ORDEN) {
    writeFileSync(resolve(salida, archivo), csvs[archivo], "utf8")
  }

  // Copia de trabajo junto a la guía operativa local (`odd/` no se versiona).
  // Si la carpeta no existe (por ejemplo en CI), no se crea.
  const copiaLocal = resolve(RAIZ_REPO, "odd/pruebas-manuales")
  let copiaEscrita = false
  if (existsSync(copiaLocal)) {
    for (const archivo of ORDEN) {
      writeFileSync(resolve(copiaLocal, archivo), csvs[archivo], "utf8")
    }
    copiaEscrita = true
  }

  const resumen = resumenDelEscenario()
  console.log(`[set2-carga] ${ORDEN.length} planillas escritas en ${salida}`)
  if (copiaEscrita) {
    console.log(`[set2-carga] copia de trabajo actualizada en ${resolve(RAIZ_REPO, "odd/pruebas-manuales")}`)
  }
  console.table(resumen)
  console.log(
    "[set2-carga] siguiente paso: 01 (ya trae medidores) → 02 → 03 → 04 → 05 → 06 → 07 → 08; el 09 es opcional para actualizar medidores. Después correr `npm run set2:complementos`.",
  )
}

main()
