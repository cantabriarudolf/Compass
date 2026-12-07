"use client"

/**
 * /admin/carga-inicial — pantalla única del importador CSV de carga inicial
 * (ODD carga-inicial-csv U3 · F48 T3).
 *
 * Ocho bloques idénticos (estructura, personas, personal, vínculos, egresos,
 * ingresos, saldos de apertura y pagos históricos), uno por ruta del importador. El flujo
 * por bloque es siempre el mismo:
 *   1. «Descargar plantilla» — enlace directo a la ruta de plantilla (nada
 *      de fetch en JS: el navegador descarga con content-disposition).
 *   2. Elegir el archivo y «Ver vista previa» — POST con `?dryRun=1` y el
 *      archivo como `FormData` (campo «archivo»); muestra el reporte fila
 *      por fila con su resumen.
 *   3. «Importar» — deshabilitado hasta que la vista previa tenga filas
 *      válidas; exige confirmación explícita que dice cuántas filas se van
 *      a crear y cuántas actualizar antes de escribir.
 *
 * Regla de S3: nada se escribe sin antes haberse mostrado en la vista
 * previa; las filas con error no se tocan. El servidor valida roles y
 * comunidadId; acá sólo se autobloquea la UI para no ofrecer algo que va a
 * fallar.
 */
import React from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import { useFondosFI } from "@/lib/api/use-fondos-fi"
import { useEstadoCarga } from "@/lib/api/use-estado-carga"
import {
  IconAlertTriangle,
  IconBuildingSkyscraper,
  IconCircleCheck,
  IconCoins,
  IconDownload,
  IconInfoCircle,
  IconLoader2,
  IconCoin,
  IconReceipt,
  IconSettings,
  IconUpload,
  IconUserHeart,
  IconLink,
  IconWallet,
  IconBriefcase,
  IconGauge,
} from "@tabler/icons-react"

type ResumenImportador = {
  total: number
  validas: number
  conError: number
  crear: number
  actualizar: number
  sinCambios: number
}

type ReporteFilaImportador = {
  linea: number
  accion: string
  errores: string[]
}

type ReporteImportador = {
  filas: ReporteFilaImportador[]
  resumen: ResumenImportador
}

const BLOQUES = [
  {
    slug: "estructura",
    titulo: "Estructura",
    descripcion:
      "Macro y micro sectores, y unidades (Rol SII, metraje, prorrateo, tipo y estado de ocupación).",
    icono: IconBuildingSkyscraper,
  },
  {
    slug: "personas",
    titulo: "Personas",
    descripcion:
      "Residentes, personal y demás personas de la comunidad (por RUT). Importarlas antes que los vínculos.",
    icono: IconUserHeart,
  },
  {
    slug: "personal",
    titulo: "Personal",
    descripcion:
      "Ficha laboral del personal de servicio (RUT, cargo, AFP, previsión, jornada y sueldo). Requiere que la persona ya esté en el padrón: este bloque no crea personas. Suma el rol «personal» y conserva la ficha médica y las horas extras que ya existan. No genera nóminas.",
    icono: IconBriefcase,
  },
  {
    slug: "vinculos",
    titulo: "Vínculos",
    descripcion:
      "Quién vive o trabaja en cada unidad (residente, propietario, conserje, etc.). Requiere que las unidades y las personas ya estén cargadas.",
    icono: IconLink,
  },
  {
    slug: "egresos",
    titulo: "Egresos",
    descripcion: (
      <>
        Gastos históricos de la comunidad (fecha, monto, descripción,
        categoría y fondo). Los fondos{" "}
        <strong className="font-semibold text-foreground">
          
          no se cargan aquí
        </strong>
        : este bloque no los crea. Los de esta comunidad están en la tarjeta de
        arriba, y el CSV los reconoce por nombre exacto o id.
      </>
    ),
    icono: IconReceipt,
  },
  {
    slug: "ingresos",
    titulo: "Ingresos",
    descripcion: (
      <>
        Ingresos históricos a los fondos (fecha, monto, descripción, categoría
        y fondo). Los fondos{" "}
        <strong className="font-semibold text-foreground">
          
          no se cargan aquí
        </strong>
        : este bloque no los crea. Los de esta comunidad están en la tarjeta de
        arriba, y el CSV los reconoce por nombre exacto o id.
      </>
    ),
    icono: IconCoins,
  },
  {
    slug: "saldos",
    titulo: "Saldos de apertura",
    descripcion:
      "La deuda que cada unidad ya tenía a la fecha de corte (rol SII, fecha y monto). Se imputa al fondo de gasto común activo y se rechaza si la comunidad ya emitió gasto común para ese período o uno anterior: contaría dos veces el mismo mes.",
    icono: IconWallet,
  },
  {
    slug: "pagos-historicos",
    titulo: "Pagos históricos",
    descripcion:
      "El detalle de lo que cada unidad ya pagó (rol SII, fecha, monto y medio). Se registra en los pagos del cobro de gasto común de ese período: el cobro tiene que existir antes de importar, porque este bloque no crea cobros ni asientos. Reimportar el mismo archivo no duplica.",
    icono: IconCoin,
  },
  // Opcionales: al final, fuera del camino obligatorio. El de medidores puede
  // venir ya cubierto por las columnas opcionales de Estructura.
  {
    slug: "medidores",
    titulo: "Medidores",
    descripcion:
      "Agua, luz y gas de cada unidad (Rol SII). Es opcional si tu planilla de estructura ya trae las columnas de medidores; sirve para actualizarlos o para una comunidad que ya tiene la estructura. No crea unidades y no borra los medidores que la fila no trae.",
    icono: IconGauge,
    opcional: true,
  },
] as const

