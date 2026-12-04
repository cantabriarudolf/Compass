/**
 * lib/importar/limpiar.ts — borra los datos de una carga inicial para empezar de
 * cero, conservando la base de la comunidad.
 *
 * Qué borra: los artefactos de las nueve planillas (unidades, sectores,
 * personas, vínculos, medidores embebidos, egresos, ingresos, cobros, emisiones)
 * y los complementos (nóminas, adelantos, períodos de directiva). Qué conserva:
 * la comunidad, usuarios y membresías, configuración, fondos, catálogos del país,
 * tipos de unidad, estados de ocupación, documentos y proveedores.
 *
 * Guarda dura: si hay **datos operativos** que apuntan a unidades o personas
 * (avisos, notificaciones, bitácora, reservas, multas, actas, acuerdos,
 * convenios, cortes, solicitudes, visitas técnicas o elementos de amenities), la
 * limpieza se rechaza entera con el detalle. No se borra una operación real para
 * “dejar limpio” un entorno.
 *
 * Los usuarios cuya ficha pertenece a la comunidad quedan con `personaId = null`
 * (no se borran las cuentas); al recargar, `set2:complementos` vuelve a
 * enlazarlas.
 */
import type { PrismaClient } from "@prisma/client"

type Contar = (prisma: PrismaClient, comunidadId: string) => Promise<number>

const OPERATIVOS: readonly [string, Contar][] = [
  ["avisos de cobro", (p, c) => p.avisoCobro.count({ where: { comunidadId: c } })],
  ["notificaciones", (p, c) => p.notificacion.count({ where: { comunidadId: c } })],
  ["entregas de notificación", (p, c) => p.entregaNotificacion.count({ where: { comunidadId: c } })],
  ["cola de salida de comunicación", (p, c) => p.colaSalidaCO.count({ where: { comunidadId: c } })],
  ["mensajes del buzón", (p, c) => p.mensajeBuzonCO.count({ where: { comunidadId: c } })],
  ["bitácora de visitas", (p, c) => p.bitacoraVisitaPE.count({ where: { comunidadId: c } })],
  ["encomiendas", (p, c) => p.encomiendaPE.count({ where: { comunidadId: c } })],
  ["ingresos de contratistas", (p, c) => p.ingresoContratistaPE.count({ where: { comunidadId: c } })],
  ["cierres de turno", (p, c) => p.cierreTurnoPE.count({ where: { comunidadId: c } })],
  ["reservas de amenities", (p, c) => p.reservaRA.count({ where: { comunidadId: c } })],
  ["infracciones", (p, c) => p.infraccionIN.count({ where: { comunidadId: c } })],
  ["actas de directiva", (p, c) => p.actaGD.count({ where: { comunidadId: c } })],
  ["acuerdos", (p, c) => p.acuerdo.count({ where: { comunidadId: c } })],
  ["convenios de pago", (p, c) => p.convenioPago.count({ where: { comunidadId: c } })],
  ["cortes de servicio", (p, c) => p.corteServicio.count({ where: { comunidadId: c } })],
  ["solicitudes", (p, c) => p.solicitudGE.count({ where: { comunidadId: c } })],
  ["visitas técnicas", (p, c) => p.visitaTecnicaPE.count({ where: { comunidadId: c } })],
  ["amenities del catálogo", (p, c) => p.elementoRA.count({ where: { comunidadId: c } })],
]

export type ResultadoLimpieza =
  | { tipo: "rechazo"; motivos: { modulo: string; cantidad: number }[] }
  | { tipo: "ok"; borrados: Record<string, number> }

export async function limpiarCargaInicial(
  prisma: PrismaClient,
  comunidadId: string,
): Promise<ResultadoLimpieza> {
  const motivos: { modulo: string; cantidad: number }[] = []
  for (const [modulo, contar] of OPERATIVOS) {
    const cantidad = await contar(prisma, comunidadId)
    if (cantidad > 0) motivos.push({ modulo, cantidad })
  }
  if (motivos.length > 0) return { tipo: "rechazo", motivos }

  const personas = await prisma.persona.findMany({
    where: { comunidadId },
    select: { id: true },
  })
  const personaIds = personas.map((persona) => persona.id)

  const borrados = await prisma.$transaction(
    async (tx) => {
      const cuenta: Record<string, number> = {}
      const borrar = async (nombre: string, operacion: () => Promise<{ count: number }>) => {
        cuenta[nombre] = (await operacion()).count
      }

      // Nóminas y directiva (complementos) antes de las personas.
      await borrar("adelantos", () => tx.adelantoPL.deleteMany({ where: { comunidadId } }))
      await borrar("nominas", () => tx.liquidacionPL.deleteMany({ where: { comunidadId } }))
      await borrar("periodos_directiva", () => tx.periodoDirectiva.deleteMany({ where: { comunidadId } }))

      // Finanzas: cobros antes que emisiones (el cobro referencia la emisión).
      await borrar("cobros", () => tx.cobroFI.deleteMany({ where: { comunidadId } }))
      await borrar("emisiones", () => tx.emisionGC.deleteMany({ where: { comunidadId } }))
      await borrar("egresos", () => tx.egresoFI.deleteMany({ where: { comunidadId } }))
      await borrar("ingresos", () => tx.ingresoFI.deleteMany({ where: { comunidadId } }))

      // Vínculos antes de personas/unidades.
      await borrar("vinculos", () => tx.vinculoUnidad.deleteMany({ where: { comunidadId } }))

      if (personaIds.length > 0) {
        // Las cuentas no se borran: se les quita la ficha para no dejar un id colgando.
        await tx.usuario.updateMany({
          where: { personaId: { in: personaIds } },
          data: { personaId: null },
        })
        // La procedencia de un documento es histórica: se conserva el documento
        // y se limpia la referencia a la persona que ya no existe.
        await tx.documento.updateMany({
          where: { comunidadId, subidoPorPersonaId: { in: personaIds } },
          data: { subidoPorPersonaId: null },
        })
      }

      await borrar("personas", () => tx.persona.deleteMany({ where: { comunidadId } }))
      await borrar("unidades", () => tx.unidad.deleteMany({ where: { comunidadId } }))
      await borrar("micro_sectores", () => tx.microSector.deleteMany({ where: { comunidadId } }))
      await borrar("macro_sectores", () => tx.macroSector.deleteMany({ where: { comunidadId } }))

      await tx.comunidad.update({
        where: { id: comunidadId },
        data: { cargaInicialCompletada: false, cargaInicialCompletadaEn: null },
      })

      return cuenta
    },
    { timeout: 30_000 },
  )

  return { tipo: "ok", borrados }
}
