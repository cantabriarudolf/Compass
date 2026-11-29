// Esquemas Zod de las entidades del dominio (fuente única de contratos de datos).
// Los tipos se derivan con z.infer y son estructuralmente compatibles con las
// interfaces declaradas en apps/web/data/. El store los usa para validar toda
// escritura antes de persistir (spec ST - Capa de Datos Persistente).

import { z } from "zod"
import { validarDocumentoIdentidad } from "./rut"
import { lineasContradicenMontoBase } from "./cobro-lineas"

// --- Helpers ---

export const IdEntidadSchema = z
  .string({ required_error: "El identificador es obligatorio." })
  .min(1, "El identificador es obligatorio.")

export const FechaISOSchema = z
  .string({ required_error: "La fecha es obligatoria." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Debe ser una fecha con formato AAAA-MM-DD.")

// --- Inventario: Tipos de Unidad (TU) ---

export const TarifaHistoricaSchema = z.object({
  id: IdEntidadSchema,
  monto: z
    .number({ required_error: "El monto es obligatorio." })
    .min(0, "El monto no puede ser negativo."),
  fechaVigencia: FechaISOSchema,
  creadoEn: FechaISOSchema,
})

export const TipoUnidadSchema = z.object({
  id: IdEntidadSchema,
  nombre: z
    .string({ required_error: "El nombre es obligatorio." })
    .min(1, "El nombre es obligatorio."),
  categoria: z
    .string({ required_error: "La categoría es obligatoria." })
    .min(1, "La categoría es obligatoria."),
  metraje: z
    .number({ required_error: "El metraje es obligatorio." })
    .min(0, "El metraje no puede ser negativo."),
  montoBaseGc: z
    .number({ required_error: "El monto base GC es obligatorio." })
    .min(0, "El monto base GC no puede ser negativo."),
  descripcion: z.string().optional(),
  activo: z.boolean({ required_error: "El estado activo es obligatorio." }),
  historialTarifas: z.array(TarifaHistoricaSchema),
})

export const MacroSectorSchema = z.object({
  id: IdEntidadSchema,
  nombre: z
    .string({ required_error: "El nombre es obligatorio." })
    .min(1, "El nombre es obligatorio."),
  etiqueta: z
    .string({ required_error: "La etiqueta es obligatoria." })
    .min(1, "La etiqueta es obligatoria."),
  descripcion: z.string().optional(),
})

export const MicroSectorSchema = z.object({
  id: IdEntidadSchema,
  macroSectorId: IdEntidadSchema,
  nombre: z
    .string({ required_error: "El nombre es obligatorio." })
    .min(1, "El nombre es obligatorio."),
  etiqueta: z
    .string({ required_error: "La etiqueta es obligatoria." })
    .min(1, "La etiqueta es obligatoria."),
})

const ServicioMedidorSchema = z.object({
  cliente: z.string(),
  medidor: z.string(),
})

export const ServiciosUnidadSchema = z.object({
  agua: ServicioMedidorSchema.optional(),
  luz: ServicioMedidorSchema.optional(),
  gas: ServicioMedidorSchema.optional(),
})

export const UnidadSchema = z.object({
  id: IdEntidadSchema,
  microSectorId: IdEntidadSchema,
  numero: z
    .string({ required_error: "El número de unidad es obligatorio." })
    .min(1, "El número de unidad es obligatorio."),
  etiqueta: z
    .string({ required_error: "La categoría de la unidad es obligatoria." })
    .min(1, "La categoría de la unidad es obligatoria."),
  tipoUnidadId: IdEntidadSchema,
  metraje: z
    .number({ required_error: "El metraje es obligatorio." })
    .min(0, "El metraje no puede ser negativo."),
  prorrateo: z
    .number({ required_error: "El prorrateo es obligatorio." })
    .min(0, "El prorrateo no puede ser negativo."),
  rolSii: z.string(),
  estadoId: IdEntidadSchema,
  servicios: ServiciosUnidadSchema.default({}),
  // F32: avalúo fiscal de la unidad. Opcional y nullable porque una unidad puede
  // no tenerlo declarado, y ese caso NO se inventa un valor: sin avalúo la unidad
  // queda fuera del reparto del gasto de su sector (nunca se reparte en partes
  // iguales para compensar).
  avaluoFiscal: z
    .number()
    .min(0, "El avalúo fiscal no puede ser negativo.")
    .optional()
    .nullable(),
})

// --- Comunidad: Vínculos (VU) y Personas (MP) ---

export const RolesVinculo = [
  "propietario",
  "arrendatario",
  "copropietario",
  "ocupante",
] as const
export const RolVinculoSchema = z.enum(RolesVinculo)

export const VinculoUnidadSchema = z.object({
  id: IdEntidadSchema,
  personaId: IdEntidadSchema,
  unidadId: IdEntidadSchema,
  rol: RolVinculoSchema,
  fechaInicio: FechaISOSchema,
  fechaFin: FechaISOSchema.optional(),
  // Trigger Inmobiliario (PI): referencia a estadosInmobiliarios (MA)
  estadoOcupacionPropiedad: z.string().min(1).optional(),
  permiteVerFinanzas: z.boolean({
    required_error: "El flag de privacidad financiera es obligatorio.",
  }),
  // S5 — el arrendatario sólo declara el Registro de Copropietarios si el
  // propietario lo habilita por vínculo. Opcional a propósito: las llamadas que
  // no lo mandan siguen funcionando y decide el default de la base (`false`),
  // que es el lado seguro — nadie gana el permiso por omisión.
  puedeDeclararRegistro: z.boolean().optional(),
  // Cierre automático de tramo anterior (solo propietario/arrendatario)
  cerrarAnterior: z.boolean().optional(),
})

// PE (SERIE-FASE2 V2): las dos transiciones con historial propio dentro de la
// ficha laboral. Se declaran como schemas exportados para que las rutas
// (`/api/pe/personas/[id]/{horas-extras,evaluaciones}`) validen EXACTAMENTE la
// misma forma que la ficha integral y para dejar la inmutabilidad de la
// evaluación testimoniada en un solo lugar.
export const HoraExtraPESchema = z.object({
  id: IdEntidadSchema,
  fecha: FechaISOSchema,
  horas: z
    .number({ invalid_type_error: "Las horas deben ser un número." })
    .positive("Las horas extra deben ser mayores a cero."),
  motivo: z
    .string({
      required_error: "El motivo de la hora extra es obligatorio.",
    })
    .min(1, "El motivo de la hora extra es obligatorio."),
})

// La evaluación es HISTÓRICA E INMUTABLE (plan FASE2 §V2): se agrega otra, no se
// edita la existente. El schema no admite campos de edición y la ruta rechaza
// cualquier intento de reescribir un id ya registrado.
export const EvaluacionPESchema = z.object({
  id: IdEntidadSchema,
  fecha: FechaISOSchema,
  puntaje: z
    .number()
    .min(1, "El puntaje va de 1 a 7.")
    .max(7, "El puntaje va de 1 a 7."),
  comentarios: z.string().optional(),
})

export const ExtensionLaboralSchema = z.object({
  id: IdEntidadSchema,
  cargo: z.string().min(1, "El cargo es obligatorio."),
  afp: z.string().min(1, "La AFP es obligatoria."),
  prevision: z.string().min(1, "La previsión es obligatoria."),
  fechaIngreso: FechaISOSchema,
  // PE (ventana 7): profundización opcional de la ficha integral. Los campos
  // mínimos de arriba se preservan para el cajón RRHH de AD; las FKs nuevas
  // apuntan por id a los maestros legales de MA (nunca texto libre).
  tipoContrato: z.enum(["indefinido", "plazo_fijo", "honorarios"]).optional(),
  afpId: IdEntidadSchema.optional(),
  saludId: IdEntidadSchema.optional(),
  asignacionFamiliarId: IdEntidadSchema.optional(),
  cargas: z.number().int().min(0).optional(),
  mutualidadId: IdEntidadSchema.optional(),
  bancoId: IdEntidadSchema.optional(),
  //
  // F18 — consentimiento expreso para datos sensibles (salud y previsionales).
  // La asesoría normativa del 2026-10-26 concluyó que estos datos exigen
  // consentimiento expreso del trabajador. Es **opcional**: las fichas creadas
  // antes de este campo siguen siendo válidas, y sin consentimiento la ficha se
  // guarda igual (el servidor simplemente no persiste los campos sensibles).
  consentimientoDatosSensibles: z
    .object({
      otorgado: z.boolean(),
      fecha: FechaISOSchema,
      version: z.string().min(1),
    })
    .optional(),
  numeroCuenta: z.string().optional(),
  tipoCuenta: z.enum(["corriente", "vista", "ahorro"]).optional(),
  seguroComplementario: z.string().optional(),
  apv: z.boolean().optional(),
  fichaMedica: z
    .object({
      medicamentos: z.string().optional(),
      alergias: z.string().optional(),
      condiciones: z.string().optional(),
    })
    .optional(),
  contactosEmergencia: z
    .array(
      z.object({
        id: IdEntidadSchema,
        nombre: z
          .string({ required_error: "El nombre del contacto es obligatorio." })
          .min(1, "El nombre del contacto es obligatorio."),
        telefono: z
          .string({
            required_error: "El teléfono del contacto es obligatorio.",
          })
          .min(1, "El teléfono del contacto es obligatorio."),
        relacion: z.string().optional(),
      })
    )
    .optional(),
  jornadaBaseHoras: z
    .number({ invalid_type_error: "La jornada base debe ser un número." })
    .positive("La jornada base debe ser mayor a cero.")
    .max(80, "La jornada base no puede superar 80 horas.")
    .optional(),
  // PL (ventana 8): renta base contractual usada por el cálculo de liquidaciones.
  sueldoBase: z
    .number()
    .min(0, "El sueldo base no puede ser negativo.")
    .optional(),
  horasExtras: z.array(HoraExtraPESchema).optional(),
  evaluaciones: z.array(EvaluacionPESchema).optional(),
})

// GD-períodos: capacidad con que la persona integra la directiva (art. 17 inc. 4
// Ley 21.442: propietario, su cónyuge o conviviente civil, su apoderado con poder
// notarial, o el representante de la persona jurídica propietaria). Es el campo de
// ELEGIBILIDAD del cargo: sin él la nómina archivada no puede probar por qué esa
// persona podía ocupar el cargo. Se declara al designarla y viaja con la ficha y
// con la nómina archivada del período.
export const CAPACIDADES_DIRECTIVA = [
  "propietario",
  "conyuge_conviviente",
  "apoderado",
  "representante_persona_juridica",
] as const

export const CapacidadDirectivaSchema = z.enum(CAPACIDADES_DIRECTIVA)

export type CapacidadDirectiva = z.infer<typeof CapacidadDirectivaSchema>

/** Por qué terminó un mandato (el hecho que el libro debe poder probar). */
export const MOTIVOS_TERMINO_DIRECTIVA = [
  "renuncia",
  "remocion",
  "fin_periodo",
] as const

export const MotivoTerminoDirectivaSchema = z.enum(MOTIVOS_TERMINO_DIRECTIVA)

export type MotivoTerminoDirectiva = z.infer<typeof MotivoTerminoDirectivaSchema>

/**
 * Cargos de la directiva (art. 18).
 *
 * Una sola definición: la usan las DOS fichas que registran el cargo —
 * `ExtensionGobernanzaSchema` (la ficha de la persona) y `MiembroPeriodoSchema`
 * (la nómina del período, la que firma el acta)—, más el formulario de gobernanza
 * y la semilla. Antes cada una tenía su `z.enum` inline en este mismo archivo:
 * agregar un cargo en una sola lo aceptaba en la ficha y lo rechazaba en el
 * período, y el acta no podía registrar al miembro (hallazgo 6 del informe).
 *
 * Sumar un cargo es una decisión de producto: se agrega acá y el compilador señala
 * cada ficha, el formulario y las etiquetas.
 */
export const CARGOS_DIRECTIVA = [
  "presidente",
  "tesorero",
  "secretario",
  "director",
] as const
export const CargoDirectivaSchema = z.enum(CARGOS_DIRECTIVA)
export type CargoDirectiva = (typeof CARGOS_DIRECTIVA)[number]

export const ExtensionGobernanzaSchema = z
  .object({
    id: IdEntidadSchema,
    cargoDirectiva: CargoDirectivaSchema,
    // Elegibilidad del cargo (art. 17 inc. 4). Opcional: las fichas anteriores a
    // este campo siguen valiendo; su ausencia no invalida el mandato.
    capacidad: CapacidadDirectivaSchema.optional(),
    firmaDigital: z.string().optional(),
    fechaAsuncion: FechaISOSchema,
    // Período al que pertenece la ficha (GD-períodos). Ausente = legado pre-períodos (cuenta como vigente).
    periodoId: IdEntidadSchema.optional(),
    fechaTermino: FechaISOSchema.optional(),
    motivoTermino: MotivoTerminoDirectivaSchema.optional(),
  })
  .refine(
    (e) =>
      !e.firmaDigital ||
      (!/^data:/i.test(e.firmaDigital) && !/^blob:/i.test(e.firmaDigital)),
    {
          message:
            "Media por referencia (D1): la firma debe ser una URL, no contenido embebido.",
          path: ["firmaDigital"],
        }
      )

    // GD-períodos: cada período archiva su nómina al cerrarse (libro: nunca se borra).

/**
 * Miembro archivado en la nómina de un período (GD-períodos).
 *
 * El shape es ADITIVO por decisión del owner (opción A: se preserva el registro,
 * no se crea una entidad nueva). Los snapshots escritos antes de la fase de
 * "información de cierre" no traen `capacidad`, `fechaTermino`/`motivoTermino`
 * ni la entrega de documentos: se leen tal cual, con esos campos ausentes, y
 * NUNCA se reescriben al leer.
 */
export const MiembroPeriodoSchema = z.object({
  personaId: IdEntidadSchema,
  nombre: z.string().min(1),
  cargo: CargoDirectivaSchema,
  fechaAsuncion: FechaISOSchema,
  // Elegibilidad con que ocupó el cargo (art. 17 inc. 4).
  capacidad: CapacidadDirectivaSchema.optional(),
  // Cuándo y por qué terminó el mandato del que no continuó.
  fechaTermino: FechaISOSchema.optional(),
  motivoTermino: MotivoTerminoDirectivaSchema.optional(),
  // Entrega de documentos del presidente saliente (art. 17): el libro es la prueba.
  fechaEntregaDocumentos: FechaISOSchema.optional(),
  entregaDocumentosA: z.string().min(1).optional(),
})

export type MiembroPeriodo = z.infer<typeof MiembroPeriodoSchema>

export const MiembrosPeriodoSchema = z.array(MiembroPeriodoSchema)

/**
 * Lectura tolerante de la nómina archivada del libro.
 *
 * Acepta cualquier versión del shape (vieja sin campos de cierre, nueva con
 * ellos) y no lanza nunca: un elemento ilegible se descarta para que un snapshot
 * heredado no rompa el render del período. Los campos de cierre ausentes quedan
 * `undefined`, que es lo que la vista muestra como "sin registro".
 */
export function leerMiembrosPeriodo(crudo: unknown): MiembroPeriodo[] {
  if (!Array.isArray(crudo)) return []
  const salida: MiembroPeriodo[] = []
  for (const item of crudo) {
    const parsed = MiembroPeriodoSchema.safeParse(item)
    if (parsed.success) salida.push(parsed.data)
  }
  return salida
}

    export const PeriodoDirectivaSchema = z.object({
      id: IdEntidadSchema,
      fechaInicio: FechaISOSchema,
      // Lo fijado por la asamblea; art. 17 Ley 21.442: no excede 3 años.
      duracionMeses: z
        .number({ required_error: "La duración es obligatoria." })
        .int()
        .min(1, "La duración mínima es 1 mes.")
        .max(36, "El período no puede exceder 36 meses (art. 17 Ley 21.442)."),
      fechaFin: FechaISOSchema.optional(),
      // Fecha en que la comunidad inscribió el período, si lo hizo. Opcional por
      // la misma razón que `referenciaInscripcion`: la ley no exige inscribir la
      // directiva, así que el dato es referencial y su ausencia se persiste como
      // cadena vacía. "" = no aplica (la comunidad no inscribió el período); la
      // columna sigue siendo NOT NULL para no reconstruir una tabla con historia
      // de gobernanza.
      fechaInscripcion: z
        .union([FechaISOSchema, z.literal("")], {
          errorMap: () => ({
            message:
              "Debe ser una fecha con formato AAAA-MM-DD o quedar vacía.",
          }),
        })
        .optional()
        .default(""),
      // Respaldo externo del período (acta o escritura que lo documenta). Opcional:
      // la ley no exige inscribir la directiva en registro alguno, así que el dato
      // es referencial y su ausencia se persiste como cadena vacía.
      referenciaInscripcion: z
        .string()
        .max(280, "La referencia excede el largo permitido.")
        .optional()
        .default(""),
      // true = fechas estimadas pendientes de actualizar desde el libro físico.
      fechasEstimadas: z.boolean().optional(),
      estado: z.enum(["vigente", "cerrado"]),
      actaOrigenId: IdEntidadSchema.optional(),
      // Nómina congelada al cerrar (historia del libro).
      miembros: MiembrosPeriodoSchema,
    })

export type PeriodoDirectiva = z.infer<typeof PeriodoDirectivaSchema>

export const ROLES_PERSONA = [
  "propietario",
  "residente",
  "personal",
  "directiva",
  "contratista",
] as const
export type RolPersona = (typeof ROLES_PERSONA)[number]

/**
 * Roles derivados del Directorio de Gestión Administrativa (`?rolDirectorio=`).
 *
 * SUBCONJUNTO A PROPÓSITO de `ROLES_PERSONA` (S5): `contratista` no pertenece al
 * directorio administrativo de la comunidad. Lo que se declara una sola vez es la
 * DEFINICIÓN —la importan la ruta y la pantalla de gestión, que antes tenían una
 * copia cada una—; los valores no se unifican con los de la persona.
 */
export const ROLES_DIRECTORIO = [
  "propietario",
  "residente",
  "directiva",
  "personal",
] as const satisfies readonly RolPersona[]
export type RolDirectorio = (typeof ROLES_DIRECTORIO)[number]

// --- Acuerdo del comité o de la asamblea (art. 6/15/17/20) ---
//
// El catálogo vivía SOLO en un comentario de `prisma/schema.prisma` y en una decena
// de literales repartidos por rutas y pantallas (hallazgo 10 del informe). Un typo
// en cualquiera de esos sitios compilaba, y el acuerdo aprobado dejaba de habilitar
// el convenio de pago y el corte de servicios con el mensaje «el acuerdo no está
// aprobado» sobre un acuerdo que sí lo estaba.
//
// Decisión explícita: NO se estrecha el contrato de lectura. Lo que se ataca es el
// typo en las comparaciones y en las escrituras, no la forma de leer una fila.

export const ESTADOS_ACUERDO = ["abierto", "aprobado", "rechazado"] as const
export type EstadoAcuerdo = (typeof ESTADOS_ACUERDO)[number]

export const ESTADO_ACUERDO_ABIERTO = "abierto" satisfies EstadoAcuerdo
export const ESTADO_ACUERDO_APROBADO = "aprobado" satisfies EstadoAcuerdo
export const ESTADO_ACUERDO_RECHAZADO = "rechazado" satisfies EstadoAcuerdo

// --- Convenio de pago (F29) y sus cuotas ---
//
// Estos dos catálogos vivían SOLO en un comentario de `prisma/schema.prisma` y en
// literales repartidos por seis archivos (hallazgo 11 del informe): la anulación del
// convenio filtrada por `{ in: ["pendiente","vencida"] }` dejaba viva cualquier
// cuota con un estado impago nuevo, y el deudor seguía pagando un convenio anulado,
// sin error ni test. Los valores no cambian: lo que cambia es que ahora se declaran
// una vez, con sus subconjuntos y su invariante pineada.

export const ESTADOS_CONVENIO_PAGO = [
  "vigente",
  "saldado",
  "incumplido",
  "anulado",
] as const
export type EstadoConvenioPago = (typeof ESTADOS_CONVENIO_PAGO)[number]

/** Lo que se puede anular: los vivos. `saldado` y `anulado` son historia. */
export const ESTADOS_CONVENIO_ANULABLES = [
  "vigente",
  "incumplido",
] as const satisfies readonly EstadoConvenioPago[]

export const ESTADO_CONVENIO_ANULADO = "anulado" satisfies EstadoConvenioPago
export const ESTADO_CONVENIO_SALDADO = "saldado" satisfies EstadoConvenioPago

export const ESTADOS_CUOTA_CONVENIO = [
  "pendiente",
  "pagada",
  "vencida",
  "anulada",
] as const
export type EstadoCuotaConvenio = (typeof ESTADOS_CUOTA_CONVENIO)[number]

/** Lo que se puede anular: las cuotas impagas. Una pagada no se toca. */
export const ESTADOS_CUOTA_ANULABLES = [
  "pendiente",
  "vencida",
] as const satisfies readonly EstadoCuotaConvenio[]

export const ESTADO_CUOTA_ANULADA = "anulada" satisfies EstadoCuotaConvenio

// --- Portal Inmobiliario (PI) ---

// D1 (media por referencia): solo metadatos + URL; jamás payload binario.
export const ImagenReferenciaSchema = z.object({
  nombre: z.string().min(1, "El nombre del archivo es obligatorio."),
  tipoMime: z.string().min(1, "El tipo MIME es obligatorio."),
  tamanoKB: z.number().min(0, "El tamaño no puede ser negativo."),
  url: z
    .string()
    .min(1, "La URL de la imagen es obligatoria.")
    .max(2048, "La URL excede el largo permitido.")
    .refine((valor) => !/^data:/i.test(valor) && !/^blob:/i.test(valor), {
      message:
        "Media por referencia: no se permiten data-URL ni Blob embebidos (D1).",
    }),
})

export const OperacionPortalSchema = z.enum(["venta", "arriendo"])

export const PublicacionPortalSchema = z.object({
  id: IdEntidadSchema,
  unidadId: IdEntidadSchema,
  operacion: OperacionPortalSchema,
  precio: z
    .number({ required_error: "El precio es obligatorio." })
    .min(0, "El precio no puede ser negativo."),
  moneda: z.enum(["CLP", "UF"]).optional(),
  dormitorios: z.number().int().min(0).optional(),
  banos: z.number().int().min(0).optional(),
  etiquetaEstado: z.string().optional(),
  descripcion: z.string().optional(),
  urlMapa: z
    .string()
    .url("La URL del mapa no es válida.")
    .or(z.literal(""))
    .optional(),
  condicionesContractuales: z.string().optional(),
  imagenes: z.array(ImagenReferenciaSchema),
  activa: z.boolean({ required_error: "El estado activo es obligatorio." }),
  fechaPublicacion: FechaISOSchema,
})

export const LeadPortalSchema = z.object({
  id: IdEntidadSchema,
  publicacionId: IdEntidadSchema,
  nombreContacto: z.string().min(1, "El nombre de contacto es obligatorio."),
  contacto: z
    .string()
    .min(1, "El contacto (teléfono o correo) es obligatorio."),
  mensaje: z.string().optional(),
  fecha: FechaISOSchema,
  atendido: z.boolean({ required_error: "El estado atendido es obligatorio." }),
})

/**
 * Canal de una notificación in-app. El valor existe en el código —no como literal
 * suelto en cada escritor— porque hoy es el único: agregar un canal real obliga a
 * tocar esta constante y el compilador señala a los ocho escritores (hallazgo 15
 * del informe). El `@default` de Prisma lo repite: está anotado en el schema.
 */
export const CANAL_NOTIFICACION_EMAIL_SIMULADO = "email_simulado"

// D3 (notificaciones simuladas): bandeja in-app con canal email_simulado.
export const NotificacionSchema = z.object({
  id: IdEntidadSchema,
  destinatarioRol: z.enum([
    "administracion",
    "propietario",
    "residente",
    "directiva",
    "personal",
  ]),
  destinatarioPersonaId: z.string().optional(),
  // F5: unidad del destinatario para segmentar una difusión al rol; ausente = difusión sin unidad.
  unidadId: IdEntidadSchema.optional(),
  asunto: z.string().min(1, "El asunto es obligatorio."),
  cuerpo: z.string().min(1, "El cuerpo es obligatorio."),
  canal: z.literal(CANAL_NOTIFICACION_EMAIL_SIMULADO),
  moduloOrigen: z.string().min(1),
  fecha: FechaISOSchema,
  leida: z.boolean(),
  // ISO de la primera lectura; ausente = no leída (métrica enviados/leídos, sin tasa de apertura).
  fechaLectura: FechaISOSchema.optional(),
})

// --- Comunicación con Vecinos (CO) ---

export const CATEGORIAS_PLANTILLA_CO = [
  "comunidad",
  "urgente",
  "cobranza",
  "informacion",
  "onboarding",
] as const
export const CategoriaPlantillaCOSchema = z.enum(CATEGORIAS_PLANTILLA_CO)

// Maestro de Mensajes Prefijados: cuerpo soporta variables dinámicas
// [Nombre_Usuario], [Nombre_Torre] y [Nombre_Comunidad] (se resuelven al enviar).
export const PlantillaCOSchema = z.object({
  id: IdEntidadSchema,
  nombre: z
    .string({ required_error: "El nombre de la plantilla es obligatorio." })
    .min(1, "El nombre de la plantilla es obligatorio."),
  categoria: CategoriaPlantillaCOSchema,
  asunto: z
    .string({ required_error: "El asunto es obligatorio." })
    .min(1, "El asunto es obligatorio."),
  cuerpo: z
    .string({ required_error: "El cuerpo es obligatorio." })
    .min(1, "El cuerpo es obligatorio."),
})

export const DestinatarioEnvioSchema = z.object({
  personaId: IdEntidadSchema,
  unidadId: z.string().optional(),
})

export const EnvioCOSchema = z.object({
  id: IdEntidadSchema,
  asunto: z
    .string({ required_error: "El asunto es obligatorio." })
    .min(1, "El asunto es obligatorio."),
  cuerpo: z
    .string({ required_error: "El cuerpo es obligatorio." })
    .min(1, "El cuerpo es obligatorio."),
  plantillaId: IdEntidadSchema.optional(),
  destinatarios: z
    .array(DestinatarioEnvioSchema)
    .min(1, "El envío requiere al menos un destinatario."),
  fechaEnvio: FechaISOSchema,
  lecturas: z.array(IdEntidadSchema),
})

// Desglose nominativo de lecturas de un envío (change co-lectura-residente, D5):
// una pareja persona/fecha por destinatario. Reservado al administrador y sin
// exportación; no incluye RUT, IP ni user-agent (D6).
export const LecturaEnvioCOSchema = z.object({
  personaId: IdEntidadSchema,
  leidoEn: z.string().nullable(),
})

export const ClasificacionBuzonSchema = z.enum([
  "felicitacion",
  "sugerencia",
  "reclamo",
])
export const EstadoBuzonCOSchema = z.enum([
  "recibido",
  "en_gestion",
  "resuelto",
  "cerrado",
])

export const RespuestaBuzonCOSchema = z.object({
  id: IdEntidadSchema,
  autor: z.string().min(1, "El autor de la respuesta es obligatorio."),
  texto: z.string().min(1, "El texto de la respuesta es obligatorio."),
  compromisos: z.string().optional(),
  fecha: FechaISOSchema,
})

// Buzón de Interacción Ciudadana: ciclo ciudadano propio (Recibido → En Gestión
// → Resuelto → Cerrado). El workflow operativo vive en GE vía mensajeBuzonId.
export const MensajeBuzonCOSchema = z.object({
  id: IdEntidadSchema,
  folio: z
    .string({ required_error: "El folio de seguimiento es obligatorio." })
    .min(1, "El folio de seguimiento es obligatorio."),
  clasificacion: ClasificacionBuzonSchema,
  reportantePersonaId: IdEntidadSchema.optional(),
  reportanteNombre: z
    .string()
    .min(1, "El nombre del reportante es obligatorio."),
  unidadId: z.string().optional(),
  asunto: z.string().min(1, "El asunto es obligatorio."),
  cuerpo: z.string().min(1, "El cuerpo del mensaje es obligatorio."),
  visibilidadComite: z.boolean({
    required_error: "El flag de visibilidad para el Comité es obligatorio.",
  }),
  fechaIngreso: FechaISOSchema,
  estado: EstadoBuzonCOSchema,
  respuestas: z.array(RespuestaBuzonCOSchema),
})

// --- Gestión Administrativa (AD) ---

// Controles de privacidad/comunicación del propietario sobre su unidad.
// Default al leer sin registro: {residenteVeActas:false}
// `residenteVeMorosidad` y `alertasResidentesActivas` se retiraron de la superficie el
// 2026-11-07 (decisión owner): ninguna ruta las obedecía, así que el contrato dejó de
// prometerlas. Las columnas siguen en la base marcadas @deprecated; borrarlas exige una
// migración con datos en SQLite, que es decisión aparte.
export const ControlPropiedadSchema = z.object({
  id: IdEntidadSchema,
  unidadId: IdEntidadSchema,
  residenteVeActas: z.boolean({
    required_error: "El flag de actas visibles es obligatorio.",
  }),
  // Borrado lógico (decisión owner 2026-10-21): al ausentarse se asume "vigente";
  // "desestimada" solo lo escribe el DELETE (borrado lógico con archivo).
  estado: z
    .enum(["vigente", "desestimada"])
    .default("vigente")
    .optional(),
})

// --- Gestión de Directiva (GD) ---

export const EstadoActaSchema = z.enum(["borrador", "publicada", "desestimada"])

export const ActaGDSchema = z.object({
  id: IdEntidadSchema,
  fecha: FechaISOSchema,
  hora: z
    .string({ required_error: "La hora es obligatoria." })
    .regex(/^\d{2}:\d{2}$/, "La hora debe tener formato HH:MM."),
  lugar: z
    .string({ required_error: "El lugar es obligatorio." })
    .min(1, "El lugar es obligatorio."),
  tablaTemas: z.array(z.string()),
  // Miembros de la directiva (personas con datosGobernanza)
  presentes: z.array(IdEntidadSchema),
  ausentes: z.array(IdEntidadSchema),
  invitados: z.array(z.string()),
  minuta: z.string(),
  // Soporte documental por referencia (D1): acta escaneada o imágenes.
  adjuntos: z.array(ImagenReferenciaSchema),
  estado: EstadoActaSchema,
  // Firmas de aprobación de miembros de la directiva vigente.
  aprobaciones: z.array(IdEntidadSchema),
  fechaPublicacion: FechaISOSchema.optional(),
  // Referencia de publicación en el Visor de Mensajes (CV): "pendiente" hasta
  // publicar el aviso; luego el id del aviso creado (materializado por CV).
  avisoCVReferencia: z.string().optional(),
  // Período vigente al crear el acta (trazabilidad del libro).
  periodoId: IdEntidadSchema.optional(),
  // Folio del libro de actas (`AD-<año>-<correlativo>`, Ley 21.442 art. 15).
  // Opcional para que los payloads existentes sigan validando: lo asigna el
  // servidor al crear el acta y el cliente nunca lo decide.
  folio: z.string().optional(),
})

// --- Registro de Acuerdos de gobernanza (U3 de la serie de pruebas manuales) ---

/** Cuerpos que adoptan acuerdos: el comité y la asamblea. */
/**
 * Cuerpos que adoptan un acuerdo: el comité (art. 6/17/20) y la asamblea (art. 15).
 *
 * Definición única: la valida `CuerpoAcuerdoSchema` sobre la fila persistida, la
 * usan los acuerdos y el presupuesto (`CUERPOS_DEL_PRESUPUESTO` y
 * `CUERPOS_DEL_ACUERDO` en `lib/` son la MISMA referencia, no copias). Antes había
 * tres listas y la de `lib/acuerdos.ts` no la importaba nadie: parecía canónica y
 * no gobernaba nada (hallazgo 7 del informe).
 */
export const CUERPOS_DEL_ACUERDO = ["comite", "asamblea"] as const
export const CuerpoAcuerdoSchema = z.enum(CUERPOS_DEL_ACUERDO)
export type CuerpoDelAcuerdo = (typeof CUERPOS_DEL_ACUERDO)[number]

/**
 * Modalidad de un acuerdo: cómo se celebró.
 *
 * Definición única: la valida `ModalidadAcuerdoSchema` sobre la fila persistida y
 * `MODALIDADES_DEL_ACUERDO` en `lib/acuerdos.ts` es la MISMA referencia. Antes esta
 * tupla era una copia inerte: nadie la importaba y la validación real era un
 * `z.enum` inline sin relación con ella (hallazgo 8 del informe).
 */
export const MODALIDADES_DEL_ACUERDO = ["electronica", "presencial"] as const
export const ModalidadAcuerdoSchema = z.enum(MODALIDADES_DEL_ACUERDO)
export type ModalidadDelAcuerdo = (typeof MODALIDADES_DEL_ACUERDO)[number]

/**
 * Reglas de quórum que el acuerdo puede declarar como APLICADAS. La ley reparte
 * la competencia (corte de servicios → comité, art. 20 N°9; convenio de pago →
 * comité, art. 6) y el reglamento de cada comunidad define quién aprueba su
 * presupuesto: el registro conserva la regla, no la asume.
 */
export const QuorumAcuerdoSchema = z.enum([
  "un_voto_por_miembro",
  "mayoria_absoluta_presentes",
  "mayoria_absoluta_derechos",
  "mayoria_reforzada_derechos",
])

/**
 * Alta de un acuerdo. El `id`, el folio, la fecha, el estado inicial y quién lo
 * registra los decide el servidor: nunca vienen del cliente.
 */
export const AcuerdoSchema = z
  .object({
    cuerpo: CuerpoAcuerdoSchema,
    materia: z
      .string({ required_error: "La materia del acuerdo es obligatoria." })
      .trim()
      .min(5, "La materia debe decir qué se acuerda.")
      .max(300, "La materia no puede superar los 300 caracteres."),
    quorumRequerido: QuorumAcuerdoSchema,
    // Modalidad del acuerdo (S2/S4): `presencial` se cierra con el resultado
    // proclamado en la sala y su acta firmada archivada; `electronica` se
    // resuelve con los votos. Opcional y SIN default en zod: si el cuerpo no la
    // trae, la columna aplica su default de base (`electronica`) — el camino
    // electrónico queda idéntico incluso a nivel de fila.
    modalidad: ModalidadAcuerdoSchema.optional(),
    // Acta que respalda la sesión (asamblea) o la reunión (comité), si consta.
    actaId: IdEntidadSchema.optional(),
  })
  .superRefine((datos, ctx) => {
    // La regla y el cuerpo no son independientes: el comité vota por miembro
    // (art. 17) y la asamblea pondera por prorrateo (art. 15). Un acuerdo con
    // la regla del otro cuerpo no se puede computar, así que se rechaza al alta.
    const reglaDeComite = datos.quorumRequerido === "un_voto_por_miembro"
    if (datos.cuerpo === "comite" && !reglaDeComite) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quorumRequerido"],
        message:
          "El comité vota por miembro: la regla de un acuerdo del comité es un_voto_por_miembro.",
      })
    }
    if (datos.cuerpo === "asamblea" && reglaDeComite) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quorumRequerido"],
        message:
          "La asamblea vota ponderada por prorrateo: la regla de un acuerdo de asamblea no puede ser un_voto_por_miembro.",
      })
    }
  })

