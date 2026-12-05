import Link from "next/link"
import { Badge } from "@workspace/ui/components/badge"
import { Card, CardContent } from "@workspace/ui/components/card"
import { IconArrowLeft, IconChecklist } from "@tabler/icons-react"

/**
 * /admin/arranque/pauta — la pauta de migración, para leerla y seguirla.
 *
 * El archivo fuente es `Data/NSGC/docs/manuales/43 - Pauta de Migracion y Marcha
 * Blanca.md`, que es el registro del repo. Esta página es el **instrumento**: el
 * administrador de la comunidad no abre un repositorio, así que la pauta vive también
 * acá, al lado de la pantalla que dice qué falta (`/admin/arranque`).
 *
 * No lleva guardia propio: hereda el de `arranque` (`cf:ver`), porque no muestra datos
 * de nadie — es texto.
 *
 * Las dos versiones se mantienen juntas: si cambia una regla de la carga (la fecha de
 * corte, la ventana de congelamiento, el orden, qué es masivo), se cambian las dos en
 * el mismo commit.
 */

/** Cómo entra cada dato: en bloque por CSV, con un botón, o pantalla por pantalla. */
type TipoCarga = "masivo" | "boton" | "manual"

const ETIQUETA_CARGA: Record<TipoCarga, string> = {
  masivo: "Carga masiva · CSV",
  boton: "Automática · un botón",
  manual: "Manual · pantalla por pantalla",
}

const PASOS: ReadonlyArray<{
  titulo: string
  detalle: string
  pantalla: string
  carga: TipoCarga
  plantilla: boolean
}> = [
  {
    titulo: "1 · Catálogo del país",
    detalle: "AFP, salud, bancos, índices y feriados. Es un botón: se asegura una vez y lo ven todas las comunidades.",
    pantalla: "/admin/maestros",
    carga: "boton",
    plantilla: false,
  },
  {
    titulo: "2 · Tipos de unidad y estados de ocupación",
    detalle: "La unidad los exige para existir. Se crean de a uno: tipos en Inventario → Tipos de Unidad, estados en Maestros Administrativos.",
    pantalla: "/inventario/tipos",
    carga: "manual",
    plantilla: false,
  },
  {
    titulo: "3 · Estructura",
    detalle: "Sectores y unidades por CSV. Clave: rol SII de la unidad. Los sectores se crean solos.",
    pantalla: "/admin/carga-inicial",
    carga: "masivo",
    plantilla: true,
  },
  {
    titulo: "4 · Personas",
    detalle: "El padrón por CSV. Clave: RUT. Exige un correo por persona para poder darle acceso después.",
    pantalla: "/admin/carga-inicial",
    carga: "masivo",
    plantilla: true,
  },
  {
    titulo: "5 · Vínculos",
    detalle: "Quién vive dónde, por CSV. Falla si falta la persona o la unidad: no se inventan.",
    pantalla: "/admin/carga-inicial",
    carga: "masivo",
    plantilla: true,
  },
  {
    titulo: "6 · Egresos e ingresos",
    detalle: "El histórico de movimientos por CSV, con plantilla y vista previa.",
    pantalla: "/admin/carga-inicial",
    carga: "masivo",
    plantilla: true,
  },
  {
    titulo: "7 · Saldos de apertura",
    detalle: "La deuda a la fecha de corte: unidad, fecha y monto. Se rechaza si ya hay emisiones de ese período.",
    pantalla: "/admin/carga-inicial",
    carga: "masivo",
    plantilla: true,
  },
  {
    titulo: "8 · Configuración",
    detalle: "Identidad, firmante derivado y casilla de correo de la comunidad (se prueba desde la pantalla).",
    pantalla: "/admin/configuracion",
    carga: "manual",
    plantilla: false,
  },
  {
    titulo: "9 · Fondos",
    detalle: "Sin fondo de gasto común activo no se puede emitir ni imputar la deuda anterior.",
    pantalla: "/finanzas/gastos-comunes",
    carga: "manual",
    plantilla: false,
  },
  {
    titulo: "10 · Acuerdo y presupuesto",
    detalle: "El presupuesto exige un acuerdo aprobado del comité o de la asamblea.",
    pantalla: "/admin/gestion/presupuestos",
    carga: "manual",
    plantilla: false,
  },
  {
    titulo: "11 · Primera emisión",
    detalle: "Del período SIGUIENTE a la fecha de corte. Si se emite el mismo período, ese mes se cobra dos veces. Antes hay que declarar la versión del reglamento con su documento legal.",
    pantalla: "/finanzas/gastos-comunes",
    carga: "manual",
    plantilla: false,
  },
  {
    titulo: "12 · Usuarios",
    detalle: "Cada vecino con su cuenta, para que entre y vea su deuda. El alta es una invitación por persona.",
    pantalla: "/admin/usuarios",
    carga: "manual",
    plantilla: false,
  },
]

