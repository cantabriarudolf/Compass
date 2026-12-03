"use client"

import * as React from "react"
import type { StoreResult } from "@/lib/store/helpers"
import { usePersonas, ETIQUETA_ESTADO_CUENTA } from "@/lib/api/use-personas"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@workspace/ui/components/card"
import { Input } from "@workspace/ui/components/input"
import { Button } from "@workspace/ui/components/button"
import { Badge } from "@workspace/ui/components/badge"
import { ScrollArea, ScrollBar } from "@workspace/ui/components/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  IconSearch,
  IconPlus,
  IconAlertTriangleFilled,
  IconUserCircle,
  IconUsers,
  IconBuildingSkyscraper,
  IconBriefcase,
  IconGavel,
  IconTool,
  IconPencil,
} from "@tabler/icons-react"
import Link from "next/link"

import { Persona } from "@/data/comunidad/personas"
import {
  ESTADOS_CUENTA_PERSONA,
  ROLES_PERSONA,
  type EstadoCuentaPersona,
  type RolPersona,
} from "@/lib/schemas"
import { FormularioPersona } from "@/components/comunidad/formulario-persona"
import { RolesDonut } from "@/components/comunidad/roles-donut"
import { VerMas } from "@/components/ver-mas"

/**
 * Etiqueta e ícono de cada pestaña de rol. `Record` del catálogo completo
 * (`RolPersona`): un rol nuevo rompe la compilación acá; antes el `id` era `string`
 * y viajaba crudo como `?rol=`, así que un rol inventado dejaba una pestaña que el
 * servidor rechazaba con 400 y la lista entera sin responder (hallazgo 4).
 */
const ETIQUETA_TAB_ROL: Record<RolPersona, string> = {
  propietario: "PROPIETARIOS",
  residente: "RESIDENTES",
  personal: "PERSONAL",
  directiva: "DIRECTIVA",
  contratista: "CONTRATISTAS",
}

const ICONO_TAB_ROL: Record<RolPersona, React.ReactNode> = {
  propietario: <IconBuildingSkyscraper className="size-4" />,
  residente: <IconBuildingSkyscraper className="size-4" />,
  personal: <IconBriefcase className="size-4" />,
  directiva: <IconGavel className="size-4" />,
  contratista: <IconTool className="size-4" />,
}

const ROLES_TAB_CONFIG: { id: RolPersona | "todos"; label: string; icon: React.ReactNode }[] = [
  { id: "todos", label: "TODOS", icon: <IconUsers className="size-4" /> },
  ...ROLES_PERSONA.map((rol) => ({
    id: rol,
    label: ETIQUETA_TAB_ROL[rol],
    icon: ICONO_TAB_ROL[rol],
  })),
]

/** Espera del buscador antes de consultar al servidor (una tecla, una request). */
const DEBOUNCE_BUSQUEDA_MS = 300

/**
 * Estados de cuenta de `Persona.estadoCuenta` (MP), derivados del catálogo único de
 * `lib/schemas.ts`: el `id` es el valor persistido y la etiqueta sale del `Record`
 * exhaustivo de `use-personas`. Antes la pantalla filtraba con los plurales
 * `activos|inactivos|bloqueados` y comparaba contra el dato (`activa|inactiva|bloqueada`),
 * así que el filtro y sus contadores nunca coincidían con nadie. Hoy el estado viaja al
 * servidor con el valor persistido, y un estado nuevo en el catálogo entra acá solo.
 */
const ESTADOS_CUENTA = ESTADOS_CUENTA_PERSONA.map((id) => ({
  id,
  label: ETIQUETA_ESTADO_CUENTA[id],
}))

/** Estado del filtro lateral: uno del catálogo o `todos` (sin filtro). */
type FiltroEstadoCuenta = EstadoCuentaPersona | "todos"

