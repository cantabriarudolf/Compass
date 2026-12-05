/**
 * set2-escenario — el escenario de datos ficticios de **Set 2 de carga**.
 *
 * Es la fuente única de los siete archivos que se suben a `/admin/carga-inicial`
 * (`odd/pruebas-manuales/01-…csv` a `07-…csv`) y del seed de complementos
 * (`scripts/seed-set2-complementos.ts`). Un solo lugar define cantidades,
 * personas y montos: si el CSV y el seed se escribieran por separado, la carga
 * quedaría incoherente y el defecto se vería recién en las pantallas.
 *
 * Escenario pedido por el owner (2026-12-03):
 * - 5 edificios de 4 pisos con 4 departamentos por edificio (80 departamentos).
 * - 4 locales comerciales en un mismo sector.
 * - 73 estacionamientos.
 * - 73 dueños, distribución de personas variada para cubrir todos los
 *   escenarios de residentes (dueño residente, arrendatario, copropietario,
 *   ocupante, unidad vacía/en venta/en mantención).
 * - Personal de servicio: 1 administrador de la comunidad, 1 nochero que hace
 *   las noches de domingo (part-time, con salario) y 3 conserjes (mañana,
 *   tarde y noche).
 *
 * Decisiones de alcance, escritas para que no se confundan con un olvido:
 * - Los 73 estacionamientos son privados (tipo «Estacionamiento Estándar»):
 *   el escenario pide 73 en total y un estacionamiento de visita es un bien
 *   común, no una unidad con dueño. Los 73 se asignan uno por dueño.
 * - Los datos laborales (cargo, turno, jornada) y las nóminas **no viajan por
 *   las planillas** (el CSV de personas sólo lleva el padrón). Los siembra
 *   `seed-set2-complementos.ts` después de la carga, resolviendo por RUT.
 * - Las fechas son fijas (2026-06 a 2026-11) para que dos corridas dejen el
 *   mismo archivo; el importador rechaza fechas futuras, así que están antes
 *   de la fecha de la carga.
 *
 * Propiedades: determinista (PRNG con semilla fija), sin dependencias de la
 * base y sin efectos: sólo devuelve filas y CSV. El generador
 * (`generar-set2-carga.ts`) escribe los archivos; este módulo no toca disco.
 */

// ────────────────────────────────────────────────────────────────────────────
// Determinismo
// ────────────────────────────────────────────────────────────────────────────

function mulberry32(semilla: number): () => number {
  let a = semilla >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const azar = mulberry32(20261203)
const entero = (min: number, max: number): number => min + Math.floor(azar() * (max - min + 1))
const elegir = <T,>(xs: readonly T[]): T => xs[Math.floor(azar() * xs.length)] as T

function primeros<T>(xs: readonly T[], cuantos: number): T[] {
  return xs.filter((_, indice) => indice < cuantos)
}

function barajar<T>(xs: readonly T[]): T[] {
  const copia = [...xs]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1))
    const a = copia[i] as T
    copia[i] = copia[j] as T
    copia[j] = a
  }
  return copia
}

// ────────────────────────────────────────────────────────────────────────────
// RUT — mismo módulo 11 que lib/rut.ts
// ────────────────────────────────────────────────────────────────────────────

export function dvDe(cuerpo: string): string {
  let suma = 0
  let factor = 2
  for (const digito of [...cuerpo].reverse()) {
    suma += Number(digito) * factor
    factor = factor === 7 ? 2 : factor + 1
  }
  const resto = 11 - (suma % 11)
  if (resto === 11) return "0"
  if (resto === 10) return "K"
  return String(resto)
}

function cuerpoDesde(indice: number): string {
  return String(15_400_000 + indice)
}

function rutConPuntos(cuerpo: string): string {
  return `${cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dvDe(cuerpo)}`
}

// ────────────────────────────────────────────────────────────────────────────
// Nombres — sin acentos para que la UI no tenga sorpresas de encoding
// ────────────────────────────────────────────────────────────────────────────

const NOMBRES = [
  "Javiera", "Matias", "Camila", "Benjamin", "Antonia", "Vicente", "Isidora", "Tomas",
  "Florencia", "Agustin", "Martina", "Joaquin", "Constanza", "Diego", "Josefa", "Sebastian",
  "Trinidad", "Nicolas", "Amanda", "Felipe", "Renata", "Cristobal", "Emilia", "Ignacio",
  "Valentina", "Alvaro", "Catalina", "Rodrigo", "Fernanda", "Pablo", "Rocio", "Andres",
]

const APELLIDOS = [
  "Gonzalez", "Munoz", "Rojas", "Diaz", "Perez", "Soto", "Contreras", "Silva",
  "Martinez", "Sepulveda", "Morales", "Rodriguez", "Lopez", "Fuentes", "Hernandez", "Torres",
  "Araya", "Flores", "Espinoza", "Valenzuela", "Castillo", "Tapia", "Reyes", "Gutierrez",
  "Castro", "Pizarro", "Alvarez", "Vasquez", "Sanchez", "Ramirez",
]

// ────────────────────────────────────────────────────────────────────────────
// Tipos de las filas (nombres = encabezados de las planillas)
// ────────────────────────────────────────────────────────────────────────────

export type CategoriaUnidad = "departamento" | "local" | "estacionamiento"

export interface UnidadEscenario {
  rolSii: string
  macroSector: string
  microSector: string
  numero: string
  etiqueta: "Depto" | "Local" | "Estacionamiento"
  tipoUnidad: string
  metraje: number
  prorrateo: number
  estadoOcupacion: string
  categoria: CategoriaUnidad
  /** Edificio 1..5 en departamentos; `0` en locales y estacionamientos. */
  edificio: number
}

export interface PersonaEscenario {
  rut: string
  nombres: string
  apellidos: string
  nombreCompleto: string
  email: string
  telefono: string
  roles: string[]
  /** Clave interna para el seed de complementos; no viaja al CSV. */
  clave: string
}

export interface VinculoEscenario {
  rutPersona: string
  rolSiiUnidad: string
  rol: "propietario" | "arrendatario" | "copropietario" | "ocupante"
  fechaInicio: string
  permiteVerFinanzas: boolean
}

export interface MovimientoEscenario {
  fecha: string
  monto: number
  descripcion: string
  categoria: string
  fondo: string
}

export interface SaldoEscenario {
  rolSii: string
  fechaCorte: string
  monto: number
}

export interface PagoEscenario {
  rolSii: string
  fecha: string
  monto: number
  medio: string
}

export interface PersonalEscenario {
  clave: string
  rut: string
  cargo: string
  turno: string
  tipoContrato: "indefinido" | "plazo_fijo" | "honorarios"
  fechaIngreso: string
  jornadaSemanal: number
  jornadaBaseHoras: number
  diasTrabajados: number
  sueldoBase: number
  movilizacion: number
  colacion: number
  bonoAsistencia: number
  afpId: string
  nombreAfp: string
  saludId: string
  nombreSalud: string
  saludTipo: "fonasa" | "isapre"
  observaciones: string
  /** Usuario TEST que se enlaza a esta ficha (sólo el seed de complementos). */
  usuarioTest?: string
}