/**
 * Emisión de UN voto. El votante no viene en el cuerpo: se deriva de la sesión
 * (Maestro de Personas + vínculos en la base), así que el cliente no puede
 * votar por otro. El resto de la fila (peso, unidad, fecha, folio) lo pone el
 * servidor.
 */
export const VotoAcuerdoSchema = z.object({
  decision: z.enum(["a_favor", "en_contra", "abstencion"], {
    required_error: "La decisión del voto es obligatoria.",
  }),
})

// --- Convenio de pago de deuda de gastos comunes (F29 — Ley 21.442 art. 6) ---

/**
 * Términos con los que se suscribe un convenio de pago de la deuda de gastos
 * comunes. La ley faculta al administrador a celebrarlo exigiendo ACUERDO DEL
 * COMITÉ y el pago de la PRIMERA CUOTA al suscribir; por eso `acuerdoId` es
 * obligatorio y `primeraCuota` no es opcional.
 *
 * El `id`, la fecha de suscripción, el estado y quién lo registra los decide el
 * servidor: nunca vienen del cliente. Las cuotas no se envían: las arma la regla
 * pura `cuotasDelConvenio` a partir de estos cuatro números.
 */
export const ConvenioPagoCreacionSchema = z
  .object({
    unidadId: IdEntidadSchema,
    personaId: IdEntidadSchema,
    acuerdoId: IdEntidadSchema,
    montoTotal: z
      .number({ required_error: "El monto total es obligatorio." })
      .finite("El monto total debe ser un número finito.")
      .positive("El monto total debe ser mayor a cero."),
    numeroCuotas: z
      .number({ required_error: "El número de cuotas es obligatorio." })
      .int("El número de cuotas debe ser un entero.")
      .min(1, "El convenio debe tener al menos una cuota mensual del saldo."),
    primeraCuota: z
      .number({ required_error: "La primera cuota es obligatoria." })
      .finite("La primera cuota debe ser un número finito.")
      .positive("La primera cuota debe ser mayor a cero."),
    observaciones: z
      .string()
      .trim()
      .max(500, "Las observaciones no pueden superar los 500 caracteres.")
      .optional(),
  })
  .superRefine((datos, ctx) => {
    // La primera cuota se paga al suscribir: no puede superar lo que se debe.
    if (datos.primeraCuota > datos.montoTotal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["primeraCuota"],
        message: "La primera cuota no puede superar el monto total del convenio.",
      })
      return
    }
    // El saldo se reparte en cuotas de al menos un centavo (la regla pura rechaza
    // el mismo borde: esto lo vuelve un 400 con el campo nombrado, no un 500).
    const saldoCentavos =
      Math.round(datos.montoTotal * 100) - Math.round(datos.primeraCuota * 100)
    if (saldoCentavos > 0 && saldoCentavos < datos.numeroCuotas) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["numeroCuotas"],
        message:
          "La primera cuota deja un saldo que no alcanza para cuotas de al menos un centavo.",
      })
    }
  })

/**
 * Pago de UNA cuota del convenio. El `numero` 0 es la primera cuota, que nace
 * pagada al suscribir: la ruta responde 409 sin recalcular nada, porque el
 * convenio no puede cobrar dos veces el mismo dinero.
 */
export const PagoCuotaConvenioSchema = z.object({
  convenioId: IdEntidadSchema,
  numero: z
    .number({ required_error: "El número de cuota es obligatorio." })
    .int("El número de cuota debe ser un entero.")
    .min(0, "El número de cuota no puede ser negativo."),
})

/**
 * Tope del archivo que viaja en base64 (~15 MB de PDF).
 *
 * Es el tope del CUERPO de la petición, no una regla de negocio: un escaneo de un
 * convenio de una hoja entra muchas veces por debajo. Sin tope, un cuerpo enorme
 * se decodifica entero en memoria antes de saber si es un PDF.
 */
export const MAXIMO_BASE64_DEL_PAPEL = 20_000_000

/**
 * Alta del PAPEL FIRMADO de un convenio (F29 · V5).
 *
 * El convenio se firma a mano y la administración lo escanea: el archivo viaja en
 * base64 porque el cuerpo de la petición es JSON (sin `multipart` ni una librería
 * de subida), y NO se persiste —se sube al depósito privado y en la base quedan los
 * metadatos y la ruta—. El `nombreArchivo` es el que elige quien sube el escaneo;
 * el servidor lo sanea antes de archivarlo y de servirlo en una cabecera.
 */
export const ConvenioDocumentoSchema = z.object({
  convenioId: IdEntidadSchema,
  nombreArchivo: z
    .string({ required_error: "El nombre del archivo es obligatorio." })
    .trim()
    .min(1, "El nombre del archivo es obligatorio.")
    .max(200, "El nombre del archivo no puede superar los 200 caracteres."),
  contenidoBase64: z
    .string({ required_error: "El contenido del archivo es obligatorio." })
    .min(1, "El contenido del archivo es obligatorio.")
    .max(
      MAXIMO_BASE64_DEL_PAPEL,
      "El archivo supera el tamaño máximo que se puede subir."
    ),
})

export type ConvenioPagoCreacion = z.infer<typeof ConvenioPagoCreacionSchema>
export type PagoCuotaConvenio = z.infer<typeof PagoCuotaConvenioSchema>
export type ConvenioDocumento = z.infer<typeof ConvenioDocumentoSchema>

// --- Conciliación bancaria por importación de cartola (F30) ---

/**
 * Importación de una cartola (decisión D1: sin integración con el banco; se
 * importa el archivo que el banco ya exporta).
 *
 * El archivo viaja como TEXTO, no como multipart: la ruta no guarda el archivo —
 * guarda las filas que pudo leer y su estado de conciliación—, así que no hay
 * binario que almacenar. El nombre del archivo es lo único que conserva el origen
 * del dato, y por eso es obligatorio.
 *
 * El tope de tamaño es el del cuerpo de la petición, no una regla de negocio: una
 * cartola mensual entra varias veces por debajo de ese número.
 */
export const ConciliacionImportacionSchema = z.object({
  nombreArchivo: z
    .string({ required_error: "El nombre del archivo es obligatorio." })
    .trim()
    .min(1, "El nombre del archivo es obligatorio.")
    .max(200, "El nombre del archivo no puede superar los 200 caracteres."),
  contenido: z
    .string({ required_error: "El contenido de la cartola es obligatorio." })
    .min(1, "El contenido de la cartola es obligatorio.")
    .max(
      5_000_000,
      "El contenido de la cartola no puede superar los 5.000.000 de caracteres."
    ),
})

