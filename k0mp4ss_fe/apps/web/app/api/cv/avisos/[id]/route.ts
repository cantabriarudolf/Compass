/**
 * /api/cv/avisos/[id] — detalle/actualización parcial/baja.
 *
 * GET_ONE y DELETE vía factory. PUT parcial vía put-merge (el schema es
 * ZodEffects por multimedia excluyente; la fusión + validación completa
 * preserva el invariante). Authz "cv".
 */
import { AvisoCVSchema } from "@/lib/schemas"
import { puede } from "@/lib/authz"
import { prisma } from "@/lib/prisma"
import { createCrudHandlers, delegado } from "@/lib/api/crud-factory"
import { createPutMerge } from "@/lib/api/put-merge"
import { validarPlantillaDelAviso } from "@/lib/api/cv-avisos-plantilla"

const modelo = delegado(prisma.avisoCV)
const authzCheck = (rol: string, accion: "ver" | "crear" | "editar" | "eliminar" | "ejecutar") =>
  puede(rol, accion, "cv")

const handlers = createCrudHandlers({
  model: modelo,
  schema: AvisoCVSchema,
  authzCheck,
})

export const GET = handlers.GET_ONE
/**
 * La actualización parcial escribe la misma referencia por texto que el alta
 * (F50/S3), así que comparte la guarda: sin esto, un aviso podía quedar
 * apuntando a una plantilla ajena por PUT aunque el POST la rechazara.
 */
export const PUT = createPutMerge({
  model: modelo,
  schema: AvisoCVSchema,
  authzCheck,
  antesDeEscribir: validarPlantillaDelAviso,
  recurso: "cv/avisos",
})
export const DELETE = handlers.DELETE
