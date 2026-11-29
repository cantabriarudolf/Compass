/**
 * @vitest-environment node
 *
 * Borrados con guarda · T5 — el guardián que impide que una baja nazca sin
 * diálogo.
 *
 * `odd/tasks/borrados-con-guarda.md` (L5) decidió exigir la guarda en el punto
 * donde se monta el botón destructivo, a través de una sola pieza
 * (`components/eliminar-con-confirmacion.tsx`). Las pantallas se migraron una
 * por una (T2–T5), pero nada impedía que la próxima naciera con un `remove()`
 * directo. Esto lo impide: recorre `app/` y `components/` —las superficies de
 * UI—, encuentra cada sitio que **de verdad elimina** y exige que su archivo
 * monte la guarda única.
 *
 * Y la exige **por sitio**, no por archivo (U1 de `odd/tasks/borrados-residuos.md`,
 * S2). Medido el 2026-11-27, el egreso y el ingreso de `gastos-comunes` borraban
 * con un click y pasaban este guardián porque el archivo ya montaba la pieza
 * —una vez, para el fondo—: el contrato miraba el árbol de archivos y no el
 * punto donde el usuario borra. Un archivo con dos bajas y una sola guarda
 * tiene que fallar.
 *
 * U4 (`borrados-residuos`, hallazgo no bloqueante de la revisión
 * `review-8b509f95c36292e1`): el detector ya no es un parser a mano. La versión
 * anterior contaba llaves con estado de cadenas y adivinaba el cuerpo de una
 * arrow con heurísticas de punto y coma y línea en blanco; un `;` en una
 * anotación de tipo, un template anidado o una regex con una llave podían
 * correrle el límite y **marcar como guardada una llamada que no lo está** —el
 * defecto que este guardián existe para impedir—. Ahora recorre el AST real de
 * `typescript` (el mismo molde de `test/api/permisos-por-objeto-mensajes.test.ts`):
 * los límites de una región son posiciones del árbol, no cuentas de caracteres.
 *
 * Qué cuenta como baja (el universo, con evidencia, no por intuición):
 *   · una `CallExpression` cuyo callee es un identificador de baja
 *     (`remove*`, `eliminar*`, `borrar*`), que es como los hooks de `lib/api/`
 *     exponen la baja. El nombre se toma tal como está escrito: los hooks se
 *     consumen tanto por alias (`remove: eliminarElementoApi`) como por el
 *     nombre directo (`remove`), y el guardián no puede adivinar cuál es cuál
 *     por el alias sin repetir el análisis del hook;
 *   · una `CallExpression` cuyo callee es un acceso `.remove(...)` (una
 *     colección también borra así);
 *   · un `fetch(url, { method: "DELETE", … })`: el objeto literal es el segundo
 *     argumento y la propiedad `method` vale el literal `"DELETE"`.
 * Quedan fuera `removeEventListener`, `removeItem` y `removeChild`: liberan un
 * recurso del navegador, no un registro. También queda fuera el `.remove()` de
 * un nodo que el mismo archivo declaró con `document.createElement` (la
 * descarga del certificado saca su `<a>` del DOM): el nombre no lo delata
 * —`enlace.remove()` parece la baja de una colección—, así que lo delata la
 * declaración del receptor, resuelta por AST y no por texto.
 *
 * Qué cuenta como guardado (tres formas, las tres por AST):
 *   1. el sitio cae dentro del inicializador de un atributo JSX
 *      `onEliminar={ … }`, sin importar la forma de la expresión;
 *   2. el sitio cae dentro del cuerpo de una función —`function`, arrow o
 *      expresión de función— cuyo identificador se **referencia** dentro de un
 *      `onEliminar={ … }` (el salto del diálogo al handler de la pantalla);
 *   3. transitivamente por otro atributo JSX `prop={identificador}`
 *      (`onBorrar={handleBorrar}` de `admin/maestros`: la fila monta la guarda
 *      y el padre tiene el handler). La cadena se sigue hasta agotarse.
 *
 * Estilos sintácticos que el detector **sí** cubre (los tres primeros son los
 * que el parser a mano perdía; los fija el describe «el detector» de abajo):
 *   · anotaciones de tipo con `;` y con `{ }` en la firma del handler
 *     (`(fila: { id: string; folio: number }) => …`,
 *     `: Promise<{ ok: boolean }> => …`, y la misma forma en una `function`);
 *   · template literals anidados y `${ … }` con llaves adentro;
 *   · regex con llaves (`/\{/`), cadenas con `}` y comentarios que citan
 *     `remove()` (el AST no ve comentarios);
 *   · handlers multilínea, `onEliminar={handle}` sin paréntesis, y funciones
 *     declaradas antes o después del JSX;
 *   · bajas dentro de un `try`, un `if`, un `await` o un `.then`;
 *   · `fetch` con el objeto de opciones literal.
 *
 * Estilos que **no** reconoce (huecos declarados: acá puede fallar sin que el
 * test se ponga rojo, y por eso el universo también está enumerado abajo en
 * `SITIOS_DE_BAJA_HOY`):
 *   · una baja por método con nombre de baja (`api.eliminarFila(x)`): sólo
 *     cuenta el identificador suelto o el acceso `.remove(...)`;
 *   · una baja bajo un alias (`const b = remove; b(id)`), un `bind` o un
 *     `useCallback` que envuelva el handler sin declararlo con su nombre;
 *   · un handler pasado a una prop con un arrow inline
 *     (`prop={x => handle(x)}`): la cadena 3 sólo sigue `prop={identificador}`;
 *   · un handler que vive en otro archivo, un método de objeto o de clase, o
 *     una asignación tardía (`h = () => …`);
 *   · `new Request(…, { method: "DELETE" })`, un `fetch` con alias y un
 *     `method` calculado o con plantilla;
 *   · el `.remove()` de un nodo que no se declaró como
 *     `const X = document.createElement(…)` en el mismo archivo;
 *   · el salto por nombre de prop/handler no distingue ámbitos: si dos
 *     componentes del archivo usan el mismo nombre, el guardián los une (puede
 *     guardar de más, nunca de menos por esta vía);
 *   · un archivo que no parsea: el AST devuelve un árbol parcial. Por eso hay
 *     un caso que exige cero diagnósticos de parseo en el universo.
 *
 * Las excepciones viven en una lista propia y llevan motivo. No son «archivos
 * que borran sin guarda»: son sitios detectados que **no son bajas de una
 * pantalla**. Hoy son:
 *   · `mis-datos`: el DELETE registra una solicitud ARCO a 30 días; no hay job
 *     que procese la marca y el endpoint no borra (medición T1, L4).
 *   · `reporteria`: el único borrado de la pantalla limpia los informes del
 *     QA-Lab (`id` con prefijo `test-`, sin distribuir). Es limpieza de
 *     artefactos de prueba, no el registro de un usuario: el informe real
 *     distribuido no se ofrece para borrar y nada del dominio lo pide.
 *   · los dos handlers de documento: borran el archivo subido del almacén
 *     cuando la subida falla o se reemplaza. Es limpieza de disco en el
 *     servidor, sin pantalla ni registro de dominio que perder.
 *
 * Medido y **fuera del detector** (no son bajas y no hace falta declararlos):
 * `app/admin/gestion/presupuestos/_componentes/presupuestos.tsx:881`
 * (`quitarFila` filtra el estado local del formulario) y
 * `app/comunidad/portal/page.tsx:558` (saca una imagen del formulario local):
 * los dos usan `filter`, no una llamada de borrado. `admin/mis-datos:211`
 * tampoco borra, aunque su `fetch` DELETE sí entra y por eso está declarado.
 *
 * Si el guardián falla, la salida no es citar la guarda en un comentario:
 *   · montar `EliminarConConfirmacion` donde se ofrece el botón —la fila, no
 *     sólo el archivo— y pasarle el handler por `onEliminar`, o
 *   · si el sitio detectado no es una baja, declararlo acá con su motivo.
 */
