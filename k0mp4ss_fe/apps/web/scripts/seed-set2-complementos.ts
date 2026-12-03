#!/usr/bin/env -S npx vite-node
/**
 * seed-set2-complementos — completa el Set 2 después de subir las planillas.
 *
 * Las siete planillas de carga inicial NO llevan tres cosas que el escenario sí
 * necesita: la ficha laboral del personal (cargo, jornada, sueldo), las nóminas
 * por pagar y los cargos de la directiva (la planilla de personas sólo lleva
 * roles). Este seed las siembra resolviendo a las personas por su RUT, y enlaza
 * las cuentas TEST (`admin@test.cl`, `conserjeria@test.cl`, …) con la ficha que
 * les corresponde para que las pruebas se hagan con un residente real.
 *
 * Uso (desde k0mp4ss_fe/apps/web), después de importar 01→07:
 *   npm run set2:complementos [-- --comunidad-id=comunidad-a]
 *
 * Es idempotente: correrlo dos veces deja las mismas filas. Aborta si no
 * encuentra alguna persona del escenario: eso significa que la planilla de
 * personas todavía no se cargó (o se cargó en otra comunidad).
 */
/* global process, console */
import { cargarUrlBase } from "../lib/database-url"
import { PrismaClient, Prisma } from "@prisma/client"
import {
  DIRECTIVA,
  PERSONAL,
  USUARIOS_TEST,
  type PersonalEscenario,
} from "./set2-escenario"

const PERIODOS = ["2026-09", "2026-10", "2026-11"] as const

function resolverComunidadId(): string | null {
  const flag = process.argv
    .find((argumento) => argumento.startsWith("--comunidad-id="))
    ?.substring("--comunidad-id=".length)
    .trim()
  if (flag) return flag
  return process.env.COMUNIDAD_ID?.trim() || null
}

/** Normaliza el RUT igual que la búsqueda: sin puntos ni espacios, K mayúscula. */
function claveRut(rut: string): string {
  return rut.trim().toUpperCase().replace(/\./g, "").replace(/\s/g, "")
}

function ultimoDiaDelMes(periodo: string): string {
  const [anio, mes] = periodo.split("-").map(Number) as [number, number]
  return new Date(Date.UTC(anio, mes, 0)).toISOString().substring(0, 10)
}

function calcularLiquidacion(trabajador: PersonalEscenario, periodo: string, indice: number) {
  const bonos =
    trabajador.bonoAsistencia > 0
      ? [{ id: `bono-${trabajador.clave}-${periodo}`, descripcion: "Bono de asistencia", monto: trabajador.bonoAsistencia }]
      : []
  const totalBonos = bonos.reduce((total, bono) => total + bono.monto, 0)
  const totalHaberes =
    trabajador.sueldoBase + trabajador.movilizacion + trabajador.colacion + totalBonos
  const totalImponible = trabajador.sueldoBase + totalBonos
  const montoAfp = Math.round(totalImponible * 0.1127)
  const montoSalud = Math.round(totalImponible * 0.07)
  const montoSIS = Math.round(totalImponible * 0.0149)
  const montoSeguroCesantia = Math.round(totalImponible * 0.006)
  const totalDescuentos = montoAfp + montoSalud + montoSIS + montoSeguroCesantia
  const liquido = totalHaberes - totalDescuentos
  // Para la jornada parcial de domingo, el mes comercial es el número de días
  // que efectivamente trabaja (4 domingos): la proporción queda en 4/4 y el
  // sueldo base no se castiga dos veces.
  const diasMesComercial =
    trabajador.diasTrabajados >= 30 ? 30 : trabajador.diasTrabajados

  return {
    comunidadId: "",
    folio: `LQ-${periodo}-${String(indice + 1).padStart(3, "0")}`,
    trabajadorPersonaId: "",
    periodo,
    fechaGeneracion: ultimoDiaDelMes(periodo),
    diasTrabajados: trabajador.diasTrabajados,
    sueldoBaseContrato: trabajador.sueldoBase,
    diasMesComercial,
    jornadaSemanal: trabajador.jornadaSemanal,
    sueldoBaseProporcional: trabajador.sueldoBase,
    horasExtrasHoras: 0,
    valorHoraOrdinaria: Math.round(trabajador.sueldoBase / (trabajador.jornadaSemanal * 4)),
    montoHorasExtras: 0,
    bonos,
    gratificacionLegal: 0,
    totalImponible,
    asignacionMovilizacion: trabajador.movilizacion,
    asignacionColacion: trabajador.colacion,
    asignacionFamiliarTramoId: null,
    cargas: 0,
    montoAsignacionFamiliar: 0,
    totalHaberes,
    afpId: trabajador.afpId,
    nombreAfp: trabajador.nombreAfp,
    tasaAFP: 11.27,
    montoAFP: montoAfp,
    saludId: trabajador.saludId,
    nombreSalud: trabajador.nombreSalud,
    saludTipo: trabajador.saludTipo,
    saludPorcentaje: 7,
    saludValorUF: null,
    ufAplicada: null,
    montoSalud,
    tasaSIS: 1.49,
    montoSIS,
    montoSeguroCesantia,
    montoAPV: 0,
    totalDescuentos,
    descuentoAnticipos: 0,
    adelantosIds: [],
    adelantosDetalle: Prisma.DbNull,
    alcanceLiquido: liquido,
    liquidoAPagar: liquido,
    estado: "borrador",
    egresoFIReferencia: null,
    proyeccionPEReferencia: null,
  }
}

