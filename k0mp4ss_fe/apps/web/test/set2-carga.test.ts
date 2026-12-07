/**
 * Set 2 de carga — guardián del escenario de datos ficticios.
 *
 * Las nueve planillas de `data/set2-carga/` no se editan a mano: las genera
 * `npm run set2:csv` desde `scripts/set2-escenario.ts`. Este test fija tres
 * cosas que, si se rompen, se descubren recién al subir las planillas a
 * `/admin/carga-inicial`:
 *
 * 1. El escenario es el pedido por el owner (5 edificios × 4 pisos × 4 deptos,
 *    4 locales, 73 estacionamientos, 73 dueños, personal de servicio completo).
 * 2. Cada fila pasa la MISMA validación que usa el importador (por bloque).
 * 3. Los archivos versionados coinciden byte a byte con el escenario: si alguien
 *    edita un CSV y no el generador, el test lo dice.
 */
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { parsearCsv } from "@/lib/importar/csv"
import {
  ENCABEZADOS_ESTRUCTURA,
  validarFilasEstructura,
} from "@/lib/importar/estructura"
import {
  ENCABEZADOS_PERSONAS,
  ENCABEZADOS_VINCULOS,
  validarFilasPersonas,
  validarFilasVinculos,
} from "@/lib/importar/personas"
import {
  ENCABEZADOS_FINANZAS,
  validarFilaFinanzas,
  type FondoResuelto,
} from "@/lib/importar/finanzas"
import {
  ENCABEZADOS_SALDOS,
  validarFilaSaldos,
} from "@/lib/importar/saldos-apertura"
import {
  ENCABEZADOS_PAGOS_HISTORICOS,
  validarFilaPagos,
} from "@/lib/importar/pagos-historicos"
import {
  ENCABEZADOS_PERSONAL,
  validarFilasPersonal,
  type PersonaDelPadron,
} from "@/lib/importar/personal"
import {
  ENCABEZADOS_MEDIDORES,
  validarFilasMedidores,
} from "@/lib/importar/medidores"
import { claveDocumento } from "@/lib/rut"
import {
  CANTIDADES,
  EGRESOS,
  INGRESOS,
  MEDIDORES,
  PAGOS,
  PERSONAL,
  PERSONAS,
  DIRECTIVA,
  SALDOS,
  UNIDADES,
  VINCULOS,
  csvsDelEscenario,
  resumenDelEscenario,
  unidadesPorRolSii,
  verificarEscenario,
} from "../scripts/set2-escenario"

const CARPETA_CARGA = path.join(__dirname, "..", "data/set2-carga")
const HOY = "2026-12-03"

function leerCsv(archivo: string, encabezados: readonly string[]) {
  const texto = readFileSync(path.join(CARPETA_CARGA, archivo), "utf8")
  return {
    texto,
    parseado: parsearCsv(texto, { encabezadosEsperados: encabezados }),
  }
}

const unidadesFalsas = new Map(UNIDADES.map((unidad) => [unidad.rolSii, { id: unidad.rolSii }]))
const fondosFalsos = new Map<string, FondoResuelto>(
  ["Fondo de Gasto Común", "Fondo de Reserva", "Fondo de Amenities"].map((nombre) => [
    nombre,
    { id: `fondo-${nombre}`, nombre, activo: true },
  ]),
)

