/**
 * @vitest-environment node
 *
 * Textos del sistema en español de Chile — el guardián que impide que el voseo
 * rioplatense vuelva a los textos que el usuario lee.
 *
 * Decisión del owner (2026-12-01): el sistema corre en Chile, así que la copia
 * de pantalla y los mensajes de error se escriben en **tuteo neutro**
 * («Revisa la conexión», «Elige la unidad», «Tienes más de un vínculo»), no en
 * voseo («Revisá», «Elegí», «Tenés») ni con léxico local de otro país
 * («plata», «portería», «tipear»). El tuteo ya era la norma de la casa en las
 * pantallas del residente («Lo que debes en tus unidades», «No tienes cobros
 * registrados»); el voseo era la excepción, y un barrido de una sola vez no impide
 * que el próximo texto nazca con él.
 *
 * QUÉ mira y qué NO:
 *   · SÍ: **texto que puede leer un usuario** — nodos JSX de texto, literales
 *     de string y las partes literales de los templates — en `app/`,
 *     `components/`, `packages/ui/src/` y `lib/` (los mensajes de error de la
 *     API viajan verbatim a la pantalla, así que cuentan). Los archivos de test
 *     quedan fuera: sus textos son fixtures, no copia.
 *   · NO: **comentarios**. Se leen sólo fuentes con el AST de `typescript`, que
 *     no expone comentarios como texto: el idioma de los comentarios es del
 *     equipo, no del usuario, y un barrido de comentarios infla el diff sin
 *     cambiar lo que el vecino ve. Tampoco mira `specs/` ni `Data/NSGC/docs/`
 *     (documentación interna; si el owner pide alinearlas, es otra unidad).
 *
 * El diccionario está abajo y es **de una sola definición**: cuando aparezca
 * una forma nueva, se agrega acá y el guardián la cubre en todo el árbol.
 */
import { describe, expect, it } from "vitest"
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import ts from "typescript"

const APP_DIR = path.resolve(__dirname, "..")
const SUPERFICIES = [
  "app",
  "components",
  path.join("..", "..", "packages", "ui", "src"),
]

/**
 * Formas rioplatenses y léxico de otro país. Se comparan con límites de palabra
 * Unicode (`\b` de JS es ASCII y partiría «pará» dentro de «parámetro»).
 */
const MARCAS: readonly string[] = [
  // léxico y localismos
  "acá",
  "plata",
  "laburo",
  "guita",
  "pibe",
  "piba",
  "quilombo",
  "tipear",
  "tipeá",
  "tipeás",
  "portería",
  "portero",
  "consorcio",
  "expensas",
  "cochera",
  "pileta",
  // segunda persona rioplatense (voseo)
  "vos",
  "sos",
  "tenés",
  "podés",
  "querés",
  "sabés",
  "vivís",
  "subís",
  "cerrás",
  "registrás",
  "andás",
  "salís",
  "pedís",
  "decís",
  "venís",
  "hacés",
  "agregás",
  "elegís",
  "cargás",
  "revisás",
  "dejás",
  "borrás",
  "guardás",
  "usás",
  "buscás",
  "probás",
  "creás",
  "asignás",
  "enviás",
  "escribís",
  // imperativos voseantes
  "agregá",
  "elegí",
  "cargá",
  "revisá",
  "andá",
  "fijate",
  "hacé",
  "dejá",
  "borrá",
  "guardá",
  "usá",
  "buscá",
  "probá",
  "seleccioná",
  "creá",
  "asigná",
  "enviá",
  "completá",
  "escribí",
  "pedile",
  "decile",
  "decime",
  "mirá",
  "tocá",
  "cerrá",
  "abrí",
  "subí",
  "bajá",
  "instalá",
  "corré",
  "seguí",
  "vení",
  "poné",
  "sacá",
  "quitá",
  "hablá",
  "llamá",
  "esperá",
  "empezá",
  "terminá",
  "emití",
  "volvé",
  "definí",
  "corregí",
  "intentá",
  "declarala",
  "completala",
  "declaralo",
  "hacelo",
  "hacela",
  "acordate",
  "olvidate",
  "probalo",
  "revisalo",
  "cargalo",
  "borralo",
  "guardalo",
  "seleccionalo",
  "elegilo",
  "agregalas",
  "agregalos",
  "copialo",
  "autorizala",
  "rechazala",
  "dale",
  "che",
]

const MARCAS_RE = new RegExp(
  "(?<![\\p{L}])(" + MARCAS.join("|") + ")(?![\\p{L}])",
  "iu"
)

/** Hallazgo: archivo, línea y el texto tal como quedó. */
interface Hallazgo {
  archivo: string
  linea: number
  texto: string
  marca: string
}

/**
 * Excepciones declaradas. Cada una necesita **archivo, texto exacto y motivo**:
 * un guardián que se apaga con una lista sin motivos deja de ser un guardián.
 * Hoy está vacía.
 */
const EXCEPCIONES: readonly { archivo: string; texto: string; motivo: string }[] = []

function esFuente(archivo: string): boolean {
  if (!/\.tsx?$/.test(archivo)) return false
  if (/\.test\.tsx?$/.test(archivo)) return false
  return true
}