/**
 * Resolución manual de un movimiento que quedó en la cola. La referencia es el
 * registro con el que la persona lo ata (un folio, el id de un egreso o el dato
 * que el banco no trajo): el sistema no la inventa ni la deduce del texto libre.
 */
export const ConciliacionResolucionSchema = z.object({
  movimientoId: IdEntidadSchema,
  cargoReferencia: z
    .string({ required_error: "La referencia del cargo es obligatoria." })
    .trim()
    .min(1, "La referencia del cargo es obligatoria.")
    .max(200, "La referencia del cargo no puede superar los 200 caracteres."),
})

export type ConciliacionImportacion = z.infer<typeof ConciliacionImportacionSchema>
export type ConciliacionResolucion = z.infer<typeof ConciliacionResolucionSchema>

// --- Corte de servicios por morosidad (F28 — Ley 21.442 art. 20 N°9) ---

/**
 * Los tres servicios que la ley deja suspender. El contrato del cuerpo es el
 * mismo que la regla pura (`SERVICIOS_CORTABLES` de `lib/cortes-servicio.ts`): un
 * servicio fuera de la lista no se puede preavisar ni por error de tipeo.
 */
export const ServicioCortableSchema = z.enum(
  ["electricidad", "telecomunicaciones", "calefaccion"],
  { required_error: "El servicio a cortar es obligatorio." }
)

/**
 * Preaviso del corte. La ley exige AVISO AL DEUDOR con cinco días corridos y
 * acuerdo del Comité: por eso `acuerdoId` es obligatorio.
 *
 * La MOROSIDAD no viaja en el cuerpo: `cuotasImpagas` y `montoAdeudado` los deriva
 * el servidor de los cobros de la unidad (`morosidadPorUnidad` de
 * `lib/finanzas-utils.ts`), porque el número que habilita el corte es un HECHO de
 * la base y no algo que declare quien pide el corte —si el cliente lo declarara,
 * bastaría con mandar tres cuotas para un deudor de una y el corte ilegal pasaría
 * el trámite—. Los campos que un cliente viejo siga enviando se descartan: no
 * cambian el dictamen ni la fila.
 *
 * El `id`, la fecha del preaviso, la fecha habilitada (`preaviso + 5 días
 * corridos`), el estado inicial y quién lo registra los decide el servidor: nunca
 * vienen del cliente. `electrodependiente` tampoco viene: se lee de la unidad,
 * porque una prohibición legal no se declara en el cuerpo de la petición.
 */
export const CorteServicioPreavisoSchema = z.object({
  unidadId: IdEntidadSchema,
  servicio: ServicioCortableSchema,
  acuerdoId: IdEntidadSchema,
})

/** Ejecución del corte ya preavisado: el cliente nombra la fila y nada más. */
export const CorteServicioEjecucionSchema = z.object({
  corteId: IdEntidadSchema,
})

/**
 * Revocación del corte: por pago de la deuda (reposición al día hábil siguiente)
 * o por error del trámite. El motivo es obligatorio porque la revocación deja sin
 * efecto un acto administrativo y la bitácora tiene que decir por qué.
 */
export const CorteServicioRevocacionSchema = z.object({
  corteId: IdEntidadSchema,
  motivo: z
    .string({ required_error: "El motivo de la revocación es obligatorio." })
    .trim()
    .min(5, "El motivo de la revocación debe explicar por qué se deja sin efecto.")
    .max(500, "El motivo de la revocación no puede superar los 500 caracteres."),
})

export type CorteServicioPreaviso = z.infer<typeof CorteServicioPreavisoSchema>
export type CorteServicioEjecucion = z.infer<typeof CorteServicioEjecucionSchema>
export type CorteServicioRevocacion = z.infer<
  typeof CorteServicioRevocacionSchema
>

export const MensajeDocumentoInvalido =
  "RUT inválido (dígito verificador incorrecto) o pasaporte con formato no válido."

const DocumentoIdentidadSchema = z
  .string({ required_error: "El RUT o pasaporte es obligatorio." })
  .min(1, "El RUT o pasaporte es obligatorio.")
  .refine((valor) => validarDocumentoIdentidad(valor), {
    message: MensajeDocumentoInvalido,
  })

// --- Estado de cuenta de la persona (MP) ---
//
// `Persona.estadoCuenta` es `String` en `prisma/schema.prisma` (el schema no tiene
// ningún `enum`), así que el catálogo ES esta tupla: la validación del alta/edición
// (`PersonaSchema`), el rechazo del filtro `?estadoCuenta=` de la ruta, el tipo de la
// semilla (`data/comunidad/personas.ts`) y las etiquetas de la pantalla salen de acá.
//
// Auditoría `odd/auditorias/catalogos-y-estados.md` (hallazgo 3): antes eran cinco
// copias sin relación, y la pantalla ya pagó el defecto —filtró con los plurales
// `activos|inactivos|bloqueados` contra el dato `activa|inactiva|bloqueada`, así que
// el filtro y sus contadores no coincidían con nadie—. Los valores son SINGULARES a
// propósito: el plural describe el filtro, no la fila.

/** La cuenta con acceso: es el filtro que usan los guards y las semillas. */
export const ESTADO_CUENTA_ACTIVA = "activa"

export const ESTADOS_CUENTA_PERSONA = [ESTADO_CUENTA_ACTIVA, "inactiva", "bloqueada"] as const
export const EstadoCuentaPersonaSchema = z.enum(ESTADOS_CUENTA_PERSONA, {
  required_error: "El estado de cuenta es obligatorio.",
  invalid_type_error: "Estado de cuenta inválido.",
})
export type EstadoCuentaPersona = (typeof ESTADOS_CUENTA_PERSONA)[number]

/**
 * ¿Es un estado de cuenta de persona? Es el validador del filtro `?estadoCuenta=` de
 * `app/api/personas/route.ts`, que acepta varios valores en CSV: un valor fuera del
 * catálogo es un 400, nunca una lista vacía que parezca «no hay nadie».
 */
export function esEstadoCuentaPersona(valor: string): valor is EstadoCuentaPersona {
  return (ESTADOS_CUENTA_PERSONA as readonly string[]).includes(valor)
}

export const PersonaSchema = z.object({
  id: IdEntidadSchema,
  rut: DocumentoIdentidadSchema,
  nombreCompleto: z
    .string({ required_error: "El nombre completo es obligatorio." })
    .min(1, "El nombre completo es obligatorio."),
  nombres: z
    .string({ required_error: "Los nombres son obligatorios." })
    .min(1, "Los nombres son obligatorios."),
  apellidos: z
    .string({ required_error: "Los apellidos son obligatorios." })
    .min(1, "Los apellidos son obligatorios."),
  email: z
    .string({ required_error: "El correo electrónico es obligatorio." })
    .email("El correo electrónico no es válido."),
  telefonoMovil: z
    .string({ required_error: "El teléfono móvil es obligatorio." })
    .min(1, "El teléfono móvil es obligatorio."),
  telefonoFijo: z.string().optional(),
  fotografiaUrl: z.string().optional(),
  estadoCuenta: EstadoCuentaPersonaSchema,
  condicionesEspecialesIds: z.array(z.string()),
  roles: z.array(z.enum(ROLES_PERSONA)),
  vinculosUnidad: z.array(VinculoUnidadSchema).optional(),
  datosLaborales: ExtensionLaboralSchema.optional(),
  datosGobernanza: ExtensionGobernanzaSchema.optional(),
  // CV: habilitación especial para crear mensajes manuales en el visor.
  permiteCreacionManualCV: z.boolean().optional(),
})

// --- Gestión de Solicitudes (GE) ---

export const TIPOS_SOLICITUD_GE = ["insumos", "grabaciones", "buzon"] as const
export const TipoSolicitudGESchema = z.enum(TIPOS_SOLICITUD_GE)

// Workflow NSGC §1.4: Nuevo → En Revisión (auto al abrir) → Requiere Acción
// Vecino ↔ En Proceso → Resuelto / Cerrado.
export const ESTADOS_SOLICITUD_GE = [
  "nuevo",
  "en_revision",
  "requiere_accion_vecino",
  "en_proceso",
  "resuelto",
  "cerrado",
] as const
export const EstadoSolicitudGESchema = z.enum(ESTADOS_SOLICITUD_GE)

export const ComentarioGESchema = z.object({
  id: IdEntidadSchema,
  autorRol: z.enum(["administracion", "solicitante"]),
  texto: z.string().min(1, "El comentario no puede estar vacío."),
  // Timestamp ISO completo: alimenta el cálculo de SLA.
  fecha: z
    .string({ required_error: "La fecha del comentario es obligatoria." })
    .min(1, "La fecha del comentario es obligatoria."),
})

export const CambioEstadoGESchema = z.object({
  de: EstadoSolicitudGESchema.optional(),
  a: EstadoSolicitudGESchema,
  fecha: z.string().min(1, "La fecha del cambio es obligatoria."),
})

export const DetalleGrabacionesSchema = z.object({
  fechaSuceso: FechaISOSchema,
  horaSuceso: z
    .string({ required_error: "La hora del suceso es obligatoria." })
    .regex(/^\d{2}:\d{2}$/, "La hora del suceso debe tener formato HH:MM."),
  justificacion: z
    .string({ required_error: "La justificación es obligatoria." })
    .min(
      20,
      "La justificación debe detallar motivo y contexto (mínimo 20 caracteres)."
    ),
})

export const DetalleInsumosSchema = z.object({
  areaDestino: z.string().min(1, "El área de destino es obligatoria."),
  // Referencia pendiente a IR (catálogo de materiales aún no implementado).
  materialSolicitado: z
    .string()
    .min(1, "El material solicitado es obligatorio."),
})

export const SolicitudGESchema = z.object({
  id: IdEntidadSchema,
  folio: z
    .string({ required_error: "El folio es obligatorio." })
    .min(1, "El folio es obligatorio."),
  tipo: TipoSolicitudGESchema,
  titulo: z
    .string({ required_error: "El título es obligatorio." })
    .min(1, "El título es obligatorio."),
  descripcion: z
    .string({ required_error: "La descripción es obligatoria." })
    .min(1, "La descripción es obligatoria."),
  solicitantePersonaId: IdEntidadSchema.optional(),
  unidadId: IdEntidadSchema.optional(),
  estado: EstadoSolicitudGESchema,
  fechaCreacion: FechaISOSchema,
  comentarios: z.array(ComentarioGESchema),
  detalleGrabaciones: DetalleGrabacionesSchema.optional(),
  detalleInsumos: DetalleInsumosSchema.optional(),
  mensajeBuzonId: IdEntidadSchema.optional(),
  resolucion: z.string().optional(),
  fechaCierre: FechaISOSchema.optional(),
  historialEstados: z.array(CambioEstadoGESchema),
})

// --- Inventario y Recursos (IR) ---

export const CATEGORIAS_RECURSO_IR = [
  "infraestructura",
  "mobiliario",
  "insumo",
  "epp",
  "acceso",
] as const
export const CategoriaRecursoIRSchema = z.enum(CATEGORIAS_RECURSO_IR)

export const ESTADOS_ACTIVO_IR = [
  "disponible",
  "en_uso",
  "reparacion",
  "baja",
] as const
export const EstadoActivoIRSchema = z.enum(ESTADOS_ACTIVO_IR)

// Referencia D1: ficha técnica y facturas solo por URL (jamás base64/Blob).
const UrlReferenciaIRSchema = z
  .string()
  .max(2048, "La URL excede el largo permitido.")
  .refine((valor) => !/^data:/i.test(valor) && !/^blob:/i.test(valor), {
    message:
      "Media por referencia (D1): no se permiten data-URL ni Blob embebidos.",
  })

export const RecursoIRSchema = z.object({
  id: IdEntidadSchema,
  // Código de inventario IR-A-#### (auto-generado al alta).
  codigo: z
    .string()
    .min(1, "El código de inventario es obligatorio.")
    .optional(),
  nombre: z
    .string({ required_error: "El nombre del recurso es obligatorio." })
    .min(1, "El nombre del recurso es obligatorio."),
  categoria: CategoriaRecursoIRSchema,
  marca: z.string().optional(),
  modelo: z.string().optional(),
  descripcion: z.string().optional(),
  fichaTecnicaUrl: UrlReferenciaIRSchema.optional(),
  // Ubicación EF (infraestructura exige micro sector o unidad; llave exige unidad).
  microSectorId: IdEntidadSchema.optional(),
  unidadId: IdEntidadSchema.optional(),
  responsablePersonaId: IdEntidadSchema.optional(),
  estadoActivo: EstadoActivoIRSchema,
  // Insumos (stock)
  unidadMedidaId: IdEntidadSchema.optional(),
  stock: z
    .number({ required_error: "El stock es obligatorio." })
    .min(0, "El stock no puede ser negativo."),
  esCritico: z.boolean({
    required_error: "El flag de stock crítico es obligatorio.",
  }),
  umbralCritico: z
    .number()
    .min(0, "El umbral no puede ser negativo.")
    .optional(),
  // Ingreso (compras): proveedor/garantía/factura como metadatos.
  proveedor: z.string().optional(),
  numeroFactura: z.string().optional(),
  facturaUrl: UrlReferenciaIRSchema.optional(),
  garantiaHasta: FechaISOSchema.optional(),
  // EPP
  talla: z.string().optional(),
  renovacionMeses: z
    .number()
    .int()
    .positive("La renovación debe ser al menos 1 mes.")
    .optional(),
  // Accesos: quién tiene qué (asignación vigente).
  asignacionActual: z
    .object({
      personaId: IdEntidadSchema,
      fecha: FechaISOSchema,
    })
    .optional(),
  cargoFIReferencia: z.literal("pendiente").optional(),
})

export const ESTADOS_SOLICITUD_INSUMO_IR = [
  "pendiente",
  "entregada",
  "rechazada",
] as const
export const EstadoSolicitudInsumoIRSchema = z.enum(ESTADOS_SOLICITUD_INSUMO_IR)

export const ESTADOS_COMODIN_IR = [
  "no_comodin",
  "pendiente",
  "aprobada_creada",
  "sustituida",
  "rechazada",
] as const
export const EstadoComodinIRSchema = z.enum(ESTADOS_COMODIN_IR)

// Comodín: artículo fuera de catálogo con descripción y justificación extendida.
export const ComodinIRSchema = z.object({
  descripcionArticulo: z
    .string({ required_error: "La descripción del artículo es obligatoria." })
    .min(1, "La descripción del artículo es obligatoria."),
  justificacion: z
    .string({ required_error: "La justificación es obligatoria." })
    .min(
      20,
      "La justificación debe detallar el motivo (mínimo 20 caracteres)."
    ),
})

// Decisiones de resolución de un comodín (las mismas tres del store legacy).
export const ACCIONES_RESOLUCION_COMODIN_IR = [
  "aprobar_crear",
  "sustituir",
  "rechazar",
] as const
export const AccionResolucionComodinIRSchema = z.enum(
  ACCIONES_RESOLUCION_COMODIN_IR
)

/**
 * Body de `POST /api/ir/solicitudes-insumo/[id]/resolver-comodin`.
 *
 * Solo valida la FORMA: las reglas de negocio (sustituto obligatorio en
 * `sustituir`, justificación obligatoria en `rechazar`) viven en la ruta para
 * devolver el mensaje legacy exacto de cada caso.
 */
export const ResolverComodinIRSchema = z.object({
  accion: AccionResolucionComodinIRSchema,
  recursoSustitutoId: IdEntidadSchema.optional(),
  justificacion: z.string().trim().optional(),
})

export const SolicitudInsumoIRSchema = z.object({
  id: IdEntidadSchema,
  folio: z
    .string({ required_error: "El folio es obligatorio." })
    .min(1, "El folio es obligatorio."),
  solicitantePersonaId: IdEntidadSchema,
  recursoInsumoId: IdEntidadSchema.optional(),
  comodin: ComodinIRSchema.optional(),
  // Artículo similar asignado al resolver un comodín por sustitución.
  recursoSustitutoId: IdEntidadSchema.optional(),
  estadoComodin: EstadoComodinIRSchema,
  cantidad: z
    .number({ required_error: "La cantidad es obligatoria." })
    .positive("La cantidad debe ser mayor a cero."),
  areaDestino: z
    .string({ required_error: "El área de destino es obligatoria." })
    .min(1, "El área de destino es obligatoria."),
  estado: EstadoSolicitudInsumoIRSchema,
  fechaSolicitud: FechaISOSchema,
  entregaFecha: FechaISOSchema.optional(),
  rechazoJustificacion: z.string().optional(),
})

export const ESTADOS_EPP_IR = ["nuevo", "usado", "renovar"] as const
export const EstadoEPPIRSchema = z.enum(ESTADOS_EPP_IR)

export const EntregaEPPSchema = z.object({
  id: IdEntidadSchema,
  recursoId: IdEntidadSchema,
  personaId: IdEntidadSchema,
  fechaEntrega: FechaISOSchema,
  talla: z.string().optional(),
  estado: EstadoEPPIRSchema,
  proximaRenovacion: FechaISOSchema.optional(),
})

// --- Infracciones y Multas (IN) ---

export const CATEGORIAS_INFRACCION_IN = ["leve", "grave", "gravisima"] as const
export const CategoriaInfraccionINSchema = z.enum(CATEGORIAS_INFRACCION_IN)

export const TIPOS_SANCION_IN = ["monto_fijo", "porcentaje_gc"] as const
export const TipoSancionINSchema = z.enum(TIPOS_SANCION_IN)

// Catálogo parametrizable de faltas al Reglamento de Copropiedad.
export const TipoInfraccionINSchema = z.object({
  id: IdEntidadSchema,
  nombre: z
    .string({ required_error: "El nombre de la infracción es obligatorio." })
    .min(1, "El nombre de la infracción es obligatorio."),
  categoria: CategoriaInfraccionINSchema,
  tipoSancion: TipoSancionINSchema,
  valor: z
    .number({
      required_error: "El monto/valor asociado a la sanción es obligatorio.",
    })
    .min(0, "El valor no puede ser negativo."),
  // S1 — ancla legal del monto: artículo del reglamento o acta que lo fija.
  // Opcional para no invalidar las filas ya cargadas ni los llamadores actuales.
  referenciaLegal: z
    .string()
    .trim()
    .max(300, "La referencia legal no puede superar los 300 caracteres.")
    .optional(),
})

export const ESTADOS_INFRACCION_IN = [
  "en_revision",
  "apelada",
  "aplicada",
  "desestimada",
] as const
export const EstadoInfraccionINSchema = z.enum(ESTADOS_INFRACCION_IN)

/**
 * Las infracciones que todavía no se resolvieron: se pueden aplicar o desestimar.
 *
 * SUBCONJUNTO A PROPÓSITO (S5): con un estado nuevo (`prescrita`, por ejemplo) el
 * guard de `aplicar` y el de `desestimar` tienen que decidir de qué lado cae, y el
 * test de la invariante (`todo estado está en trámite o resuelto, nunca en los
 * dos`) lo obliga. Antes cada ruta escribía el par a mano (hallazgo 17).
 */
export const ESTADOS_INFRACCION_EN_TRAMITE = [
  "en_revision",
  "apelada",
] as const satisfies readonly EstadoInfraccionIN[]

/** Las infracciones ya resueltas: la aplicación o el descargo ya se decidieron. */
export const ESTADOS_INFRACCION_RESUELTAS = [
  "aplicada",
  "desestimada",
] as const satisfies readonly EstadoInfraccionIN[]

/** ¿La infracción todavía admite aplicación o descargo? */
export function esInfraccionEnTramite(valor: string): valor is "en_revision" | "apelada" {
  return (ESTADOS_INFRACCION_EN_TRAMITE as readonly string[]).includes(valor)
}

/** ¿La infracción ya se resolvió (aplicada o desestimada)? */
export function esInfraccionResuelta(valor: string): valor is "aplicada" | "desestimada" {
  return (ESTADOS_INFRACCION_RESUELTAS as readonly string[]).includes(valor)
}

// Cobro directo por daños (responsabilidad civil): sin tipo de catálogo.
export const DanoDirectoINSchema = z.object({
  descripcionDaño: z
    .string({ required_error: "La descripción del daño es obligatoria." })
    .min(1, "La descripción del daño es obligatoria."),
  costoReparacion: z
    .number({ required_error: "El costo de la reparación es obligatorio." })
    .positive("El costo debe ser mayor a cero."),
})

export const ComentarioInternoINSchema = z.object({
  id: IdEntidadSchema,
  autorPersonaId: IdEntidadSchema,
  texto: z.string().min(1, "El comentario no puede estar vacío."),
  fecha: z.string().min(1, "La fecha del comentario es obligatoria."),
})