import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

// ─────────────────────────────────────────────────────────────────────────────
// 1 · El barrido: las superficies de UI y lo que cuenta como baja
// ─────────────────────────────────────────────────────────────────────────────

/** `apps/web` — este archivo vive en `test/`. */
const APP_DIR = path.resolve(__dirname, "..")

/** Sólo UI: una ruta de `app/api/` es un endpoint, no un punto de montaje. */
const RAIZES = [path.join(APP_DIR, "app"), path.join(APP_DIR, "components")]

const EXTENSIONES = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/
const ES_PRUEBA = /\.(?:test|spec)\.[^./\\]+$/
const CARPETAS_IGNORADAS = new Set(["node_modules", ".next", "coverage", "dist"])

/** La guarda única. Sin esta importación no hay diálogo. */
const LA_GUARDA = "@/components/eliminar-con-confirmacion"
/** El diálogo crudo: sólo lo monta la pieza, ninguna pantalla. */
const EL_DIALOGO_CRUDO = "@/components/confirmar-eliminacion"
/** La pieza que envuelve el diálogo: el único archivo que puede importarlo. */
const LA_PIEZA = "components/eliminar-con-confirmacion.tsx"

/** El atributo que monta la guarda. Es la raíz de la resolución. */
const ATRIBUTO_DE_GUARDA = "onEliminar"

/** Identificador de una función de borrado: `remove*`, `eliminar*`, `borrar*`. */
const NOMBRE_DE_BAJA = /^(?:remove|eliminar|borrar)[A-Za-z0-9_]*$/

/** Liberan un recurso del navegador, no un registro de la base. */
const NO_ES_BAJA = new Set(["removeEventListener", "removeItem", "removeChild"])

/** Cómo se anota en el censo el borrado por HTTP directo, sin pasar por un hook. */
const CAMBIOS_DE_METODO = '"DELETE"'

/**
 * Una zona del fuente donde la baja pasa por la guarda, como `[inicio, fin)`.
 * Son dos clases: el inicializador de `onEliminar={ … }` y el cuerpo de una
 * función que ese inicializador referencia.
 */
interface TramoDeGuarda {
  readonly inicio: number
  readonly fin: number
}