type Bloque = (typeof BLOQUES)[number]

/**
 * Aviso de fondos: responde «¿dónde cargo mis fondos?» antes de la primera
 * planilla. Egresos e ingresos imputan cada fila a un fondo que ya existe y
 * está activo, por nombre exacto o id; el importador no los crea. Mientras SWR
 * carga no se pinta nada: un esqueleto acá sería un salto de altura sin
 * información.
 */
function AvisoFondos() {
  const { items, isLoading } = useFondosFI()

  if (isLoading) return null

  return (
    <Card
      data-testid="aviso-fondos"
      className="border-primary/20 bg-primary/5 shadow-none"
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <IconWallet className="size-5 text-primary" />
          Antes de cargar: los fondos
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        {items.length === 0 ? (
          <p>
            Todavía no hay fondos. Egresos e ingresos imputan cada fila a un
            fondo que ya existe y está activo, y este importador{" "}
            <strong className="font-semibold text-foreground">
              no los crea
            </strong>
            
            : crea al menos uno en Finanzas antes de subir esas planillas.
          </p>
        ) : (
          <>
            <p>
              Este importador{" "}
              <strong className="font-semibold text-foreground">
                no crea fondos
              </strong>
              : los egresos y los ingresos se imputan a un fondo que ya existe
              y está activo, por{" "}
              <strong className="font-semibold text-foreground">
                nombre exacto o id
              </strong>
              . Si el nombre del CSV no coincide, la fila falla con el motivo.
            </p>
            <div className="space-y-1.5">
              <p>
                Hoy la comunidad tiene{" "}
                <strong className="font-semibold text-foreground">
                  {items.length}
                </strong>
                :
              </p>
              <ul className="list-disc space-y-1 pl-5">
                {items.map((fondo) => (
                  <li key={fondo.id}>
                    {fondo.nombre}
                    {fondo.activo === false ? " (inactivo)" : ""}
                  </li>
                ))}
              </ul>
            </div>
            <p>Se crean y se renombran en Finanzas.</p>
          </>
        )}
        <Button asChild variant="outline" size="sm">
          <a href="/finanzas/gastos-comunes">Ir a Finanzas</a>
        </Button>
      </CardContent>
    </Card>
  )
}

/**
 * Aviso de los datos de la comunidad: el nombre del encabezado, el RUT, la
 * dirección y los datos del administrador son un único registro que se edita
 * en Configuración; ninguna planilla los trae. Va después de los fondos y
 * antes de los bloques para que se lea antes de elegir el primer archivo.
 */