describe("Set 2 de carga — escenario", () => {
  it("respeta la estructura pedida: 5 edificios × 4 pisos × 4 deptos, 4 locales y 73 estacionamientos", () => {
    verificarEscenario()
    const resumen = resumenDelEscenario()

    expect(resumen.departamentos).toBe(CANTIDADES.departamentos)
    expect(resumen.departamentos).toBe(80)
    expect(resumen.locales).toBe(4)
    expect(resumen.estacionamientos).toBe(73)
    expect(resumen.unidades).toBe(157)

    const edificios = new Set(
      UNIDADES.filter((unidad) => unidad.categoria === "departamento").map((unidad) => unidad.edificio),
    )
    expect([...edificios].sort()).toEqual([1, 2, 3, 4, 5])

    const pisos = new Set(
      UNIDADES.filter((unidad) => unidad.categoria === "departamento").map((unidad) => unidad.microSector),
    )
    expect([...pisos].sort()).toEqual(["Piso 1", "Piso 2", "Piso 3", "Piso 4"])

    const porEdificio = [1, 2, 3, 4, 5].map(
      (edificio) =>
        UNIDADES.filter((unidad) => unidad.categoria === "departamento" && unidad.edificio === edificio).length,
    )
    expect(porEdificio).toEqual([16, 16, 16, 16, 16])

    const locales = UNIDADES.filter((unidad) => unidad.categoria === "local")
    expect(new Set(locales.map((local) => local.macroSector)).size).toBe(1)
    expect(new Set(locales.map((local) => local.microSector)).size).toBe(1)
  })

  it("tiene 73 dueños y cubre todos los escenarios de residentes", () => {
    const resumen = resumenDelEscenario()
    expect(resumen.duenios).toBe(73)
    expect(resumen.arrendatarios).toBe(33) // 32 deptos + 1 local
    expect(resumen.ocupantes).toBe(4)
    expect(resumen.copropietarios).toBe(4)

    const estadosDeDeptos = new Set(
      UNIDADES.filter((unidad) => unidad.categoria === "departamento").map((unidad) => unidad.estadoOcupacion),
    )
    // Dueño residente, arrendada, vacía, en venta y en mantención.
    expect(estadosDeDeptos).toEqual(
      new Set(["En Uso", "En Arriendo", "Vacante", "En Venta", "En Mantención"]),
    )

    // Toda unidad tiene exactamente un propietario vigente.
    const propietariosPorUnidad = new Map<string, number>()
    for (const vinculo of VINCULOS) {
      if (vinculo.rol !== "propietario") continue
      propietariosPorUnidad.set(
        vinculo.rolSiiUnidad,
        (propietariosPorUnidad.get(vinculo.rolSiiUnidad) ?? 0) + 1,
      )
    }
    for (const unidad of UNIDADES) {
      expect(propietariosPorUnidad.get(unidad.rolSii), unidad.rolSii).toBe(1)
    }
  })

  it("declara el personal de servicio pedido: administrador, nochero de domingo y tres conserjes por turno", () => {
    expect(PERSONAL).toHaveLength(5)
    const cargos = PERSONAL.map((trabajador) => trabajador.cargo)
    expect(cargos).toEqual(
      expect.arrayContaining([
        "Administrador de la comunidad",
        "Nochero de domingo",
        "Conserje turno mañana",
        "Conserje turno tarde",
        "Conserje turno noche",
      ]),
    )

    const nochero = PERSONAL.find((trabajador) => trabajador.clave === "personal-nochero-domingo")
    expect(nochero).toBeDefined()
    // Jornada de domingo y salario: el escenario pide que se le pague.
    // El contrato es mensual con jornada de 8 h: el mes comercial sigue siendo
    // 30 (así lo calcula la pantalla de remuneraciones), y la parcialidad vive
    // en la jornada, no en los días del mes.
    expect(nochero?.jornadaSemanal).toBe(8)
    expect(nochero?.diasTrabajados).toBe(30)
    expect(nochero?.sueldoBase).toBeGreaterThan(0)
    expect(nochero?.turno).toContain("domingo")

    const conserjes = PERSONAL.filter((trabajador) => trabajador.cargo.startsWith("Conserje"))
    expect(conserjes.map((trabajador) => trabajador.turno.split(" ")[1])).toEqual([
      "mañana",
      "tarde",
      "noche",
    ])
  })

  it("los movimientos financieros se imputan a los tres fondos de Set 2 y no traen fechas futuras", () => {
    for (const movimiento of [...EGRESOS, ...INGRESOS]) {
      expect(["Fondo de Gasto Común", "Fondo de Reserva", "Fondo de Amenities"]).toContain(
        movimiento.fondo,
      )
      expect(movimiento.monto).toBeGreaterThan(0)
      expect(movimiento.fecha <= HOY).toBe(true)
    }
  })

  it("cada pago histórico ampara una deuda de apertura y no la supera", () => {
    const saldoPorUnidad = new Map(SALDOS.map((saldo) => [saldo.rolSii, saldo.monto]))
    const pagadoPorUnidad = new Map<string, number>()
    for (const pago of PAGOS) {
      expect(saldoPorUnidad.has(pago.rolSii), pago.rolSii).toBe(true)
      pagadoPorUnidad.set(pago.rolSii, (pagadoPorUnidad.get(pago.rolSii) ?? 0) + pago.monto)
    }
    for (const [rolSii, pagado] of pagadoPorUnidad) {
      expect(pagado, rolSii).toBeLessThanOrEqual(saldoPorUnidad.get(rolSii) ?? 0)
    }
  })
})

