/**
 * /api/importar/personal — importador CSV del bloque **personal** (ficha
 * laboral del personal de servicio).
 *
 * Mismo contrato que el resto de los bloques de carga inicial:
 *   - `POST` acepta `text/csv` plano o `multipart/form-data` (campo «archivo»).
 *   - `?dryRun=1` devuelve la vista previa fila por fila sin escribir.
 *   - La importación real devuelve 200 con el reporte; el `comunidadId` sale
 *     del scope de la sesión, nunca del archivo.
 *
 * Authz: `pe:ficha` con acción crear. Es la ficha laboral (previsional/bancaria)
 * que la matriz deja VACÍA para comité y conserjería a propósito; el
 * administrador entra por su wildcard. No usa la raíz `mp` porque el acto no es
 * editar el padrón: es cargar el dato laboral de una persona que ya existe.
 */
import { puede } from "@/lib/authz"
import { rechazarSiCargaCerrada } from "@/lib/importar/cierre"
import { prisma } from "@/lib/prisma"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { errorGenerico } from "@/app/api/personas/route"
import { parsearCsv } from "@/lib/importar/csv"
import { ENCABEZADOS_PERSONAL, importarPersonal } from "@/lib/importar/personal"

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

  if (!puede(scope.rol, "crear", "pe:ficha")) {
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
    parseado = parsearCsv(csv, { encabezadosEsperados: ENCABEZADOS_PERSONAL })
  } catch (e) {
    return jsonError(
      400,
      e instanceof Error ? e.message : "El archivo CSV no se pudo leer.",
    )
  }

  const seco = safeQuery(req, "dryRun").toLowerCase()
  const dryRun = seco === "1" || seco === "true"

  try {
    const reporte = await importarPersonal({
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