export const ApelacionINSchema = z.object({
  descargos: z
    .string({ required_error: "Los descargos son obligatorios." })
    .min(
      10,
      "Los descargos deben detallar la posición del vecino (mínimo 10 caracteres)."
    ),
  fecha: FechaISOSchema,
})

export const InfraccionINSchema = z.object({
  id: IdEntidadSchema,
  folio: z
    .string({ required_error: "El folio es obligatorio." })
    .min(1, "El folio es obligatorio."),
  // Excluyentes: tipo del catálogo O cobro directo por daños.
  tipoInfraccionId: IdEntidadSchema.optional(),
  danoDirecto: DanoDirectoINSchema.optional(),
  unidadId: IdEntidadSchema,
  reportantePersonaId: IdEntidadSchema.optional(),
  // Nacimiento desde reclamo verídico del buzón CO (arrastra contexto).
  mensajeBuzonId: IdEntidadSchema.optional(),
  fechaSuceso: FechaISOSchema,
  horaSuceso: z
    .string({ required_error: "La hora del suceso es obligatoria." })
    .regex(/^\d{2}:\d{2}$/, "La hora del suceso debe tener formato HH:MM."),
  antecedentes: z
    .string({ required_error: "Los antecedentes son obligatorios." })
    .min(
      20,
      "Los antecedentes deben detallar los hechos (mínimo 20 caracteres)."
    ),
  evidencias: z.array(ImagenReferenciaSchema),
  estado: EstadoInfraccionINSchema,
  fechaRegistro: FechaISOSchema,
  montoAplicado: z
    .number()
    .min(0, "El monto no puede ser negativo.")
    .optional(),
  comentariosDirectiva: z.array(ComentarioInternoINSchema),
  respaldosDirectiva: z.array(IdEntidadSchema),
  apelacion: ApelacionINSchema.optional(),
  desestimacionJustificacion: z.string().optional(),
  // Cargo al Gasto Común: id del cobro FI una vez aplicada la multa
  // ("pendiente" solo en registros históricos previos a la conexión FI).
  cargoFIReferencia: z.string().optional(),
})

// --- Mantenimiento y Proyectos (MT) ---

export const PRIORIDADES_MT = ["baja", "media", "alta", "emergencia"] as const
export const PrioridadMTSchema = z.enum(PRIORIDADES_MT)

export const ESTADOS_TRABAJO_MT = [
  "planificado",
  "en_curso",
  "finalizado",
  "cancelado",
] as const
export const EstadoTrabajoMTSchema = z.enum(ESTADOS_TRABAJO_MT)

export const ORIGENES_FONDOS_MT = [
  "gasto_comun",
  "fondo_reserva",
  "fondo_especial",
  "pendiente_definir",
] as const
export const OrigenFondosMTSchema = z.enum(ORIGENES_FONDOS_MT)

export const ESTADOS_PAGO_MT = ["pendiente", "parcial", "pagado"] as const
export const EstadoPagoMTSchema = z.enum(ESTADOS_PAGO_MT)

export const ProveedorMTSchema = z.object({
  nombre: z
    .string({ required_error: "El nombre del proveedor es obligatorio." })
    .min(1, "El nombre del proveedor es obligatorio."),
  contacto: z.string().optional(),
})

// Evidencia tipada por referencia (D1): fotos antes/después, presupuestos y facturas.
export const EvidenciaMTSchema = ImagenReferenciaSchema.extend({
  tipo: z.enum(["foto_antes", "foto_despues", "presupuesto", "factura"]),
})

// Configuración de mantención preventiva (ej. Hidropack mensual, CCTV semestral).
export const PreventivoConfigSchema = z.object({
  periodicidadMeses: z
    .number({ required_error: "La periodicidad es obligatoria." })
    .int()
    .min(1, "La periodicidad debe ser al menos 1 mes."),
})

export const TrabajoMTSchema = z.object({
  id: IdEntidadSchema,
  folio: z
    .string({ required_error: "El folio es obligatorio." })
    .min(1, "El folio es obligatorio."),
  titulo: z
    .string({ required_error: "El título del trabajo es obligatorio." })
    .min(1, "El título del trabajo es obligatorio."),
  descripcion: z
    .string({ required_error: "La descripción técnica es obligatoria." })
    .min(
      20,
      "La descripción técnica debe detallar el trabajo (mínimo 20 caracteres)."
    ),
  // Ubicación EF (al menos una) + equipo crítico IR opcional.
  unidadId: IdEntidadSchema.optional(),
  microSectorId: IdEntidadSchema.optional(),
  activoIRId: IdEntidadSchema.optional(),
  // Responsable interno (MP) o empresa externa.
  responsablePersonaId: IdEntidadSchema.optional(),
  proveedor: ProveedorMTSchema.optional(),
  prioridad: PrioridadMTSchema,
  estado: EstadoTrabajoMTSchema,
  fechaProgramada: FechaISOSchema.optional(),
  fechaInicio: FechaISOSchema.optional(),
  fechaTermino: FechaISOSchema.optional(),
  costoTotal: z
    .number({ required_error: "El costo es obligatorio." })
    .min(0, "El costo no puede ser negativo."),
  origenFondos: OrigenFondosMTSchema,
  estadoPago: EstadoPagoMTSchema,
  garantiaInicio: FechaISOSchema.optional(),
  garantiaFin: FechaISOSchema.optional(),
  alertaGarantiaEnviada: z.boolean({
    required_error: "El flag de alerta de garantía es obligatorio.",
  }),
  evidencias: z.array(EvidenciaMTSchema),
  preventivo: PreventivoConfigSchema.optional(),
  cargoFIReferencia: z.string().optional(),
})

export const ESTADOS_PROYECTO_MT = [
  "planificado",
  "en_ejecucion",
  "completado",
  "descartado",
] as const
export const EstadoProyectoMTSchema = z.enum(ESTADOS_PROYECTO_MT)

// Proyecto a largo plazo: cuota sugerida derivable = presupuesto / plazo.
export const ProyectoMTSchema = z.object({
  id: IdEntidadSchema,
  nombre: z
    .string({ required_error: "El nombre del proyecto es obligatorio." })
    .min(1, "El nombre del proyecto es obligatorio."),
  descripcion: z.string().optional(),
  presupuestoEstimado: z
    .number({ required_error: "El presupuesto estimado es obligatorio." })
    .positive("El presupuesto debe ser mayor a cero."),
  plazoMeses: z
    .number({ required_error: "El plazo es obligatorio." })
    .int()
    .positive("El plazo debe ser mayor a cero."),
  fechaObjetivo: FechaISOSchema.optional(),
  estado: EstadoProyectoMTSchema,
  fondoFinanciamientoId: IdEntidadSchema.optional(),
})

// --- Reservas y Amenities (RA) ---

export const TIPOS_ELEMENTO_RA = [
  "espacio_fisico",
  "activo_mobiliario",
] as const
export const TipoElementoRASchema = z.enum(TIPOS_ELEMENTO_RA)

export const FRANJAS_RA = ["bloques_horas", "dia_completo"] as const
export const FranjaRASchema = z.enum(FRANJAS_RA)

// Elemento reservable: centro de costos del Fondo de Amenities (FI, ventana 6).
export const ElementoRASchema = z
  .object({
    id: IdEntidadSchema,
    nombre: z
      .string({ required_error: "El nombre del elemento es obligatorio." })
      .min(1, "El nombre del elemento es obligatorio."),
    tipo: TipoElementoRASchema,
    // Ubicación por referencia: micro sector EF o activo del catálogo IR.
    microSectorId: IdEntidadSchema.optional(),
    activoIRId: IdEntidadSchema.optional(),
    franja: FranjaRASchema,
    duracionBloqueHoras: z
      .number()
      .int()
      .min(1, "El bloque debe durar al menos 1 hora.")
      .max(24, "El bloque no puede superar 24 horas.")
      .optional(),
    tarifaUso: z
      .number({ required_error: "La tarifa de uso es obligatoria." })
      .min(0, "La tarifa no puede ser negativa."),
    garantiaRequerida: z
      .number({ required_error: "La garantía requerida es obligatoria." })
      .min(0, "La garantía no puede ser negativa."),
    aforo: z
      .number()
      .int()
      .positive("El aforo debe ser mayor a cero.")
      .optional(),
    stock: z
      .number()
      .int()
      .min(1, "El stock debe ser de al menos 1 unidad.")
      .optional(),
    anticipacionMinimaDias: z.number().int().min(0).optional(),
    cancelacionTardiaDias: z.number().int().min(0).optional(),
    penalizacionTardiaMonto: z
      .number()
      .positive("La penalización debe ser mayor a cero.")
      .optional(),
    activo: z.boolean({ required_error: "El estado activo es obligatorio." }),
    // Alerta de reservas (aditivo): un elemento que exige autorización crea sus
    // reservas en estado "solicitada" y espera al administrador. Opcional y con
    // default en la base (`false`), así los elementos existentes y los clientes
    // que no envían el campo conservan el comportamiento de siempre.
    requiereAutorizacion: z.boolean().optional(),
  })
  .refine(
    (e) => e.franja === "dia_completo" || (e.duracionBloqueHoras ?? 0) >= 1,
    {
      message: "Los bloques horarios exigen una duración de bloque en horas.",
    }
  )

// El estado "solicitada" se AGREGA al final: renombrar o quitar un valor rompe
// a todo consumidor existente. Una reserva nace "solicitada" solo cuando su
// elemento tiene `requiereAutorizacion = true`; si no, sigue naciendo "confirmada".
export const ESTADOS_RESERVA_RA = ["confirmada", "cancelada", "solicitada"] as const
export const EstadoReservaRASchema = z.enum(ESTADOS_RESERVA_RA)

/**
 * Las reservas que OCUPAN su tramo: bloquean el solape con otra reserva del mismo
 * elemento, día y hora. `cancelada` lo libera.
 *
 * SUBCONJUNTO A PROPÓSITO (S5) y declarado una sola vez: el control de solape
 * preguntaba `estado: { not: "cancelada" }`, o sea definía su conjunto por
 * negación —con un estado nuevo (`vencida`) el control cambiaba de significado sin
 * que nadie lo decidiera— (hallazgo 16 del informe). La invariante que lo hace
 * seguro está en `test/lib/reserva-ra-catalogo.test.ts`: lo que ocupa más lo
 * cancelado es el catálogo entero.
 */
export const ESTADOS_RESERVA_OCUPAN = [
  "confirmada",
  "solicitada",
] as const satisfies readonly (typeof ESTADOS_RESERVA_RA)[number][]

/** ¿Esta reserva ocupa su tramo (y por lo tanto bloquea el solape)? */
export function esReservaQueOcupa(valor: string): boolean {
  return (ESTADOS_RESERVA_OCUPAN as readonly string[]).includes(valor)
}

export const CancelacionRASchema = z.object({
  fecha: FechaISOSchema,
  tardia: z.boolean({
    required_error: "El flag de cancelación tardía es obligatorio.",
  }),
  penalizacion: z
    .number()
    .min(0, "La penalización no puede ser negativa.")
    .optional(),
  // Motivo declarado por el administrador al rechazar una solicitud de reserva
  // (aditivo: las cancelaciones existentes no lo tienen).
  motivo: z.string().optional(),
})

export const RetencionGarantiaRASchema = z.object({
  monto: z
    .number({ required_error: "El monto retenido es obligatorio." })
    .positive("El monto retenido debe ser mayor a cero."),
  motivo: z
    .string({ required_error: "El motivo de la retención es obligatorio." })
    .min(1, "El motivo de la retención es obligatorio."),
})

const HoraRASchema = z
  .string({ required_error: "La hora es obligatoria." })
  .regex(/^\d{2}:\d{2}$/, "La hora debe tener formato HH:MM.")

export const ReservaRASchema = z.object({
  id: IdEntidadSchema,
  folio: z
    .string({ required_error: "El folio es obligatorio." })
    .min(1, "El folio es obligatorio."),
  elementoId: IdEntidadSchema,
  solicitantePersonaId: IdEntidadSchema,
  unidadId: IdEntidadSchema.optional(),
  fecha: FechaISOSchema,
  // Tramo [inicio, fin); día completo usa 00:00–23:59.
  horaInicio: HoraRASchema,
  horaFin: HoraRASchema,
  estado: EstadoReservaRASchema,
  // Snapshots tarifarios vigentes al confirmar la reserva.
  montoTarifa: z
    .number({ required_error: "El monto de tarifa es obligatorio." })
    .min(0, "La tarifa no puede ser negativa."),
  montoGarantia: z
    .number({ required_error: "El monto de garantía es obligatorio." })
    .min(0, "La garantía no puede ser negativa."),
  cancelacion: CancelacionRASchema.optional(),
  garantiaRetenida: RetencionGarantiaRASchema.optional(),
  // Cobros al Fondo de Amenities: id del cobro FI materializado
  // ("pendiente" solo en registros históricos previos a la conexión FI).
  cargoFIReferencia: z.string().optional(),
})

// --- Finanzas y Morosidad (FI) ---

export const ModoCalculoGCSchema = z.enum(["fijo", "variable"])

export const TIPOS_FONDO_FI = [
  "gasto_comun",
  "reserva",
  "especial",
  "amenities",
] as const
export const TipoFondoFISchema = z.enum(TIPOS_FONDO_FI)

export const FondoFISchema = z.object({
  id: IdEntidadSchema,
  nombre: z
    .string({ required_error: "El nombre del fondo es obligatorio." })
    .min(1, "El nombre del fondo es obligatorio."),
  tipo: TipoFondoFISchema,
  descripcion: z.string().optional(),
  // Solo relevante para fondos de reserva: % aplicado sobre el total emitido.
  porcentajeAporte: z
    .number()
    .min(0, "El porcentaje no puede ser negativo.")
    .max(100, "El porcentaje no puede superar 100.")
    .optional(),
  activo: z.boolean({ required_error: "El estado activo es obligatorio." }),
  // Saldo de apertura versátil (P1): 0 = fiel al flujo, ajustado = cuadra con el libro.
  saldoInicial: z
    .number()
    .min(0, "El saldo inicial no puede ser negativo.")
    .optional(),
})

export const IngresoFISchema = z.object({
  id: IdEntidadSchema,
  fecha: FechaISOSchema,
  monto: z
    .number({ required_error: "El monto es obligatorio." })
    .positive("El monto debe ser mayor a cero."),
  concepto: z
    .string({ required_error: "El concepto es obligatorio." })
    .min(1, "El concepto es obligatorio."),
  fondoId: IdEntidadSchema,
  familia: z.string().optional(),
})

export const CATEGORIAS_EGRESO_FI = [
  "sueldos",
  "mantencion",
  "servicios",
  "administracion",
  "uso_de_fondo",
  "otro",
] as const
export const CategoriaEgresoFISchema = z.enum(CATEGORIAS_EGRESO_FI)

// --- Presupuesto por partidas (F31 — Ley 21.442 arts. 15 y 17) ---

/**
 * El período del presupuesto es el AÑO (AAAA), no el mes del cobro: se aprueba
 * un presupuesto anual de partidas y las emisiones mensuales lo consumen después.
 */
export const PeriodoPresupuestoSchema = z
  .string({ required_error: "El período es obligatorio." })
  .regex(/^(19|20)\d{2}$/, "El período debe tener formato AAAA.")

/**
 * Partida del presupuesto: nombre, concepto y monto. La `categoria` usa el mismo
 * catálogo que los egresos FI (`CATEGORIAS_EGRESO_FI`), así el desglose del
 * presupuesto y la contabilidad mensual hablan de los mismos conceptos
 * (Reglamento de la Ley 21.442 art. 24). El monto no puede ser negativo: una
 * partida negativa no es un gasto presupuestable.
 */
export const PartidaPresupuestoSchema = z.object({
  nombre: z
    .string({ required_error: "El nombre de la partida es obligatorio." })
    .trim()
    .min(1, "El nombre de la partida es obligatorio.")
    .max(120, "El nombre de la partida no puede superar los 120 caracteres."),
  categoria: CategoriaEgresoFISchema,
  monto: z
    .number({ required_error: "El monto de la partida es obligatorio." })
    .finite("El monto de la partida debe ser un número finito.")
    .nonnegative("El monto de la partida no puede ser negativo."),
})

/**
 * Alta del presupuesto: el período, el acuerdo que lo aprueba y las partidas.
 *
 * El `id`, la versión, el cuerpo, el estado, el total y quién lo registra los
 * decide el servidor: el cuerpo y el estado se LEEN del acuerdo (nunca vienen
 * del cliente, porque el reglamento define quién aprueba) y el total se suma de
 * las partidas en centavos enteros.
 */
export const PresupuestoCreacionSchema = z.object({
  periodo: PeriodoPresupuestoSchema,
  acuerdoId: IdEntidadSchema,
  partidas: z
    .array(PartidaPresupuestoSchema)
    .min(1, "El presupuesto debe tener al menos una partida."),
})

export type PresupuestoCreacion = z.infer<typeof PresupuestoCreacionSchema>
export type PartidaPresupuesto = z.infer<typeof PartidaPresupuestoSchema>

export const EgresoFISchema = z.object({
  id: IdEntidadSchema,
  // Folio FE-#### (auto-generado al alta).
  folio: z.string().min(1, "El folio es obligatorio.").optional(),
  fecha: FechaISOSchema,
  categoria: CategoriaEgresoFISchema,
  descripcion: z
    .string({ required_error: "La descripción del gasto es obligatoria." })
    .min(1, "La descripción del gasto es obligatoria."),
  monto: z
    .number({ required_error: "El monto es obligatorio." })
    .positive("El monto debe ser mayor a cero."),
  // Imputación obligatoria al fondo de origen del dinero.
  fondoId: IdEntidadSchema,
  esRecurrente: z.boolean({
    required_error: "El flag recurrente/fijo es obligatorio.",
  }),
  comprobante: ImagenReferenciaSchema.optional(),
  microSectoresIds: z.array(IdEntidadSchema).optional(),
  proveedor: z.string().optional(),
  unidadId: IdEntidadSchema.optional(),
  aprobacionActaGDId: IdEntidadSchema.optional(),
})

// --- Reglamento versionado del cobro (S1/S2/S3) ---

/** Período de facturación: mes en formato AAAA-MM (ordenable como texto). */
export const PeriodoFacturacionSchema = z
  .string({ required_error: "El período es obligatorio." })
  .regex(
    /^(19|20)\d{2}-(0[1-9]|1[0-2])$/,
    "El período debe tener formato AAAA-MM."
  )

/**
 * Alta del reparto de un gasto por sector (F32): qué gasto, de qué sector, de qué
 * período y por cuánto.
 *
 * El `id`, el estado, el avalúo total, las cuotas y quién lo emite los decide el
 * servidor: el avalúo se LEE de las unidades del sector (`Unidad.avaluoFiscal`) y
 * el reparto lo calcula la regla pura (`repartirPorAvaluo`). Si el cliente pudiera
 * mandar los avalúos, bastaría con declarar el de una unidad para moverle la carga
 * a otra: el hecho catastral no se declara en el cuerpo de la petición.
 *
 * El período es AAAA-MM —el mismo del gasto común que el reparto carga al sector— y
 * `montoTotal` exige al menos un centavo porque la moneda se opera en centavos
 * enteros: un monto que no llega a un centavo no es un gasto repartible.
 */
export const RepartoSectorCreacionSchema = z.object({
  microSectorId: IdEntidadSchema,
  periodo: PeriodoFacturacionSchema,
  concepto: z
    .string({ required_error: "El concepto del reparto es obligatorio." })
    .trim()
    .min(1, "El concepto del reparto es obligatorio.")
    .max(200, "El concepto del reparto no puede superar los 200 caracteres."),
  montoTotal: z
    .number({ required_error: "El monto total a repartir es obligatorio." })
    .finite("El monto total a repartir debe ser un número finito.")
    .min(0.01, "El monto total a repartir debe ser mayor o igual a un centavo."),
})

export type RepartoSectorCreacion = z.infer<typeof RepartoSectorCreacionSchema>

/** Instrumento que funda la forma de contribución declarada. */
export const FUENTES_INSTRUMENTO_REGLAMENTO = [
  "reglamento_copropiedad",
  "acta_asamblea",
  "migracion_automatica",
] as const
export const FuenteInstrumentoReglamentoSchema = z.enum(
  FUENTES_INSTRUMENTO_REGLAMENTO
)

/**
 * Fuentes que fundan de verdad la forma de contribución (S1).
 * `migracion_automatica` solo materializa el comportamiento heredado y no
 * habilita la emisión, así que no se puede declarar por API.
 */
export const FUENTES_INSTRUMENTO_REALES = [
  "reglamento_copropiedad",
  "acta_asamblea",
] as const
export const FuenteInstrumentoRealSchema = z.enum(FUENTES_INSTRUMENTO_REALES)