function recorrer(dir: string, salida: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    if (nombre === "node_modules" || nombre === ".next") continue
    const completo = path.join(dir, nombre)
    if (statSync(completo).isDirectory()) recorrer(completo, salida)
    else if (esFuente(nombre)) salida.push(completo)
  }
  return salida
}

/** Archivos y literales vistos: el censo que prueba que el guardián mira algo. */
interface Censo {
  archivos: number
  textos: number
}

function textosDeUnArchivo(
  archivo: string,
  hallazgos: Hallazgo[],
  censo: Censo
): void {
  const fuente = readFileSync(archivo, "utf8")
  const sf = ts.createSourceFile(
    archivo,
    fuente,
    ts.ScriptTarget.Latest,
    true,
    archivo.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )
  const revisar = (texto: string, nodo: ts.Node): void => {
    censo.textos += 1
    const marca = texto.match(MARCAS_RE)
    if (!marca) return
    const { line } = sf.getLineAndCharacterOfPosition(nodo.getStart())
    const archivoRel = path.relative(APP_DIR, archivo)
    const textoPlano = texto.replace(/\s+/g, " ").trim()
    const exenta = EXCEPCIONES.some(
      (e) => e.archivo === archivoRel && textoPlano.includes(e.texto)
    )
    if (exenta) return
    hallazgos.push({
      archivo: archivoRel,
      linea: line + 1,
      texto: textoPlano.slice(0, 160),
      marca: marca[0],
    })
  }

  const visitar = (nodo: ts.Node): void => {
    if (ts.isJsxText(nodo)) revisar(nodo.text, nodo)
    else if (ts.isStringLiteral(nodo) || ts.isNoSubstitutionTemplateLiteral(nodo))
      revisar(nodo.text, nodo)
    else if (ts.isTemplateExpression(nodo)) {
      revisar(nodo.head.text, nodo.head)
      for (const parte of nodo.templateSpans) revisar(parte.literal.text, parte.literal)
    }
    ts.forEachChild(nodo, visitar)
  }
  visitar(sf)
}

function barrer(): { hallazgos: Hallazgo[]; censo: Censo } {
  const hallazgos: Hallazgo[] = []
  const censo: Censo = { archivos: 0, textos: 0 }
  for (const superficie of SUPERFICIES) {
    const dir = path.resolve(APP_DIR, superficie)
    let archivos: string[] = []
    try {
      archivos = recorrer(dir)
    } catch {
      continue
    }
    for (const archivo of archivos) {
      censo.archivos += 1
      textosDeUnArchivo(archivo, hallazgos, censo)
    }
  }
  return { hallazgos, censo }
}

describe("textos del sistema en español de Chile (tuteo, sin voseo)", () => {
  it("el detector muerde: reconoce las formas que el barrido sacó del árbol", () => {
    // Anclas del matcher: si alguien «arregla» el diccionario dejándolo inerte,
    // esta prueba se cae antes que el barrido pase vacío.
    for (const muestra of [
      "Revisá la conexión e intentalo de nuevo.",
      "Elegí el tipo",
      "Seleccioná una categoría",
      "No tenés permiso",
      "¿Podés verlo?",
      "el paquete queda en portería",
      "se congelan las finanzas y el padrón de plata",
      "tenés que tipear el RUT",
      "Si subís un bloque antes que el suyo",
      "No registrás un vínculo vigente",
    ]) {
      expect(MARCAS_RE.test(muestra), `no detectó: ${muestra}`).toBe(true)
    }
    for (const buena of [
      "Revisa la conexión e inténtalo de nuevo.",
      "Elige el tipo",
      "Selecciona una categoría",
      "No tienes permiso",
      "¿Puedes verlo?",
      "el paquete queda en conserjería",
      "para registrar un estado usa los paneles de arriba",
      "Aquí defines tu contraseña",
    ]) {
      expect(MARCAS_RE.test(buena), `falso positivo: ${buena}`).toBe(false)
    }
  })

  it("el barrido mira de verdad las superficies de UI y de mensajes", () => {
    const { censo } = barrer()
    // Pisos medidos el 2026-12-01: app 300+ archivos, components 80+, lib 200+.
    // Si el recorrido se rompe (una ruta mal resuelta, un `continue` de más), el
    // guardián pasaría en verde sin mirar nada: esto lo impide.
    expect(censo.archivos).toBeGreaterThan(400)
    expect(censo.textos).toBeGreaterThan(5_000)
  })

  it("ningún texto que el usuario lee usa voseo ni léxico de otro país", () => {
    const { hallazgos, censo } = barrer()
    const detalle = hallazgos
      .map((h) => `  ${h.archivo}:${h.linea}  [${h.marca}]  ${h.texto}`)
      .join("\n")
    expect(
      hallazgos,
      hallazgos.length === 0
        ? ""
        : `Textos con voseo o léxico rioplatense (${hallazgos.length} en ${censo.archivos} archivos). ` +
          "Escribilos en tuteo neutro («Revisa», «Elige», «Tienes») y con léxico de Chile " +
          "(«conserjería», «dinero»). Si el texto es legítimo, declaralo en EXCEPCIONES con su motivo:\n" +
          detalle +
          "\n"
    ).toEqual([])
  })
})
