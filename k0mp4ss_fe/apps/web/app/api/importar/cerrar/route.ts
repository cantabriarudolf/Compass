/**
 * /api/importar/cerrar — cierra la carga inicial de la comunidad.
 *
 * Requiere estructura, personas y vínculos vigentes: cerrar una carga vacía no
 * bloquea nada útil. El cierre es reversible con `/api/importar/reabrir` y se
 * borra con `/api/importar/limpiar`.
 */
import { puede } from "@/lib/authz"
import { prisma } from "@/lib/prisma"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { errorGenerico } from "@/app/api/personas/route"
import { leerCierre } from "@/lib/importar/cierre"

export async function POST(req: Request): Promise<Response> {
  const resultado = await withComunidadScope()
  if (!resultado.ok) return resultado.response
  const scope = resultado.scope

  if (!puede(scope.rol, "crear", "mp:importar")) {
    return jsonError(403, "Permiso denegado.")
  }

  const body = (await req.json().catch(() => null)) as { confirmo?: unknown } | null
  if (body?.confirmo !== "CERRAR") {
    return jsonError(400, "Falta la confirmación: escribe CERRAR para cerrar la carga inicial.")
  }

  try {
    const [unidades, personas, vinculos] = await Promise.all([
      prisma.unidad.count({ where: { comunidadId: scope.comunidadId } }),
      prisma.persona.count({ where: { comunidadId: scope.comunidadId } }),
      prisma.vinculoUnidad.count({
        where: { comunidadId: scope.comunidadId, fechaFin: null },
      }),
    ])
    const faltan: string[] = []
    if (unidades === 0) faltan.push("estructura")
    if (personas === 0) faltan.push("personas")
    if (vinculos === 0) faltan.push("vínculos")
    if (faltan.length > 0) {
      return jsonError(
        409,
        `No se puede cerrar la carga inicial: falta cargar ${faltan.join(", ")}.`,
      )
    }

    await prisma.comunidad.update({
      where: { id: scope.comunidadId },
      data: {
        cargaInicialCompletada: true,
        cargaInicialCompletadaEn: new Date(),
      },
    })

    return Response.json({ ...(await leerCierre(prisma, scope.comunidadId)) })
  } catch (e) {
    return errorGenerico(e)
  }
}