interface SitioDeBaja {
  /** Nombre de la función de borrado llamada, en el orden del archivo. */
  readonly llamadas: readonly string[]
  /** Línea de cada llamada (1-indexed), para que el fallo se pueda abrir. */
  readonly lineas: readonly number[]
  /** `true` si el sitio cae dentro de una guarda (región o handler pasado). */
  readonly guardados: readonly boolean[]
}

/**
 * El árbol de un archivo. `.tsx`/`.jsx` se parsean como TSX (si no, el JSX es
 * un error de sintaxis y el guardián miraría un árbol vacío); el resto, como TS.
 */
function analizar(fuente: string, archivo: string): ts.SourceFile {
  const scriptKind = /\.[jt]sx$/.test(archivo) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  return ts.createSourceFile(archivo, fuente, ts.ScriptTarget.Latest, true, scriptKind)
}

function tramoDe(nodo: ts.Node, sf: ts.SourceFile): TramoDeGuarda {
  return { inicio: nodo.getStart(sf), fin: nodo.getEnd() }
}

/**
 * Los diagnósticos de sintaxis del parser. El `SourceFile` del compilador los
 * trae en `parseDiagnostics`, pero ese campo no está en el tipo público de
 * `typescript`; se declara acá en vez de castear en cada uso.
 */
function diagnosticosDeParseo(sf: ts.SourceFile): readonly ts.Diagnostic[] {
  const conDiagnosticos = sf as ts.SourceFile & {
    readonly parseDiagnostics?: readonly ts.Diagnostic[]
  }
  return conDiagnosticos.parseDiagnostics ?? []
}

/**
 * `true` si el identificador está en posición de **referencia** (se lee su
 * valor). No lo está cuando nombra: la propiedad de un acceso (`a.nombre`), la
 * clave de un objeto (`{ nombre: … }`), un atributo JSX (`prop={…}`), la
 * etiqueta de un elemento (`<Componente />`), un binding o un parámetro, el
 * nombre de una declaración o el de un import.
 */
function esReferencia(nodo: ts.Identifier): boolean {
  const padre = nodo.parent
  if (ts.isPropertyAccessExpression(padre) && padre.name === nodo) return false
  if (ts.isPropertyAssignment(padre) && padre.name === nodo) return false
  if (ts.isJsxAttribute(padre) && padre.name === nodo) return false
  if (
    (ts.isJsxOpeningElement(padre) ||
      ts.isJsxSelfClosingElement(padre) ||
      ts.isJsxClosingElement(padre)) &&
    padre.tagName === nodo
  ) {
    return false
  }
  if (ts.isVariableDeclaration(padre) && padre.name === nodo) return false
  if (ts.isBindingElement(padre)) return false
  if (ts.isParameter(padre) && padre.name === nodo) return false
  if (
    (ts.isFunctionDeclaration(padre) ||
      ts.isFunctionExpression(padre) ||
      ts.isClassDeclaration(padre) ||
      ts.isClassExpression(padre)) &&
    padre.name === nodo
  ) {
    return false
  }
  if (ts.isMethodDeclaration(padre) && padre.name === nodo) return false
  if (
    ts.isImportSpecifier(padre) ||
    ts.isImportClause(padre) ||
    ts.isNamespaceImport(padre) ||
    ts.isImportEqualsDeclaration(padre) ||
    ts.isExportSpecifier(padre) ||
    ts.isTypeAliasDeclaration(padre) ||
    ts.isInterfaceDeclaration(padre) ||
    ts.isEnumDeclaration(padre) ||
    ts.isEnumMember(padre)
  ) {
    return false
  }
  return true
}

/**
 * Los identificadores que una expresión referencia. Los tipos quedan afuera:
 * `{ id: string; folio: number }` no ejecuta nada y sus llaves no delimitan
 * ningún cuerpo.
 */
function referencias(raiz: ts.Node): readonly string[] {
  const nombres = new Set<string>()
  const visitar = (nodo: ts.Node): void => {
    if (ts.isTypeNode(nodo)) return
    if (ts.isIdentifier(nodo)) {
      if (esReferencia(nodo)) nombres.add(nodo.text)
      return
    }
    ts.forEachChild(nodo, visitar)
  }
  visitar(raiz)
  return [...nombres]
}

/** La expresión de `atributo={ … }`, o `undefined` si el valor no es JSX. */
function expresionDelAtributo(atributo: ts.JsxAttribute): ts.Expression | undefined {
  const inicializador = atributo.initializer
  if (inicializador === undefined || !ts.isJsxExpression(inicializador)) return undefined
  return inicializador.expression
}

/** Los atributos JSX llamados `nombre`, en cualquier componente del archivo. */
function atributosLlamados(
  sf: ts.SourceFile,
  nombre: string
): readonly ts.JsxAttribute[] {
  const encontrados: ts.JsxAttribute[] = []
  const visitar = (nodo: ts.Node): void => {
    if (
      ts.isJsxAttribute(nodo) &&
      ts.isIdentifier(nodo.name) &&
      nodo.name.text === nombre
    ) {
      encontrados.push(nodo)
    }
    ts.forEachChild(nodo, visitar)
  }
  visitar(sf)
  return encontrados
}