async function main(): Promise<void> {
  const prisma = new PrismaClient({ datasourceUrl: cargarUrlBase() })
  try {
    const comunidadId = resolverComunidadId() ?? (await prisma.comunidad.findFirst({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] }))?.id
    if (!comunidadId) {
      throw new Error("No hay comunidad destino. Pasá --comunidad-id=xxx después de cargar las planillas.")
    }

    const personas = await prisma.persona.findMany({
      where: { comunidadId },
      select: { id: true, rut: true, roles: true },
    })
    const porRut = new Map(personas.map((persona) => [claveRut(persona.rut), persona]))

    const faltantes: string[] = []
    const idPorRut = new Map<string, string>()
    for (const rut of [
      ...PERSONAL.map((p) => p.rut),
      ...DIRECTIVA.map((d) => d.rut),
      ...USUARIOS_TEST.map((u) => u.rut),
    ]) {
      const persona = porRut.get(claveRut(rut))
      if (!persona) faltantes.push(rut)
      else idPorRut.set(rut, persona.id)
    }
    if (faltantes.length > 0) {
      throw new Error(
        `Faltan personas del escenario en ${comunidadId}: ${faltantes.join(", ")}. ` +
          "Subí primero 02-personas.csv en /admin/carga-inicial (y verificá la comunidad activa).",
      )
    }

    // 1. Ficha laboral del personal de servicio.
    for (const trabajador of PERSONAL) {
      const personaId = idPorRut.get(trabajador.rut)
      if (!personaId) continue
      const actual = porRut.get(claveRut(trabajador.rut))
      const rolesActuales = Array.isArray(actual?.roles) ? (actual.roles as string[]) : []
      const roles = [...new Set([...rolesActuales, "personal"])]
      await prisma.persona.update({
        where: { id: personaId },
        data: {
          roles,
          datosLaborales: {
            id: `lab-${trabajador.clave}`,
            cargo: trabajador.cargo,
            afp: trabajador.nombreAfp,
            prevision: trabajador.nombreSalud,
            fechaIngreso: trabajador.fechaIngreso,
            tipoContrato: trabajador.tipoContrato,
            afpId: trabajador.afpId,
            saludId: trabajador.saludId,
            cargas: 0,
            jornadaBaseHoras: trabajador.jornadaBaseHoras,
            sueldoBase: trabajador.sueldoBase,
          },
        },
      })
    }

    // 2. Nóminas por pagar (borrador): tres meses del personal del escenario.
    for (const [indice, trabajador] of PERSONAL.entries()) {
      const personaId = idPorRut.get(trabajador.rut)
      if (!personaId) continue
      for (const periodo of PERIODOS) {
        const fila = {
          ...calcularLiquidacion(trabajador, periodo, indice),
          comunidadId,
          trabajadorPersonaId: personaId,
        }
        const id = `liq-${periodo}-${trabajador.clave}`
        await prisma.liquidacionPL.upsert({ where: { id }, update: fila, create: { id, ...fila } })
      }
    }

    // 3. Cargos de la directiva (la planilla de personas sólo lleva el rol).
    for (const [indice, cargo] of DIRECTIVA.entries()) {
      const personaId = idPorRut.get(cargo.rut)
      if (!personaId) continue
      const actual = porRut.get(claveRut(cargo.rut))
      const rolesActuales = Array.isArray(actual?.roles) ? (actual.roles as string[]) : []
      await prisma.persona.update({
        where: { id: personaId },
        data: {
          roles: [...new Set([...rolesActuales, "directiva"])],
          datosGobernanza: {
            id: `gob-${String(indice + 1).padStart(2, "0")}`,
            cargoDirectiva: cargo.cargoDirectiva,
            capacidad: cargo.capacidad,
            fechaAsuncion: cargo.fechaAsuncion,
          },
        },
      })
    }

    // 4. Cuentas TEST enlazadas a una ficha real del escenario (no cambia el rol
    // de la membresía: sólo la ficha que ven las pantallas del residente).
    const enlazadas: string[] = []
    for (const enlace of USUARIOS_TEST) {
      const personaId = idPorRut.get(enlace.rut)
      if (!personaId) continue
      const actualizado = await prisma.usuario.updateMany({
        where: { email: enlace.email },
        data: { personaId },
      })
      if (actualizado.count > 0) enlazadas.push(enlace.email)
    }

    const [personasDeLaComunidad, liquidaciones] = await Promise.all([
      prisma.persona.findMany({ where: { comunidadId }, select: { roles: true } }),
      prisma.liquidacionPL.count({ where: { comunidadId, estado: "borrador" } }),
    ])
    // `roles` es un JSON: se cuenta en memoria en vez de filtrar por una forma
    // de Prisma que cambia entre Postgres y SQLite.
    const workers = personasDeLaComunidad.filter((persona) =>
      Array.isArray(persona.roles) && (persona.roles as string[]).includes("personal"),
    ).length
    console.log(
      `[set2-complementos] ok comunidad=${comunidadId} personal=${PERSONAL.length} trabajadores_con_rol=${workers} ` +
        `nominas_borrador=${liquidaciones} cargos_directiva=${DIRECTIVA.length} usuarios_enlazados=${enlazadas.length} (${enlazadas.join(", ")})`,
    )
  } finally {
    await prisma.$disconnect()
  }
}

main().catch((error: unknown) => {
  console.error("[set2-complementos] error:", error instanceof Error ? error.message : error)
  process.exit(1)
})