export interface CargoDirectivaEscenario {
  rut: string
  cargoDirectiva: "presidente" | "tesorero" | "secretario"
  capacidad: "propietario" | "apoderado"
  fechaAsuncion: string
}

// ────────────────────────────────────────────────────────────────────────────
// Parámetros del escenario
// ────────────────────────────────────────────────────────────────────────────

export const COMUNIDAD = "comunidad-a"

const EDIFICIOS = [1, 2, 3, 4, 5] as const
const PISOS = [1, 2, 3, 4] as const
const DEPTOS_POR_PISO = 4

const MACRO_COMERCIAL = "Sector Comercial"
const MICRO_COMERCIAL = "Calle"
const MACRO_ESTACIONAMIENTOS = "Estacionamientos"

const ESTADOS = {
  vacante: "Vacante",
  enUso: "En Uso",
  enArriendo: "En Arriendo",
  enVenta: "En Venta",
  enMantencion: "En Mantención",
} as const

export const CANTIDADES = {
  edificios: EDIFICIOS.length,
  pisosPorEdificio: PISOS.length,
  deptosPorPiso: DEPTOS_POR_PISO,
  departamentos: EDIFICIOS.length * PISOS.length * DEPTOS_POR_PISO,
  locales: 4,
  estacionamientos: 73,
  duenios: 73,
  arrendadas: 32,
  arrendatarioLocal: 1,
  ocupantes: 4,
  copropietarios: 4,
  personal: 5,
} as const

// ────────────────────────────────────────────────────────────────────────────
// Personas (primero las identidades: unidades y vínculos se cuelgan de ellas)
// ────────────────────────────────────────────────────────────────────────────

interface PersonaInterna extends PersonaEscenario {
  indice: number
}

function crearPersona(indice: number, clave: string, roles: string[]): PersonaInterna {
  const nombres = `${elegir(NOMBRES)} ${elegir(NOMBRES)}`
  const apellidos = `${elegir(APELLIDOS)} ${elegir(APELLIDOS)}`
  const nombreCompleto = `${nombres} ${apellidos}`
  const correo = `${nombres.split(" ")[0]?.toLowerCase()}.${apellidos.split(" ")[0]?.toLowerCase()}.${String(indice).padStart(3, "0")}@vecinos.set2.cl`
  return {
    indice,
    clave,
    rut: rutConPuntos(cuerpoDesde(indice)),
    nombres,
    apellidos,
    nombreCompleto,
    email: correo,
    telefono: `+56 9 ${String(7000 + (indice % 2000)).padStart(4, "0")} ${String(1000 + indice).slice(-4)}`,
    roles,
  }
}

let indicePersona = 0
const siguienteIndice = (): number => indicePersona++

// ────────────────────────────────────────────────────────────────────────────
// Estructura física
// ────────────────────────────────────────────────────────────────────────────

function construirDeptosBase(): UnidadEscenario[] {
  const deptos: UnidadEscenario[] = []
  for (const edificio of EDIFICIOS) {
    for (const piso of PISOS) {
      for (let posicion = 1; posicion <= DEPTOS_POR_PISO; posicion++) {
        const esTipoA = posicion <= 2
        deptos.push({
          rolSii: `8842-${edificio}${piso}0${posicion}`,
          macroSector: `Edificio ${edificio}`,
          microSector: `Piso ${piso}`,
          numero: `${piso}0${posicion}`,
          etiqueta: "Depto",
          tipoUnidad: esTipoA ? "Depto Tipo A" : "Depto Tipo B",
          metraje: esTipoA ? 62.5 : 48,
          prorrateo: 0,
          estadoOcupacion: ESTADOS.enUso,
          categoria: "departamento",
          edificio,
        })
      }
    }
  }
  return deptos
}

/**
 * Reparte las categorías de ocupación sobre los 80 departamentos ya barajados.
 * El barajado hace que las categorías no queden agrupadas por edificio (un
 * edificio entero de arriendos no es el escenario que se quiere mirar).
 */
function repartirCategoriasDeptos(deptos: UnidadEscenario[]): UnidadEscenario[] {
  const barajados = barajar(deptos)
  barajados.forEach((depto, posicion) => {
    if (posicion < 40) depto.estadoOcupacion = ESTADOS.enUso
    else if (posicion < 40 + CANTIDADES.arrendadas) depto.estadoOcupacion = ESTADOS.enArriendo
    else if (posicion < 40 + CANTIDADES.arrendadas + 3) depto.estadoOcupacion = ESTADOS.vacante
    else if (posicion < 40 + CANTIDADES.arrendadas + 6) depto.estadoOcupacion = ESTADOS.enVenta
    else depto.estadoOcupacion = ESTADOS.enMantencion
  })
  return barajados
}

function construirLocales(): UnidadEscenario[] {
  const definiciones = [
    { numero: "L-01", tipo: "Local Comercial A (Grande)", metraje: 120, estado: ESTADOS.enUso },
    { numero: "L-02", tipo: "Local Comercial B (Estándar)", metraje: 60, estado: ESTADOS.enUso },
    { numero: "L-03", tipo: "Local Comercial B (Estándar)", metraje: 60, estado: ESTADOS.enVenta },
    { numero: "L-04", tipo: "Local Comercial B (Estándar)", metraje: 60, estado: ESTADOS.enArriendo },
  ] as const
  return definiciones.map((local, indice) => ({
    rolSii: `8842-9${String(indice + 1).padStart(3, "0")}`,
    macroSector: MACRO_COMERCIAL,
    microSector: MICRO_COMERCIAL,
    numero: local.numero,
    etiqueta: "Local",
    tipoUnidad: local.tipo,
    metraje: local.metraje,
    prorrateo: 0,
    estadoOcupacion: local.estado,
    categoria: "local",
    edificio: 0,
  }))
}

function construirEstacionamientos(): UnidadEscenario[] {
  const estacionamientos: UnidadEscenario[] = []
  for (let numero = 1; numero <= CANTIDADES.estacionamientos; numero++) {
    const microSector =
      numero <= 20 ? "Superficie" : numero <= 47 ? "Subterráneo -1" : "Subterráneo -2"
    // Mezcla de estados: la mayoría en uso, con plazas vacantes, en venta y en
    // mantención para que el listado de estacionamientos no sea monocromo.
    const estado =
      numero % 19 === 0
        ? ESTADOS.enMantencion
        : numero % 17 === 0
          ? ESTADOS.enVenta
          : numero % 13 === 0
            ? ESTADOS.vacante
            : ESTADOS.enUso
    estacionamientos.push({
      rolSii: `8842-8${String(numero).padStart(3, "0")}`,
      macroSector: MACRO_ESTACIONAMIENTOS,
      microSector,
      numero: `E-${String(numero).padStart(3, "0")}`,
      etiqueta: "Estacionamiento",
      tipoUnidad: "Estacionamiento Estándar",
      metraje: 12.5,
      prorrateo: 0,
      estadoOcupacion: estado,
      categoria: "estacionamiento",
      edificio: 0,
    })
  }
  return estacionamientos
}

