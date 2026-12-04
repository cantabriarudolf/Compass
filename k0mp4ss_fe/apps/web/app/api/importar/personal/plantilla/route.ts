/**
 * /api/importar/personal/plantilla — plantilla descargable del bloque personal.
 *
 * Devuelve `text/csv` con los encabezados canónicos + tres filas de ejemplo
 * marcadas con el prefijo EJEMPLO- (el importador las rechaza). Los encabezados
 * salen de `ENCABEZADOS_PERSONAL`, la misma fuente que el validador, así que no
 * se pueden desincronizar.
 *
 * Authz: `pe:ficha` con crear, la misma del import (dato laboral sensible).
 */
import { puede } from "@/lib/authz"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { construirPlantillaPersonal } from "@/lib/importar/personal"

export async function GET(): Promise<Response> {
  const resultado = await withComunidadScope()
  if (!resultado.ok) return resultado.response
  const scope = resultado.scope

  if (!puede(scope.rol, "crear", "pe:ficha")) {
    return jsonError(403, "Permiso denegado.")
  }

  return new Response(construirPlantillaPersonal(), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="plantilla-personal.csv"',
    },
  })
}