/** Cómo se reparte el gasto común (Ley 21.442 art. 6). */
export const FORMAS_CONTRIBUCION_REGLAMENTO = [
  "coeficiente",
  "partes_iguales",
  "monto_por_tipo",
  "mixto",
] as const
export const FormaContribucionReglamentoSchema = z.enum(
  FORMAS_CONTRIBUCION_REGLAMENTO
)

/**
 * Números del cobro que gobierna una versión (S2). Ninguno se escribe como
 * constante en la lógica: la emisión los lee de acá.
 */
export const ParametrosReglamentoSchema = z.object({
  porcentajeReserva: z
    .number({ required_error: "El porcentaje de reserva es obligatorio." })
    .min(0, "El porcentaje de reserva no puede ser negativo."),
  diasPagoGc: z
    .number({ required_error: "Los días de pago son obligatorios." })
    .int("Los días de pago deben ser un entero.")
    .min(1, "Los días de pago deben estar entre 1 y 60.")
    .max(60, "Los días de pago deben estar entre 1 y 60."),
  tasaMoraMensualPct: z
    .number({ required_error: "La tasa de mora es obligatoria." })
    .min(0, "La tasa de mora no puede ser negativa."),
  topeMoraPct: z
    .number({ required_error: "El tope de mora es obligatorio." })
    .min(0, "El tope de mora no puede ser negativo."),
  cuotasCorte: z
    .number({ required_error: "Las cuotas de corte son obligatorias." })
    .int("Las cuotas de corte deben ser un entero.")
    .min(1, "Las cuotas de corte deben ser un entero mayor o igual a 1."),
  diasPreavisoCorte: z
    .number({ required_error: "Los días de preaviso son obligatorios." })
    .int("Los días de preaviso deben ser un entero.")
    .min(1, "Los días de preaviso deben ser un entero mayor o igual a 1."),
  ipcActivo: z.boolean({ required_error: "El interruptor de IPC es obligatorio." }),
  /**
   * Dónde vive el recargo al fondo de reserva que la comunidad declara (S5).
   * `false` (default) = se cobra ENCIMA del gasto común mensual, que es la
   * lectura normativa: la ley habla de un recargo sobre los gastos comunes
   * (Ley 21.442 art. 39) y el reglamento de la comunidad de un "recargo
   * equivalente a un 10% del gasto común mensual". `true` = la asamblea aprobó
   * un presupuesto que ya lo contiene, así que el recargo se desagrega del
   * total en vez de sumarse. Opcional con default para que las versiones ya
   * persistidas sigan parseando, con la lectura normativa.
   */
  reservaIncluidaEnPresupuesto: z.boolean().default(false),
})

/** Una versión del reglamento, con su instrumento y su vigencia (S3). */
export const VersionReglamentoSchema = z.object({
  id: IdEntidadSchema,
  version: z
    .number({ required_error: "La versión es obligatoria." })
    .int("La versión debe ser un entero.")
    .min(1, "La versión debe ser un entero positivo."),
  vigenteDesde: PeriodoFacturacionSchema,
  fuenteInstrumento: FuenteInstrumentoReglamentoSchema,
  /**
   * @deprecated referencia de acta suelta de las filas HISTÓRICAS (F35 A4 · S9).
   * Una versión nueva apunta a `documentoId`; esta columna no se borra ni se
   * reescribe, y la lectura la sigue devolviendo para lo ya persistido.
   */
  actaRef: z
    .string()
    .min(1, "La referencia del acta no puede estar vacía.")
    .nullable()
    .optional(),
  /**
   * El `Documento` legal del archivo que respalda la versión (A4 · S9).
   * Nullable al leer: las filas históricas solo tienen `actaRef`. El alta lo
   * exige — esa regla vive en `resolverDocumentoRespaldo` para que el rechazo
   * diga cuál de los tres motivos falló (falta, no existe, no es legal).
   */
  documentoId: IdEntidadSchema.nullable().optional(),
  formaContribucion: FormaContribucionReglamentoSchema,
  parametros: ParametrosReglamentoSchema,
})

/**
 * Alta de versión por API: `id` y `version` los asigna el servidor, y la fuente
 * queda restringida a las reales (la migración automática no se declara a mano).
 *
 * S9: el alta apunta al documento legal que respalda la versión y ya NO acepta
 * `actaRef` suelto. Si un cliente viejo lo manda, zod lo descarta: guardarlo
 * volvería a dejar dos verdades sobre qué acta aprobó los parámetros.
 */
export const NuevaVersionReglamentoSchema = VersionReglamentoSchema.pick({
  vigenteDesde: true,
  formaContribucion: true,
  parametros: true,
}).extend({
  fuenteInstrumento: FuenteInstrumentoRealSchema,
  // Obligatorio en el ALTA (nullable solo al leer, para las filas históricas).
  documentoId: IdEntidadSchema,
})

export const LineaEmisionGCSchema = z.object({
  unidadId: IdEntidadSchema,
  responsablePersonaId: IdEntidadSchema,
  monto: z.number().min(0),
  cobroId: IdEntidadSchema,
})

export const AporteFondoReservaSchema = z.object({
  fondoId: IdEntidadSchema,
  monto: z.number().positive("El aporte debe ser mayor a cero."),
})

export const EmisionGCSchema = z.object({
  id: IdEntidadSchema,
  periodo: z
    .string({ required_error: "El periodo es obligatorio." })
    .regex(/^\d{4}-\d{2}$/, "El periodo debe tener formato AAAA-MM."),
  modo: ModoCalculoGCSchema,
  gastoTotal: z.number().min(0),
  /**
   * Presupuesto APROBADO y VIGENTE con el que se contrastó la emisión (F31 · V1).
   * El presupuesto es estimativo (Ley 21.442 art. 22) y NO es la fuente del
   * monto: se guarda como traza del contraste mensual. `null` cuando no había
   * presupuesto aprobado del año (la emisión corrió con su advertencia) y en una
   * emisión histórica, anterior a este vínculo — que no se inventa hacia atrás.
   */
  presupuestoId: IdEntidadSchema.nullable().optional(),
  lineas: z
    .array(LineaEmisionGCSchema)
    .min(1, "La emisión exige al menos una unidad."),
  fondoReservaAporte: AporteFondoReservaSchema.optional(),
  fechaEmision: FechaISOSchema,
})

export const CONCEPTOS_COBRO_FI = [
  "gasto_comun",
  "cuota_extraordinaria",
  "multa_in",
  "consumo",
  "reserva_ra",
  "penalizacion_ra",
  "garantia_ra",
  // Deuda que la comunidad ya tenía cuando entró al sistema: la crea la carga de
  // saldos de apertura (manual 43) y se comporta como cualquier otra deuda —cuenta
  // para mora, corte y estado de cuenta—. Sin este valor en el catálogo, el vecino
  // vería «saldo_apertura» crudo en su estado de cuenta.
  "saldo_apertura",
] as const
export const ConceptoCobroFISchema = z.enum(CONCEPTOS_COBRO_FI)

export const OrigenModuloCobroFISchema = z.enum(["FI", "IN", "RA"])

export const MoraCobroFISchema = z.object({
  id: IdEntidadSchema,
  monto: z.number().positive("La mora debe ser mayor a cero."),
  diasAtraso: z.number().int().min(0),
  tasaMensualPct: z.number().positive("La tasa debe ser mayor a cero."),
  fecha: FechaISOSchema,
})

export const PagoCobroFISchema = z.object({
  id: IdEntidadSchema,
  monto: z.number().positive("El pago debe ser mayor a cero."),
  fecha: FechaISOSchema,
  medio: z
    .string({ required_error: "El medio de pago es obligatorio." })
    .min(1, "El medio de pago es obligatorio."),
})

export const DiferenciaPagoFISchema = z.object({
  id: IdEntidadSchema,
  tipo: z.enum(["descuento", "recargo"]),
  esperado: z.number().min(0),
  recibido: z.number().min(0),
  diferencia: z.number().positive("La diferencia debe ser mayor a cero."),
  justificacion: z
    .string({ required_error: "La justificación del ajuste es obligatoria." })
    .min(
      10,
      "La justificación debe explicar el motivo del ajuste (mínimo 10 caracteres)."
    ),
  fecha: FechaISOSchema,
})

/**
 * Una línea del cobro FI: concepto, monto y el fondo de imputación cuando la
 * línea lo declara. `fondoId` es opcional para no romper a los creadores de hoy,
 * que imputan al fondo del cobro completo (S5).
 */
export const LineaCobroFISchema = z.object({
  concepto: ConceptoCobroFISchema,
  monto: z
    .number({ required_error: "El monto de la línea es obligatorio." })
    .positive("El monto de la línea debe ser mayor a cero."),
  fondoId: IdEntidadSchema.optional(),
})

/**
 * Contrato de LECTURA del cobro FI (S5): la forma en que la fila vive en la
 * base. `lineas` es nullable porque los cobros emitidos antes del detalle
 * guardan `NULL`, y eso significa exactamente un cobro de una sola línea
 * (`lineasDeCobro` la sintetiza). Es un `z.object` plano a propósito:
 * `.partial()`, `.extend()`, `.pick()` y `.shape` tienen que funcionar sobre él,
 * y por eso el invariante de la suma NO vive acá: un lector no debe declarar
 * inválida una fila legacy que solo está incompleta de detalle.
 */
export const CobroFISchema = z.object({
  id: IdEntidadSchema,
  unidadId: IdEntidadSchema,
  periodo: z
    .string({ required_error: "El periodo es obligatorio." })
    .regex(/^\d{4}-\d{2}$/, "El periodo debe tener formato AAAA-MM."),
  concepto: ConceptoCobroFISchema,
  origenModulo: OrigenModuloCobroFISchema,
  origenRef: IdEntidadSchema.optional(),
  fondoId: IdEntidadSchema,
  descripcion: z
    .string({ required_error: "La descripción del cobro es obligatoria." })
    .min(1, "La descripción del cobro es obligatoria."),
  montoBase: z
    .number({ required_error: "El monto base es obligatorio." })
    .positive("El monto base debe ser mayor a cero."),
  // S5: nullable y opcional para que los cobros ya emitidos (sin líneas) sigan
  // siendo válidos como cobro de una sola línea.
  lineas: z
    .array(LineaCobroFISchema)
    .min(1, "El cobro con líneas exige al menos una línea.")
    .nullable()
    .optional(),
  fechaCargo: FechaISOSchema,
  fechaVencimiento: FechaISOSchema.optional(),
  moras: z.array(MoraCobroFISchema),
  pagos: z.array(PagoCobroFISchema),
  diferencias: z.array(DiferenciaPagoFISchema),
})

/**
 * Contrato de ESCRITURA del cobro FI: lo que un cliente o una ruta puede
 * mandar. La única diferencia con el de lectura es `lineas`: `null` se rechaza
 * —un escritor no puede borrar el detalle mandando nulo— y solo la AUSENCIA
 * significa "cobro legacy de una sola línea". Sigue siendo un `z.object` plano,
 * así que `.partial()` (el parche del PUT) y `.extend()` funcionan.
 *
 * Los mensajes los devuelve la API en `detalles` (400 `Datos inválidos.`) y el
 * de la suma define por sí solo la respuesta del PUT que descuadra el registro.
 */
export const CobroFIEscrituraSchema = CobroFISchema.extend({
  lineas: z
    .array(LineaCobroFISchema, {
      invalid_type_error:
        "El detalle del cobro no puede ser nulo: si el cobro no tiene detalle, omití las líneas.",
    })
    .min(1, "El cobro con líneas exige al menos una línea.")
    .optional(),
})

/**
 * La escritura COMPLETA: forma del cobro más el invariante de S5 (la suma del
 * detalle es exactamente `montoBase`). Es el contrato de las rutas que crean un
 * cobro entero (emisión, multas IN, reservas RA) y el que valida el registro
 * FUSIONADO —fila + parche— antes de un PUT, donde el parche puede tocar un solo
 * lado del contrato.
 */
export const CobroFIEscrituraCompletaSchema = CobroFIEscrituraSchema.refine(
  (cobro) => !lineasContradicenMontoBase(cobro.lineas, cobro.montoBase),
  {
    message: "Las líneas deben sumar exactamente el monto base.",
    path: ["lineas"],
  }
)

/**
 * Aviso de cobro emitido (serie aviso-de-cobro, S1/S4/S7): el documento
 * CONGELADO por unidad y período, con folio `AC-####` y código de verificación
 * asignados por el servidor. `contenido` y `totalesComunidad` son el Json que
 * arma `lib/aviso-cobro.ts`; este contrato gobierna la fila persistida (el
 * contenido tiene su propio tipo, `ContenidoAviso`, porque su forma la fija el
 * documento, no la base).
 */
export const AvisoCobroSchema = z.object({
  id: IdEntidadSchema,
  unidadId: IdEntidadSchema,
  periodo: PeriodoFacturacionSchema,
  folio: z.string().min(1, "El folio es obligatorio."),
  codigoVerificacion: z
    .string({ required_error: "El código de verificación es obligatorio." })
    .min(6, "El código de verificación debe tener al menos 6 caracteres."),
  fechaEmision: FechaISOSchema,
  // `null` = el cargo del período no declaró vencimiento (T7 lo deriva de la
  // fecha de emisión). Nunca una fecha inventada.
  vencimiento: FechaISOSchema.nullable(),
  contenido: z.record(z.unknown()),
  totalesComunidad: z.record(z.unknown()),
})

// --- Entrega de un mensaje de la comunidad: UN vocabulario de estados ---
//
// El mismo hecho —«¿salió?»— se persiste en cuatro columnas:
// `envios_aviso_cobro.estado`, `envios_documento.estado`,
// `envios_cobranza_fi.estado` y `invitaciones_acceso.envioEstado` (más
// `cola_salida_co.estado`). El schema de Prisma no tiene `enum` —todas son
// `String`—, así que el catálogo ES esta tupla: cada columna declara su
// subconjunto y un valor nuevo sólo puede entrar acá.
//
// Los cuatro desenlaces no se confunden entre sí (S3 — serie aviso-de-cobro):
// `entregado` es el visor interno, cuya entrega la prueba la fila de
// `Notificacion`; `enviado` es el correo que el servidor SMTP aceptó;
// `pendiente` es el que quedó en la cola porque la comunidad no tiene emisor
// configurado; `fallido` es el que se intentó y rebotó (siempre con motivo).
//
// Auditoría `odd/auditorias/catalogos-y-estados.md` (hallazgo 1): antes cada
// entidad copiaba su lista, así que agregar un desenlace (`rebotado`) compilaba
// en todas y el documento lo persistía tal cual. Regla desde entonces: un
// subconjunto con valores DISTINTOS se declara `satisfies` esta tupla y se
// traduce con una función total; un subconjunto con los MISMOS valores es la
// misma referencia (`ESTADOS_ENVIO_SMTP`), nunca una copia.

export const ESTADOS_ENTREGA_CORREO = [
  "entregado",
  "enviado",
  "pendiente",
  "fallido",
] as const
export const EstadoEntregaCorreoSchema = z.enum(ESTADOS_ENTREGA_CORREO)
export type EstadoEntregaCorreo = (typeof ESTADOS_ENTREGA_CORREO)[number]

/**
 * Lo que un emisor REAL produce: el catálogo sin `entregado`, la palabra que sólo
 * prueba una `Notificacion` del visor. Es la referencia que comparten las columnas
 * cuyo conjunto es este mismo (invitación, cobranza FI, cola de salida): se
 * importa, no se copia.
 */
export const ESTADOS_ENVIO_SMTP = [
  "enviado",
  "pendiente",
  "fallido",
] as const satisfies readonly EstadoEntregaCorreo[]
export type EstadoEnvioSMTP = (typeof ESTADOS_ENVIO_SMTP)[number]

/**
 * Subconjunto del documento (`envios_documento.estado`): no usa `enviado` porque
 * cuando el servidor acepta, la constancia dice `entregado` — lo traduce
 * `estadoDocumentoDesdeEntrega` en `app/api/documentos/_lib/envio-documento.ts`.
 * `pendiente` y `fallido` significan lo mismo que en el catálogo.
 */
export const ESTADOS_ENVIO_DOCUMENTO = [
  "entregado",
  "pendiente",
  "fallido",
] as const satisfies readonly EstadoEntregaCorreo[]
export type EstadoEnvioDocumento = (typeof ESTADOS_ENVIO_DOCUMENTO)[number]

// --- Canales de entrega del aviso de cobro (S3 — serie aviso-de-cobro) ---
//
// El aviso se ENTREGA por el visor interno (la notificación que el residente ve)
// y se ENVÍA por correo con el emisor SMTP real (`lib/smtp.ts`, F4).

// --- Canales de entrega de un mensaje de la comunidad ---
//
// El mismo par `visor · email` lo nombran cuatro constantes: el aviso de cobro, la
// cobranza FI, la entrega de documentos y la distribución de reportes. Antes cada
// una declaraba su lista: los tipos eran compatibles por VALOR y no por tipo, así
// que agregar un canal en una dejaba a `planDeCanal` cayendo en la rama del correo
// (hallazgo 13 del informe). Ahora hay una definición y los cuatro nombres son la
// MISMA referencia.
export const CANALES_ENTREGA_CORREO = ["visor", "email"] as const
export const CanalEntregaCorreoSchema = z.enum(CANALES_ENTREGA_CORREO)
export type CanalEntregaCorreo = (typeof CANALES_ENTREGA_CORREO)[number]

export const CANALES_ENTREGA_AVISO = CANALES_ENTREGA_CORREO
export const CanalEntregaAvisoSchema = CanalEntregaCorreoSchema
export type CanalEntregaAviso = CanalEntregaCorreo

// --- Constancia del correo de bienvenida (F43 — `InvitacionAcceso.envioEstado`) ---
//
// Estados del envío del correo de bienvenida de una invitación: el subconjunto de
// envío del catálogo (`ESTADOS_ENVIO_SMTP`), sin `entregado` — esa palabra
// describe la entrega que prueba una `Notificacion` del visor, y el correo no crea
// ninguna, así que el éxito del correo es `enviado` y nunca `entregado`.
//
// Es la MISMA referencia, no una copia: lo escribe el alta y el reenvío
// (`enviarBienvenida`, en `lib/correo-bienvenida.ts`) y lo proyecta el listado
// (`envioInvitacionPublico`, en `lib/invitacion-acceso.ts`), sobre la misma
// columna. Con una copia por orilla, un estado nuevo del escritor se leería como
// «nunca se intentó» en la pantalla. Vive acá —módulo puro— porque
// `lib/invitacion-acceso.ts` importa Prisma y este catálogo también lo consume un
// componente de cliente.

export const ESTADOS_ENVIO_INVITACION = ESTADOS_ENVIO_SMTP
export const EstadoEnvioInvitacionSchema = z.enum(ESTADOS_ENVIO_INVITACION)
export type EstadoEnvioInvitacion = EstadoEnvioSMTP

/** Registro de una entrega: aviso, destinatario, canal, estado, fecha y motivo. */
export const EnvioAvisoCobroSchema = z.object({
  id: IdEntidadSchema,
  avisoId: IdEntidadSchema,
  personaId: IdEntidadSchema,
  canal: CanalEntregaAvisoSchema,
  estado: EstadoEntregaCorreoSchema,
  fecha: FechaISOSchema,
  motivo: z.string().nullable().optional(),
  notificacionId: IdEntidadSchema.nullable().optional(),
  claveEnvio: z.string().min(1),
  reenvio: z.boolean(),
})

// --- Cobranza FI multicanal (SERIE-FASE2 §V5) ---
//
// Canales fijos de la cobranza: visor interno (notificación en la app) y email
// (outbox). Sin emisor SMTP el email queda `pendiente` y NUNCA se reporta como
// enviado. El estado `fallido` exige motivo; `pendiente` lo usa para explicar
// por qué todavía no salió.

export const CANALES_COBRANZA_FI = CANALES_ENTREGA_CORREO
export const CanalCobranzaFISchema = z.enum(CANALES_COBRANZA_FI)
export type CanalCobranzaFI = (typeof CANALES_COBRANZA_FI)[number]

// El estado de UN canal de la cobranza es el del emisor: la misma referencia que
// la constancia de la invitación. `entregado` no entra: el visor de la cobranza
// se materializa como notificación y su constancia es `enviado`.
export const ESTADOS_ENVIO_COBRANZA_FI = ESTADOS_ENVIO_SMTP
export const EstadoEnvioCobranzaFISchema = z.enum(ESTADOS_ENVIO_COBRANZA_FI)
export type EstadoEnvioCobranzaFI = EstadoEnvioSMTP

/** Registro de un envío: canal, fecha, destinatario, estado y motivo. */
export const EnvioCobranzaFISchema = z.object({
  id: IdEntidadSchema,
  cobroId: IdEntidadSchema,
  unidadId: IdEntidadSchema,
  personaId: IdEntidadSchema.nullable().optional(),
  canal: CanalCobranzaFISchema,
  estado: EstadoEnvioCobranzaFISchema,
  fecha: FechaISOSchema,
  motivo: z.string().nullable().optional(),
  montoTotal: z.number().min(0),
  cobrosIncluidos: z.array(IdEntidadSchema),
  claveEnvio: z.string().min(1),
  reenvio: z.boolean(),
})

