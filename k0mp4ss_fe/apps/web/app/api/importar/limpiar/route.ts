/**
 * /api/importar/limpiar — borra los datos de la carga inicial y deja la base
 * de la comunidad para empezar de cero.
 *
 * Guarda dura: exige el literal `LIMPIAR` y se rechaza entera si hay datos
 * operativos (avisos, bitácora, reservas, multas, actas, convenios, etc.). Lo
 * que conserva y lo que borra está en `lib/importar/limpiar.ts`.
 */
import { puede } from "@/lib/authz"
import { prisma } from "@/lib/prisma"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { errorGenerico } from "@/app/api/personas/route"
import { limpiarCargaInicial } from "@/lib/importar/limpiar"

export async function POST(req: Request): Promise<Response> {
  const resultado = await withComunidadScope()
  if (!resultado.ok) return resultado.response
  const scope = resultado.scope

  if (!puede(scope.rol, "crear", "mp:importar")) {
    return jsonError(403, "Permiso denegado.")
  }

  const body = (await req.json().catch(() => null)) as { confirmo?: unknown } | null
  if (body?.confirmo !== "LIMPIAR") {
    return jsonError(400, "Falta la confirmación: escribe LIMPIAR para borrar la carga inicial.")
  }

  try {
    const resultadoLimpieza = await limpiarCargaInicial(prisma, scope.comunidadId)
    if (resultadoLimpieza.tipo === "rechazo") {
      return jsonError(
        409,
        "No se puede limpiar: hay datos operativos que quedarían huérfanos. Bórralos primero o conserva esta carga.",
        { motivos: resultadoLimpieza.motivos },
      )
    }
    return Response.json(resultadoLimpieza)
  } catch (e) {
    return errorGenerico(e)
  }
}