/**
 * El cuerpo de cada función declarada con ese identificador: la arrow o la
 * expresión de función con la que se inicializa un `const`/`let`/`var`, y la
 * `function` del mismo nombre. Es el salto del diálogo al handler de la
 * pantalla. El cuerpo puede ser de expresión (`() => borrar(id)`); también
 * guarda, porque la baja se ejecuta sólo cuando la guarda la llama.
 */
function cuerposDeclarados(sf: ts.SourceFile, nombre: string): readonly ts.Node[] {
  const cuerpos: ts.Node[] = []
  const visitar = (nodo: ts.Node): void => {
    if (ts.isFunctionDeclaration(nodo)) {
      if (nodo.name?.text === nombre && nodo.body !== undefined) cuerpos.push(nodo.body)
    } else if (ts.isVariableDeclaration(nodo)) {
      if (ts.isIdentifier(nodo.name) && nodo.name.text === nombre) {
        const inicializador = nodo.initializer
        if (
          inicializador !== undefined &&
          (ts.isArrowFunction(inicializador) || ts.isFunctionExpression(inicializador))
        ) {
          cuerpos.push(inicializador.body)
        }
      }
    }
    ts.forEachChild(nodo, visitar)
  }
  visitar(sf)
  return cuerpos
}

/**
 * Las zonas guardadas del archivo. Arranca en cada `onEliminar={ … }` y sigue
 * la cadena hasta agotarla: de la expresión salen los identificadores
 * referenciados, de cada uno su cuerpo declarado y, si el nombre es una prop,
 * el handler que la pantalla le pasa (`prop={identificador}`).
 */
function tramosDeGuarda(sf: ts.SourceFile): readonly TramoDeGuarda[] {
  const tramos: TramoDeGuarda[] = []
  const pendientes = new Set<string>()

  for (const atributo of atributosLlamados(sf, ATRIBUTO_DE_GUARDA)) {
    const expresion = expresionDelAtributo(atributo)
    if (expresion === undefined) continue
    tramos.push(tramoDe(expresion, sf))
    for (const nombre of referencias(expresion)) pendientes.add(nombre)
  }

  const visitados = new Set<string>()
  while (pendientes.size > 0) {
    const nombre = pendientes.values().next().value as string
    pendientes.delete(nombre)
    if (visitados.has(nombre)) continue
    visitados.add(nombre)

    // El cuerpo del handler que la guarda llama.
    for (const cuerpo of cuerposDeclarados(sf, nombre)) {
      tramos.push(tramoDe(cuerpo, sf))
      for (const otro of referencias(cuerpo)) pendientes.add(otro)
    }

    // El handler que la pantalla alimenta a una prop con ese nombre:
    // `onEliminar={() => onBorrar(item)}` + `onBorrar={handleBorrar}`.
    for (const atributo of atributosLlamados(sf, nombre)) {
      const expresion = expresionDelAtributo(atributo)
      if (expresion === undefined || !ts.isIdentifier(expresion)) continue
      pendientes.add(expresion.text)
    }
  }
  return tramos
}

function esCreateElement(nodo: ts.Expression): boolean {
  return (
    ts.isCallExpression(nodo) &&
    ts.isPropertyAccessExpression(nodo.expression) &&
    ts.isIdentifier(nodo.expression.expression) &&
    nodo.expression.expression.text === "document" &&
    nodo.expression.name.text === "createElement"
  )
}

/** Los nombres declarados con `const X = document.createElement(…)` en el archivo. */
function nodosCreadosConCreateElement(sf: ts.SourceFile): ReadonlySet<string> {
  const nombres = new Set<string>()
  const visitar = (nodo: ts.Node): void => {
    if (
      ts.isVariableDeclaration(nodo) &&
      ts.isIdentifier(nodo.name) &&
      nodo.initializer !== undefined &&
      esCreateElement(nodo.initializer)
    ) {
      nombres.add(nodo.name.text)
    }
    ts.forEachChild(nodo, visitar)
  }
  visitar(sf)
  return nombres
}

/** El nombre con el que una llamada se anota en el censo; `null` si no es una baja. */
function nombreDeLaBaja(nodo: ts.CallExpression): string | null {
  const callee = nodo.expression
  if (ts.isIdentifier(callee)) {
    if (!NOMBRE_DE_BAJA.test(callee.text)) return null
    return NO_ES_BAJA.has(callee.text) ? null : callee.text
  }
  if (ts.isPropertyAccessExpression(callee) && callee.name.text === "remove") {
    return "remove"
  }
  return null
}

/**
 * `enlace.remove()` no borra un registro: saca del DOM el nodo que el propio
 * archivo creó. Se reconoce por la declaración del receptor, no por el nombre.
 */
function esRemoveDeNodoDelDom(
  nodo: ts.CallExpression,
  nodos: ReadonlySet<string>
): boolean {
  const callee = nodo.expression
  return (
    ts.isPropertyAccessExpression(callee) &&
    callee.name.text === "remove" &&
    ts.isIdentifier(callee.expression) &&
    nodos.has(callee.expression.text)
  )
}