const deptos = repartirCategoriasDeptos(construirDeptosBase())
const locales = construirLocales()
const estacionamientos = construirEstacionamientos()

export const UNIDADES: UnidadEscenario[] = (() => {
  const todas = [...deptos, ...locales, ...estacionamientos]
  const totalMetraje = todas.reduce((total, unidad) => total + unidad.metraje, 0)
  return todas.map((unidad) => ({
    ...unidad,
    // Coeficiente de prorrateo real: el metraje de la unidad sobre el metraje
    // total de la comunidad. La emisión en modo fijo no lo usa, pero cualquier
    // pantalla que lo muestre lee un número coherente.
    prorrateo: Number((unidad.metraje / totalMetraje).toFixed(6)),
  }))
})()

export const unidadesPorRolSii = new Map(UNIDADES.map((u) => [u.rolSii, u]))

/** Un medidor del escenario: la unidad ya existe; el bloque no crea unidades. */
export interface MedidorEscenario {
  rolSii: string
  agua?: { cliente: string; medidor: string }
  luz?: { cliente: string; medidor: string }
}

/**
 * Medidores de las unidades habitables (80 deptos + 4 locales). Los
 * estacionamientos no tienen suministro. Los deptos llevan agua y luz; los
 * locales, sólo agua (el caso de una fila con un par y otro vacío).
 */
const medidoresPorRolSii = new Map<string, MedidorEscenario>()

export const MEDIDORES: MedidorEscenario[] = UNIDADES.filter(
  (unidad) => unidad.categoria !== "estacionamiento",
).map((unidad) => {
  const codigo = unidad.rolSii.replace(/[^0-9A-Za-z]/g, "")
  const medidor: MedidorEscenario = {
    rolSii: unidad.rolSii,
    agua: { cliente: `C-AG-${codigo}`, medidor: `M-AG-${codigo}` },
  }
  if (unidad.categoria === "departamento") {
    medidor.luz = { cliente: `C-LZ-${codigo}`, medidor: `M-LZ-${codigo}` }
  }
  return medidor
})

for (const medidor of MEDIDORES) medidoresPorRolSii.set(medidor.rolSii, medidor)

// ────────────────────────────────────────────────────────────────────────────
// Dueños, arrendatarios, ocupantes y personal
// ────────────────────────────────────────────────────────────────────────────

const deptosResidenciales = deptos.filter((d) => d.estadoOcupacion === ESTADOS.enUso)
const deptosArrendados = deptos.filter((d) => d.estadoOcupacion === ESTADOS.enArriendo)
const deptosRestantes = deptos.filter((d) => !deptosResidenciales.includes(d))

const duenios: PersonaInterna[] = []
for (let i = 0; i < CANTIDADES.duenios; i++) {
  const viveEnSuUnidad = i < deptosResidenciales.length
  duenios.push(
    crearPersona(
      siguienteIndice(),
      `duenio-${String(i + 1).padStart(2, "0")}`,
      viveEnSuUnidad ? ["propietario", "residente"] : ["propietario"],
    ),
  )
}

// Dueño de cada unidad. Los residentes toman los 40 departamentos habitados por
// su dueño, uno cada uno; los inversionistas se reparten los 40 restantes
// (arriendos, vacantes, venta y mantención) y los locales.
const duenioPorUnidad = new Map<string, PersonaInterna>()
deptosResidenciales.forEach((depto, i) => {
  const duenio = duenios[i]
  if (duenio) duenioPorUnidad.set(depto.rolSii, duenio)
})
deptosRestantes.forEach((depto, i) => {
  const duenio = duenios[40 + (i % (CANTIDADES.duenios - 40))]
  if (duenio) duenioPorUnidad.set(depto.rolSii, duenio)
})
locales.forEach((local, i) => {
  const duenio = duenios[i]
  if (duenio) duenioPorUnidad.set(local.rolSii, duenio)
})
estacionamientos.forEach((estacionamiento, i) => {
  const duenio = duenios[i]
  if (duenio) duenioPorUnidad.set(estacionamiento.rolSii, duenio)
})

// Arrendatarios: uno por departamento arrendado (32) + uno por el local L-04.
const arrendatarios: PersonaInterna[] = []
for (let i = 0; i < CANTIDADES.arrendadas + CANTIDADES.arrendatarioLocal; i++) {
  arrendatarios.push(crearPersona(siguienteIndice(), `arrendatario-${String(i + 1).padStart(2, "0")}`, ["residente"]))
}
const arrendatarioPorUnidad = new Map<string, PersonaInterna>()
deptosArrendados.forEach((depto, i) => {
  const arrendatario = arrendatarios[i]
  if (arrendatario) arrendatarioPorUnidad.set(depto.rolSii, arrendatario)
})
const localArrendado = locales.find((l) => l.estadoOcupacion === ESTADOS.enArriendo)
const arrendatarioDelLocal = arrendatarios[CANTIDADES.arrendadas]
if (localArrendado && arrendatarioDelLocal) {
  arrendatarioPorUnidad.set(localArrendado.rolSii, arrendatarioDelLocal)
}

// Ocupantes: un familiar en 4 departamentos habitados por su dueño. No son
// titulares: viven ahí sin ser propietarios (el caso que dispara el "residente
// sin vínculo de propiedad" y el alcance de comunicaciones).
const ocupantes: PersonaInterna[] = []
for (let i = 0; i < CANTIDADES.ocupantes; i++) {
  ocupantes.push(crearPersona(siguienteIndice(), `ocupante-${String(i + 1).padStart(2, "0")}`, ["residente"]))
}
const ocupantePorUnidad = new Map<string, PersonaInterna>()
deptosResidenciales.slice(4, 4 + CANTIDADES.ocupantes).forEach((depto, i) => {
  const ocupante = ocupantes[i]
  if (ocupante) ocupantePorUnidad.set(depto.rolSii, ocupante)
})

// Copropietarios: 4 departamentos con dos dueños (un solo voto: la asamblea vota
// una vez por unidad y lo emite el propietario). El segundo dueño es un
// inversionista que no vive ahí.
const copropietariosPorUnidad = new Map<string, PersonaInterna>()
primeros(deptosResidenciales, CANTIDADES.copropietarios).forEach((depto, i) => {
  const copropietario = duenios[40 + i]
  if (copropietario) copropietariosPorUnidad.set(depto.rolSii, copropietario)
})

// Personal de servicio: 1 administrador, 3 conserjes por turno y 1 nochero de
// domingo. La ficha laboral entra por la planilla `08-personal.csv`; las
// nóminas y los cargos de directiva los siembra el seed de complementos.
//
// **El administrador es también propietario**: no se crea una segunda persona
// con su RUT. Se usa una de las 73 personas dueñas (la 9ª), se le suma el rol
// `personal` y se le arma su ficha laboral sobre esa misma identidad. Es el
// caso que el owner preguntó: una persona, un RUT, roles acumulados.
const administradorComoDuenio = duenios[8]
if (!administradorComoDuenio) {
  throw new Error("El escenario necesita al menos 9 dueños para el administrador propietario.")
}
if (!administradorComoDuenio.roles.includes("personal")) {
  administradorComoDuenio.roles.push("personal")
}

