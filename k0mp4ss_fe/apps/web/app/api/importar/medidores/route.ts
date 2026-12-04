/**
 * /api/importar/medidores — importador CSV de medidores y servicios por unidad.
 *
 * Mismo contrato que el resto de los bloques de carga inicial:
 *   - `POST` acepta `text/csv` plano o `multipart/form-data` (campo «archivo»).
 *   - `?dryRun=1` devuelve la vista previa sin escribir.
 *   - La importación real devuelve 200 con el reporte; el `comunidadId` sale del
 *     scope de la sesión, nunca del archivo.
 *
 * Authz: `mp:importar` crear. Es una clave granular a propósito: la raíz `mp`
 * gobierna el padrón completo y el comité la tiene con `ver`; una ruta nueva con
 * la raíz heredaría ese permiso por el fallback de prefijo.
 */
import { puede } from "@/lib/authz"
import { rechazarSiCargaCerrada } from "@/lib/importar/cierre"
import { prisma } from "@/lib/prisma"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { errorGenerico } from "@/app/api/personas/route"
import { parsearCsv } from "@/lib/importar/csv"
import { ENCABEZADOS_MEDIDORES, importarMedidores } from "@/lib/importar/medidores"

/** Lee un query param tolerando URLs mal formadas (nunca lanza). */
function safeQuery(req: Request, nombre: string): string {
  try {
    return new URL(req.url).searchParams.get(nombre) ?? ""
  } catch {
    return ""
  }
}

export async function POST(req: Request): Promise<Response> {
  const resultado = await withComunidadScope()
  if (!resultado.ok) return resultado.response
  const scope = resultado.scope

  if (!puede(scope.rol, "crear", "mp:importar")) {
    return jsonError(403, "Permiso denegado.")
  }

  const cerrada = await rechazarSiCargaCerrada(prisma, scope.comunidadId)
  if (cerrada) return cerrada

  let csv: string
  try {
    const contentType = req.headers.get("content-type") ?? ""
    if (contentType.startsWith("multipart/form-data")) {
      const form = await req.formData()
      const archivo = form.get("archivo")
      if (!(archivo instanceof File)) {
        return jsonError(400, "Falta el archivo CSV en el campo «archivo» del formulario.")
      }
      csv = await archivo.text()
    } else {
      csv = await req.text()
    }
  } catch {
    return jsonError(400, "No se pudo leer el cuerpo de la solicitud.")
  }

  if (csv.trim() === "") {
    return jsonError(400, "El archivo CSV está vacío.")
  }

  let parseado
  try {
    parseado = parsearCsv(csv, { encabezadosEsperados: ENCABEZADOS_MEDIDORES })
  } catch (e) {
    return jsonError(400, e instanceof Error ? e.message : "El archivo CSV no se pudo leer.")
  }

  const seco = safeQuery(req, "dryRun").toLowerCase()
  const dryRun = seco === "1" || seco === "true"

  try {
    const reporte = await importarMedidores({
      prisma,
      comunidadId: scope.comunidadId,
      filas: parseado.filas,
      dryRun,
    })
    return Response.json(reporte)
  } catch (e) {
    return errorGenerico(e)
  }
}