function AvisoDatosComunidad() {
  return (
    <Card
      data-testid="aviso-datos-comunidad"
      className="border-muted-foreground/10 shadow-none"
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <IconSettings className="size-5 text-primary" />
          Antes de cargar: los datos de la comunidad
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          Estos datos{" "}
          <strong className="font-semibold text-foreground">
            no se cargan por archivo
          </strong>
          : son un solo registro y se editan en Configuración.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nombre de la comunidad</li>
          <li>RUT de la comunidad</li>
          <li>Dirección oficial</li>
          <li>RUT del administrador</li>
          <li>Teléfono del administrador</li>
        </ul>
        <p>El nombre que ves en el encabezado sale de aquí.</p>
        <Button asChild variant="outline" size="sm">
          <a href="/admin/configuracion">Ir a Configuración</a>
        </Button>
      </CardContent>
    </Card>
  )
}

/** Nombre visible de la acción de la fila en el reporte. */
const ETIQUETA_ACCION: Record<string, string> = {
  crear: "Crear",
  actualizar: "Actualizar",
  "sin-cambios": "Sin cambios",
}

class ErrorEstado extends Error {}

/**
 * Lee el cuerpo de una respuesta HTTP como JSON y convierte los códigos
 * esperados en mensajes legibles para el administrador.
 */
async function leerRespuesta(response: Response): Promise<ReporteImportador> {
  let cuerpo: { error?: string; detalle?: string } | null = null
  try {
    cuerpo = (await response.json()) as { error?: string; detalle?: string } | null
  } catch {
    cuerpo = null
  }
  if (!response.ok) {
    // `detalle` es el texto extra del servidor (por ejemplo, qué encabezado
    // falta en el archivo): se suma al mensaje para no obligar a adivinarlo.
    const detalle =
      typeof cuerpo?.error === "string" && cuerpo.error !== ""
        ? `: ${cuerpo.error}${
            typeof cuerpo.detalle === "string" && cuerpo.detalle !== ""
              ? ` (${cuerpo.detalle})`
              : ""
          }`
        : "."
    if (response.status === 401) {
      throw new ErrorEstado(
        `Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo (HTTP 401${detalle})`
      )
    }
    if (response.status === 403) {
      throw new ErrorEstado(
        `No tienes permiso para usar el importador en esta comunidad (HTTP 403${detalle})`
      )
    }
    throw new ErrorEstado(
      `El servidor rechazó la solicitud (HTTP ${response.status}${detalle})`
    )
  }
  if (!esReporte(cuerpo)) {
    throw new ErrorEstado(
      "La respuesta del servidor no tiene el formato del reporte esperado."
    )
  }
  return cuerpo
}

/**
 * Type guard del reporte fila por fila prometido por /api/importar:
 * `{ filas: [{ linea, accion, errores[] }], resumen: { total, validas,
 * conError, crear, actualizar, sinCambios } }`. La forma está duplicada acá
 * en el cliente a propósito: `lib/**` está fuera del alcance de U3.
 */
function esReporte(valor: unknown): valor is ReporteImportador {
  if (typeof valor !== "object" || valor === null) return false
  const candidato = valor as Record<string, unknown>
  // SAFETY: `as` sólo desempaqueta para inspección; cada campo se valida
  // abajo por tipo y el predicado devuelve false si algo no calza.
  const filas = candidato.filas
  const resumen = candidato.resumen
  if (!Array.isArray(filas) || typeof resumen !== "object" || resumen === null) {
    return false
  }
  for (const fila of filas) {
    const f = fila as Record<string, unknown>
    if (
      typeof f.linea !== "number" ||
      typeof f.accion !== "string" ||
      !Array.isArray(f.errores)
    ) {
      return false
    }
  }
  const r = resumen as Record<string, unknown>
  const claves = ["total", "validas", "conError", "crear", "actualizar", "sinCambios"] as const
  return claves.every((k) => typeof r[k] === "number" && Number.isFinite(r[k]))
}

/** Tope de subida del CSV: el archivo viaja entero al route handler. */
const TAMANO_MAXIMO_CSV = 10 * 1024 * 1024

/** Extensiones/mimes que el importador acepta. */
function esCsv(archivo: File): boolean {
  return archivo.name.toLowerCase().endsWith(".csv") || archivo.type === "text/csv"
}