/**
 * Desenlace que la gestión reporta por canal: los tres del emisor más los dos que
 * NO son estados de la columna —`omitido` (el canal está apagado para esa
 * comunidad o persona) y `duplicado` (la gestión ya se había hecho)—. Lo comparten
 * la ruta y el hook del cliente. Antes cada orilla tenía su lista, y a la del
 * cliente le faltaba `fallido`: un rebote no tenía rama y la pantalla pintaba el
 * valor crudo (hallazgo 2 del informe).
 */
export const ESTADOS_CANAL_COBRANZA_FI = [
  ...ESTADOS_ENVIO_SMTP,
  "omitido",
  "duplicado",
] as const
export type EstadoCanalCobranzaFI = (typeof ESTADOS_CANAL_COBRANZA_FI)[number]

/** Interruptor global de la comunidad (singleton). */
export const ConfiguracionCobranzaFISchema = z.object({
  canalVisor: z.boolean(),
  canalEmail: z.boolean(),
  actualizadoPor: z.string().nullable().optional(),
})

/** Interruptor por residente (una preferencia por persona). */
export const PreferenciaCanalCobranzaFISchema = z.object({
  personaId: IdEntidadSchema,
  canalVisor: z.boolean(),
  canalEmail: z.boolean(),
  actualizadoPor: z.string().nullable().optional(),
})

// --- Personal y Servicios (PE) ---

const HoraPESchema = z
  .string({ required_error: "La hora es obligatoria." })
  .regex(/^\d{2}:\d{2}$/, "La hora debe tener formato HH:MM.")

// Bitácora: control de visitas con pre-agendamiento o llegada sin aviso.
export const BitacoraVisitaPESchema = z.object({
  id: IdEntidadSchema,
  fecha: FechaISOSchema,
  nombre: z
    .string({ required_error: "El nombre de la visita es obligatorio." })
    .min(1, "El nombre de la visita es obligatorio."),
  dni: z
    .string({ required_error: "El DNI de la visita es obligatorio." })
    .min(1, "El DNI de la visita es obligatorio."),
  patente: z.string().optional(),
  unidadId: IdEntidadSchema.optional(),
  destinoPersonaId: IdEntidadSchema.optional(),
  jornadaId: IdEntidadSchema,
  origenAgenda: z.enum(["pre_agendada", "sin_aviso"]),
  agendadaPorPersonaId: IdEntidadSchema.optional(),
  estado: z.enum(["agendada", "ingresada", "cancelada"]),
  horaIngreso: HoraPESchema.optional(),
  // Autorización telefónica del residente (PE-visitas, decisión del owner
  // 2026-11-01): sólo aplica a la visita que llegó sin aviso. `horaAutorizacion`
  // es la hora de la gestión (la llamada), no la del ingreso. Una vez registrada
  // no se puede reeditar: la API la corta con 409 en
  // `app/api/pe/bitacora-visitas/[id]/route.ts`.
  autorizacionTelefonica: z.boolean().optional(),
  horaAutorizacion: HoraPESchema.optional(),
  notas: z.string().optional(),
})

// Encomiendas: courier normalizado por maestro + evidencia D1.
export const EncomiendaPESchema = z.object({
  id: IdEntidadSchema,
  courierId: IdEntidadSchema,
  destinatarioPersonaId: IdEntidadSchema.optional(),
  unidadId: IdEntidadSchema.optional(),
  descripcionPaquete: z.string().optional(),
  evidencia: ImagenReferenciaSchema.optional(),
  fechaRecepcion: FechaISOSchema,
  estado: z.enum(["recibida", "retirada"]),
  retiro: z
    .object({
      retiradoPor: z
        .string({ required_error: "El nombre de quien retira es obligatorio." })
        .min(1, "El nombre de quien retira es obligatorio."),
      fechaRetiro: FechaISOSchema,
      relacion: z.string().optional(),
    })
    .optional(),
})

// Contratistas: ingreso con motivo específico obligatorio.
export const IngresoContratistaPESchema = z.object({
  id: IdEntidadSchema,
  contratistaId: IdEntidadSchema,
  motivo: z
    .string({ required_error: "El motivo del ingreso es obligatorio." })
    .min(
      5,
      "Debe detallar el motivo específico del ingreso (mínimo 5 caracteres)."
    ),
  unidadId: IdEntidadSchema.optional(),
  fecha: FechaISOSchema,
  jornadaId: IdEntidadSchema,
  agendadoPor: z.enum(["residente", "administracion"]),
  personaAgendaId: IdEntidadSchema.optional(),
  estado: z.enum(["agendado", "ingresado", "cancelado"]),
  horaIngreso: HoraPESchema.optional(),
  notas: z.string().optional(),
})

// Proveedores externos (ascensores, bombas, CCTV, etc.).
export const ProveedorPESchema = z.object({
  id: IdEntidadSchema,
  rut: DocumentoIdentidadSchema,
  nombre: z
    .string({ required_error: "El nombre del proveedor es obligatorio." })
    .min(1, "El nombre del proveedor es obligatorio."),
  rubro: z
    .string({ required_error: "El rubro del servicio es obligatorio." })
    .min(1, "El rubro del servicio es obligatorio."),
  contacto: z.string().optional(),
  telefono: z.string().optional(),
  email: z
    .string()
    .email("El correo electrónico no es válido.")
    .or(z.literal(""))
    .optional(),
  sitioWeb: z
    .string()
    .url("La URL del sitio no es válida.")
    .or(z.literal(""))
    .optional(),
  activo: z.boolean({ required_error: "El estado activo es obligatorio." }),
})

// Mantención preventiva con ciclo periódico y próxima fecha programada.
export const MantencionPreventivaPESchema = z.object({
  id: IdEntidadSchema,
  proveedorId: IdEntidadSchema,
  descripcion: z
    .string({ required_error: "La descripción del servicio es obligatoria." })
    .min(1, "La descripción del servicio es obligatoria."),
  periodicidadMeses: z
    .number({ required_error: "La periodicidad es obligatoria." })
    .int()
    .min(1, "La periodicidad debe ser al menos 1 mes."),
  proximaFecha: FechaISOSchema,
  alertaDiasAntes: z
    .number({ required_error: "El horizonte de alerta es obligatorio." })
    .int()
    .min(0),
  activo: z.boolean({ required_error: "El estado activo es obligatorio." }),
})

// Libro de visitas técnicas: qué hizo el técnico y quién lo supervisó.
export const VisitaTecnicaPESchema = z.object({
  id: IdEntidadSchema,
  proveedorId: IdEntidadSchema,
  mantencionId: IdEntidadSchema.optional(),
  tecnicoNombre: z
    .string({ required_error: "El nombre del técnico es obligatorio." })
    .min(1, "El nombre del técnico es obligatorio."),
  fecha: FechaISOSchema,
  trabajoRealizado: z
    .string({ required_error: "El trabajo realizado es obligatorio." })
    .min(5, "Debe describir el trabajo realizado (mínimo 5 caracteres)."),
  supervisorPersonaId: IdEntidadSchema.optional(),
  unidadId: IdEntidadSchema.optional(),
})

const ChecklistItemTurnoSchema = z.object({
  item: z.string().min(1, "El ítem del checklist es obligatorio."),
  ok: z.boolean({ required_error: "El estado del ítem es obligatorio." }),
  observacion: z.string().optional(),
})

// Cierre de turno: reporte obligatorio con checklist snapshot e historial de cambios inmutable.
export const CierreTurnoPESchema = z.object({
  id: IdEntidadSchema,
  fecha: FechaISOSchema,
  hora: HoraPESchema,
  // Jornada reportada (editable para reemplazos), ligada al maestro jornadas.
  jornadaReportadaId: IdEntidadSchema,
  trabajadorPersonaId: IdEntidadSchema,
  novedadesGenerales: z.string().optional(),
  incidencias: z.object({
    hubo: z.boolean({
      required_error: "El flag de incidencias es obligatorio.",
    }),
    descripcion: z.string().max(2000).optional(),
    evidencias: z.array(ImagenReferenciaSchema).optional(),
  }),
  checklistInstalaciones: z.array(ChecklistItemTurnoSchema),
  checklistEquipamiento: z.array(ChecklistItemTurnoSchema),
  historialCambios: z.array(
    z.object({
      fecha: FechaISOSchema,
      resumen: z
        .string({ required_error: "El resumen del cambio es obligatorio." })
        .min(
          5,
          "El resumen del cambio debe detallar la modificación (mínimo 5 caracteres)."
        ),
    })
  ),
  notificadoAAdmin: z.boolean({
    required_error: "El flag de notificación es obligatorio.",
  }),
})

// Proyección operativa de feriados enviada a Finanzas; PL materializa la
// liquidación en la ventana 8 (liquidacionPLReferencia queda "pendiente").
export const ProyeccionPESchema = z.object({
  id: IdEntidadSchema,
  mesAnio: z
    .string({ required_error: "El mes de proyección es obligatorio." })
    .regex(/^\d{4}-\d{2}$/, "El mes debe tener formato AAAA-MM."),
  feriados: z.array(
    z.object({
      id: IdEntidadSchema,
      fecha: FechaISOSchema,
      nombre: z.string().min(1),
      irrenunciable: z.boolean(),
    })
  ),
  diasFeriados: z.number().int().min(0),
  reemplazosNecesarios: z.number().int().min(0),
  costoEstimado: z.number().min(0),
  detalleCosto: z.object({
    personalPlanta: z.number().int().min(0),
    costoParche: z.number().min(0),
    costoDiaExtra: z.number().min(0),
  }),
  enviadoAFI: z.boolean({
    required_error: "El flag de envío a FI es obligatorio.",
  }),
  liquidacionPLReferencia: z.string().optional(),
})

// --- Visor de Mensajes (CV) ---

export const TIPOLOGIAS_CV = [
  "info",
  "exito",
  "advertencia",
  "peligro",
] as const
export const TipologiaCVSchema = z.enum(TIPOLOGIAS_CV)

/**
 * Estados de un aviso del visor. Los valores con nombre son la fuente de la tupla:
 * la purga por vencimiento y la pantalla comparaban contra literales sueltos
 * (hallazgo 22 del informe), así que cambiar un valor en la tupla no movía al que
 * escribía `"archivado"` a mano.
 */
export const ESTADO_AVISO_BORRADOR = "borrador"
export const ESTADO_AVISO_PUBLICADO = "publicado"
export const ESTADO_AVISO_ARCHIVADO = "archivado"

export const ESTADOS_AVISO_CV = [
  ESTADO_AVISO_BORRADOR,
  ESTADO_AVISO_PUBLICADO,
  ESTADO_AVISO_ARCHIVADO,
] as const
export const EstadoAvisoCVSchema = z.enum(ESTADOS_AVISO_CV)

export const ORIGENES_AVISO_CV = ["manual", "plantilla", "acta_gd"] as const
export const OrigenAvisoCVSchema = z.enum(ORIGENES_AVISO_CV)

// D1: imagen solo por URL remota (jamás data:/blob:).
const ImagenUrlCVSchema = z
  .string()
  .max(2048, "La URL excede el largo permitido.")
  .refine((valor) => !/^data:/i.test(valor) && !/^blob:/i.test(valor), {
    message:
      "Media por referencia (D1): la imagen debe ser una URL remota, no contenido embebido.",
  })

// Video: solo enlaces YouTube (watch, Shorts o youtu.be).
const VideoUrlCVSchema = z
  .string()
  .max(2048, "La URL excede el largo permitido.")
  .regex(
    /^https:\/\/(www\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)\S+$/,
    "El video debe ser un enlace de YouTube (watch, Shorts o youtu.be)."
  )

export const AvisoCVSchema = z
  .object({
    id: IdEntidadSchema,
    titulo: z
      .string({ required_error: "El título del aviso es obligatorio." })
      .min(1, "El título del aviso es obligatorio."),
    cuerpo: z
      .string({ required_error: "El cuerpo del aviso es obligatorio." })
      .min(1, "El cuerpo del aviso es obligatorio."),
    tipologia: TipologiaCVSchema,
    duracionSegundos: z
      .number({ required_error: "La duración en pantalla es obligatoria." })
      .int()
      .min(3, "La duración debe ser de al menos 3 segundos."),
    imagenUrl: ImagenUrlCVSchema.optional(),
    videoUrl: VideoUrlCVSchema.optional(),
    pantallaCompleta: z.boolean({
      required_error: "El flag de pantalla completa es obligatorio.",
    }),
    expiresAt: FechaISOSchema.optional(),
    tags: z.array(z.string()),
    estado: EstadoAvisoCVSchema,
    requiereVistoBueno: z.boolean({
      required_error: "El flag de visto bueno es obligatorio.",
    }),
    creadoPorPersonaId: IdEntidadSchema.optional(),
    origen: OrigenAvisoCVSchema,
    // `AvisoCV.plantillaId` es texto sin FK (`prisma/schema.prisma:1497`), así
    // que la base no puede impedir una referencia rota: la valida la ruta, al
    // escribir (`/api/cv/avisos`, guardia `antesDeEscribir`). Por eso el campo
    // vacío significa «sin plantilla» —se convierte en ausente y la referencia
    // se guarda nula— en vez de reventar con el `min(1)` de `IdEntidadSchema`.
    plantillaId: z
      .union([IdEntidadSchema, z.literal("")])
      .optional()
      .transform((valor) => (valor ? valor : undefined)),
    actaId: IdEntidadSchema.optional(),
    fechaCreacion: FechaISOSchema,
    fechaPublicacion: FechaISOSchema.optional(),
    fechaArchivado: FechaISOSchema.optional(),
  })
  .refine((a) => !(a.imagenUrl && a.videoUrl), {
    message: "Multimedia excluyente: el aviso admite imagen o video, no ambos.",
  })
  .refine((a) => !a.imagenUrl || !/^data:/i.test(a.imagenUrl), {
    message: "Media por referencia (D1): sin base64.",
  })

export const PlantillaCVSchema = z
  .object({
    id: IdEntidadSchema,
    titulo: z
      .string({ required_error: "El título de la plantilla es obligatorio." })
      .min(1, "El título de la plantilla es obligatorio."),
    cuerpo: z
      .string({ required_error: "El cuerpo de la plantilla es obligatorio." })
      .min(1, "El cuerpo de la plantilla es obligatorio."),
    tipologia: TipologiaCVSchema,
    duracionSegundosSugerida: z
      .number({ required_error: "La duración sugerida es obligatoria." })
      .int()
      .min(3, "La duración sugerida debe ser de al menos 3 segundos."),
    imagenUrl: ImagenUrlCVSchema.optional(),
    videoUrl: VideoUrlCVSchema.optional(),
    pantallaCompleta: z.boolean({
      required_error: "El flag de pantalla completa es obligatorio.",
    }),
    tags: z.array(z.string()),
    activa: z.boolean({ required_error: "El estado activo es obligatorio." }),
  })
  .refine((p) => !(p.imagenUrl && p.videoUrl), {
    message:
      "Multimedia excluyente: la plantilla admite imagen o video, no ambos.",
  })

// --- Visor CV: actas publicadas POR REFERENCIA (SERIE-FASE2 §V6) ---
//
// El visor NO copia el acta: guarda `actaId` + visibilidad y resuelve el
// contenido al leer. El acta canónica sigue siendo el documento inmutable de GD.

/**
 * Estados de visibilidad de un acta en el visor (CV).
 *
 * Los dos valores con nombre son la fuente y la tupla se deriva de ellos: antes la
 * tupla vivía acá y las constantes en `app/api/cv/_actas.ts`, así que cambiar un
 * valor en un lado dejaba el otro con la palabra vieja y el acta desaparecía del
 * visor sin error (hallazgo 19 del informe).
 */
export const ESTADO_ACTA_PUBLICADA = "publicado"
export const ESTADO_ACTA_DESPUBLICADA = "despublicado"
export const ESTADOS_PUBLICACION_ACTA_CV = [
  ESTADO_ACTA_PUBLICADA,
  ESTADO_ACTA_DESPUBLICADA,
] as const
export const EstadoPublicacionActaCVSchema = z.enum(
  ESTADOS_PUBLICACION_ACTA_CV
)
export type EstadoPublicacionActaCV = (typeof ESTADOS_PUBLICACION_ACTA_CV)[number]

/** Texto obligatorio de la vista general del visor (Ley 19.628 / libro de actas). */
export const TEXTO_ACTA_INFORMATIVA_CV =
  "Versión informativa — el documento oficial es el libro de actas"

/** Entrada de POST /api/cv/actas: solo la referencia, nunca el contenido. */
export const PublicarActaCVSchema = z.object({
  actaId: IdEntidadSchema,
})

export const ActaPublicadaCVSchema = z.object({
  id: IdEntidadSchema,
  actaId: IdEntidadSchema,
  estado: EstadoPublicacionActaCVSchema,
  publicadoEn: z.string(),
  publicadoPorUsuarioId: IdEntidadSchema,
  despublicadoEn: z.string().optional(),
  despublicadoPorUsuarioId: IdEntidadSchema.optional(),
})
export type ActaPublicadaCV = z.infer<typeof ActaPublicadaCVSchema>

/** Asistente de la vista general: nombre + documento YA enmascarado. */
export const AsistenteActaCVSchema = z.object({
  nombre: z.string(),
  documento: z.string(),
})

/**
 * Entrada de la vista general del visor: SOLO datos informativos del acta
 * (fecha, hora, lugar y asistentes con documento enmascarado). Nunca minuta,
 * morosidad ni sanciones individualizadas.
 */
export const ActaInformativaCVSchema = z.object({
  actaId: IdEntidadSchema,
  fecha: z.string(),
  hora: z.string(),
  lugar: z.string(),
  temas: z.number().int().nonnegative(),
  asistentes: z.array(AsistenteActaCVSchema),
})
export type ActaInformativaCV = z.infer<typeof ActaInformativaCVSchema>

/** Publicación + referencia informativa del acta (lo que consume el visor). */
export const PublicacionActaCVSchema = ActaPublicadaCVSchema.extend({
  acta: ActaInformativaCVSchema.nullable(),
})
export type PublicacionActaCV = z.infer<typeof PublicacionActaCVSchema>

// --- Administración: Maestros (MA) ---

export const AfpSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  tasaCotizacion: z
    .number()
    .min(0, "La tasa de cotización no puede ser negativa."),
})

export const PrevisionSaludSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  tipo: z.enum(["fonasa", "isapre"]),
})

export const NombreSimpleSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
})

export const MutualCajaSchema = NombreSimpleSchema
export const BancoSchema = NombreSimpleSchema
export const CategoriaInsumoSchema = NombreSimpleSchema
export const CategoriaMacroSchema = NombreSimpleSchema
export const CategoriaMicroSchema = NombreSimpleSchema
export const CategoriaUnidadSchema = NombreSimpleSchema

export const FeriadoSchema = z.object({
  id: IdEntidadSchema,
  fecha: FechaISOSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  irrenunciable: z.boolean(),
})

export const IndiceAjusteSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  codigo: z.string().min(1, "El código es obligatorio."),
})

export const CajaFondoSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  tipo: z.enum(["gasto-comun", "reserva", "especial", "amenities"]),
})

export const UnidadMedidaSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  abreviatura: z.string().min(1, "La abreviatura es obligatoria."),
})

export const ContactoEmergenciaSchema = z.object({
  id: IdEntidadSchema,
  categoria: z.enum(["urgencia", "tecnico"]).optional(),
  nombre: z.string().min(1, "El nombre es obligatorio."),
  telefono: z.string().min(1, "El teléfono es obligatorio."),
  sitioWeb: z.string().optional(),
})

export const CondicionEspecialSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  color: z.string().min(1, "El color es obligatorio."),
})

export const EstadoOcupacionSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  color: z.string().min(1, "El color es obligatorio."),
  hex: z.string().optional(),
})

export const EstadoInmobiliarioSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  color: z.string().optional(),
})

// Maestros legales/operativos de PE (ventana 7).
export const AsignacionFamiliarSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  monto: z.number().min(0, "El monto del tramo no puede ser negativo."),
  rangoRentas: z.string().optional(),
})

export const ContratistaSchema = z.object({
  id: IdEntidadSchema,
  nombre: z.string().min(1, "El nombre es obligatorio."),
  rubro: z.string().optional(),
  telefono: z.string().optional(),
})

export const JornadaSchema = NombreSimpleSchema
export const CourierSchema = NombreSimpleSchema