/**
 * Lo que no entra en los doce pasos y siempre se hace a mano. No tiene
 * plantilla: la pantalla es el formulario. Se lista con su ruta para que el
 * administrador sepa de antemano dónde vive cada dato.
 */
const A_MANO: ReadonlyArray<{ dato: string; donde: string; cuantas: string }> = [
  {
    dato: "Parámetros legales de remuneraciones",
    donde: "/finanzas/remuneraciones → «Parámetros Legales»",
    cuantas: "una vez (UF, ingreso mínimo, tope de gratificación y tasa SIS); sin ellos no genera nóminas",
  },
  {
    dato: "Nóminas",
    donde: "/finanzas/remuneraciones → «Generar liquidación»",
    cuantas: "una por trabajador y período; queda en borrador hasta confirmarla",
  },
  {
    dato: "Directiva y cargos",
    donde: "/comunidad/directiva → «Registrar período»",
    cuantas: "un período con sus miembros y el cargo de cada uno",
  },
  {
    dato: "Cuentas de acceso",
    donde: "/admin/usuarios → «Crear cuenta e invitación»",
    cuantas: "una por persona; no hay invitación en bloque",
  },
  {
    dato: "Documentos de la comunidad",
    donde: "/comunidad/archivo",
    cuantas: "uno por archivo (reglamento, actas, pólizas)",
  },
  {
    dato: "Versión del reglamento",
    donde: "/admin/configuracion → bloque «Reglamento de gasto común»",
    cuantas: "una por versión, respaldada por un documento legal del archivo",
  },
  {
    dato: "Amenities reservables",
    donde: "/admin/elementos",
    cuantas: "uno por espacio (quincho, salón, piscina), con aforo y tarifa",
  },
  {
    dato: "Proveedores y mantenciones",
    donde: "/operaciones/proveedores y /admin/mantenciones",
    cuantas: "uno por proveedor y un plan por mantención",
  },
  {
    dato: "Etiqueta de sector",
    donde: "/inventario/estructura",
    cuantas: "por sector: el CSV lo crea con la etiqueta genérica",
  },
]

const VERIFICACIONES: readonly string[] = [
  "La vista previa de cada planilla terminó sin errores. Si hay una fila con error, se corrige la fila; no se importa «lo que se pueda».",
  "Los números coinciden: unidades cargadas = unidades de la planilla; personas = padrón; cada unidad con al menos un propietario.",
  "La deuda total del sistema = la deuda total de la planilla a la fecha de corte. Si no da, falta una unidad o sobra un saldo.",
  "El arranque no tiene faltantes: esta misma pantalla en cero (o sólo los pasos que se decidió no usar).",
  "Un vecino de prueba entra y ve su unidad y su deuda. Si eso funciona, el resto es repetir.",
]

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <h2 className="mb-3 text-lg font-semibold tracking-tight">{titulo}</h2>
        <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">{children}</div>
      </CardContent>
    </Card>
  )
}

function BadgesCarga({ carga, plantilla }: { carga: TipoCarga; plantilla: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <Badge variant={carga === "manual" ? "outline" : "default"} className="text-[10px]">
        {ETIQUETA_CARGA[carga]}
      </Badge>
      <Badge variant="secondary" className="text-[10px]">
        {plantilla ? "Con plantilla" : "Sin plantilla"}
      </Badge>
    </span>
  )
}