function nombreDePropiedad(nombre: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(nombre) || ts.isStringLiteral(nombre) || ts.isNumericLiteral(nombre)) {
    return nombre.text
  }
  return undefined
}

/** `fetch(url, { method: "DELETE", … })`: borrado por HTTP directo. */
function esFetchDelete(nodo: ts.CallExpression): boolean {
  if (!ts.isIdentifier(nodo.expression) || nodo.expression.text !== "fetch") return false
  const opciones = nodo.arguments[1]
  if (opciones === undefined || !ts.isObjectLiteralExpression(opciones)) return false
  return opciones.properties.some(
    (propiedad) =>
      ts.isPropertyAssignment(propiedad) &&
      nombreDePropiedad(propiedad.name) === "method" &&
      ts.isStringLiteral(propiedad.initializer) &&
      propiedad.initializer.text === "DELETE"
  )
}

/** Los sitios de baja de un árbol ya parseado. */
function sitiosDeBajaDe(sf: ts.SourceFile): SitioDeBaja {
  const tramos = tramosDeGuarda(sf)
  const nodosDelDom = nodosCreadosConCreateElement(sf)
  const sitios: { readonly nombre: string; readonly posicion: number }[] = []

  const visitar = (nodo: ts.Node): void => {
    if (ts.isCallExpression(nodo)) {
      const nombre =
        nombreDeLaBaja(nodo) ?? (esFetchDelete(nodo) ? CAMBIOS_DE_METODO : null)
      if (nombre !== null && !esRemoveDeNodoDelDom(nodo, nodosDelDom)) {
        sitios.push({ nombre, posicion: nodo.getStart(sf) })
      }
    }
    ts.forEachChild(nodo, visitar)
  }
  visitar(sf)
  sitios.sort((a, b) => a.posicion - b.posicion)

  return {
    llamadas: sitios.map((sitio) => sitio.nombre),
    lineas: sitios.map(
      (sitio) => sf.getLineAndCharacterOfPosition(sitio.posicion).line + 1
    ),
    guardados: sitios.map((sitio) =>
      tramos.some((tramo) => sitio.posicion >= tramo.inicio && sitio.posicion < tramo.fin)
    ),
  }
}

/** Los sitios de baja de un fuente, para las pruebas sintácticas del detector. */
function sitiosDeBaja(fuente: string, archivo = "sonda.tsx"): SitioDeBaja {
  return sitiosDeBajaDe(analizar(fuente, archivo))
}

/**
 * El reporte de un archivo: un renglón por sitio sin guarda, con archivo, línea
 * y nombre. Es el texto que hace fallar al guardián, y la sonda lo afirma tal
 * cual para que el formato no se degrade en silencio.
 */
function sitiosSinGuarda(archivo: string, sitio: SitioDeBaja): readonly string[] {
  return sitio.llamadas.flatMap((llamada, posicion) =>
    sitio.guardados[posicion] === true
      ? []
      : [`${archivo}:${sitio.lineas[posicion]} — ${llamada}() no pasa por la guarda`]
  )
}

function archivosDe(): readonly string[] {
  const encontrados: string[] = []
  const visitar = (directorio: string): void => {
    for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
      if (CARPETAS_IGNORADAS.has(entrada.name)) continue
      const ruta = path.join(directorio, entrada.name)
      if (entrada.isDirectory()) visitar(ruta)
      else if (EXTENSIONES.test(entrada.name) && !ES_PRUEBA.test(entrada.name)) {
        encontrados.push(ruta)
      }
    }
  }
  for (const raiz of RAIZES) visitar(raiz)
  return encontrados
}

/** Ruta relativa a `apps/web`, estable entre sistemas operativos. */
function relativa(archivo: string): string {
  return path.relative(APP_DIR, archivo).split(path.sep).join("/")
}

const ARCHIVOS = archivosDe()
/** Los árboles analizados, para exigir que ninguno haya parseado a medias. */
const ANALIZADOS = new Map<string, ts.SourceFile>()
const BAJAS_POR_ARCHIVO = new Map<string, SitioDeBaja>()
for (const archivo of ARCHIVOS) {
  const nombre = relativa(archivo)
  const sf = analizar(readFileSync(archivo, "utf8"), nombre)
  ANALIZADOS.set(nombre, sf)
  const sitio = sitiosDeBajaDe(sf)
  if (sitio.llamadas.length > 0) BAJAS_POR_ARCHIVO.set(nombre, sitio)
}

// ─────────────────────────────────────────────────────────────────────────────
// 2 · El universo declarado: lo que el árbol tiene hoy, escrito acá
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Las bajas que el árbol tiene hoy, por archivo y en el orden en que aparecen.
 * No es una lista de excepciones: es el censo contra el que se compara el
 * barrido. Si una pantalla gana una baja nueva —o un archivo nuevo aparece—,
 * esto falla y obliga a decidir si lleva guarda (la regla de abajo) en vez de
 * dejarla pasar.
 */