export const MAESTRO_SCHEMAS = {
  afps: AfpSchema,
  previsionesSalud: PrevisionSaludSchema,
  mutualesCajas: MutualCajaSchema,
  feriados: FeriadoSchema,
  bancos: BancoSchema,
  indicesAjuste: IndiceAjusteSchema,
  cajasFondos: CajaFondoSchema,
  categoriasInsumos: CategoriaInsumoSchema,
  unidadesMedida: UnidadMedidaSchema,
  contactosEmergencia: ContactoEmergenciaSchema,
  condicionesEspeciales: CondicionEspecialSchema,
  estadosOcupacion: EstadoOcupacionSchema,
  categoriasMacro: CategoriaMacroSchema,
  categoriasMicro: CategoriaMicroSchema,
  categoriasUnidad: CategoriaUnidadSchema,
  estadosInmobiliarios: EstadoInmobiliarioSchema,
  asignacionFamiliar: AsignacionFamiliarSchema,
  jornadas: JornadaSchema,
  couriers: CourierSchema,
  contratistas: ContratistaSchema,
} as const

// --- Administración: Configuración Global (CF) ---

export const SeguridadSMTPSchema = z.enum(["ssl", "tls", "none"])

/**
 * El firmante de los papeles, tal como lo sirve `GET /api/configuracion` (S2 de
 * `odd/tasks/identidad-unica.md`).
 *
 * NO es una columna: se deriva de la membresía `administrador` vigente y de la
 * persona del padrón (`identidadDelPapel`). `null` es fallo cerrado —la comunidad
 * no tiene administrador con ficha en el padrón— y las pantallas que emiten
 * papeles no emiten, con el mismo texto que el servidor.
 */
export const FirmanteSchema = z.object({
  nombre: z.string().min(1, "El nombre del firmante no puede estar vacío."),
  rut: z.string().min(1, "El RUT del firmante no puede estar vacío."),
})

/**
 * Tope del nombre de la comunidad.
 *
 * Una sola definición: la usan el endpoint de renombre (`PUT /api/comunidad-actual`,
 * vía `NombreComunidadSchema`) y la semilla (`scripts/seed-db-from-data.ts`), y el
 * mensaje del schema es el que la pantalla muestra. Sin tope, un nombre de miles
 * de caracteres se imprimía en cada papel.
 */
export const NOMBRE_COMUNIDAD_MAX = 120

export const ConfiguracionGlobalSchema = z.object({
  // 1. Identidad y Representación Legal
  //
  // DEPRECADA (2026-11-20, S1 de `odd/tasks/identidad-unica.md`): la fuente única
  // del nombre es `Comunidad.nombre`. Este campo sobrevive sólo como parte de la
  // LECTURA (la proyección de `GET /api/configuracion` completa acá el nombre de
  // la comunidad para que el formulario y los papeles no cambien de shape). Nunca
  // se escribe: ver `ConfiguracionGlobalEscrituraSchema`.
  nombreComunidad: z
    .string()
    // El tope se mide sobre el nombre recortado: los espacios de los bordes no
    // convierten un nombre válido en inválido.
    .trim()
    .min(1, "El nombre de la comunidad es obligatorio.")
    .max(
      NOMBRE_COMUNIDAD_MAX,
      `El nombre de la comunidad no puede superar los ${NOMBRE_COMUNIDAD_MAX} caracteres.`
    ),
  logoUrl: z.string().nullable().optional(),
  faviconUrl: z.string().nullable().optional(),
  rutComunidad: DocumentoIdentidadSchema,
  direccionOficial: z.string().min(1, "La dirección oficial es obligatoria."),
  // DEPRECADAS (2026-11-21, hallazgos #3/#4 de `odd/auditorias/identidad-comunidad.md`):
  // el firmante de los papeles se DERIVA de la membresía `administrador` vigente y
  // de la persona del padrón (nombre y RUT), y `GET /api/configuracion` lo sirve en
  // el campo `firmante` de abajo. Estas dos claves NO viajan en la respuesta: quedan
  // declaradas porque las columnas de la base siguen existiendo (deprecadas, sólo
  // congeladas al crear la fila) y porque el bloque que imprimen los papeles
  // `IdentidadInstitucional` de `lib/pdf-utils.ts`) nombra así sus dos campos.
  // Ningún lector las usa: el firmante se lee del campo `firmante` de abajo. Nadie
  // las escribe: ver `ConfiguracionGlobalEscrituraSchema`.
  administradorResponsable: z
    .string()
    .min(1, "El administrador responsable es obligatorio."),
  rutAdministrador: DocumentoIdentidadSchema,
  // El firmante en su propio campo: `{ nombre, rut }` de la persona del padrón que
  // firma, o `null` si no hay administrador con ficha (fallo cerrado). Opcional en
  // el schema porque la semilla describe la fila que se escribe en la base —las
  // columnas congeladas—, no la respuesta del endpoint, que siempre lo trae.
  firmante: FirmanteSchema.nullable().optional(),
  telefonoAdmin: z
    .string()
    .min(1, "El teléfono del administrador es obligatorio."),
  firmaDigitalizadaUrl: z.string().nullable().optional(),

  // 2. Parametrización del Gasto Común
  modoCalculoGC: ModoCalculoGCSchema,
  diaCortePago: z
    .number()
    .int()
    .min(1, "El día de corte debe estar entre 1 y 31.")
    .max(31, "El día de corte debe estar entre 1 y 31."),
  limiteMesesAvisoCorte: z
    .number()
    .int()
    .min(1, "El límite de meses debe ser mayor a 0."),

  // 3. Configuración de Correo Electrónico (SMTP) — C2-final: smtpPassword vive solo en env servidor (SMTP_PASSWORD), no en schema cliente
  smtpHost: z.string().min(1, "El servidor SMTP es obligatorio."),
  smtpPort: z
    .number()
    .int()
    .min(1, "El puerto SMTP es inválido.")
    .max(65535, "El puerto SMTP es inválido."),
  smtpUser: z.string().min(1, "El usuario SMTP es obligatorio."),
  smtpSecurity: SeguridadSMTPSchema,
  smtpFrom: z.string().min(1, "El remitente SMTP es obligatorio."),
  smtpFromName: z.string(),
  smtpBcc: z.string().nullable().optional(),
  smtpRecepcion: z.string().nullable().optional(),

  // 4. Reglas y Opt-in de Módulos
  notificarEmisionGC: z.boolean(),
  notificarRegistroVisitas: z.boolean(),
  notificarEncomiendas: z.boolean(),
  notificarReservas: z.boolean(),
  notificarAvisosSistema: z.boolean(),
  notificarSugerenciasReclamos: z.boolean(),

  // 5. Parámetros Operativos y Seguridad — C2-final: claveEliminacionMaestro vive solo en env servidor (CLAVE_ELIMINACION_MAESTRO), no en schema cliente
  diasMesComercial: z
    .number()
    .int()
    .min(1, "Los días mes comercial deben estar entre 1 y 31.")
    .max(31, "Los días mes comercial deben estar entre 1 y 31."),
  diasVacacionesMes: z
    .number()
    .positive("Los días de vacaciones deben ser mayores a 0."),
  jornadaSemanalEstandar: z
    .number()
    .int()
    .min(1, "La jornada semanal debe ser mayor a 0.")
    .max(80, "La jornada semanal no puede superar 80 horas."),

  // 6. Portal Inmobiliario (PI): opcional para compatibilidad con stores previos.
  // Ausente = modo "residentes" (por defecto, según spec PI).
  visibilidadPortalInmobiliario: z.enum(["residentes", "publica"]).nullable().optional(),

  // 7. Visor de Mensajes (CV): visto bueno obligatorio de administración para
  // mensajes creados por terceros habilitados. Ausente = true (por defecto).
  cvRequiereVistoBueno: z.boolean().nullable().optional(),

  // 8. Parámetros Legales Chile para Remuneraciones (PL): opcionales para
  // compatibilidad; su ausencia bloquea la generación de liquidaciones.
  ufMensual: z
    .number()
    .positive("El valor UF debe ser mayor a cero.")
    .nullable()
    .optional(),
  ingresoMinimoMensual: z
    .number()
    .positive("El ingreso mínimo debe ser mayor a cero.")
    .nullable()
    .optional(),
  topeGratificacionLegal: z
    .number()
    .positive("El tope de gratificación debe ser mayor a cero.")
    .nullable()
    .optional(),
  tasaSIS: z
    .number()
    .min(0, "La tasa SIS no puede ser negativa.")
    .max(100, "La tasa SIS no puede superar 100.")
    .nullable()
    .optional(),
})

/**
 * Credencial de correo POR COMUNIDAD (F33).
 *
 * Es el cuerpo de `PUT /api/configuracion/correo`: host, puerto y usuario se
 * guardan tal cual, y `secreto` es lo único que se cifra con la clave maestra
 * del entorno antes de tocar la base. El secreto NO se recorta: una contraseña
 * con espacios al borde es válida para el proveedor y recortarla rompería la
 * autenticación; solo se rechaza si está vacía o son puras espacios.
 */
export const CredencialCorreoComunidadSchema = z.object({
  host: z.string().trim().min(1, "El servidor SMTP es obligatorio."),
  puerto: z
    .number()
    .int("El puerto SMTP debe ser un número entero.")
    .min(1, "El puerto SMTP es inválido.")
    .max(65535, "El puerto SMTP es inválido."),
  usuario: z.string().trim().min(1, "El usuario SMTP es obligatorio."),
  secreto: z
    .string()
    .min(1, "La contraseña SMTP es obligatoria.")
    .refine((valor) => valor.trim().length > 0, {
      message: "La contraseña SMTP no puede estar vacía.",
    }),
})

// --- Auditoría interna del store ---

export const EventoAuditoriaSchema = z.object({
  id: IdEntidadSchema,
  timestamp: z.string().min(1),
  usuario: z.string().min(1),
  categoria: z.string().min(1),
  tipoAccion: z.string().min(1),
  referenciaId: z.string().min(1),
  descripcion: z.string().min(1),
})

/**
 * Requerimiento anual del Registro de Copropietarios (S2, S6).
 *
 * El fundamento es obligatorio y con contenido: un requerimiento que no dice
 * qué se pide no sirve como evidencia de que la administración cumplió su
 * deber (Ley 21.442 art. 9). La fecha la pone el servidor, nunca el cliente.
 */
export const RequerimientoVigenciaSchema = z.object({
  unidadId: IdEntidadSchema,
  fundamento: z
    .string()
    .trim()
    .min(10, "El fundamento debe decir qué se requiere actualizar.")
    .max(500, "El fundamento no puede superar los 500 caracteres."),
})

/**
 * Revalidación del Registro sin cambios (S3: confirmar que sigue igual es
 * cumplir).
 *
 * El detalle es obligatorio y con contenido: una revalidación que no dice qué
 * se confirmó no sirve como evidencia frente a la unidad, el Comité ni un
 * reclamo posterior. La fecha y quién revalidó los pone el servidor.
 */
export const RevalidacionVigenciaSchema = z.object({
  unidadId: IdEntidadSchema,
  detalle: z
    .string()
    .trim()
    .min(10, "El detalle debe decir qué se confirmó que sigue igual.")
    .max(500, "El detalle no puede superar los 500 caracteres."),
})

// --- Tipos derivados (z.infer): contratos únicos del dominio ---

export type TarifaHistorica = z.infer<typeof TarifaHistoricaSchema>
export type TipoUnidad = z.infer<typeof TipoUnidadSchema>
export type MacroSector = z.infer<typeof MacroSectorSchema>
export type MicroSector = z.infer<typeof MicroSectorSchema>
export type ServiciosUnidad = z.infer<typeof ServiciosUnidadSchema>
export type Unidad = z.infer<typeof UnidadSchema>
export type RolVinculo = z.infer<typeof RolVinculoSchema>
export type VinculoUnidad = z.infer<typeof VinculoUnidadSchema>
export type ExtensionLaboral = z.infer<typeof ExtensionLaboralSchema>
export type ExtensionGobernanza = z.infer<typeof ExtensionGobernanzaSchema>
export type Persona = z.infer<typeof PersonaSchema>
export type Afp = z.infer<typeof AfpSchema>
export type PrevisionSalud = z.infer<typeof PrevisionSaludSchema>
export type MutualCaja = z.infer<typeof MutualCajaSchema>
export type Feriado = z.infer<typeof FeriadoSchema>
export type Banco = z.infer<typeof BancoSchema>
export type IndiceAjuste = z.infer<typeof IndiceAjusteSchema>
export type CajaFondo = z.infer<typeof CajaFondoSchema>
export type CategoriaInsumo = z.infer<typeof CategoriaInsumoSchema>
export type UnidadMedida = z.infer<typeof UnidadMedidaSchema>
export type ContactoEmergencia = z.infer<typeof ContactoEmergenciaSchema>
export type CondicionEspecial = z.infer<typeof CondicionEspecialSchema>
export type EstadoOcupacion = z.infer<typeof EstadoOcupacionSchema>
export type EstadoInmobiliario = z.infer<typeof EstadoInmobiliarioSchema>
export type ModoCalculoGC = z.infer<typeof ModoCalculoGCSchema>
export type SeguridadSMTP = z.infer<typeof SeguridadSMTPSchema>
export type Firmante = z.infer<typeof FirmanteSchema>
export type ConfiguracionGlobal = z.infer<typeof ConfiguracionGlobalSchema>

/**
 * Regla del nombre de la comunidad, reutilizada por el único camino de escritura
 * (`PUT /api/comunidad-actual`): la fuente única es `Comunidad.nombre` y la
 * validación es la del contrato, no una copia con otro mensaje.
 */
export const NombreComunidadSchema =
  ConfiguracionGlobalSchema.shape.nombreComunidad

/**
 * Shape de ESCRITURA de `ConfiguracionGlobal` (PUT `/api/configuracion`).
 *
 * Quedan afuera a propósito las columnas deprecadas y lo que se deriva:
 *   · `nombreComunidad` (S1): la fuente única es `Comunidad.nombre` y se edita por
 *     `PUT /api/comunidad-actual`; la columna sólo guarda un snapshot al crear.
 *   · `administradorResponsable` y `rutAdministrador` (hallazgos #3/#4): el
 *     firmante se deriva de la membresía `administrador` + la persona del padrón.
 *   · `firmante` (S2): es esa derivación, no un dato del formulario.
 *     El formulario puede reenviar los tres; el PUT los descarta y no se escriben.
 */
export const ConfiguracionGlobalEscrituraSchema = ConfiguracionGlobalSchema.omit({
  nombreComunidad: true,
  administradorResponsable: true,
  rutAdministrador: true,
  firmante: true,
})
export type EventoAuditoria = z.infer<typeof EventoAuditoriaSchema>
export type ImagenReferencia = z.infer<typeof ImagenReferenciaSchema>
export type OperacionPortal = z.infer<typeof OperacionPortalSchema>
export type PublicacionPortal = z.infer<typeof PublicacionPortalSchema>
export type LeadPortal = z.infer<typeof LeadPortalSchema>
export type Notificacion = z.infer<typeof NotificacionSchema>
export type ControlPropiedad = z.infer<typeof ControlPropiedadSchema>
export type EstadoActa = z.infer<typeof EstadoActaSchema>
export type ActaGD = z.infer<typeof ActaGDSchema>
export type PlantillaCO = z.infer<typeof PlantillaCOSchema>
export type DestinatarioEnvio = z.infer<typeof DestinatarioEnvioSchema>
export type EnvioCO = z.infer<typeof EnvioCOSchema>
export type LecturaEnvioCO = z.infer<typeof LecturaEnvioCOSchema>
export type ClasificacionBuzon = z.infer<typeof ClasificacionBuzonSchema>
export type EstadoBuzonCO = z.infer<typeof EstadoBuzonCOSchema>
export type RespuestaBuzonCO = z.infer<typeof RespuestaBuzonCOSchema>
export type MensajeBuzonCO = z.infer<typeof MensajeBuzonCOSchema>
export type TipoSolicitudGE = z.infer<typeof TipoSolicitudGESchema>
export type EstadoSolicitudGE = z.infer<typeof EstadoSolicitudGESchema>
export type ComentarioGE = z.infer<typeof ComentarioGESchema>
export type CambioEstadoGE = z.infer<typeof CambioEstadoGESchema>
export type DetalleGrabaciones = z.infer<typeof DetalleGrabacionesSchema>
export type DetalleInsumos = z.infer<typeof DetalleInsumosSchema>
export type SolicitudGE = z.infer<typeof SolicitudGESchema>
export type RecursoIR = z.infer<typeof RecursoIRSchema>
export type SolicitudInsumoIR = z.infer<typeof SolicitudInsumoIRSchema>
export type ComodinIR = z.infer<typeof ComodinIRSchema>
export type EntregaEPP = z.infer<typeof EntregaEPPSchema>
export type CategoriaRecursoIR = z.infer<typeof CategoriaRecursoIRSchema>
export type EstadoActivoIR = z.infer<typeof EstadoActivoIRSchema>
export type EstadoSolicitudInsumoIR = z.infer<
  typeof EstadoSolicitudInsumoIRSchema
>
export type EstadoComodinIR = z.infer<typeof EstadoComodinIRSchema>
export type AccionResolucionComodinIR = z.infer<
  typeof AccionResolucionComodinIRSchema
>
export type ResolverComodinIR = z.infer<typeof ResolverComodinIRSchema>
export type EstadoEPPIR = z.infer<typeof EstadoEPPIRSchema>
export type TipoInfraccionIN = z.infer<typeof TipoInfraccionINSchema>
export type DanoDirectoIN = z.infer<typeof DanoDirectoINSchema>
export type ComentarioInternoIN = z.infer<typeof ComentarioInternoINSchema>
export type ApelacionIN = z.infer<typeof ApelacionINSchema>
export type InfraccionIN = z.infer<typeof InfraccionINSchema>
export type CategoriaInfraccionIN = z.infer<typeof CategoriaInfraccionINSchema>
export type EstadoInfraccionIN = z.infer<typeof EstadoInfraccionINSchema>
export type TrabajoMT = z.infer<typeof TrabajoMTSchema>
export type EvidenciaMT = z.infer<typeof EvidenciaMTSchema>
export type ProyectoMT = z.infer<typeof ProyectoMTSchema>
export type EstadoPagoMT = z.infer<typeof EstadoPagoMTSchema>
export type EstadoTrabajoMT = z.infer<typeof EstadoTrabajoMTSchema>
export type PrioridadMT = z.infer<typeof PrioridadMTSchema>
export type TipoElementoRA = z.infer<typeof TipoElementoRASchema>
export type FranjaRA = z.infer<typeof FranjaRASchema>
export type ElementoRA = z.infer<typeof ElementoRASchema>
export type EstadoReservaRA = z.infer<typeof EstadoReservaRASchema>
export type CancelacionRA = z.infer<typeof CancelacionRASchema>
export type RetencionGarantiaRA = z.infer<typeof RetencionGarantiaRASchema>
export type ReservaRA = z.infer<typeof ReservaRASchema>
export type TipologiaCV = z.infer<typeof TipologiaCVSchema>
export type EstadoAvisoCV = z.infer<typeof EstadoAvisoCVSchema>
export type OrigenAvisoCV = z.infer<typeof OrigenAvisoCVSchema>
export type AvisoCV = z.infer<typeof AvisoCVSchema>
export type PlantillaCV = z.infer<typeof PlantillaCVSchema>
export type FondoFI = z.infer<typeof FondoFISchema>
export type TipoFondoFI = z.infer<typeof TipoFondoFISchema>
export type CategoriaEgresoFI = z.infer<typeof CategoriaEgresoFISchema>
export type EgresoFI = z.infer<typeof EgresoFISchema>
export type IngresoFI = z.infer<typeof IngresoFISchema>
export type LineaEmisionGC = z.infer<typeof LineaEmisionGCSchema>
export type AporteFondoReserva = z.infer<typeof AporteFondoReservaSchema>
export type EmisionGC = z.infer<typeof EmisionGCSchema>
/**
 * Los números de la versión tal como se guardan, incluido dónde va el recargo
 * de reserva (`reservaIncluidaEnPresupuesto`): el dato que decide si el cobro
 * lo suma al gasto común o lo desagrega de él (S5).
 */
export type ParametrosCobroReglamento = z.infer<
  typeof ParametrosReglamentoSchema
>
/**
 * `ParametrosReglamento` es la vista de los parámetros que la declaración
 * recorre como columnas numéricas: los seis números y el interruptor de IPC.
 * `reservaIncluidaEnPresupuesto` también se declara en pantalla (T9), pero es un
 * interruptor con su propio bloque, no una columna: el cobro lo lee con
 * `ParametrosCobroReglamento`, que sí lo incluye y lo completa con la lectura
 * normativa cuando la versión persistida no lo trae.
 */
export type ParametrosReglamento = Omit<
  ParametrosCobroReglamento,
  "reservaIncluidaEnPresupuesto"
>
export type VersionReglamento = z.infer<typeof VersionReglamentoSchema>
export type NuevaVersionReglamento = z.infer<
  typeof NuevaVersionReglamentoSchema