function laboralDePersona(
  persona: PersonaInterna,
  clave: string,
  cargo: string,
  turno: string,
  sueldoBase: number,
  jornadaSemanal: number,
  jornadaBaseHoras: number,
  diasTrabajados: number,
  afpId: string,
  nombreAfp: string,
  saludId: string,
  nombreSalud: string,
  saludTipo: "fonasa" | "isapre",
  observaciones: string,
  usuarioTest?: string,
): PersonalEscenario {
  return {
    clave,
    rut: persona.rut,
    cargo,
    turno,
    tipoContrato: "indefinido",
    fechaIngreso: "2023-03-01",
    jornadaSemanal,
    jornadaBaseHoras,
    diasTrabajados,
    sueldoBase,
    movilizacion: jornadaSemanal >= 30 ? 55_000 : 20_000,
    colacion: jornadaSemanal >= 30 ? 65_000 : 25_000,
    bonoAsistencia: jornadaSemanal >= 30 ? 40_000 : 0,
    afpId,
    nombreAfp,
    saludId,
    nombreSalud,
    saludTipo,
    observaciones,
    usuarioTest,
  }
}

function crearPersonal(
  clave: string,
  cargo: string,
  turno: string,
  sueldoBase: number,
  jornadaSemanal: number,
  jornadaBaseHoras: number,
  diasTrabajados: number,
  afpId: string,
  nombreAfp: string,
  saludId: string,
  nombreSalud: string,
  saludTipo: "fonasa" | "isapre",
  observaciones: string,
  usuarioTest?: string,
): { persona: PersonaInterna; laboral: PersonalEscenario } {
  const persona = crearPersona(siguienteIndice(), clave, ["personal"])
  return {
    persona,
    laboral: laboralDePersona(
      persona,
      clave,
      cargo,
      turno,
      sueldoBase,
      jornadaSemanal,
      jornadaBaseHoras,
      diasTrabajados,
      afpId,
      nombreAfp,
      saludId,
      nombreSalud,
      saludTipo,
      observaciones,
      usuarioTest,
    ),
  }
}

const personalAdministrador = {
  persona: administradorComoDuenio,
  laboral: laboralDePersona(
    administradorComoDuenio,
    "personal-administrador",
    "Administrador de la comunidad",
    "Jornada completa (lunes a viernes)",
    1_250_000,
    45,
    45,
    30,
    "afp-cuprum",
    "AFP Cuprum",
    "isapre-colmena",
    "Isapre Colmena",
    "isapre",
    "Administración de la comunidad: presupuesto, cobranza, personal y proveedores. Es además propietario de una unidad.",
    "admin@test.cl",
  ),
}

const personalNochero = crearPersonal(
  "personal-nochero-domingo",
  "Nochero de domingo",
  "Turno noche de domingo (20:00 a 08:00)",
  320_000,
  8,
  8,
  30,
  "afp-modelo",
  "AFP Modelo",
  "fonasa",
  "FONASA",
  "fonasa",
  "Contrato mensual de 8 h semanales: cubre sólo las noches de domingo (4 por mes); el sueldo es el de esa jornada parcial.",
)

const personalConserjeManana = crearPersonal(
  "personal-conserje-manana",
  "Conserje turno mañana",
  "Turno mañana (07:00 a 15:00)",
  780_000,
  45,
  45,
  30,
  "afp-habitat",
  "AFP Habitat",
  "fonasa",
  "FONASA",
  "fonasa",
  "Turno de mañana de lunes a domingo con dos días de descanso.",
  "conserjeria@test.cl",
)

const personalConserjeTarde = crearPersonal(
  "personal-conserje-tarde",
  "Conserje turno tarde",
  "Turno tarde (15:00 a 23:00)",
  780_000,
  45,
  45,
  30,
  "afp-planvital",
  "AFP Planvital",
  "isapre-consalud",
  "Isapre Consalud",
  "isapre",
  "Turno de tarde de lunes a domingo con dos días de descanso.",
)

const personalConserjeNoche = crearPersonal(
  "personal-conserje-noche",
  "Conserje turno noche",
  "Turno noche (23:00 a 07:00)",
  820_000,
  45,
  45,
  30,
  "afp-uno",
  "AFP Uno",
  "fonasa",
  "FONASA",
  "fonasa",
  "Turno de noche de lunes a sábado; el domingo lo cubre el nochero.",
)

const personal = [
  personalAdministrador,
  personalNochero,
  personalConserjeManana,
  personalConserjeTarde,
  personalConserjeNoche,
]

export const PERSONAL: PersonalEscenario[] = personal.map((p) => p.laboral)

// El administrador ya está en `duenios`; sólo se suman las cuatro personas
// nuevas del personal. Un RUT repetido sería dos personas con el mismo
// documento, que es exactamente lo que el escenario no debe enseñar.
export const PERSONAS: PersonaEscenario[] = [
  ...duenios,
  ...arrendatarios,
  ...ocupantes,
  ...personal
    .map((p) => p.persona)
    .filter((persona) => !duenios.includes(persona as PersonaInterna)),
]

export const personasPorRut = new Map(PERSONAS.map((p) => [p.rut, p]))
export const personasPorClave = new Map(PERSONAS.map((p) => [p.clave, p]))

// ────────────────────────────────────────────────────────────────────────────
// Directiva (roles + cargos)
// ────────────────────────────────────────────────────────────────────────────

const presidente = duenios[0]
const tesorero = duenios[1]
const secretario = arrendatarios[0]

for (const persona of [presidente, tesorero, secretario]) {
  if (persona && !persona.roles.includes("directiva")) persona.roles.push("directiva")
}

export const DIRECTIVA: CargoDirectivaEscenario[] = [
  ...(presidente
    ? [{ rut: presidente.rut, cargoDirectiva: "presidente" as const, capacidad: "propietario" as const, fechaAsuncion: "2025-03-01" }]
    : []),
  ...(tesorero
    ? [{ rut: tesorero.rut, cargoDirectiva: "tesorero" as const, capacidad: "propietario" as const, fechaAsuncion: "2025-03-01" }]
    : []),
  ...(secretario
    ? [{ rut: secretario.rut, cargoDirectiva: "secretario" as const, capacidad: "apoderado" as const, fechaAsuncion: "2025-03-01" }]
    : []),
]

/** Usuarios TEST de `seed:authz` que quedan enlazados a una ficha del escenario. */
export const USUARIOS_TEST: { email: string; rut: string }[] = [
  { email: "admin@test.cl", rut: personalAdministrador.persona.rut },
  { email: "conserjeria@test.cl", rut: personalConserjeManana.persona.rut },
  { email: "residente@test.cl", rut: arrendatarios[1]?.rut ?? "" },
  { email: "arrendatario@test.cl", rut: arrendatarios[2]?.rut ?? "" },
  { email: "comite@test.cl", rut: presidente?.rut ?? "" },
].filter((u) => u.rut !== "")