const getRoleBadgeVariant = (rol: string) => {
  switch (rol) {
    case "propietario":
      return "default" // indigo
    case "residente":
      return "destructive" // emerald-like via destructive variant with custom class
    case "personal":
      return "default"
    case "directiva":
      return "default"
    case "contratista":
      return "secondary"
    default:
      return "outline"
  }
}

const getRoleBadgeClass = (rol: string) => {
  switch (rol) {
    case "residente":
      return "bg-emerald-700 hover:bg-emerald-800 text-white"
    case "personal":
      return "bg-slate-600 hover:bg-slate-700 text-white"
    case "directiva":
      return "bg-amber-700 hover:bg-amber-800 text-white"
    case "contratista":
      return "bg-gray-600 hover:bg-gray-700 text-white"
    default:
      return ""
  }
}

export default function DirectorioPersonasPage() {
  const [searchTerm, setSearchTerm] = React.useState("")
  const [busqueda, setBusqueda] = React.useState("")

  // La búsqueda va al servidor con debounce: antes se filtraba en el navegador una
  // página de 100 y quien quedaba afuera no aparecía por más que se escribiera su nombre.
  React.useEffect(() => {
    const temporizador = setTimeout(() => setBusqueda(searchTerm), DEBOUNCE_BUSQUEDA_MS)
    return () => clearTimeout(temporizador)
  }, [searchTerm])

  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editingPersona, setEditingPersona] = React.useState<Persona | null>(
    null
  )

  // Tab state (por rol)
  const [selectedRole, setSelectedRole] = React.useState("todos")

  // Sidebar state (por estado de cuenta)
  const [selectedEstado, setSelectedEstado] = React.useState<FiltroEstadoCuenta>("todos")

  // Donut filter (por rol, sincronizado con tabs)
  const [donutRole, setDonutRole] = React.useState<string | undefined>(
    undefined
  )

  /** Rol activo del eje de pestañas/donut (uno solo a la vez). */
  const rolActivo =
    donutRole || (selectedRole !== "todos" ? selectedRole : undefined)

  // Lista de la tabla: el rol y el estado de cuenta los resuelve el SERVIDOR, así que
  // el filtro alcanza a todo el padrón y `total` es el total del filtro, no la página.
  const {
    personas: personasFiltradas,
    total,
    isLoading,
    error,
    create,
    update,
    cargarMas,
    cargandoMas,
  } = usePersonas(busqueda, {
    ...(rolActivo ? { roles: [rolActivo] } : {}),
    ...(selectedEstado !== "todos" ? { estadoCuenta: [selectedEstado] } : {}),
  })

  // Contadores por rol/estado y distribución del donut: la colección COMPLETA del scope.
  // `todasLasPaginas` usa la misma paginación de `cargarMas` (patrón de `useUnidades`),
  // porque un conteo sobre la primera página miente.
  const {
    personas: personasCompletas,
    total: totalCompleto,
    isLoading: cargandoCompleto,
  } = usePersonas(undefined, { todasLasPaginas: true })

  // Contadores por rol
  const countByRole = React.useMemo(() => {
    const counts: Record<string, number> = { todos: totalCompleto }
    for (const p of personasCompletas) {
      for (const r of p.roles) {
        counts[r] = (counts[r] || 0) + 1
      }
    }
    return counts
  }, [personasCompletas, totalCompleto])

  // Contadores por estado: arrancan en 0 para TODO estado del catálogo, así una pestaña
  // nueva nunca queda sin contador (y no hay una segunda lista de estados que mantener).
  const countByEstado = React.useMemo(() => {
    const counts: Partial<Record<FiltroEstadoCuenta, number>> = { todos: totalCompleto }
    for (const estado of ESTADOS_CUENTA_PERSONA) counts[estado] = 0
    for (const p of personasCompletas) {
      counts[p.estadoCuenta] = (counts[p.estadoCuenta] ?? 0) + 1
    }
    return counts
  }, [personasCompletas, totalCompleto])

  /**
   * El padrón completo está vacío (nadie creado todavía): ahí sí corresponde el estado
   * vacío «Faltan personas registradas». Con un filtro sin coincidencias, en cambio, se
   * muestra la tabla con «Sin resultados» y «Limpiar Filtros». El `isLoading` evita que el
   * cartel de padrón vacío parpadee mientras la colección completa está en vuelo.
   */
  const sistemaVacio = !cargandoCompleto && totalCompleto === 0

  const scopeLabel =
    selectedRole === "todos"
      ? "Vista Global"
      : ROLES_TAB_CONFIG.find((r) => r.id === selectedRole)?.label ||
        selectedRole

  const handleRoleTabChange = (id: string) => {
    setSelectedRole(id)
    setDonutRole(undefined)
  }

  const handleDonutSelect = (roleId: string) => {
    if (donutRole === roleId) {
      setDonutRole(undefined)
      setSelectedRole("todos")
    } else {
      setDonutRole(roleId)
      setSelectedRole(roleId)
    }
  }

  const abrirEditar = (persona: Persona) => {
    setEditingPersona(persona)
    setIsModalOpen(true)
  }

      const abrirCrear = () => {
        setEditingPersona(null)
        setIsModalOpen(true)
      }

      const handleSave = async (data: Partial<Persona>): Promise<StoreResult> => {
        const resultado = editingPersona
          ? await update(editingPersona.id, data)
          : await create(data)
        if (resultado.ok) {
          setIsModalOpen(false)
          setEditingPersona(null)
        }
        return resultado
      }

      if (error) {
        return (
          <div className="flex flex-col items-center justify-center h-64 gap-4">
            <h2 className="text-xl font-bold text-destructive">
              No se pudo cargar el directorio
            </h2>
            <p className="text-sm text-muted-foreground">{error.message}</p>
          </div>
        )
      }

      if (isLoading) {
    return (
      <div className="flex animate-pulse flex-col gap-6">
        <div className="h-9 w-72 rounded bg-muted/40" />
        <div className="h-4 w-96 max-w-full rounded bg-muted/30" />
        <div className="h-10 w-full rounded-md bg-muted/30" />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
          <div className="h-80 rounded-lg bg-muted/30 md:col-span-1" />
          <div className="h-80 rounded-lg bg-muted/30 md:col-span-3" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Directorio de Comunidad
          </h1>
          <p className="text-muted-foreground">
            Gestión centralizada de propietarios, residentes y personal de la
            comunidad.
          </p>
        </div>
        <Button className="gap-2" onClick={abrirCrear}>
          <IconPlus className="size-4" /> Crear Nueva Persona
        </Button>
      </div>

      {/* MODAL CREAR / EDITAR */}
      <Dialog
        open={isModalOpen}
        onOpenChange={(open) => {
          setIsModalOpen(open)
          if (!open) setEditingPersona(null)
        }}
      >
        <DialogContent className="sm:max-w-[700px] flex max-h-[90vh] flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>
              {editingPersona ? "Editar Identidad" : "Nueva Identidad"}
            </DialogTitle>
            <DialogDescription>
              {editingPersona
                ? "Modifica los datos de esta persona en el sistema."
                : "Registra una nueva persona en el sistema y asígnale sus roles correspondientes."}
            </DialogDescription>
          </DialogHeader>
          <FormularioPersona
            persona={editingPersona ?? undefined}
            // El formulario ofrece la colección completa del scope, no la página ni el
            // filtro activo: si no, con un filtro puesto no se podría asignar a nadie más.
            personas={personasCompletas}
            onSave={handleSave}
            onCancel={() => {
              setIsModalOpen(false)
              setEditingPersona(null)
            }}
          />
        </DialogContent>
      </Dialog>

      {/* TABS SCROLLABLES POR ROL */}
      {!sistemaVacio && (
        <div className="flex w-full flex-col gap-2">
          <ScrollArea className="mb-2 w-full rounded-md border bg-muted/50 p-1 whitespace-nowrap">
            <div
              role="group"
              aria-label="Filtrar personas por rol"
              className="inline-flex w-max items-center justify-center rounded-lg bg-muted p-[3px] text-muted-foreground"
            >
              {ROLES_TAB_CONFIG.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={selectedRole === tab.id}
                  onClick={() => handleRoleTabChange(tab.id)}
                  className={`relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-md border border-transparent px-1.5 py-0.5 text-sm font-medium whitespace-nowrap text-foreground transition-all hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 dark:text-muted-foreground dark:hover:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 gap-2 text-[10px] font-bold uppercase ${
                    selectedRole === tab.id ? "bg-background shadow-sm" : ""
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {tab.id !== "todos" && (
                    <Badge
                      variant="secondary"
                      className="ml-1 h-4 px-1 text-[8px]"
                    >
                      {countByRole[tab.id] || 0}
                    </Badge>
                  )}
                </button>
              ))}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>

          {/* DONUT CHART */}
          <div className="pt-2">
            <RolesDonut
              roles={personasCompletas.flatMap((p) => p.roles)}
              scopeLabel={scopeLabel}
              selectedId={donutRole}
              onSelect={handleDonutSelect}
            />
          </div>

          {/* LAYOUT DOS COLUMNAS: SIDEBAR + TABLA */}
          <div className="grid grid-cols-1 gap-6 pt-6 md:grid-cols-4">
            {/* SIDEBAR: Subcategorías por estado */}
            <Card className="h-fit md:col-span-1">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-xs font-black tracking-widest text-muted-foreground uppercase">
                  <IconUsers className="size-4" />
                  Estado Cuenta
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="flex flex-col">
                  <button
                    onClick={() => setSelectedEstado("todos")}
                    className={`flex items-center justify-between px-4 py-3 text-xs transition-colors hover:bg-muted ${
                      selectedEstado === "todos"
                        ? "border-l-4 border-primary bg-muted font-bold"
                        : "border-l-4 border-transparent opacity-70"
                    }`}
                  >
                    VER TODOS
                    <span className="text-[9px] font-bold text-foreground tabular-nums">
                      {countByEstado.todos ?? 0}
                    </span>
                  </button>
                  {ESTADOS_CUENTA.map((estado) => (
                    <button
                      key={estado.id}
                      onClick={() => setSelectedEstado(estado.id)}
                      className={`flex items-center justify-between px-4 py-3 text-xs transition-colors hover:bg-muted ${
                        selectedEstado === estado.id
                          ? "border-l-4 border-primary bg-muted font-medium"
                          : "border-l-4 border-transparent opacity-70"
                      }`}
                    >
                      {estado.label}
                      <span className="text-[9px] font-bold text-foreground tabular-nums">
                        {countByEstado[estado.id] || 0}
                      </span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* TABLA PRINCIPAL */}
            <Card className="md:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Personas</CardTitle>
                  <CardDescription>
                    {total} personas en este filtro.
                  </CardDescription>
                </div>
                <div className="relative w-64">
                  <IconSearch className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Buscar por nombre o RUT..."
                    className="h-9 pl-8 text-xs"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </CardHeader>
              <CardContent>
                {/* FILTROS RÁPIDOS POR ESTADO */}
                <div className="mb-4 no-scrollbar flex items-center gap-2 overflow-x-auto rounded-md border border-dashed bg-muted/30 p-2">
                  <span className="shrink-0 px-2 text-[9px] font-black text-muted-foreground uppercase">
                    Filtro Rápido:
                  </span>
                  <Button
                    variant={selectedEstado === "todos" ? "default" : "ghost"}
                    size="sm"
                    className="h-6 px-2 text-[9px] font-bold"
                    onClick={() => setSelectedEstado("todos")}
                  >
                    TODOS
                  </Button>
                  {ESTADOS_CUENTA.map((estado) => (
                    <Button
                      key={estado.id}
                      variant={selectedEstado === estado.id ? "default" : "ghost"}
                      size="sm"
                      className={`h-6 px-2 text-[9px] font-bold ${selectedEstado === estado.id ? "" : "text-muted-foreground hover:text-foreground"}`}
                      onClick={() => setSelectedEstado(estado.id)}
                    >
                      {estado.label}
                    </Button>
                  ))}
                </div>

                {/* TABLA */}
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[300px]">Identidad</TableHead>
                      <TableHead>Contacto</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {personasFiltradas.map((persona) => (
                      <TableRow key={persona.id} className="group">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="flex size-10 items-center justify-center rounded-full border-2 border-transparent bg-muted transition-colors group-hover:border-primary/20">
                              <IconUserCircle className="size-6 text-muted-foreground" />
                            </div>
                            <div className="flex flex-col">
                              <span className="flex items-center gap-1.5 font-bold">
                                {persona.nombreCompleto}
                                {persona.condicionesEspecialesIds.length >
                                  0 && (
                                  <IconAlertTriangleFilled
                                    className="size-4 text-amber-500"
                                    title="Condición Especial Registrada"
                                  />
                                )}
                              </span>
                              <span className="font-mono text-xs text-muted-foreground">
                                {persona.rut}
                              </span>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {persona.roles.map((rol) => (
                                  <Badge
                                    key={rol}
                                    variant={getRoleBadgeVariant(rol)}
                                    className={`${getRoleBadgeClass(rol)} px-1.5 py-0 text-[9px] font-bold uppercase`}
                                  >
                                    {rol}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-xs font-medium">
                              {persona.telefonoMovil}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {persona.email}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              persona.estadoCuenta === "activa"
                                ? "outline"
                                : "destructive"
                            }
                            className={
                              persona.estadoCuenta === "activa"
                                ? "text-[10px] font-bold uppercase"
                                : "bg-red-700 text-[10px] font-bold uppercase text-white"
                            }
                          >
                            {persona.estadoCuenta}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Editar ${persona.nombres} ${persona.apellidos}`}
                              onClick={() => abrirEditar(persona)}
                            >
                              <IconPencil className="size-4" />
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              asChild
                              className="text-xs font-bold"
                            >
                              <Link href={`/comunidad/personas/${persona.id}`}>
                                Ver Ficha
                              </Link>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}

                    {personasFiltradas.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4}>
                          <div className="space-y-3 rounded-md border border-dashed bg-muted/20 py-12 text-center">
                            <IconUsers className="mx-auto size-10 text-muted-foreground/40" />
                            <div>
                              <p className="text-sm font-semibold">
                                Sin resultados
                              </p>
                              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                                
                                No se encontraron personas con los filtros
                                seleccionados. Prueba cambiando el rol en las
                                pestañas o el estado en el panel lateral.
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSelectedRole("todos")
                                setSelectedEstado("todos")
                                setDonutRole(undefined)
                                setSearchTerm("")
                              }}
                            >
                              Limpiar Filtros
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>

                {/* Paginación real: el filtro lo resuelve el servidor y el resto de las filas
                    del filtro se piden acá, en vez de quedar fuera de la primera página. */}
                <VerMas
                  mostrados={personasFiltradas.length}
                  total={total}
                  cargando={cargandoMas}
                  onCargarMas={cargarMas}
                />
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* EMPTY STATE: Sin personas creadas */}
      {sistemaVacio && (
        <Card className="border-dashed p-8 text-center">
          <CardHeader>
            <CardTitle className="text-lg">
              Faltan personas registradas
            </CardTitle>
            <CardDescription className="space-y-2">
              <p>
                
                Aún no hay personas en el sistema. Crea la primera persona para
                comenzar a gestionar propietarios, residentes y personal de la
                comunidad.
              </p>
              <p>
                Cada persona puede tener múltiples <strong>roles</strong> que
                determinan qué extensiones y datos se muestran en su ficha.
              </p>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-3">
            <Button onClick={abrirCrear}>
              <IconPlus className="mr-2 size-4" />
              Crear primera persona
            </Button>
            <p className="text-[10px] text-muted-foreground">
              
              Después de crear la persona, puedes vincularla a unidades del
              inventario físico.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