>
export type ConceptoCobroFI = z.infer<typeof ConceptoCobroFISchema>
export type MoraCobroFI = z.infer<typeof MoraCobroFISchema>
export type PagoCobroFI = z.infer<typeof PagoCobroFISchema>
export type DiferenciaPagoFI = z.infer<typeof DiferenciaPagoFISchema>
export type LineaCobroFI = z.infer<typeof LineaCobroFISchema>
export type CobroFI = z.infer<typeof CobroFISchema>
export type AvisoCobro = z.infer<typeof AvisoCobroSchema>
export type EnvioAvisoCobro = z.infer<typeof EnvioAvisoCobroSchema>
export type EnvioCobranzaFI = z.infer<typeof EnvioCobranzaFISchema>
export type ConfiguracionCobranzaFI = z.infer<
  typeof ConfiguracionCobranzaFISchema
>
export type PreferenciaCanalCobranzaFI = z.infer<
  typeof PreferenciaCanalCobranzaFISchema
>
export type BitacoraVisitaPE = z.infer<typeof BitacoraVisitaPESchema>
export type EncomiendaPE = z.infer<typeof EncomiendaPESchema>
export type IngresoContratistaPE = z.infer<typeof IngresoContratistaPESchema>
export type ProveedorPE = z.infer<typeof ProveedorPESchema>
export type MantencionPreventivaPE = z.infer<
  typeof MantencionPreventivaPESchema
>
export type VisitaTecnicaPE = z.infer<typeof VisitaTecnicaPESchema>
export type ChecklistItemTurno = z.infer<typeof ChecklistItemTurnoSchema>
export type CierreTurnoPE = z.infer<typeof CierreTurnoPESchema>
export type ProyeccionPE = z.infer<typeof ProyeccionPESchema>
export type HoraExtraPE = z.infer<typeof HoraExtraPESchema>
export type EvaluacionPE = z.infer<typeof EvaluacionPESchema>
export type AsignacionFamiliar = z.infer<typeof AsignacionFamiliarSchema>
export type ContratistaMA = z.infer<typeof ContratistaSchema>
export type Jornada = z.infer<typeof JornadaSchema>
export type Courier = z.infer<typeof CourierSchema>
export type BonoLiquidacion = z.infer<typeof BonoLiquidacionSchema>
export type AdelantoPL = z.infer<typeof AdelantoPLSchema>
export type EstadoAdelantoPL = z.infer<typeof EstadoAdelantoPLSchema>
export type LiquidacionPL = z.infer<typeof LiquidacionPLSchema>
export type TipoCertificadoCT = z.infer<typeof TipoCertificadoCTSchema>
export type CertificadoCT = z.infer<typeof CertificadoCTSchema>
export type CertificadoCTAlta = z.infer<typeof CertificadoCTAltaSchema>
export type BloqueReporteRE = z.infer<typeof BloqueReporteRESchema>
export type ReporteRE = z.infer<typeof ReporteRESchema>
export type EnvioReporteRE = z.infer<typeof EnvioReporteRESchema>
export type LecturaReporteRE = z.infer<typeof LecturaReporteRESchema>
export type EstadoEnvioRE = (typeof ESTADOS_ENVIO_RE)[number]
export type CanalEnvioRE = (typeof CANALES_ENVIO_RE)[number]

// --- Liquidaciones y Remuneraciones (PL) ---

export const ESTADOS_ADELANTO_PL = [
  "pendiente",
  "descontado_parcial",
  "saldado",
  // legado (pre §V4): el store antiguo marcaba "descontado" al pie de la letra.
  // Se conserva en el enum para que el estado persistido del store legacy siga
  // validando; la API escribe los tres estados canónicos de la doctrina DT.
  "descontado",
  // desestimado = baja con historia (no se borra el registro, se anula).
  "desestimado",
] as const
export const EstadoAdelantoPLSchema = z.enum(ESTADOS_ADELANTO_PL)

/**
 * Los tres estados canónicos de la doctrina DT, sin el legado `descontado`: es el
 * conjunto con el que trabaja el cálculo de la deducción.
 */
export const ESTADOS_ADELANTO_VIGENTES = [
  "pendiente",
  "descontado_parcial",
  "saldado",
] as const satisfies readonly (typeof ESTADOS_ADELANTO_PL)[number][]

/**
 * Los que llevan descuento aplicado: la pantalla los pinta como descontados. El
 * legado `descontado` entra a propósito —sigue vivo en filas viejas— y
 * `descontado_parcial` también: antes la pantalla sólo miraba `saldado` y
 * `descontado`, así que un adelanto parcialmente descontado se pintaba como si no
 * tuviera descuento (hallazgo 18 del informe).
 */
export const ESTADOS_ADELANTO_CON_DESCUENTO = [
  "descontado_parcial",
  "descontado",
] as const satisfies readonly (typeof ESTADOS_ADELANTO_PL)[number][]

/** Estados con saldo vivo: los únicos que se pueden desestimar. */
export const ESTADOS_ADELANTO_DESESTIMABLES = [
  "pendiente",
  "descontado_parcial",
] as const satisfies readonly (typeof ESTADOS_ADELANTO_PL)[number][]

// SERIE-FASE2 §V4 — dos naturalezas, nunca una sola (DT ORD 2676/140):
// - anticipo_regular: pago anticipado de lo devengado, se descuenta 100% en la
//   liquidación siguiente y NO es descuento del art. 58 (sin tope 15%).
// - prestamo: deuda con acuerdo escrito adjunto, topada al 15% mensual de la
//   remuneración bruta y al 45% conjunto (art. 58 inc. 3 y 4).
export const PACTOS_ADELANTO_PL = ["anticipo_regular", "prestamo"] as const
export const PactoAdelantoPLSchema = z.enum(PACTOS_ADELANTO_PL)
export type PactoAdelantoPL = (typeof PACTOS_ADELANTO_PL)[number]

// Cada deducción aplicada queda ligada a la liquidación que la descontó
// (auditoría documental: qué mes, cuánto y con qué saldo resultante).
export const DeduccionAdelantoPLSchema = z.object({
  liquidacionId: IdEntidadSchema,
  folio: z.string(),
  periodo: z.string(),
  fecha: FechaISOSchema,
  monto: z.number().min(0, "El monto descontado no puede ser negativo."),
  saldoResultante: z.number().min(0, "El saldo no puede ser negativo."),
  estado: EstadoAdelantoPLSchema,
})
export type DeduccionAdelantoPL = z.infer<typeof DeduccionAdelantoPLSchema>

// Adelanto de sueldo: glosa explicativa obligatoria y folio ADE auto-generado
// como comprobante de entrega. Ciclo: pendiente → descontado_parcial → saldado.
//
// Los campos de la §V4 van `.optional()` a propósito: el estado persistido del
// store legacy (y sus adelantos ya registrados) no los tiene, y exigirlos
// invalidaría la rehidratación. La API los pide en su propio esquema de entrada.
export const AdelantoPLSchema = z.object({
  id: IdEntidadSchema,
  folio: z.string().min(1, "El folio del adelanto es obligatorio."),
  trabajadorPersonaId: IdEntidadSchema,
  fecha: FechaISOSchema,
  monto: z
    .number({ required_error: "El monto es obligatorio." })
    .positive("El monto del adelanto debe ser mayor a cero."),
  glosa: z
    .string({ required_error: "La glosa explicativa es obligatoria." })
    .min(5, "Debe describir el motivo del adelanto (mínimo 5 caracteres)."),
  estado: EstadoAdelantoPLSchema,
  liquidacionId: IdEntidadSchema.optional(),
  pacto: PactoAdelantoPLSchema.optional(),
  saldo: z.number().min(0, "El saldo no puede ser negativo.").optional(),
  periodoImputacion: z
    .string()
    .regex(/^(?:\d{4}-\d{2})?$/, "El período de imputación debe ser AAAA-MM.")
    .optional(),
  acuerdoEscritoRef: z.string().optional(),
  creadoPor: z.string().optional(),
  aprobadoPor: z.string().optional(),
  comprobante: z.string().optional(),
  deducciones: z.array(DeduccionAdelantoPLSchema).optional(),
})

const BonoLiquidacionSchema = z.object({
  id: IdEntidadSchema,
  glosa: z
    .string({ required_error: "La glosa del bono es obligatoria." })
    .min(1, "La glosa del bono es obligatoria."),
  monto: z.number().min(0, "El monto no puede ser negativo."),
  imponible: z.boolean({ required_error: "El flag imponible es obligatorio." }),
})

// Liquidación de sueldo: snapshot inmutable de las líneas calculadas al
// generar. La edición posterior no reescribe históricos (auditoría documental).
export const LiquidacionPLSchema = z.object({
  id: IdEntidadSchema,
  folio: z.string().min(1, "El folio es obligatorio."),
  trabajadorPersonaId: IdEntidadSchema,
  periodo: z
    .string({ required_error: "El periodo es obligatorio." })
    .regex(/^\d{4}-\d{2}$/, "El periodo debe tener formato AAAA-MM."),
  fechaGeneracion: FechaISOSchema,
  diasTrabajados: z
    .number()
    .int()
    .min(0, "Los días trabajados no pueden ser negativos.")
    .max(31, "Los días trabajados no pueden superar 31."),
  // Snapshot contractual y paramétrico usado en el cálculo.
  sueldoBaseContrato: z.number().min(0),
  diasMesComercial: z.number().int().min(28).max(31),
  jornadaSemanal: z.number().positive(),
  // Haberes imponibles.
  sueldoBaseProporcional: z.number().min(0),
  horasExtrasHoras: z.number().min(0),
  valorHoraOrdinaria: z.number().min(0),
  montoHorasExtras: z.number().min(0),
  bonos: z.array(BonoLiquidacionSchema),
  gratificacionLegal: z.number().min(0),
  totalImponible: z.number().min(0),
  // Haberes no imponibles.
  asignacionMovilizacion: z.number().min(0),
  asignacionColacion: z.number().min(0),
  asignacionFamiliarTramoId: IdEntidadSchema.optional(),
  cargas: z.number().int().min(0),
  montoAsignacionFamiliar: z.number().min(0),
  totalHaberes: z.number().min(0),
  // Descuentos legales y voluntarios.
  afpId: IdEntidadSchema.optional(),
  nombreAfp: z.string(),
  tasaAFP: z.number().min(0),
  montoAFP: z.number().min(0),
  saludId: IdEntidadSchema.optional(),
  nombreSalud: z.string(),
  saludTipo: z.enum(["fonasa", "isapre"]),
  saludPorcentaje: z.number().min(0).optional(),
  saludValorUF: z.number().min(0).optional(),
  ufAplicada: z.number().min(0).optional(),
  montoSalud: z.number().min(0),
  tasaSIS: z.number().min(0),
  montoSIS: z.number().min(0),
  montoSeguroCesantia: z.number().min(0),
  montoAPV: z.number().min(0),
  totalDescuentos: z.number().min(0),
  // Totales de control.
  descuentoAnticipos: z.number().min(0),
  adelantosIds: z.array(IdEntidadSchema),
  alcanceLiquido: z.number().min(0),
  liquidoAPagar: z.number().min(0),
  estado: z.enum(["borrador", "confirmada"]),
  // Referencia contable FI ("pendiente" hasta confirmar).
  egresoFIReferencia: z.string().optional(),
  proyeccionPEReferencia: z.string().optional(),
})

// --- Certificados (CT) ---

export const TIPOS_CERTIFICADO_CT = [
  "residencia",
  "estado_cuenta",
  "liquidacion_sueldo",
  "al_dia",
] as const
export const TipoCertificadoCTSchema = z.enum(TIPOS_CERTIFICADO_CT)

// Certificado oficial emitido: snapshot inmutable del contenido usado al
// generar el PDF + referencias D1 (la firma vive solo dentro del documento).
export const CertificadoCTSchema = z.object({
  id: IdEntidadSchema,
  folio: z.string().min(1, "El folio es obligatorio."),
  codigoVerificacion: z
    .string({ required_error: "El código de verificación es obligatorio." })
    .min(6, "El código de verificación debe tener al menos 6 caracteres."),
  tipo: TipoCertificadoCTSchema,
  unidadId: IdEntidadSchema.optional(),
  personaId: IdEntidadSchema.optional(),
  // Fuente del dato según tipología (vínculo VU, libro FI o liquidación PL).
  origenRef: IdEntidadSchema.optional(),
  solicitanteNombre: z
    .string({ required_error: "El solicitante es obligatorio." })
    .min(1, "Debe identificar al solicitante."),
  resumen: z
    .string({ required_error: "El resumen del certificado es obligatorio." })
    .min(1, "El resumen del certificado es obligatorio."),
  detalle: z.array(
    z.object({
      clave: z.string().min(1, "La clave del detalle es obligatoria."),
      valor: z.string().min(1, "El valor del detalle es obligatorio."),
    })
  ),
      // Firma digitalizada usada: SOLO referencia (D1), jamás binario embebido.
      firmaUrl: z
        .string()
        .max(2048, "La URL excede el largo permitido.")
        .refine((valor) => !/^data:/i.test(valor) && !/^blob:/i.test(valor), {
          message:
            "Media por referencia (D1): la firma debe ser una URL, no contenido embebido.",
        })
        .optional(),
      // Snapshot de la directiva vigente al emitir (trazabilidad histórica, no bloqueante).
      directivaRef: z
        .object({
          periodoId: IdEntidadSchema,
          firmantes: z.array(
            z.object({
              personaId: IdEntidadSchema,
              nombre: z.string().min(1),
              cargo: z.string().min(1),
            })
          ),
        })
        .optional(),
      fechaEmision: FechaISOSchema,
    })

/**
 * Payload de ALTA de un certificado CT: el folio correlativo (`CT-####`) y el
 * código de verificación (`VC-…`) los asigna el servidor, en una transacción
 * por comunidad, cuando el body no los trae.
 *
 * Por qué existe (auditoría "funciones de palo" 2026-10-23): el cliente los
 * calculaba con `max+1` sobre la lista cargada, así que dos pestañas emitiendo a
 * la vez producían el mismo folio. El registro persistido sigue validando con
 * `CertificadoCTSchema` (folio y código obligatorios): esto solo relaja el
 * contrato de ENTRADA de la API.
 */
export const CertificadoCTAltaSchema = CertificadoCTSchema.partial({
  folio: true,
  codigoVerificacion: true,
})

// --- Reportería y Dashboards (RE) ---

export const BLOQUES_REPORTE_RE = [
  "gastos_mes",
  "bitacora_seguridad",
  "morosidad",
  "consumo_insumos",
] as const
export const BloqueReporteRESchema = z.enum(BLOQUES_REPORTE_RE)

// SERIE-FASE2 §V3 — distribución del reporte: el visor interno siempre se
// publica; el email se encola como canal aparte. `pendiente` es el estado
// honesto de un envío que todavía no salió (sin SMTP el correo NO se envió).
// `publicado` es la excepción declarada del catálogo de entrega: el visor de RE
// publica el reporte, no lo envía. Los otros tres son los del emisor.
export const CANALES_ENVIO_RE = CANALES_ENTREGA_CORREO
export const ESTADOS_ENVIO_RE = [
  "publicado",
  "pendiente",
  "enviado",
  "fallido",
] as const satisfies readonly (EstadoEntregaCorreo | "publicado")[]
export const EnvioReporteRESchema = z.object({
  canal: z.enum(CANALES_ENVIO_RE),
  destinatarioPersonaId: IdEntidadSchema.optional(),
  fecha: FechaISOSchema,
  estado: z.enum(ESTADOS_ENVIO_RE),
})

// Lectura del informe por un usuario: base de la métrica "leídos en la app".
// No hay tasa de apertura (decisión del plan): solo emitidos/distribuidos/leídos.
export const LecturaReporteRESchema = z.object({
  usuarioId: IdEntidadSchema,
  rol: z.string().min(1),
  fecha: FechaISOSchema,
})

// Reporte personalizado: bloques snapshot inmutables al generar + segmento
// declarado (EF+MP+tenencia). Los destinatarios se resuelven al distribuir.
//
// SERIE-FASE2 §V3: los campos de emisión (número, periodo, autor) y de
// distribución (estado, envíos, lecturas) son OPCIONALES para no romper los
// reportes históricos, que solo tienen payloadSnapshot + fechaGeneracion.
// --- Segmentación de un reporte RE (a quién va) ---
//
// El vocabulario de la segmentación vive acá —y no en `lib/reporteria-utils.ts`—
// porque lo comparten tres consumidores: el contrato persistido (`ReporteRESchema`),
// la entrada de `POST /api/reportes-re/generar` y los botones del generador; el
// motor (`resolverSegmentacionRE`) lo importa desde este módulo.
//
// Auditoría `odd/auditorias/catalogos-y-estados.md` (hallazgo 5): antes eran cuatro
// copias sin relación y un perfil aceptado por la ruta podía no tener rama en el
// motor — el reporte se emitía a 0 destinatarios, con `distribuidoA` en 0 y sin
// error, mientras el selector decía que se había distribuido.

export const PERFILES_SEGMENTACION_RE = [
  "administracion",
  "personal",
  "propietario",
  "residente",
] as const
export type PerfilSegmentacionRE = (typeof PERFILES_SEGMENTACION_RE)[number]

/** Etiqueta de cada perfil: la que usan los botones del generador de reportes. */
export const ETIQUETA_PERFIL_SEGMENTACION_RE: Record<PerfilSegmentacionRE, string> = {
  administracion: "Administración/Directiva",
  personal: "Trabajador de servicio",
  propietario: "Propietarios",
  residente: "Residentes",
}

export const TENENCIAS_SEGMENTACION_RE = ["propietarios", "arrendatarios"] as const
export type TenenciaSegmentacionRE = (typeof TENENCIAS_SEGMENTACION_RE)[number]

/** Etiqueta de cada tenencia en el generador ("solo…": la tenencia no es el rol). */
export const ETIQUETA_TENENCIA_SEGMENTACION_RE: Record<TenenciaSegmentacionRE, string> = {
  propietarios: "Solo propietarios",
  arrendatarios: "Solo residentes (arrendatarios)",
}

/** A quién va el reporte: alcance físico (EF), perfil (MP/RP) y tenencia (VU). */
export const SegmentoReporteRESchema = z.object({
  macroSectorIds: z.array(IdEntidadSchema),
  microSectorIds: z.array(IdEntidadSchema),
  unidadIds: z.array(IdEntidadSchema),
  perfiles: z.array(z.enum(PERFILES_SEGMENTACION_RE)),
  tenencias: z.array(z.enum(TENENCIAS_SEGMENTACION_RE)),
})

export const ReporteRESchema = z.object({
  id: IdEntidadSchema,
  titulo: z
    .string({ required_error: "El título del reporte es obligatorio." })
    .min(3, "El título debe tener al menos 3 caracteres."),
  bloques: z
    .array(BloqueReporteRESchema)
    .min(1, "Selecciona al menos un bloque de información."),
  segmento: SegmentoReporteRESchema,
  payloadSnapshot: z.array(
    z.object({
      bloque: BloqueReporteRESchema,
      lineas: z.array(
        z.object({
          etiqueta: z.string().min(1),
          valor: z.string().min(1),
        })
      ),
    })
  ),
  fechaGeneracion: FechaISOSchema,
  destinatariosPersonaId: z.array(IdEntidadSchema),
  distribuidoA: z.number().int().min(0),
  fechaDistribucion: FechaISOSchema.optional(),
  // Snapshot de emisión (V3): congelado al emitir, nunca se recalcula.
  numero: z.number().int().positive().optional(),
  periodo: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "El periodo debe tener formato AAAA-MM.")
    .optional(),
  autorUsuarioId: IdEntidadSchema.optional(),
  autorNombre: z.string().min(1).optional(),
  estadoDistribucion: z.enum(ESTADOS_ENVIO_RE).optional(),
  envios: z.array(EnvioReporteRESchema).optional(),
  lecturas: z.array(LecturaReporteRESchema).optional(),
})

// --- Utilidades de validación para el store ---

export type ResultadoValidacion<T> =
  | { ok: true; data: T }
  | { ok: false; error: string }

export function formatoErrorZod(error: z.ZodError): string {
  const detalles = error.issues.map((issue) => {
    const campo = issue.path.join(".")
    return campo ? `${campo}: ${issue.message}` : issue.message
  })
  return `Datos inválidos: ${detalles.slice(0, 3).join("; ")}${detalles.length > 3 ? "…" : ""}`
}

export function validarConEsquema<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown
): ResultadoValidacion<z.infer<S>> {
  const resultado = schema.safeParse(input)
  if (resultado.success) return { ok: true, data: resultado.data }
  return { ok: false, error: formatoErrorZod(resultado.error) }
}

export function validarMaestro(
  key: string,
  item: unknown
): ResultadoValidacion<unknown> {
  const schema = MAESTRO_SCHEMAS[key as keyof typeof MAESTRO_SCHEMAS]
  if (!schema) return { ok: false, error: `Maestro "${key}" no soportado.` }
  return validarConEsquema(schema, item)
}