// ────────────────────────────────────────────────────────────────────────────
// Vínculos
// ────────────────────────────────────────────────────────────────────────────

function fechaDeInicio(indice: number): string {
  const anio = 2019 + (indice % 7)
  const mes = String(1 + (indice % 12)).padStart(2, "0")
  const dia = String(1 + (indice % 27)).padStart(2, "0")
  return `${anio}-${mes}-${dia}`
}

export const VINCULOS: VinculoEscenario[] = (() => {
  const vinculos: VinculoEscenario[] = []
  let indice = 0

  for (const unidad of UNIDADES) {
    const duenio = duenioPorUnidad.get(unidad.rolSii)
    if (!duenio) continue
    vinculos.push({
      rutPersona: duenio.rut,
      rolSiiUnidad: unidad.rolSii,
      rol: "propietario",
      fechaInicio: fechaDeInicio(indice++),
      permiteVerFinanzas: true,
    })
  }

  for (const [rolSii, copropietario] of copropietariosPorUnidad) {
    vinculos.push({
      rutPersona: copropietario.rut,
      rolSiiUnidad: rolSii,
      rol: "copropietario",
      fechaInicio: fechaDeInicio(indice++),
      permiteVerFinanzas: true,
    })
  }

  for (const [rolSii, arrendatario] of arrendatarioPorUnidad) {
    vinculos.push({
      rutPersona: arrendatario.rut,
      rolSiiUnidad: rolSii,
      rol: "arrendatario",
      fechaInicio: fechaDeInicio(indice++),
      // Cuatro arrendatarios declaran su propio registro: el camino del
      // residente que ve finanzas por la unidad que arrienda.
      permiteVerFinanzas: vinculos.filter((v) => v.rol === "arrendatario").length < 4,
    })
  }

  for (const [rolSii, ocupante] of ocupantePorUnidad) {
    vinculos.push({
      rutPersona: ocupante.rut,
      rolSiiUnidad: rolSii,
      rol: "ocupante",
      fechaInicio: fechaDeInicio(indice++),
      permiteVerFinanzas: false,
    })
  }

  return vinculos
})()

// ────────────────────────────────────────────────────────────────────────────
// Finanzas: egresos, ingresos, saldos de apertura y pagos históricos
// ────────────────────────────────────────────────────────────────────────────

const MESES = [
  { periodo: "2026-06", nombre: "junio" },
  { periodo: "2026-07", nombre: "julio" },
  { periodo: "2026-08", nombre: "agosto" },
  { periodo: "2026-09", nombre: "septiembre" },
  { periodo: "2026-10", nombre: "octubre" },
  { periodo: "2026-11", nombre: "noviembre" },
] as const

const FONDO_GC = "Fondo de Gasto Común"
const FONDO_RESERVA = "Fondo de Reserva"
const FONDO_AMENITIES = "Fondo de Amenities"

function variacion(base: number, porcentaje: number): number {
  const delta = Math.round(base * porcentaje)
  return base + entero(-delta, delta)
}

export const EGRESOS: MovimientoEscenario[] = (() => {
  const egresos: MovimientoEscenario[] = []
  for (const mes of MESES) {
    const dia = (n: number) => `${mes.periodo}-${String(n).padStart(2, "0")}`
    egresos.push(
      {
        fecha: dia(5),
        monto: variacion(180_000, 0.05),
        descripcion: `Mantención preventiva de ascensores (5 edificios) ${mes.nombre}`,
        categoria: "Mantención",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(8),
        monto: variacion(46_500, 0.12),
        descripcion: `Consumo de agua de áreas comunes ${mes.nombre}`,
        categoria: "Servicios Básicos",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(9),
        monto: variacion(128_000, 0.1),
        descripcion: `Consumo eléctrico de áreas comunes ${mes.nombre}`,
        categoria: "Servicios Básicos",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(12),
        monto: variacion(320_000, 0.06),
        descripcion: `Aseo de áreas comunes e insumos ${mes.nombre}`,
        categoria: "Aseo",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(15),
        monto: variacion(150_000, 0.08),
        descripcion: `Jardinería y áreas verdes ${mes.nombre}`,
        categoria: "Jardinería",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(18),
        monto: variacion(62_000, 0.1),
        descripcion: `Control de plagas ${mes.nombre}`,
        categoria: "Sanidad",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(21),
        monto: variacion(84_000, 0.15),
        descripcion: `Reparaciones menores de conserjería ${mes.nombre}`,
        categoria: "Reparaciones",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(24),
        monto: 95_000,
        descripcion: `Seguro de la comunidad, cuota ${mes.nombre}`,
        categoria: "Seguros",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(26),
        monto: 120_000,
        descripcion: `Mantención de piscina y quinchos ${mes.nombre}`,
        categoria: "Amenities",
        fondo: FONDO_AMENITIES,
      },
    )
  }

  egresos.push(
    {
      fecha: "2026-07-22",
      monto: 1_850_000,
      descripcion: "Reparación de cubierta del Edificio 3 (fondo de reserva)",
      categoria: "Obras mayores",
      fondo: FONDO_RESERVA,
    },
    {
      fecha: "2026-10-27",
      monto: 260_000,
      descripcion: "Pintura y reparación de la sala de basura",
      categoria: "Reparaciones",
      fondo: FONDO_GC,
    },
    {
      fecha: "2026-11-19",
      monto: 410_000,
      descripcion: "Cambio de portón vehicular del acceso principal",
      categoria: "Reparaciones",
      fondo: FONDO_GC,
    },
  )

  return egresos.sort((a, b) => a.fecha.localeCompare(b.fecha))
})()

export const INGRESOS: MovimientoEscenario[] = (() => {
  const ingresos: MovimientoEscenario[] = []
  for (const mes of MESES) {
    const dia = (n: number) => `${mes.periodo}-${String(n).padStart(2, "0")}`
    ingresos.push(
      {
        fecha: dia(10),
        monto: variacion(3_050_000, 0.04),
        descripcion: `Recaudación de gastos comunes ${mes.nombre}`,
        categoria: "Recaudación",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(16),
        monto: 45_000,
        descripcion: `Arriendo del salón de eventos ${mes.nombre}`,
        categoria: "Arriendos",
        fondo: FONDO_AMENITIES,
      },
      {
        fecha: dia(20),
        monto: variacion(38_000, 0.5),
        descripcion: `Multas por incumplimiento del reglamento ${mes.nombre}`,
        categoria: "Multas",
        fondo: FONDO_GC,
      },
      {
        fecha: dia(28),
        monto: variacion(16_500, 0.35),
        descripcion: `Intereses por mora ${mes.nombre}`,
        categoria: "Intereses",
        fondo: FONDO_GC,
      },
    )
  }

  ingresos.push({
    fecha: "2026-08-14",
    monto: 420_000,
    descripcion: "Reembolso del seguro por daño en el ascensor del Edificio 2",
    categoria: "Reembolsos",
    fondo: FONDO_GC,
  })

  return ingresos.sort((a, b) => a.fecha.localeCompare(b.fecha))
})()

