/**
 * /api/importar/estado — cuánto hay cargado en la base, por bloque de la carga
 * inicial.
 *
 * Por qué existe: la pantalla de Carga inicial sólo sabía el resultado de la
 * importación que acababa de correr en esa pestaña. Al cambiar de menú y volver,
 * las tarjetas se veían vacías y el administrador no sabía si el bloque estaba
 * cargado. Este GET mide la base en el momento y la tarjeta muestra «En la base:
 * N»; el estado no se guarda en ningún lado: si el dato se borra, el número baja.
 *
 * Authz: `cf` ver (la misma lectura de la configuración que usa el arranque); el
 * administrador entra por wildcard y el comité puede auditar. No expone filas,
 * sólo conteos.
 */
import { puede } from "@/lib/authz"
import { prisma } from "@/lib/prisma"
import { jsonError, withComunidadScope } from "@/lib/api/with-comunidad-scope"
import { errorGenerico } from "@/app/api/personas/route"
import { leerCierre } from "@/lib/importar/cierre"

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor)
}

export async function GET(): Promise<Response> {
  const resultado = await withComunidadScope()
  if (!resultado.ok) return resultado.response
  const scope = resultado.scope

  if (!puede(scope.rol, "ver", "cf")) {
    return jsonError(403, "Permiso denegado.")
  }

  try {
    const [
      unidades,
      personas,
      vinculos,
      egresos,
      ingresos,
      saldos,
      cobros,
      unidadesServicios,
      personasLaborales,
    ] = await Promise.all([
      prisma.unidad.count({ where: { comunidadId: scope.comunidadId } }),
      prisma.persona.count({ where: { comunidadId: scope.comunidadId } }),
      prisma.vinculoUnidad.count({
        where: { comunidadId: scope.comunidadId, fechaFin: null },
      }),
      prisma.egresoFI.count({ where: { comunidadId: scope.comunidadId } }),
      prisma.ingresoFI.count({ where: { comunidadId: scope.comunidadId } }),
      prisma.cobroFI.count({
        where: { comunidadId: scope.comunidadId, concepto: "saldo_apertura" },
      }),
      prisma.cobroFI.findMany({
        where: { comunidadId: scope.comunidadId },
        select: { pagos: true },
      }),
      prisma.unidad.findMany({
        where: { comunidadId: scope.comunidadId },
        select: { servicios: true },
      }),
      prisma.persona.findMany({
        where: { comunidadId: scope.comunidadId },
        select: { datosLaborales: true },
      }),
    ])

    const medidores = unidadesServicios.filter(
      (unidad) => esObjeto(unidad.servicios) && Object.keys(unidad.servicios).length > 0,
    ).length
    const personal = personasLaborales.filter(
      (persona) => esObjeto(persona.datosLaborales) && Object.keys(persona.datosLaborales).length > 0,
    ).length
    const pagos = cobros.reduce(
      (total, cobro) => total + (Array.isArray(cobro.pagos) ? cobro.pagos.length : 0),
      0,
    )

    const cierre = await leerCierre(prisma, scope.comunidadId)

    return Response.json({
      ...cierre,
      bloques: {
        estructura: unidades,
        medidores,
        personas,
        personal,
        vinculos,
        egresos,
        ingresos,
        saldos,
        "pagos-historicos": pagos,
      },
    })
  } catch (e) {
    return errorGenerico(e)
  }
}