export default function PautaMigracionPage() {
  return (
    <div className="flex flex-col gap-6 pb-10">
      <div className="border-b pb-5">
        <Link
          href="/admin/arranque"
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <IconArrowLeft className="size-4" /> Volver al arranque
        </Link>
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
          <IconChecklist className="size-7 text-muted-foreground" /> Pauta de migración y marcha blanca
        </h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Cómo se pasa de la planilla al sistema sin que queden dos verdades. Es lo que hay que
          acordar <strong>antes</strong> de cargar, no un manual de pantallas. Cada paso dice
          también si entra <strong>en bloque</strong> o <strong>a mano</strong>, y si tiene planilla.
        </p>
      </div>

      <Bloque titulo="La regla que ordena todo: una fecha de corte">
        <p>
          Se elige <strong>un día</strong>. Hasta ese día la comunidad vive en la planilla; desde el
          día siguiente, en el sistema.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>La deuda que se carga es la de <strong>ese día</strong>, no la de ayer ni la de fin de mes.</li>
          <li>
            La primera emisión del sistema es del <strong>período siguiente</strong> al corte. Si el
            corte es el 31 de marzo, la primera emisión es abril.
          </li>
          <li>Sin una fecha única, cada planilla trae su criterio y un mismo mes se cobra dos veces.</li>
        </ul>
      </Bloque>

      <Bloque titulo="La ventana de congelamiento">
        <p>
          Durante la carga <strong>no se opera</strong>: no se emite, no se cobra, no se registra
          ningún pago y no se da de alta a nadie. Dura lo que dura la carga: una tarde, no una semana.
        </p>
        <p>
          El motivo es concreto: un pago que entra en medio deja el saldo de apertura desactualizado
          por ese monto, y nadie lo descubre hasta que el vecino reclama. La vida del edificio
          (visitas, encomiendas, reservas) puede seguir; lo que se congelan son <strong>las finanzas
          y el padrón</strong>.
        </p>
      </Bloque>

      <Bloque titulo="El orden de la carga (no es opcional)">
        <ol className="space-y-3">
          {PASOS.map((paso) => (
            <li key={paso.titulo} className="rounded-md border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-foreground">{paso.titulo}</span>
                <BadgesCarga carga={paso.carga} plantilla={paso.plantilla} />
                <Link href={paso.pantalla} className="text-xs underline underline-offset-2">
                  {paso.pantalla}
                </Link>
              </div>
              <p className="mt-1">{paso.detalle}</p>
            </li>
          ))}
        </ol>
        <p className="pt-2">
          Cada paso deja el sistema en un estado coherente. Si algo falla, se corrige y{" "}
          <strong>se vuelve a subir el mismo archivo</strong>: las cargas no duplican y todas tienen
          vista previa que no escribe.
        </p>
      </Bloque>

      <Bloque titulo="Lo que se hace a mano (no hay plantilla)">
        <p>
          Estos datos no tienen carga en bloque: la pantalla es el formulario. Si el volumen es
          grande, se hace igual, uno por uno; conviene tenerlos listos antes de empezar.
        </p>
        <ul className="space-y-2">
          {A_MANO.map((item) => (
            <li key={item.dato} className="rounded-md border p-3">
              <span className="font-medium text-foreground">{item.dato}</span>
              <span className="block text-xs">
                {item.donde} · {item.cuantas}
              </span>
            </li>
          ))}
        </ul>
      </Bloque>

      <Bloque titulo="Fuera de los doce pasos: tres planillas más">
        <p>
          Además de los bloques del arranque, Carga inicial tiene tres planillas que no son pasos
          obligatorios pero ahorran trabajo:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Medidores</strong>: agua, luz y gas de una unidad que ya existe, con cliente y
            medidor. Es <strong>opcional si la planilla de estructura ya trae las columnas</strong>;
            si no, se sube después de Estructura. No crea unidades ni borra los servicios que la fila
            no trae.
          </li>
          <li>
            <strong>Personal (ficha laboral)</strong>: carga masiva por CSV. Se sube{" "}
            <strong>después de Personas</strong> (usa el RUT que ya está en el padrón), suma el rol
            «personal» sin borrar los roles que la persona tenía y resuelve AFP y previsión contra
            el catálogo del país. <strong>No genera nóminas</strong>: eso sigue siendo la operación
            mensual de Remuneraciones.
          </li>
          <li>
            <strong>Pagos históricos</strong>: el detalle de lo que cada unidad ya pagó. Se sube{" "}
            <strong>después</strong> de que exista el cobro del período (la emisión de gasto común
            o, en una carga desde cero, el saldo de apertura). No crea cobros ni asientos.
          </li>
        </ul>
      </Bloque>

      <Bloque titulo="Cómo saber que salió bien">
        <ul className="list-disc space-y-2 pl-5">
          {VERIFICACIONES.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
      </Bloque>

      <Bloque titulo="Lo que el sistema NO trae (para no esperarlo)">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Las cargas a mano no tienen plantilla</strong>: nóminas, directiva, cuentas,
            documentos, reglamento, amenities y proveedores se completan en pantalla.
          </li>
          <li>
            <strong>Fotos y PDF</strong>: se suben uno por uno al archivo de la comunidad.
          </li>
          <li>
            <strong>Medidores y etiqueta de sector</strong>: el CSV no los trae; se completan por
            unidad después.
          </li>
          <li>
            <strong>El reparto por sector, los convenios y la conciliación</strong> no son parte del
            arranque: se usan cuando la comunidad ya opera.
          </li>
        </ul>
      </Bloque>

      <Bloque titulo="Si la carga se hace más adelante y no al arranque">
        <p>
          Se puede: no hay nada que lo impida técnicamente. Lo único que cambia es que, hasta esa
          carga, el sistema no ve a los morosos de antes y se vuelve al problema de las dos verdades
          —la deuda en la planilla y la del sistema—, que es justo lo que esta pauta evita.
        </p>
        <p className="pt-1">
          <Badge variant="secondary" className="text-[10px]">
            Registro del repo
          </Badge>{" "}
          <span className="text-xs">
            Data/NSGC/docs/manuales/43 - Pauta de Migracion y Marcha Blanca.md
          </span>
        </p>
      </Bloque>
    </div>
  )
}
