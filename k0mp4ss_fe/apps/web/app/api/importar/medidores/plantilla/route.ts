/**
 * /api/importar/medidores/plantilla — plantilla descargable del bloque medidores.
 *
 * Encabezados + tres filas de ejemplo marcadas con EJEMPLO- (el importador las
 * rechaza). Los encabezados salen de `ENCABEZADOS_MEDIDORES`, la misma fuente que
 * el validador.
 *
 * Authz: `mp:importar` crear, la misma del import.
 */
import { puede } from "@/lib/authz"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { construirPlantillaMedidores } from "@/lib/importar/medidores"

export async function GET(): Promise<Response> {
  const resultado = await withComunidadScope()
  if (!resultado.ok) return resultado.response
  const scope = resultado.scope

  if (!puede(scope.rol, "crear", "mp:importar")) {
    return jsonError(403, "Permiso denegado.")
  }

  return new Response(construirPlantillaMedidores(), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="plantilla-medidores.csv"',
    },
  })
}