const SITIOS_DE_BAJA_HOY: Readonly<Record<string, readonly string[]>> = {
  // Administración
  "app/admin/maestros/page.tsx": ["borrarRegistro"],
  "app/admin/mantenciones/panel-mantenciones.tsx": ["eliminarMantencion"],
  "app/admin/mis-datos/page.tsx": [CAMBIOS_DE_METODO],
  "app/admin/reporteria/page.tsx": ["remove"],

  // Handlers HTTP (excepciones declaradas abajo: no montan UI)
  "app/api/acuerdos/[id]/documento/route.ts": [
    "borrarElArchivoSubido",
    "borrarElArchivoSubido",
    "borrarArchivoPrivado",
  ],
  "app/api/convenios/documento/route.ts": [
    "borrarElArchivoSubido",
    "borrarElArchivoSubido",
    "borrarArchivoPrivado",
  ],

  // Comunidad
  "app/comunidad/archivo/consola-archivo.tsx": ["remove", "borrar"],
  "app/comunidad/certificados/_componentes/certificados-emision.tsx": [
    "removeCertificadoApi",
    "removeCertificadoApi",
  ],
  "app/comunidad/comunicacion/consola-comunicacion.tsx": ["eliminarPlantillaApi"],
  "app/comunidad/directiva/page.tsx": ["eliminarActa"],
  "app/comunidad/personas/[id]/page.tsx": ["removeVinculoApi", "eliminarVinculo"],
  "app/comunidad/portal/page.tsx": ["eliminarPublicacion"],
  "app/comunidad/visor/page.tsx": ["eliminarAvisoApi", "eliminarAviso"],

  // Finanzas
  "app/finanzas/gastos-comunes/page.tsx": [
    "eliminarFondo",
    "eliminarEgreso",
    "eliminarIngreso",
    "eliminarFondoClick",
    "eliminarEgresoClick",
    "eliminarIngresoClick",
  ],
  "app/finanzas/multas/page.tsx": ["eliminarTipoApi"],
  "app/finanzas/remuneraciones/page.tsx": ["removeApi", "eliminar"],

  // Inventario, operaciones y personas
  "app/inventario/proyectos/page.tsx": ["eliminarProyecto"],
  "app/operaciones/reservas/page.tsx": ["eliminarElementoApi"],
  "app/personas/personal/page.tsx": ["eliminarFeriadoApi"],

  // Paneles PE (T2)
  "components/pe/contratistas-panel.tsx": ["eliminarIngresoApi"],
  "components/pe/encomiendas-panel.tsx": ["eliminarEncomiendaApi"],
  "components/pe/proveedores-panel.tsx": ["eliminarProveedorApi"],
  "components/pe/visitas-panel.tsx": ["eliminarVisitaApi"],
}

/**
 * Sitios detectados que **no son bajas de una pantalla**, con su motivo. Si una
 * excepción deja de ser cierta, el caso de abajo falla y hay que sacarla.
 */
const EXCEPCIONES: readonly { readonly archivo: string; readonly motivo: string }[] = [
  {
    archivo: "app/admin/mis-datos/page.tsx",
    motivo:
      "no borra: el DELETE registra una solicitud ARCO a 30 días y no hay job que procese la marca (medición T1, L4)",
  },
  {
    archivo: "app/admin/reporteria/page.tsx",
    motivo:
      "no es la baja de un usuario: el único borrado de la pantalla limpia los informes del QA-Lab (`id` con prefijo `test-`) y sólo se ofrece si no se distribuyeron; el informe real no se borra desde acá",
  },
  {
    archivo: "app/api/acuerdos/[id]/documento/route.ts",
    motivo:
      "handler HTTP: borra del almacén el archivo subido cuando la subida falla o se reemplaza; no es una baja de registro ni monta una pantalla",
  },
  {
    archivo: "app/api/convenios/documento/route.ts",
    motivo:
      "handler HTTP: borra del almacén el archivo subido cuando la subida falla o se reemplaza; no es una baja de registro ni monta una pantalla",
  },
]

const EXCEPCIONES_POR_ARCHIVO = new Set(EXCEPCIONES.map((e) => e.archivo))

/**
 * El censo por sitio de este barrido sobre el árbol (U1, 2026-11-27). Se escribe
 * acá porque un cambio en la forma de contar —un alias nuevo, un handler
 * nuevo— tiene que verse: 37 llamadas de baja en 23 archivos, 29 guardadas
 * (dentro de `onEliminar` o del cuerpo de su handler) y 8 exceptuadas en los
 * cuatro archivos que no son bajas de pantalla. El número que no admite
 * variación es el de sitios sin guarda: cero.
 */
const CENSO_POR_SITIO = { sitios: 37, guardados: 29, exceptuados: 8 } as const

// ─────────────────────────────────────────────────────────────────────────────
// 3 · Las reglas
// ─────────────────────────────────────────────────────────────────────────────

function fuenteDe(archivo: string): string {
  return readFileSync(path.join(APP_DIR, archivo), "utf8")
}

