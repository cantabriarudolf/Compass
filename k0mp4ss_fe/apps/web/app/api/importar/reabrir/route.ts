/**
 * /api/importar/reabrir — vuelve a habilitar los importadores de la carga inicial.
 *
 * Es la salida del cierre; no borra nada. Para empezar de cero está
 * `/api/importar/limpiar`.
 */
import { puede } from "@/lib/authz"
import { prisma } from "@/lib/prisma"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { errorGenerico } from "@/app/api/personas/route"
import { leerCierre } from "@/lib/importar/cierre"

export async function POST(): Promise<Response> {
  const resultado = await withComunidadScope()
  if (!resultado.ok) return resultado.response
  const scope = resultado.scope

  if (!puede(scope.rol, "crear", "mp:importar")) {
    return jsonError(403, "Permiso denegado.")
  }

  try {
    await prisma.comunidad.update({
      where: { id: scope.comunidadId },
      data: { cargaInicialCompletada: false, cargaInicialCompletadaEn: null },
    })
    return Response.json({ ...(await leerCierre(prisma, scope.comunidadId)) })
  } catch (e) {
    return errorGenerico(e)
  }
}