describe("Set 2 de carga — las planillas pasan la validación del importador", () => {
  it("01-estructura: todas las filas son válidas", () => {
    const { parseado } = leerCsv("01-estructura.csv", ENCABEZADOS_ESTRUCTURA)
    const validadas = validarFilasEstructura(parseado.filas)
    const conError = validadas.filter((fila) => fila.errores.length > 0)
    expect(conError).toEqual([])
    expect(validadas).toHaveLength(UNIDADES.length)
    // La planilla de estructura trae los medidores opcionales en la misma fila:
    // 84 unidades con servicios (80 deptos + 4 locales).
    expect(validadas.filter((fila) => fila.datos?.medidores !== null)).toHaveLength(84)
  })

  it("02-personas: todas las filas son válidas y el RUT es único", () => {
    const { parseado } = leerCsv("02-personas.csv", ENCABEZADOS_PERSONAS)
    const validadas = validarFilasPersonas(parseado.filas)
    expect(validadas.filter((fila) => fila.errores.length > 0)).toEqual([])
    expect(validadas).toHaveLength(PERSONAS.length)
    const ruts = validadas.map((fila) => fila.datos?.rut)
    expect(new Set(ruts).size).toBe(ruts.length)
  })

  it("09-medidores: todas las filas son válidas y completan las unidades", () => {
    const { parseado } = leerCsv("09-medidores.csv", ENCABEZADOS_MEDIDORES)
    const validadas = validarFilasMedidores(parseado.filas, {
      resolverUnidad: (rolSii) =>
        unidadesPorRolSii.has(rolSii) ? { id: rolSii, rolSii, servicios: {} } : null,
    })
    expect(validadas.filter((fila) => fila.errores.length > 0)).toEqual([])
    expect(validadas).toHaveLength(MEDIDORES.length)
    expect(validadas).toHaveLength(84)
  })

  it("03-personal: todas las filas son válidas y el administrador es propietario", () => {
    const personasDelPadron = new Map<string, PersonaDelPadron>(
      PERSONAS.map((persona) => [
        claveDocumento(persona.rut),
        {
          id: persona.clave,
          rut: persona.rut,
          roles: persona.roles,
          datosLaborales: null,
        },
      ]),
    )
    const afps = new Set(["AFP Habitat", "AFP Cuprum", "AFP Modelo", "AFP Planvital", "AFP Provida", "AFP Uno"])
    const previsiones = new Map([
      ["FONASA", "fonasa"],
      ["Isapre Banmédica", "isapre"],
      ["Isapre Colmena", "isapre"],
      ["Isapre Consalud", "isapre"],
      ["Isapre Cruz Blanca", "isapre"],
      ["Isapre Vida Tres", "isapre"],
    ])

    const { parseado } = leerCsv("03-personal.csv", ENCABEZADOS_PERSONAL)
    const validadas = validarFilasPersonal(parseado.filas, {
      resolverPersona: (rut) => personasDelPadron.get(claveDocumento(rut)) ?? null,
      resolverAfp: (referencia) =>
        afps.has(referencia) ? { id: referencia, nombre: referencia } : null,
      resolverPrevision: (referencia) => {
        const tipo = previsiones.get(referencia)
        return tipo ? { id: referencia, nombre: referencia, tipo } : null
      },
    })
    expect(validadas.filter((fila) => fila.errores.length > 0)).toEqual([])
    expect(validadas).toHaveLength(PERSONAL.length)

    // El owner pidió que el administrador sea además propietario: una sola
    // persona, un RUT, con el rol y el vínculo; no dos fichas.
    const administrador = PERSONAL.find((trabajador) => trabajador.clave === "personal-administrador")
    expect(administrador).toBeDefined()
    const personaAdmin = PERSONAS.find((persona) => persona.rut === administrador?.rut)
    expect(personaAdmin?.roles).toEqual(expect.arrayContaining(["propietario", "personal"]))
    expect(
      VINCULOS.some((vinculo) => vinculo.rutPersona === administrador?.rut && vinculo.rol === "propietario"),
    ).toBe(true)
    expect(DIRECTIVA.map((cargo) => cargo.cargoDirectiva)).toEqual(["presidente", "tesorero", "secretario"])
  })

  it("04-vinculos: todas las filas son válidas", () => {
    const { parseado } = leerCsv("04-vinculos.csv", ENCABEZADOS_VINCULOS)
    const validadas = validarFilasVinculos(parseado.filas)
    expect(validadas.filter((fila) => fila.errores.length > 0)).toEqual([])
    expect(validadas).toHaveLength(VINCULOS.length)
  })

  it("05-egresos y 06-ingresos: todas las filas son válidas", () => {
    for (const [archivo, bloque] of [
      ["05-egresos.csv", "egresos"],
      ["06-ingresos.csv", "ingresos"],
    ] as const) {
      const { parseado } = leerCsv(archivo, ENCABEZADOS_FINANZAS)
      const validadas = parseado.filas.map((fila) =>
        validarFilaFinanzas(fila, {
          hoy: HOY,
          bloque,
          resolverFondo: (referencia) => fondosFalsos.get(referencia) ?? null,
        }),
      )
      expect(
        validadas.filter((fila) => fila.errores.length > 0),
        archivo,
      ).toEqual([])
      expect(validadas).toHaveLength(bloque === "egresos" ? EGRESOS.length : INGRESOS.length)
    }
  })

  it("07-saldos: todas las filas son válidas", () => {
    const { parseado } = leerCsv("07-saldos.csv", ENCABEZADOS_SALDOS)
    const validadas = parseado.filas.map((fila) =>
      validarFilaSaldos(fila, {
        hoy: HOY,
        resolverUnidad: (rolSii) => unidadesFalsas.get(rolSii) ?? null,
      }),
    )
    expect(validadas.filter((fila) => fila.errores.length > 0)).toEqual([])
    expect(validadas).toHaveLength(SALDOS.length)
  })

  it("08-pagos-historicos: todas las filas son válidas", () => {
    const { parseado } = leerCsv("08-pagos-historicos.csv", ENCABEZADOS_PAGOS_HISTORICOS)
    const validadas = parseado.filas.map((fila) =>
      validarFilaPagos(fila, {
        resolverUnidad: (rolSii) => unidadesFalsas.get(rolSii) ?? null,
        resolverCobro: (_unidadId, periodo) => ({
          id: `cobro-${periodo}`,
          unidadId: _unidadId,
          periodo,
          pagos: [],
        }),
      }),
    )
    expect(validadas.filter((fila) => fila.errores.length > 0)).toEqual([])
    expect(validadas).toHaveLength(PAGOS.length)
  })
})

describe("Set 2 de carga — los archivos versionados son los generados", () => {
  it("cada CSV coincide byte a byte con el escenario (nadie los editó a mano)", () => {
    const generados = csvsDelEscenario()
    for (const [archivo, contenido] of Object.entries(generados)) {
      const enDisco = readFileSync(path.join(CARPETA_CARGA, archivo), "utf8")
      expect(enDisco, `${archivo} desactualizado: corré npm run set2:csv`).toBe(contenido)
    }
  })

  it("toda unidad del escenario existe en la planilla de estructura", () => {
    const { parseado } = leerCsv("01-estructura.csv", ENCABEZADOS_ESTRUCTURA)
    const rolSiiDelArchivo = new Set(parseado.filas.map((fila) => fila.valores.rol_sii))
    for (const unidad of UNIDADES) {
      expect(rolSiiDelArchivo.has(unidad.rolSii), unidad.rolSii).toBe(true)
    }
    for (const fila of parseado.filas) {
      expect(unidadesPorRolSii.has(fila.valores.rol_sii ?? "")).toBe(true)
    }
  })
})