describe("el universo de bajas es el declarado", () => {
  it("cada archivo del universo parsea: el AST no analiza a ciegas un archivo roto", () => {
    const rotos = [...ANALIZADOS.entries()]
      .filter(([, sf]) => diagnosticosDeParseo(sf).length > 0)
      .map(
        ([archivo, sf]) => `${archivo} — ${diagnosticosDeParseo(sf).length} diagnóstico(s)`
      )
      .sort()

    expect(rotos).toEqual([])
  })

  it("cada sitio del árbol está en el censo y el censo no tiene sitios muertos", () => {
    const enElArbol = [...BAJAS_POR_ARCHIVO.entries()]
      .map(([archivo, sitio]) => `${archivo} → ${sitio.llamadas.join(", ")}`)
      .sort()
    const declarados = Object.entries(SITIOS_DE_BAJA_HOY)
      .map(([archivo, llamadas]) => `${archivo} → ${llamadas.join(", ")}`)
      .sort()

    expect(enElArbol).toEqual(declarados)
  })

  it("cada excepción declarada sigue siendo un sitio detectado", () => {
    const huerfanas = EXCEPCIONES.filter(
      (excepcion) => !BAJAS_POR_ARCHIVO.has(excepcion.archivo)
    ).map((excepcion) => excepcion.archivo)

    expect(huerfanas).toEqual([])
  })
})

describe("la guarda se exige por sitio, no por archivo", () => {
  it("ningún sitio de baja queda fuera de `onEliminar` ni del cuerpo de su handler", () => {
    const sinGuarda = [...BAJAS_POR_ARCHIVO.entries()]
      .filter(([archivo]) => !EXCEPCIONES_POR_ARCHIVO.has(archivo))
      .flatMap(([archivo, sitio]) => sitiosSinGuarda(archivo, sitio))
      .sort()

    expect(sinGuarda).toEqual([])
  })

  it("el censo por sitio es el medido: 37 sitios, 29 guardados y 8 exceptuados", () => {
    const porArchivo = [...BAJAS_POR_ARCHIVO.entries()]
    const sitios = porArchivo.reduce(
      (total, [, sitio]) => total + sitio.llamadas.length,
      0
    )
    const exceptuados = porArchivo
      .filter(([archivo]) => EXCEPCIONES_POR_ARCHIVO.has(archivo))
      .reduce((total, [, sitio]) => total + sitio.llamadas.length, 0)
    const guardados = porArchivo
      .filter(([archivo]) => !EXCEPCIONES_POR_ARCHIVO.has(archivo))
      .reduce(
        (total, [, sitio]) => total + sitio.guardados.filter(Boolean).length,
        0
      )

    expect({ sitios, guardados, exceptuados }).toEqual(CENSO_POR_SITIO)
  })
})

