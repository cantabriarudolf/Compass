/**
 * Guarda de la referencia por texto `AvisoCV.plantillaId` (F50/S3).
 *
 * El schema no puede impedirlo: `plantillaId` es `String?` sin FK
 * (`prisma/schema.prisma`), así que la base acepta cualquier id y el aviso queda
 * apuntando a una plantilla que no existe o que es de otra comunidad — la misma
 * clase de huérfano por texto que se cerró del lado de los borrados.
 *
 * Vive acá y no en la ruta porque **el alta y la actualización parcial escriben lo
 * mismo**: `POST /api/cv/avisos` y `PUT /api/cv/avisos/[id]` comparten esta guarda.
 *
 * El motivo va literal en el `jsonError` y no interpola ningún valor: no describe
 * una fila, así que no necesita declaración en el guardián de mensajes
 * (`test/api/permisos-por-objeto-mensajes.test.ts`).
 */
import { prisma } from "@/lib/prisma"
import { jsonError } from "@/lib/api/with-comunidad-scope"
import type { AntesDeEscribir } from "@/lib/api/crud-factory"

export const validarPlantillaDelAviso: AntesDeEscribir = async ({
  datos,
  scope,
}) => {
  const plantillaId =
    typeof datos.plantillaId === "string" ? datos.plantillaId : ""
  if (!plantillaId) return null

  const deLaComunidad = await prisma.plantillaCV.count({
    where: { id: plantillaId, comunidadId: scope.comunidadId },
  })
  if (deLaComunidad === 0) {
    return jsonError(
      400,
      "El aviso no puede referenciar una plantilla que no existe en esta comunidad."
    )
  }
  return null
}