/** Fecha declarada de la carga: las planillas no pueden traer fechas futuras. */
const FECHA_DE_CARGA = "2026-12-03"
const FECHA_CORTE = "2026-10-15"

function deudaDe(unidad: UnidadEscenario, meses: number): number {
  const base =
    unidad.categoria === "departamento"
      ? unidad.tipoUnidad === "Depto Tipo A"
        ? 45_000
        : 35_000
      : unidad.categoria === "local"
        ? unidad.tipoUnidad === "Local Comercial A (Grande)"
          ? 95_000
          : 50_000
        : 5_000
  return base * meses
}

export const SALDOS: SaldoEscenario[] = (() => {
  const deudores = primeros(
    deptos.filter((_, i) => i % 3 === 1),
    24,
  )
  const deudoresLocales = primeros(locales, 2)
  const deudoresEstacionamientos = primeros(estacionamientos, 2)
  const unidades = [...deudores, ...deudoresLocales, ...deudoresEstacionamientos]
  return unidades.map((unidad, i) => ({
    rolSii: unidad.rolSii,
    fechaCorte: FECHA_CORTE,
    monto: deudaDe(unidad, 1 + (i % 4)),
  }))
})()

export const PAGOS: PagoEscenario[] = (() => {
  const medios = ["Transferencia", "Webpay", "Efectivo", "Cheque", "PAC"] as const
  const pagos: PagoEscenario[] = []
  // Pagan 16 de las 28 unidades con deuda. La mitad paga completo y la otra
  // mitad abona una parte: quedan morosos reales para la pantalla de cobranza.
  const deudores = primeros(SALDOS, 16)
  deudores.forEach((saldo, i) => {
    const completo = i % 2 === 0
    const monto = completo ? saldo.monto : Math.round(saldo.monto * (i % 3 === 0 ? 0.5 : 0.75))
    const dia = 16 + (i % 14)
    pagos.push({
      rolSii: saldo.rolSii,
      fecha: `2026-10-${String(dia).padStart(2, "0")}`,
      monto,
      medio: elegir(medios),
    })
  })
  return pagos.sort((a, b) => a.fecha.localeCompare(b.fecha))
})()

// ────────────────────────────────────────────────────────────────────────────
// Serialización CSV (misma forma que las plantillas del importador)
// ────────────────────────────────────────────────────────────────────────────

export type ArchivoCarga =
  | "01-estructura.csv"
  | "02-personas.csv"
  | "03-vinculos.csv"
  | "04-egresos.csv"
  | "05-ingresos.csv"
  | "06-saldos.csv"
  | "07-pagos-historicos.csv"
  | "08-personal.csv"
  | "09-medidores.csv"

export const ENCABEZADOS = {
  estructura: [
    "macro_sector",
    "micro_sector",
    "rol_sii",
    "numero",
    "etiqueta",
    "tipo_unidad",
    "metraje",
    "prorrateo",
    "estado_ocupacion",
    "agua_cliente",
    "agua_medidor",
    "luz_cliente",
    "luz_medidor",
    "gas_cliente",
    "gas_medidor",
  ],
  personas: ["rut", "nombres", "apellidos", "email", "telefono", "roles"],
  vinculos: ["rut_persona", "rol_sii_unidad", "rol", "fecha_inicio", "permite_ver_finanzas"],
  egresos: ["fecha", "monto", "descripcion", "categoria", "fondo"],
  ingresos: ["fecha", "monto", "descripcion", "categoria", "fondo"],
  saldos: ["unidad", "fecha_corte", "monto"],
  pagos: ["unidad", "fecha", "monto", "medio"],
  medidores: [
    "rol_sii",
    "agua_cliente",
    "agua_medidor",
    "luz_cliente",
    "luz_medidor",
    "gas_cliente",
    "gas_medidor",
  ],
  personal: [
    "rut",
    "cargo",
    "fecha_ingreso",
    "tipo_contrato",
    "afp",
    "prevision_salud",
    "jornada_horas",
    "sueldo_base",
    "cargas",
  ],
} as const