describe("todo archivo con una baja monta la guarda única", () => {
  it("la importa de `@/components/eliminar-con-confirmacion` y no el diálogo crudo", () => {
    const sinGuarda = [...BAJAS_POR_ARCHIVO.entries()]
      .filter(([archivo]) => !EXCEPCIONES_POR_ARCHIVO.has(archivo))
      .filter(([archivo]) => {
        const fuente = fuenteDe(archivo)
        return !fuente.includes(LA_GUARDA) || !fuente.includes("<EliminarConConfirmacion")
      })
      .map(
        ([archivo, sitio]) =>
          `${archivo} (${sitio.lineas.join(", ")}): ${sitio.llamadas.join(", ")}`
      )

    expect(sinGuarda).toEqual([])
  })

  it("ningún archivo con baja monta `ConfirmarEliminacion` por su cuenta", () => {
    const crudos = [...BAJAS_POR_ARCHIVO.keys()]
      .filter((archivo) => fuenteDe(archivo).includes(EL_DIALOGO_CRUDO))
      .sort()

    expect(crudos).toEqual([])
  })

  it("el diálogo crudo sólo se monta desde la pieza", () => {
    const montajes = ARCHIVOS.map(relativa)
      .filter((archivo) => fuenteDe(archivo).includes(EL_DIALOGO_CRUDO))
      .sort()

    expect(montajes).toEqual([LA_PIEZA])
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 4 · El detector, por sintaxis: los estilos que el parser a mano perdía
// ─────────────────────────────────────────────────────────────────────────────

describe("el detector lee el AST, no cuenta llaves", () => {
  it("la región de la guarda no se estira con una llave de regex, de template ni de tipo", () => {
    // Las tres formas rompían el conteo de llaves del parser anterior: `/\{/`
    // le sumaba una llave que nunca se cerraba y la región `onEliminar` se
    // tragaba la baja siguiente. El AST no cuenta caracteres: la región termina
    // donde termina la expresión.
    const fuente = [
      "export function Pantalla({ fila }: { fila: { id: string; folio: number } }) {",
      "  const etiqueta = `${`}`}`",
      "  const patron = /\\{/",
      "  return (",
      "    <>",
      "      <EliminarConConfirmacion onEliminar={() => borrarGuardada(fila.id)} />",
      "      <Button onClick={() => borrarSuelta(etiqueta, patron)} />",
      "    </>",
      "  )",
      "}",
    ].join("\n")

    const sitio = sitiosDeBaja(fuente)

    expect(sitio.llamadas).toEqual(["borrarGuardada", "borrarSuelta"])
    expect(sitio.guardados).toEqual([true, false])
    expect(sitiosSinGuarda("app/sonda.tsx", sitio)).toEqual([
      "app/sonda.tsx:7 — borrarSuelta() no pasa por la guarda",
    ])
  })

  it("una arrow o una function con `;` y `{ }` en los tipos siguen siendo la guarda", () => {
    // El `;` dentro de `{ id: string; folio: number }` hacía que el parser
    // anterior no encontrara el cuerpo de la arrow; la `{ }` del tipo de
    // retorno le hacía confundir el tipo con el cuerpo de la `function`.
    const fuente = [
      "export function Pantalla() {",
      "  const guardaFila = async (fila: { id: string; folio: number }): Promise<{ ok: boolean }> => {",
      "    return { ok: await borrarRegistro(fila.id) }",
      "  }",
      "  async function guardaOtra(fila: { id: string; folio: number }): Promise<{ ok: boolean }> {",
      "    return { ok: await borrarArchivo(fila.id) }",
      "  }",
      "  return (",
      "    <>",
      "      <EliminarConConfirmacion onEliminar={() => guardaFila({ id: \"1\", folio: 1 })} />",
      "      <EliminarConConfirmacion onEliminar={guardaOtra} />",
      "    </>",
      "  )",
      "}",
    ].join("\n")

    const sitio = sitiosDeBaja(fuente)

    expect(sitio.llamadas).toEqual(["borrarRegistro", "borrarArchivo"])
    expect(sitio.guardados).toEqual([true, true])
  })

  it("el salto por prop sigue siendo `prop={identificador}`, en los dos sentidos", () => {
    const fuente = [
      "function Fila({ item, onBorrar }: { item: { id: string }; onBorrar: (i: { id: string }) => Promise<unknown> }) {",
      "  return <EliminarConConfirmacion onEliminar={() => onBorrar(item)} />",
      "}",
      "export function Pantalla() {",
      "  const handleBorrar = async (item: { id: string }) => {",
      "    await borrarRegistro(item.id)",
      "  }",
      "  return <Fila item={{ id: \"1\" }} onBorrar={handleBorrar} />",
      "}",
    ].join("\n")

    const sitio = sitiosDeBaja(fuente)

    expect(sitio.llamadas).toEqual(["borrarRegistro"])
    expect(sitio.guardados).toEqual([true])
  })

  it("no cuenta comentarios, eventos del DOM ni el nodo que el archivo creó", () => {
    const fuente = [
      "export function Pantalla({ coleccion }: { coleccion: { remove: (id: string) => void } }) {",
      "  // La prosa que cita `remove()` no es una baja; tampoco removeEventListener ni removeItem.",
      "  const descargar = () => {",
      "    const enlace = document.createElement(\"a\")",
      "    document.body.appendChild(enlace)",
      "    enlace.remove()",
      "  }",
      "  window.removeEventListener(\"resize\", descargar)",
      "  window.sessionStorage.removeItem(\"x\")",
      "  coleccion.remove(\"x\")",
      "  return null",
      "}",
    ].join("\n")

    const sitio = sitiosDeBaja(fuente)

    expect(sitio.llamadas).toEqual(["remove"])
    expect(sitio.guardados).toEqual([false])
    expect(sitio.lineas).toEqual([10])
  })

  it("el borrado por HTTP se reconoce en el objeto de opciones, no en `new Request`", () => {
    const fuente = [
      "export async function pedirBorrado() {",
      "  await fetch(\"/api/x\", { method: \"DELETE\" })",
      "  await fetch(\"/api/y\", { method: \"POST\" })",
      "  return new Request(\"/api/z\", { method: \"DELETE\" })",
      "}",
    ].join("\n")

    expect(sitiosDeBaja(fuente, "sonda.ts").llamadas).toEqual([CAMBIOS_DE_METODO])
  })
})

describe("la sonda: dos bajas con una sola guarda", () => {
  // Un archivo con dos bajas y una sola guarda tiene que fallar nombrando la
  // que no la tiene. La sonda afirma el reporte exacto —el mismo que arma
  // `sitiosSinGuarda`, que es el que usa la regla por sitio— para que un
  // detector que se vuelva ciego falle acá en vez de en producción.
  const SONDA = [
    "export function Sonda() {",
    "  return (",
    "    <>",
    "      <EliminarConConfirmacion onEliminar={() => borrarConGuarda(1)} />",
    "      <Button onClick={() => borrarSinGuarda(2)} />",
    "    </>",
    "  )",
    "}",
  ].join("\n")

  it("nombra la baja sin guarda y no la guardada", () => {
    const sitio = sitiosDeBaja(SONDA)

    expect(sitio.llamadas).toEqual(["borrarConGuarda", "borrarSinGuarda"])
    expect(sitio.guardados).toEqual([true, false])
    expect(sitiosSinGuarda("app/sonda-borrados.tsx", sitio)).toEqual([
      "app/sonda-borrados.tsx:5 — borrarSinGuarda() no pasa por la guarda",
    ])
  })
})