/** Cómo se nombra el conteo de cada bloque: «En la base: 157 unidades». */
const ETIQUETA_CONTEO: Record<string, readonly [string, string]> = {
  estructura: ["unidad", "unidades"],
  medidores: ["unidad con servicios", "unidades con servicios"],
  personas: ["persona", "personas"],
  personal: ["ficha laboral", "fichas laborales"],
  vinculos: ["vínculo vigente", "vínculos vigentes"],
  egresos: ["egreso", "egresos"],
  ingresos: ["ingreso", "ingresos"],
  saldos: ["cobro de apertura", "cobros de apertura"],
  "pagos-historicos": ["pago", "pagos"],
}

/** Un bloque del importador: plantilla + vista previa + import. */
function BloqueImportador({
  bloque,
  cargados,
  alImportar,
}: {
  bloque: Bloque
  cargados?: number
  alImportar: () => void
}) {
  const Icono = bloque.icono
  const router = useRouter()
  const [sustantivo, plural] = ETIQUETA_CONTEO[bloque.slug] ?? ["registro", "registros"]
  const esOpcional = "opcional" in bloque && bloque.opcional === true

  const [archivo, setArchivo] = React.useState<File | null>(null)
  const [arrastrando, setArrastrando] = React.useState(false)
  const [cargando, setCargando] = React.useState<"vista" | "importar" | null>(
    null
  )
  const [error, setError] = React.useState<string | null>(null)
  const [reporte, setReporte] = React.useState<ReporteImportador | null>(null)
  const [confirmando, setConfirmando] = React.useState(false)
  const [importado, setImportado] = React.useState(false)

  const vistaPreviaValida =
    reporte !== null && reporte.resumen.conError === 0 && reporte.resumen.validas > 0

  /**
   * Deja el archivo listo para la vista previa. Un archivo nuevo invalida la
   * vista previa y la confirmación pendiente: nunca se puede importar el
   * reporte de otro archivo.
   */
  function aplicarArchivo(seleccionado: File | null) {
    setArchivo(seleccionado)
    setReporte(null)
    setError(null)
    setConfirmando(false)
    setImportado(false)
  }

  function elegirArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const seleccionado = e.target.files?.[0] ?? null
    if (seleccionado && (!esCsv(seleccionado) || seleccionado.size > TAMANO_MAXIMO_CSV)) {
      setArchivo(null)
      setReporte(null)
      setImportado(false)
      setError(
        !esCsv(seleccionado)
          ? `«${seleccionado.name}» no es un CSV. Si es un .xlsx, guárdalo como CSV e inténtalo de nuevo.`
          : `«${seleccionado.name}» supera el máximo de 10 MB. Divide la planilla o quita columnas que no uses.`,
      )
      return
    }
    aplicarArchivo(seleccionado)
  }

  function soltarArchivo(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setArrastrando(false)
    if (cargando !== null) return
    const seleccionado = e.dataTransfer.files?.[0] ?? null
    if (!seleccionado) return
    if (!esCsv(seleccionado)) {
      setArchivo(null)
      setReporte(null)
      setImportado(false)
      setError(
        `«${seleccionado.name}» no es un CSV. Si es un .xlsx, guárdalo como CSV e inténtalo de nuevo.`,
      )
      return
    }
    if (seleccionado.size > TAMANO_MAXIMO_CSV) {
      setArchivo(null)
      setReporte(null)
      setImportado(false)
      setError(`«${seleccionado.name}» supera el máximo de 10 MB.`)
      return
    }
    aplicarArchivo(seleccionado)
  }

  async function enviar(escritura: boolean) {
    if (!archivo) return
    setCargando(escritura ? "importar" : "vista")
    setError(null)
    setConfirmando(false)
    try {
      const formData = new FormData()
      formData.append("archivo", archivo, archivo.name)
      const response = await fetch(
        `/api/importar/${bloque.slug}${escritura ? "" : "?dryRun=1"}`,
        { method: "POST", body: formData }
      )
      const reporteRecibido = await leerRespuesta(response)
      setReporte(reporteRecibido)
      if (escritura) {
        setImportado(true)
        // El conteo de la tarjeta sale de la base: se vuelve a pedir sin esperar
        // a que el usuario recargue. El refresh del RSC actualiza lo server.
        alImportar()
        router.refresh()
      }
    } catch (e) {
      setReporte(null)
      setImportado(false)
      setError(
        e instanceof ErrorEstado
          ? e.message
          : "Error de conexión con el servidor. Revisa tu conexión e inténtalo de nuevo."
      )
    } finally {
      // El botón nunca queda colgado: pase lo que pasa, se libera el estado.
      setCargando(null)
    }
  }

  return (
    <section
      aria-label={bloque.titulo}
      className="scroll-mt-24"
      data-bloque={bloque.slug}
    >
      <Card className="border-muted-foreground/10 shadow-none">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            <Icono className="size-5 text-primary" />
            {bloque.titulo}
            {esOpcional && (
              <Badge variant="outline" className="text-[10px]">
                Opcional
              </Badge>
            )}
            {cargados !== undefined && (
              <Badge
                variant={cargados > 0 ? "outline" : "secondary"}
                className={
                  cargados > 0
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : undefined
                }
                data-testid={`estado-${bloque.slug}`}
              >
                {cargados > 0 && <IconCircleCheck className="mr-1 size-3" />}
                En la base: {cargados} {cargados === 1 ? sustantivo : plural}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>{bloque.descripcion}</CardDescription>
          {esOpcional && cargados !== undefined && (
            <p
              className={
                cargados > 0
                  ? "rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-700 dark:text-emerald-300"
                  : "rounded-md border border-muted-foreground/20 bg-muted/40 p-2 text-xs text-muted-foreground"
              }
              data-testid={`cobertura-${bloque.slug}`}
            >
              {cargados > 0
                ? `Cubierto: ${cargados} ${cargados === 1 ? sustantivo : plural}. No necesitas subir este archivo; si lo subes, sólo actualiza los pares que traiga.`
                : `Todavía no hay ${plural} cargados. Puedes cargarlos en la planilla de estructura o acá.`}
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Avisos permanentes del bloque (S1 / decisión CSV-not-XLSX). */}
          <div className="space-y-1 rounded-lg border border-amber-500/30 bg-amber-50/60 p-3 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-950/20 dark:text-amber-300">
            <p className="flex items-start gap-2">
              <IconAlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              Si tu planilla es .xlsx, primero guárdala como CSV
              (Excel → Archivo → Guardar como → CSV).
            </p>
            <p className="flex items-start gap-2">
              <IconInfoCircle className="mt-0.5 size-3.5 shrink-0" />
              Las filas de ejemplo de la plantilla vienen marcadas con «EJEMPLO-
              » y el importador las rechaza a propósito: reemplázalas por tus
              datos o bórralas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <a
                href={`/api/importar/${bloque.slug}/plantilla`}
                download
                data-plantilla={bloque.slug}
              >
                <IconDownload className="size-4" />
                Descargar plantilla de ejemplo
              </a>
            </Button>
            <p className="text-xs text-muted-foreground">
              La plantilla trae 3 filas de ejemplo para ver el formato; no es tu
              padrón. El archivo preparado del escenario se sube aparte.
            </p>
          </div>

          <div className="space-y-3">
            <div
              data-zona-arrastre={bloque.slug}
              onDragOver={(e) => {
                e.preventDefault()
                if (cargando === null) setArrastrando(true)
              }}
              onDragLeave={(e) => {
                if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
                setArrastrando(false)
              }}
              onDrop={soltarArchivo}
              className={
                arrastrando
                  ? "space-y-1.5 rounded-lg border-2 border-dashed border-primary bg-primary/5 p-3"
                  : "space-y-1.5 rounded-lg border-2 border-dashed border-muted-foreground/25 p-3"
              }
            >
              <label
                htmlFor={`archivo-${bloque.slug}`}
                className="text-sm font-medium"
              >
                Archivo CSV de {bloque.titulo.toLowerCase()}
              </label>
              <p className="text-xs text-muted-foreground">
                Arrastra el CSV aquí o búscalo en tu equipo.
              </p>
              <Input
                id={`archivo-${bloque.slug}`}
                type="file"
                accept=".csv,text/csv"
                onChange={elegirArchivo}
                disabled={cargando !== null}
              />
              {archivo && (
                <p className="text-xs text-muted-foreground">
                  Archivo seleccionado: {archivo.name}
                </p>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void enviar(false)}
              disabled={!archivo || cargando !== null}
            >
              {cargando === "vista" ? (
                <IconLoader2 className="size-4 animate-spin" />
              ) : (
                <IconUpload className="size-4" />
              )}
              Ver vista previa
            </Button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          {reporte && (
            <div className="space-y-3 rounded-lg border border-muted-foreground/10 p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {importado && (
                  <Badge
                    variant="outline"
                    className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  >
                    <IconCircleCheck className="mr-1 size-3" />
                    Importado
                  </Badge>
                )}
                <Badge variant="secondary">Total: {reporte.resumen.total}</Badge>
                <Badge variant="secondary">
                  Válidas: {reporte.resumen.validas}
                </Badge>
                {reporte.resumen.conError > 0 ? (
                  <Badge
                    variant="outline"
                    className="border-destructive/40 bg-destructive/10 text-destructive"
                  >
                    Con error: {reporte.resumen.conError}
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    Con error: {reporte.resumen.conError}
                  </Badge>
                )}
                <Badge variant="secondary">Crear: {reporte.resumen.crear}</Badge>
                <Badge variant="secondary">
                  Actualizar: {reporte.resumen.actualizar}
                </Badge>
                <Badge variant="secondary">
                  Sin cambios: {reporte.resumen.sinCambios}
                </Badge>
              </div>

              {reporte.resumen.conError === 0 ? (
                <p className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <IconCircleCheck className="size-3.5" />
                  Ninguna fila tiene errores: todas las {reporte.resumen.validas}{" "}
                  filas son válidas.
                </p>
              ) : (
                <p className="text-xs text-destructive">
                  {reporte.resumen.conError} fila(s) con error: nada de esas
                  filas se importa; revisa el detalle y corrige el archivo.
                </p>
              )}

              <div className="max-h-80 overflow-y-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Línea</TableHead>
                      <TableHead className="w-28">Acción</TableHead>
                      <TableHead>Detalle</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reporte.filas.map((fila) => (
                      <TableRow key={fila.linea}>
                        <TableCell className="tabular-nums">
                          {fila.linea}
                        </TableCell>
                        <TableCell>
                          <span className="text-xs">
                            {ETIQUETA_ACCION[fila.accion] ?? fila.accion}
                          </span>
                        </TableCell>
                        <TableCell>
                          {fila.errores.length > 0 ? (
                            <ul className="space-y-1 text-xs text-destructive">
                              {fila.errores.map((mensaje) => (
                                <li
                                  key={mensaje}
                                  className="flex items-start gap-1.5"
                                >
                                  <IconAlertTriangle className="mt-0.5 size-3 shrink-0" />
                                  <span>{mensaje}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {confirmando && reporte && (
            <div
              role="alertdialog"
              className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm"
            >
              <p className="font-medium">¿Confirmar la importación?</p>
              <p className="text-muted-foreground text-xs">
                {`Esto escribirá en la comunidad: se crearán ${reporte.resumen.crear} filas y se actualizarán ${reporte.resumen.actualizar}. Las filas con error no se tocan y la operación se puede repetir sin duplicar datos.`}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void enviar(true)}
                  disabled={cargando !== null}
                >
                  {cargando === "importar" ? (
                    <IconLoader2 className="size-4 animate-spin" />
                  ) : (
                    <IconUpload className="size-4" />
                  )}
                  Confirmar importación
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={cargando !== null}
                  onClick={() => setConfirmando(false)}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              size="sm"
              onClick={() => setConfirmando(true)}
              disabled={
                !vistaPreviaValida ||
                cargando !== null ||
                confirmando ||
                importado
              }
            >
              {cargando === "importar" ? (
                <IconLoader2 className="size-4 animate-spin" />
              ) : (
                <IconUpload className="size-4" />
              )}
              Importar
            </Button>
            {!vistaPreviaValida && (
              <p className="text-xs text-muted-foreground">
                Corre una vista previa sin errores para habilitar la
                importación.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}

export default function CargaInicialPage() {
  const { estado, cerrada, cerradaEn, refrescar } = useEstadoCarga()
  const router = useRouter()
  const [dialogo, setDialogo] = React.useState<"cerrar" | "limpiar" | null>(null)
  const [confirmacion, setConfirmacion] = React.useState("")
  const [accion, setAccion] = React.useState<"cerrar" | "reabrir" | "limpiar" | null>(null)
  const [errorAccion, setErrorAccion] = React.useState<string | null>(null)

  const puedeCerrar = Boolean(
    estado &&
      (estado.estructura ?? 0) > 0 &&
      (estado.personas ?? 0) > 0 &&
      (estado.vinculos ?? 0) > 0,
  )

  function abrirDialogo(tipo: "cerrar" | "limpiar") {
    setDialogo(tipo)
    setConfirmacion("")
    setErrorAccion(null)
  }

  async function ejecutar(url: string, body?: Record<string, unknown>): Promise<void> {
    const respuesta = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
    })
    const cuerpo = (await respuesta.json().catch(() => null)) as { error?: string } | null
    if (!respuesta.ok) {
      throw new Error(
        cuerpo?.error ?? `No se pudo completar la acción (HTTP ${respuesta.status}).`,
      )
    }
  }

  async function cerrar() {
    setAccion("cerrar")
    setErrorAccion(null)
    try {
      await ejecutar("/api/importar/cerrar", { confirmo: "CERRAR" })
      setDialogo(null)
      await refrescar()
      router.refresh()
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : "No se pudo cerrar la carga inicial.")
    } finally {
      setAccion(null)
    }
  }

  async function reabrir() {
    setAccion("reabrir")
    setErrorAccion(null)
    try {
      await ejecutar("/api/importar/reabrir")
      await refrescar()
      router.refresh()
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : "No se pudo reabrir la carga inicial.")
    } finally {
      setAccion(null)
    }
  }

  async function limpiar() {
    if (confirmacion !== "LIMPIAR") return
    setAccion("limpiar")
    setErrorAccion(null)
    try {
      await ejecutar("/api/importar/limpiar", { confirmo: "LIMPIAR" })
      setDialogo(null)
      setConfirmacion("")
      await refrescar()
      router.refresh()
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : "No se pudo limpiar la carga inicial.")
    } finally {
      setAccion(null)
    }
  }

  return (
    <div className="container mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">Carga inicial</h1>
        <p className="text-sm text-muted-foreground">
          
          Importa los datos de tu comunidad desde planillas CSV: primero baja la
          plantilla del bloque, complétala en Excel y súbela aquí. Cada carga
          muestra la vista previa fila por fila antes de escribir y se puede
          repetir sin crear duplicados.
        </p>
        <p className="text-xs text-muted-foreground" data-testid="orden-carga">
          <strong className="font-semibold text-foreground">
            Este no es un orden sugerido: es el orden que el sistema necesita.
          </strong>{" "}
          Estructura → Personas → Personal → Vínculos → Egresos e Ingresos →
          Saldos de apertura. Los medidores pueden venir en la planilla de
          estructura; el bloque Medidores queda para actualizarlos o para una
          comunidad que ya tiene la estructura. Si subes un bloque antes que el suyo,
          todas sus filas fallan
          con el motivo y no se escribe nada. Y la secuencia financiera tiene un
          paso que no es de esta pantalla:{" "}
          <strong className="font-semibold text-foreground">
            emite el gasto común del período antes de subir los pagos históricos
          </strong>
          , porque ese bloque no crea cobros.
        </p>
      </header>
      {cerrada ? (
        <Card
          data-testid="carga-cerrada"
          className="border-amber-500/30 bg-amber-50/60 shadow-none dark:border-amber-500/20 dark:bg-amber-950/20"
        >
          <CardHeader>
            <CardTitle>Carga inicial cerrada</CardTitle>
            <CardDescription>
              {cerradaEn
                ? `Cerrada el ${cerradaEn}.`
                : "Cerrada por la administración."}{" "}
              Los importadores están bloqueados.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              La base conserva lo cargado. Para volver a importar, reabre la carga;
              para empezar de cero, limpia los datos.
            </p>
            {errorAccion && (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-destructive">
                {errorAccion}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => void reabrir()}
                disabled={accion !== null}
              >
                {accion === "reabrir" ? "Reabriendo…" : "Reabrir carga"}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => abrirDialogo("limpiar")}
                disabled={accion !== null}
              >
                Limpiar datos
              </Button>
            </div>
            <p className="text-xs">
              Limpiar borra unidades, personas, vínculos, medidores, movimientos,
              cobros, nóminas y directiva. Conserva la comunidad, los usuarios, los
              catálogos, los fondos y la configuración. Si hay datos operativos
              (avisos, bitácora, reservas, multas, actas, convenios), se rechaza.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <AvisoFondos />
          <AvisoDatosComunidad />
          <div className="space-y-6">
            {BLOQUES.filter((bloque) => !("opcional" in bloque && bloque.opcional)).map((bloque) => (
              <BloqueImportador
                key={bloque.slug}
                bloque={bloque}
                cargados={estado?.[bloque.slug]}
                alImportar={() => void refrescar()}
              />
            ))}
          </div>
          {BLOQUES.some((bloque) => "opcional" in bloque && bloque.opcional) && (
            <div className="space-y-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Bloques opcionales</h2>
                <p className="text-sm text-muted-foreground">
                  Puedes omitirlos si la planilla de estructura ya los cubre. Si ya
                  están cargados, la tarjeta lo dice y no hace falta subirlos.
                </p>
              </div>
              <div className="space-y-6">
                {BLOQUES.filter((bloque) => "opcional" in bloque && bloque.opcional).map((bloque) => (
                  <BloqueImportador
                    key={bloque.slug}
                    bloque={bloque}
                    cargados={estado?.[bloque.slug]}
                    alImportar={() => void refrescar()}
                  />
                ))}
              </div>
            </div>
          )}
          <Card data-testid="cierre-carga" className="border-muted-foreground/10 shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Terminar la carga inicial</CardTitle>
              <CardDescription>
                Cuando termines de cargar los bloques, cierra la carga: los
                importadores quedan bloqueados y la pantalla pasa a modo lectura.
                Es reversible.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {errorAccion && (
                <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  {errorAccion}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  onClick={() => abrirDialogo("cerrar")}
                  disabled={!puedeCerrar || accion !== null}
                >
                  Cerrar carga inicial
                </Button>
                {!puedeCerrar && (
                  <p className="text-xs text-muted-foreground">
                    Falta cargar estructura, personas y vínculos para poder cerrar.
                  </p>
                )}
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => abrirDialogo("limpiar")}
                  disabled={accion !== null}
                >
                  Limpiar datos de carga
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={dialogo === "cerrar"} onOpenChange={(abierto) => !abierto && setDialogo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar la carga inicial</DialogTitle>
            <DialogDescription>
              Los importadores quedan bloqueados hasta que la reabras. No se borra
              ningún dato.
            </DialogDescription>
          </DialogHeader>
          {BLOQUES.some((bloque) => "opcional" in bloque && bloque.opcional) && (
            <div className="rounded-md border border-muted-foreground/20 bg-muted/40 p-3 text-sm">
              <p className="font-medium text-foreground">Bloques opcionales</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                {BLOQUES.filter((bloque) => "opcional" in bloque && bloque.opcional).map(
                  (bloque) => (
                    <li key={bloque.slug}>
                      {bloque.titulo}: {estado?.[bloque.slug] ?? 0} cargados
                    </li>
                  ),
                )}
              </ul>
              <p className="mt-1 text-xs text-muted-foreground">
                No bloquean el cierre: si te falta alguno, puedes reabrir la carga.
              </p>
            </div>
          )}
          {errorAccion && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {errorAccion}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogo(null)} disabled={accion !== null}>
              Cancelar
            </Button>
            <Button onClick={() => void cerrar()} disabled={accion !== null}>
              {accion === "cerrar" ? "Cerrando…" : "Cerrar carga inicial"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogo === "limpiar"} onOpenChange={(abierto) => !abierto && setDialogo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Limpiar la carga inicial</DialogTitle>
            <DialogDescription>
              Borra los datos de las nueve planillas y los complementos (nóminas,
              directiva). Conserva la comunidad, los usuarios, los catálogos, los
              fondos y la configuración. Si hay datos operativos, se rechaza.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Escribe <strong className="font-semibold text-foreground">LIMPIAR</strong> para confirmar.
            </p>
            <Input
              value={confirmacion}
              onChange={(e) => setConfirmacion(e.target.value)}
              placeholder="LIMPIAR"
              aria-label="Escribe LIMPIAR para confirmar"
              autoComplete="off"
            />
          </div>
          {errorAccion && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {errorAccion}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogo(null)} disabled={accion !== null}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => void limpiar()}
              disabled={confirmacion !== "LIMPIAR" || accion !== null}
            >
              {accion === "limpiar" ? "Limpiando…" : "Limpiar datos"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