function escaparCsv(valor: string): string {
  if (/[",\r\n]/.test(valor)) return `"${valor.replace(/"/g, '""')}"`
  return valor
}

function serializar(encabezados: readonly string[], filas: readonly Record<string, string>[]): string {
  const lineas = [encabezados.map(escaparCsv).join(",")]
  for (const fila of filas) {
    lineas.push(encabezados.map((h) => escaparCsv(fila[h] ?? "")).join(","))
  }
  // BOM al inicio: Excel abre el UTF-8 sin corromper los acentos.
  return `\ufeff${lineas.join("\r\n")}\r\n`
}

function filaEstructura(unidad: UnidadEscenario): Record<string, string> {
  const medidor = medidoresPorRolSii.get(unidad.rolSii)
  return {
    macro_sector: unidad.macroSector,
    micro_sector: unidad.microSector,
    rol_sii: unidad.rolSii,
    numero: unidad.numero,
    etiqueta: unidad.etiqueta,
    tipo_unidad: unidad.tipoUnidad,
    metraje: String(unidad.metraje),
    prorrateo: String(unidad.prorrateo),
    estado_ocupacion: unidad.estadoOcupacion,
    agua_cliente: medidor?.agua?.cliente ?? "",
    agua_medidor: medidor?.agua?.medidor ?? "",
    luz_cliente: medidor?.luz?.cliente ?? "",
    luz_medidor: medidor?.luz?.medidor ?? "",
    gas_cliente: "",
    gas_medidor: "",
  }
}

function filaPersona(persona: PersonaEscenario): Record<string, string> {
  return {
    rut: persona.rut,
    nombres: persona.nombres,
    apellidos: persona.apellidos,
    email: persona.email,
    telefono: persona.telefono,
    roles: persona.roles.join("|"),
  }
}

function filaVinculo(vinculo: VinculoEscenario): Record<string, string> {
  return {
    rut_persona: vinculo.rutPersona,
    rol_sii_unidad: vinculo.rolSiiUnidad,
    rol: vinculo.rol,
    fecha_inicio: vinculo.fechaInicio,
    permite_ver_finanzas: vinculo.permiteVerFinanzas ? "true" : "false",
  }
}

function filaMovimiento(movimiento: MovimientoEscenario): Record<string, string> {
  return {
    fecha: movimiento.fecha,
    monto: movimiento.monto.toFixed(2),
    descripcion: movimiento.descripcion,
    categoria: movimiento.categoria,
    fondo: movimiento.fondo,
  }
}

function filaPersonal(trabajador: PersonalEscenario): Record<string, string> {
  return {
    rut: trabajador.rut,
    cargo: trabajador.cargo,
    fecha_ingreso: trabajador.fechaIngreso,
    tipo_contrato: trabajador.tipoContrato,
    afp: trabajador.nombreAfp,
    prevision_salud: trabajador.nombreSalud,
    jornada_horas: String(trabajador.jornadaBaseHoras),
    sueldo_base: String(trabajador.sueldoBase),
    cargas: "0",
  }
}

export function csvsDelEscenario(): Record<ArchivoCarga, string> {
  return {
    "01-estructura.csv": serializar(ENCABEZADOS.estructura, UNIDADES.map(filaEstructura)),
    "02-personas.csv": serializar(ENCABEZADOS.personas, PERSONAS.map(filaPersona)),
    "03-vinculos.csv": serializar(ENCABEZADOS.vinculos, VINCULOS.map(filaVinculo)),
    "04-egresos.csv": serializar(ENCABEZADOS.egresos, EGRESOS.map(filaMovimiento)),
    "05-ingresos.csv": serializar(ENCABEZADOS.ingresos, INGRESOS.map(filaMovimiento)),
    "06-saldos.csv": serializar(
      ENCABEZADOS.saldos,
      SALDOS.map((saldo) => ({
        unidad: saldo.rolSii,
        fecha_corte: saldo.fechaCorte,
        monto: saldo.monto.toFixed(2),
      })),
    ),
    "07-pagos-historicos.csv": serializar(
      ENCABEZADOS.pagos,
      PAGOS.map((pago) => ({
        unidad: pago.rolSii,
        fecha: pago.fecha,
        monto: pago.monto.toFixed(2),
        medio: pago.medio,
      })),
    ),
    "08-personal.csv": serializar(ENCABEZADOS.personal, PERSONAL.map(filaPersonal)),
    "09-medidores.csv": serializar(
      ENCABEZADOS.medidores,
      MEDIDORES.map((medidor) => ({
        rol_sii: medidor.rolSii,
        agua_cliente: medidor.agua?.cliente ?? "",
        agua_medidor: medidor.agua?.medidor ?? "",
        luz_cliente: medidor.luz?.cliente ?? "",
        luz_medidor: medidor.luz?.medidor ?? "",
        gas_cliente: "",
        gas_medidor: "",
      })),
    ),
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Verificación de coherencia (la usan el generador, el seed y el test)
// ────────────────────────────────────────────────────────────────────────────

export interface ResumenEscenario {
  unidades: number
  departamentos: number
  locales: number
  estacionamientos: number
  personas: number
  duenios: number
  arrendatarios: number
  ocupantes: number
  copropietarios: number
  personal: number
  vinculos: number
  vinculosPropietario: number
  vinculosArrendatario: number
  vinculosCopropietario: number
  vinculosOcupante: number
  medidores: number
  egresos: number
  ingresos: number
  saldos: number
  pagos: number
}

export function resumenDelEscenario(): ResumenEscenario {
  const conteo = (rol: VinculoEscenario["rol"]): number =>
    VINCULOS.filter((v) => v.rol === rol).length
  return {
    unidades: UNIDADES.length,
    departamentos: UNIDADES.filter((u) => u.categoria === "departamento").length,
    locales: UNIDADES.filter((u) => u.categoria === "local").length,
    estacionamientos: UNIDADES.filter((u) => u.categoria === "estacionamiento").length,
    personas: PERSONAS.length,
    duenios: new Set(VINCULOS.filter((v) => v.rol === "propietario" || v.rol === "copropietario").map((v) => v.rutPersona)).size,
    arrendatarios: new Set(VINCULOS.filter((v) => v.rol === "arrendatario").map((v) => v.rutPersona)).size,
    ocupantes: new Set(VINCULOS.filter((v) => v.rol === "ocupante").map((v) => v.rutPersona)).size,
    copropietarios: conteo("copropietario"),
    personal: PERSONAL.length,
    vinculos: VINCULOS.length,
    vinculosPropietario: conteo("propietario"),
    vinculosArrendatario: conteo("arrendatario"),
    vinculosCopropietario: conteo("copropietario"),
    vinculosOcupante: conteo("ocupante"),
    medidores: MEDIDORES.length,
    egresos: EGRESOS.length,
    ingresos: INGRESOS.length,
    saldos: SALDOS.length,
    pagos: PAGOS.length,
  }
}

/**
 * Verifica las invariantes que el importador y la base van a exigir. Lanza con
 * el motivo literal: un escenario incoherente no se escribe en disco.
 */
export function verificarEscenario(): void {
  const problemas: string[] = []

  // Unidades: clave natural única y tipos/estados en el catálogo de Set 2.
  const rolesSii = new Set<string>()
  const tiposValidos = new Set([
    "Depto Tipo A",
    "Depto Tipo B",
    "Local Comercial A (Grande)",
    "Local Comercial B (Estándar)",
    "Estacionamiento Estándar",
  ])
  const estadosValidos = new Set<string>(Object.values(ESTADOS))
  for (const unidad of UNIDADES) {
    if (rolesSii.has(unidad.rolSii)) problemas.push(`rol_sii duplicado: ${unidad.rolSii}`)
    rolesSii.add(unidad.rolSii)
    if (!tiposValidos.has(unidad.tipoUnidad)) problemas.push(`tipo_unidad no existe en Set 2: ${unidad.tipoUnidad}`)
    if (!estadosValidos.has(unidad.estadoOcupacion)) {
      problemas.push(`estado_ocupacion no existe en Set 2: ${unidad.estadoOcupacion}`)
    }
    if (unidad.metraje <= 0) problemas.push(`metraje inválido en ${unidad.rolSii}`)
    if (unidad.rolSii.includes("EJEMPLO")) problemas.push(`fila de ejemplo en ${unidad.rolSii}`)
  }

  // Personas: RUT válido y único, correo y teléfono presentes, un RUT por persona.
  const ruts = new Set<string>()
  const correos = new Set<string>()
  for (const persona of PERSONAS) {
    const limpio = persona.rut.replace(/\./g, "").toUpperCase()
    const coincidencia = /^(\d{7,8})-([\dK])$/.exec(limpio)
    if (!coincidencia) problemas.push(`RUT con formato inválido: ${persona.rut}`)
    else if (dvDe(coincidencia[1] as string) !== coincidencia[2]) {
      problemas.push(`RUT con dígito verificador inválido: ${persona.rut}`)
    }
    if (ruts.has(persona.rut)) problemas.push(`RUT duplicado: ${persona.rut}`)
    ruts.add(persona.rut)
    if (correos.has(persona.email)) problemas.push(`correo duplicado: ${persona.email}`)
    correos.add(persona.email)
    if (!persona.email.includes("@")) problemas.push(`correo inválido: ${persona.email}`)
    if (persona.roles.length === 0) problemas.push(`persona sin roles: ${persona.rut}`)
    if (persona.roles.some((r) => !["propietario", "residente", "personal", "directiva", "contratista"].includes(r))) {
      problemas.push(`rol de persona inválido en ${persona.rut}: ${persona.roles.join("|")}`)
    }
  }

  // Vínculos: persona y unidad existen; una sola titularidad vigente por unidad.
  const rutsValidos = new Set(PERSONAS.map((p) => p.rut))
  const propietariosPorUnidad = new Map<string, number>()
  const vinculosPorPersonaUnidad = new Set<string>()
  for (const vinculo of VINCULOS) {
    if (!rutsValidos.has(vinculo.rutPersona)) problemas.push(`vínculo con RUT inexistente: ${vinculo.rutPersona}`)
    if (!unidadesPorRolSii.has(vinculo.rolSiiUnidad)) {
      problemas.push(`vínculo con rol_sii inexistente: ${vinculo.rolSiiUnidad}`)
    }
    const clavePersonaUnidad = `${vinculo.rutPersona}|${vinculo.rolSiiUnidad}`
    if (vinculosPorPersonaUnidad.has(clavePersonaUnidad)) {
      problemas.push(`dos vínculos vigentes de la misma persona en la misma unidad: ${clavePersonaUnidad}`)
    }
    vinculosPorPersonaUnidad.add(clavePersonaUnidad)
    if (vinculo.rol === "propietario") {
      propietariosPorUnidad.set(vinculo.rolSiiUnidad, (propietariosPorUnidad.get(vinculo.rolSiiUnidad) ?? 0) + 1)
    }
  }
  for (const unidad of UNIDADES) {
    const propietarios = propietariosPorUnidad.get(unidad.rolSii) ?? 0
    if (propietarios !== 1) {
      problemas.push(`la unidad ${unidad.rolSii} tiene ${propietarios} propietarios vigentes (debe tener 1)`)
    }
  }

  // Medidores: unidad existente, clave única y al menos un par completo.
  const medidoresPorUnidad = new Set<string>()
  for (const medidor of MEDIDORES) {
    if (!unidadesPorRolSii.has(medidor.rolSii)) {
      problemas.push(`medidor con unidad inexistente: ${medidor.rolSii}`)
    }
    if (medidoresPorUnidad.has(medidor.rolSii)) {
      problemas.push(`medidor duplicado: ${medidor.rolSii}`)
    }
    medidoresPorUnidad.add(medidor.rolSii)
    const pares = [medidor.agua, medidor.luz].filter(
      (par): par is { cliente: string; medidor: string } => par !== undefined,
    )
    if (pares.length === 0) problemas.push(`medidor sin pares: ${medidor.rolSii}`)
    for (const par of pares) {
      if (par.cliente.trim() === "" || par.medidor.trim() === "") {
        problemas.push(`medidor con par incompleto: ${medidor.rolSii}`)
      }
    }
  }

  // Finanzas: el fondo nombrado existe y está activo en Set 2 (los tres del seed).
  const fondos = new Set([FONDO_GC, FONDO_RESERVA, FONDO_AMENITIES])
  for (const movimiento of [...EGRESOS, ...INGRESOS]) {
    if (!fondos.has(movimiento.fondo)) problemas.push(`fondo inexistente: ${movimiento.fondo}`)
    if (movimiento.monto <= 0) problemas.push(`monto inválido en «${movimiento.descripcion}»`)
    if (movimiento.fecha > FECHA_DE_CARGA) problemas.push(`fecha futura: ${movimiento.fecha}`)
  }

  // Saldos y pagos: unidad existente, monto > 0, y un pago no puede superar la
  // deuda de apertura que dice pagar (el importador lo aceptaría, pero un
  // escenario incoherente enseña mal).
  const saldoPorUnidad = new Map(SALDOS.map((s) => [s.rolSii, s.monto]))
  for (const saldo of SALDOS) {
    if (!unidadesPorRolSii.has(saldo.rolSii)) problemas.push(`saldo con unidad inexistente: ${saldo.rolSii}`)
    if (saldo.monto <= 0) problemas.push(`saldo no positivo en ${saldo.rolSii}`)
  }
  const pagadoPorUnidad = new Map<string, number>()
  for (const pago of PAGOS) {
    if (!saldoPorUnidad.has(pago.rolSii)) problemas.push(`pago sin saldo de apertura: ${pago.rolSii}`)
    if (pago.monto <= 0) problemas.push(`pago no positivo en ${pago.rolSii}`)
    pagadoPorUnidad.set(pago.rolSii, (pagadoPorUnidad.get(pago.rolSii) ?? 0) + pago.monto)
  }
  for (const [rolSii, pagado] of pagadoPorUnidad) {
    const saldo = saldoPorUnidad.get(rolSii) ?? 0
    if (pagado > saldo) problemas.push(`pago (${pagado}) supera la deuda de apertura (${saldo}) en ${rolSii}`)
  }

  // Personal: la ficha laboral enlaza a una persona del escenario y el RUT existe.
  const afpsValidas = new Set(["AFP Habitat", "AFP Cuprum", "AFP Modelo", "AFP Planvital", "AFP Provida", "AFP Uno"])
  const previsionesValidas = new Set([
    "FONASA",
    "Isapre Banmédica",
    "Isapre Colmena",
    "Isapre Consalud",
    "Isapre Cruz Blanca",
    "Isapre Vida Tres",
  ])
  for (const trabajador of PERSONAL) {
    if (!rutsValidos.has(trabajador.rut)) problemas.push(`personal sin persona: ${trabajador.rut}`)
    if (trabajador.sueldoBase <= 0) problemas.push(`sueldo inválido para ${trabajador.clave}`)
    if (trabajador.fechaIngreso.length !== 10) problemas.push(`fecha de ingreso inválida: ${trabajador.clave}`)
    if (trabajador.jornadaBaseHoras <= 0 || trabajador.jornadaBaseHoras > 80) {
      problemas.push(`jornada inválida: ${trabajador.clave}`)
    }
    if (!["indefinido", "plazo_fijo", "honorarios"].includes(trabajador.tipoContrato)) {
      problemas.push(`tipo de contrato inválido: ${trabajador.clave}`)
    }
    if (!afpsValidas.has(trabajador.nombreAfp)) problemas.push(`AFP fuera del catálogo: ${trabajador.nombreAfp}`)
    if (!previsionesValidas.has(trabajador.nombreSalud)) {
      problemas.push(`previsión fuera del catálogo: ${trabajador.nombreSalud}`)
    }
  }

  // El owner pidió que el administrador sea además propietario: una sola
  // persona (un RUT) con los dos roles y su vínculo de propiedad.
  const administrador = PERSONAL.find((trabajador) => trabajador.clave === "personal-administrador")
  if (!administrador) {
    problemas.push("falta el administrador en el personal")
  } else {
    const persona = personasPorRut.get(administrador.rut)
    if (!persona?.roles.includes("propietario")) {
      problemas.push("el administrador no tiene el rol propietario")
    }
    if (!VINCULOS.some((v) => v.rutPersona === administrador.rut && v.rol === "propietario")) {
      problemas.push("el administrador no tiene vínculo de propiedad")
    }
  }

  if (problemas.length > 0) {
    throw new Error(`Escenario Set 2 incoherente:\n- ${problemas.join("\n- ")}`)
  }
}
