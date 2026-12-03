"use client"

import * as React from "react"
import { 
  MacroSector, 
  MicroSector, 
  Unidad,
} from "@/data/inventario/estructura"
import type { StoreResult } from "@/lib/store/helpers"
import { generarId } from "@/lib/id-utils"
import { useMacroSectores } from "@/lib/api/use-macro-sectores"
import { useMicroSectores } from "@/lib/api/use-micro-sectores"
import { useUnidades } from "@/lib/api/use-unidades"
import { usePersonas } from "@/lib/api/use-personas"
import { useVinculos } from "@/lib/api/use-vinculos"
import { useMaestros } from "@/lib/api/use-maestros"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import { Badge } from "@workspace/ui/components/badge"
import { Button } from "@workspace/ui/components/button"
import { ScrollArea, ScrollBar } from "@workspace/ui/components/scroll-area"
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@workspace/ui/components/table"
import { 
  Dialog, 
  DialogContent, 
  DialogDescription,
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select"
import { IconBuilding, IconPlus, IconChevronRight, IconPencil, IconStack2, IconEdit, IconHistory, IconCalendarEvent, IconSearch } from "@tabler/icons-react"
import { FormularioUnidad } from "@/components/inventario/formulario-unidad"
import { EstadosDonut } from "@/components/inventario/estados-donut"
import { VerMas } from "@/components/ver-mas"

/** Espera del buscador antes de consultar al servidor (una tecla, una request). */
const DEBOUNCE_BUSQUEDA_MS = 300

/** Maestro nombre simple (MA): id + nombre para selects de categoría. */
interface MaestroNombre {
  id: string
  nombre: string
}

/** Maestro con color de badge (estados de ocupación). */
interface MaestroConColor extends MaestroNombre {
  color: string
}

export default function EstructuraFisicaPage() {
  // EF vía API REST (BD fuente de verdad); maestros/vínculos/personas vía hooks SWR.
  const { items: macroSectores, isLoading: cargandoMacro, create: crearMacro, update: editarMacro } = useMacroSectores()
  const { items: microSectores, isLoading: cargandoMicro, create: crearMicro } = useMicroSectores()
  /**
   * Búsqueda de unidades en el SERVIDOR (mismo arreglo que `/personas/residentes`).
   *
   * Antes la pantalla pedía una sola página del padrón y filtraba ese arreglo en el navegador:
   * con la base de desarrollo (`GET /api/unidades?pageSize=100` de 184, ordenado por `createdAt`
   * descendente) la página 1 eran estacionamientos y locales, así que buscar «101» no encontraba
   * ninguno de los 80 departamentos por más que existieran. El término viaja a la API, que filtra
   * sobre TODA la colección, y el servidor devuelve su propia paginación.
   *
   * `mantenerFilasPrevias` deja las filas anteriores en pantalla mientras la consulta nueva está
   * en vuelo: la tabla no se vacía entre tecla y tecla.
   */
  const [busqueda, setBusqueda] = React.useState("")
  const [busquedaServidor, setBusquedaServidor] = React.useState("")

  React.useEffect(() => {
    const temporizador = setTimeout(() => setBusquedaServidor(busqueda.trim()), DEBOUNCE_BUSQUEDA_MS)
    return () => clearTimeout(temporizador)
  }, [busqueda])

  const {
    items: unidades,
    total: totalUnidades,
    isLoading: cargandoUnidades,
    isValidando: validandoUnidades,
    cargarMas,
    cargandoMas,
    create: crearUnidad,
    update: editarUnidad,
  } = useUnidades({ q: busquedaServidor, mantenerFilasPrevias: true })
  const { personas, isLoading: cargandoPersonas } = usePersonas()
  const { vinculos, isLoading: cargandoVinculos } = useVinculos()
  const { data: categoriasMacro, isLoading: cCategoriasMacro } = useMaestros<MaestroNombre>("categorias-macro")
  const { data: categoriasMicro, isLoading: cCategoriasMicro } = useMaestros<MaestroNombre>("categorias-micro")
  const { data: categoriasUnidad, isLoading: cCategoriasUnidad } = useMaestros<MaestroNombre>("categorias-unidad")
  const { data: estadosOcupacion, isLoading: cEstadosOcupacion } = useMaestros<MaestroConColor>("estados-ocupacion")
  const cargandoEF =
    cargandoMacro ||
    cargandoMicro ||
    cargandoUnidades ||
    cargandoPersonas ||
    cargandoVinculos ||
    cCategoriasMacro ||
    cCategoriasMicro ||
    cCategoriasUnidad ||
    cEstadosOcupacion
  
  const [selectedMacro, setSelectedMacro] = React.useState<string>("todos")
  const currentMacro = macroSectores.find(m => m.id === selectedMacro)
  const filteredMicros = microSectores.filter(m => m.macroSectorId === selectedMacro)
  
  const [selectedMicro, setSelectedMicro] = React.useState<string>("todos")
  const [isMacroDialogOpen, setIsMacroDialogOpen] = React.useState(false)
  const [editingMacro, setEditingMacro] = React.useState<MacroSector | null>(null)
  const [filterStatus, setFilterStatus] = React.useState("todos")
  const [isMicroDialogOpen, setIsMicroDialogOpen] = React.useState(false)
  const [historialSelect, setHistorialSelect] = React.useState<Unidad | null>(null)
  const [errorDialogo, setErrorDialogo] = React.useState<string | null>(null)
  const [pagina, setPagina] = React.useState(1)
  const POR_PAGINA = 20

  // LÓGICA DE FILTRADO MULTI-ESCALA
  const filteredUnidades = unidades.filter(u => {
    const matchesMacro = selectedMacro === "todos" || 
                        microSectores.find(m => m.id === u.microSectorId)?.macroSectorId === selectedMacro;
    const matchesMicro = selectedMicro === "todos" || u.microSectorId === selectedMicro;
    
    return matchesMacro && matchesMicro;
  })

  // El texto no se filtra acá: lo resuelve el servidor. Acá quedan los filtros de sector y estado,
  // que se aplican sobre las filas cargadas, y la paginación de la tabla («20 por página»), que es
  // presentación: el botón «Ver más» del pie pide las páginas que faltan del servidor.
  const textoBusqueda = busqueda.trim().toLowerCase()
  const unidadesVisibles = filteredUnidades.filter(u => {
    return filterStatus === "todos" || u.estadoId === filterStatus
  })
  const totalPaginas = Math.max(1, Math.ceil(unidadesVisibles.length / POR_PAGINA))
  const paginaSegura = Math.min(pagina, totalPaginas)
  const unidadesPagina = unidadesVisibles.slice((paginaSegura - 1) * POR_PAGINA, paginaSegura * POR_PAGINA)
  const desde = unidadesVisibles.length === 0 ? 0 : (paginaSegura - 1) * POR_PAGINA + 1
  const hasta = Math.min(paginaSegura * POR_PAGINA, unidadesVisibles.length)

  // Al cambiar cualquier filtro, volver a la primera página (ajuste durante el
  // render — patrón React "storing information from previous renders").
  const firmaFiltros = `${selectedMacro}|${selectedMicro}|${filterStatus}|${textoBusqueda}`
  const [firmaPrevia, setFirmaPrevia] = React.useState(firmaFiltros)
  if (firmaPrevia !== firmaFiltros) {
    setFirmaPrevia(firmaFiltros)
    setPagina(1)
  }

  const selectedMicroObj = microSectores.find(m => m.id === selectedMicro)
  const scopeLabel = selectedMacro === "todos"
    ? "Vista Global"
    : selectedMicro === "todos"
      ? `${currentMacro?.etiqueta} ${currentMacro?.nombre}`
      : `${currentMacro?.etiqueta} ${currentMacro?.nombre} · ${selectedMicroObj?.etiqueta} ${selectedMicroObj?.nombre}`

  const handleMacroTabChange = (id: string) => {
    setSelectedMacro(id)
    if (id === "todos") {
      setSelectedMicro("todos")
      return
    }
    const micros = microSectores.filter(m => m.macroSectorId === id)
    const microValido = micros.some(m => m.id === selectedMicro)
    if (!microValido) setSelectedMicro("todos")
  }

  const handleSaveMacro = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const data = {
      etiqueta: formData.get("etiqueta") as string,
      nombre: formData.get("nombre") as string,
      descripcion: formData.get("descripcion") as string,
    }
    const nombreTrim = data.nombre.trim().toLowerCase()
    if (nombreTrim) {
      // El nombre de macro sector es único por comunidad y lo impone la base
      // (`@@unique([comunidadId, nombre])`). Antes acá un `confirm()` decía
      // "repetidos permitidos" y además comparaba la etiqueta, que la base no
      // mira: avisaba cuando igual iba a fallar y dejaba pasar el duplicado real.
      const existe = macroSectores.some(
        (m) =>
          m.id !== (editingMacro?.id ?? "") &&
          m.nombre.trim().toLowerCase() === nombreTrim
      )
      if (existe) {
        setErrorDialogo(
          "Ya existe un macro sector con ese nombre: el nombre es único por comunidad."
        )
        return
      }
    }
    let resultado: { ok: boolean; error?: string }
    if (editingMacro) {
      resultado = await editarMacro(editingMacro.id, data)
    } else {
      const nuevoId = generarId("ms")
      resultado = await crearMacro({ id: nuevoId, ...data })
      if (!resultado.ok) {
        setErrorDialogo(resultado.error ?? "No se pudo guardar el macro sector.")
        return
      }
      setSelectedMacro(nuevoId)
      setSelectedMicro("todos")
    }
    if (!resultado.ok) {
      setErrorDialogo(resultado.error ?? "No se pudo guardar el macro sector.")
      return
    }
    setErrorDialogo(null)
    setIsMacroDialogOpen(false)
    setEditingMacro(null)
  }

  const handleSaveMicro = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const nuevo: MicroSector = {
      id: generarId("mic"),
      macroSectorId: selectedMacro,
      etiqueta: formData.get("etiqueta") as string,
      nombre: formData.get("nombre") as string,
    }
    const nombreTrim = nuevo.nombre.trim().toLowerCase()
    const etiquetaTrim = nuevo.etiqueta.trim().toLowerCase()
    if (nombreTrim) {
      const existe = microSectores.some(
        (m) =>
          m.macroSectorId === nuevo.macroSectorId &&
          m.nombre.trim().toLowerCase() === nombreTrim &&
          m.etiqueta.trim().toLowerCase() === etiquetaTrim
      )
      if (existe) {
        const confirmar = window.confirm(
          "Ya existe un micro sector con ese nombre/etiqueta en este macro sector. ¿Deseas continuar? (D5: repetidos permitidos, es solo un aviso)"
        )
        if (!confirmar) {
          setErrorDialogo("Guardado cancelado: duplicado detectado (D5: repetidos permitidos).")
          return
        }
      }
    }
    const resultado = await crearMicro(nuevo)
    if (!resultado.ok) {
      setErrorDialogo(resultado.error ?? "No se pudo guardar el sub-sector.")
      return
    }
    setErrorDialogo(null)
    setSelectedMicro(nuevo.id)
    setIsMicroDialogOpen(false)
  }

  const handleSaveUnidad = async (data: Partial<Unidad>, existingId?: string): Promise<StoreResult> => {
    if (existingId) {
      // Edición: fusión profunda para no perder datos
      const existente = unidades.find(u => u.id === existingId)
      if (existente) return editarUnidad(existingId, { ...existente, ...data })
      return { ok: false, error: "La unidad a editar no existe en el inventario." }
    } else {
      // Creación: exigir asociación a un sub-sector válido
      const microSectorId = data.microSectorId
      const microValido = microSectorId && microSectorId !== "todos" &&
        microSectores.some(m => m.id === microSectorId)
      if (!microValido) {
        alert("Debe seleccionar un macro-sector y un sub-sector válidos para la unidad.")
        return { ok: false, error: "Debe seleccionar un macro-sector y un sub-sector válidos para la unidad." }
      }

      const nueva: Unidad = {
        id: generarId("u"),
        microSectorId,
        etiqueta: data.etiqueta || categoriasUnidad[0]?.nombre || "",
        numero: data.numero || "",
        tipoUnidadId: data.tipoUnidadId || "",
        metraje: data.metraje || 0,
        prorrateo: data.prorrateo || 0,
        rolSii: data.rolSii || "",
        estadoId: data.estadoId || "vacante",
        servicios: data.servicios || {},
      }
      return crearUnidad(nueva)
    }
  }

  if (cargandoEF) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="h-9 w-72 rounded bg-muted/40" />
        <div className="h-4 w-96 max-w-full rounded bg-muted/30" />
        <div className="h-10 w-full rounded-md bg-muted/30" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="h-80 rounded-lg bg-muted/30 md:col-span-1" />
          <div className="h-80 rounded-lg bg-muted/30 md:col-span-3" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Estructura Física</h1>
          <p className="text-muted-foreground">Gestión de la jerarquía física de la comunidad.</p>
        </div>
        
        <div className="flex gap-2">
          {currentMacro && (
            <Button variant="outline" size="sm" onClick={() => {
              setEditingMacro(currentMacro)
              setErrorDialogo(null)
              setIsMacroDialogOpen(true)
            }}>
              <IconEdit className="size-4 mr-2" />
              Editar {currentMacro.etiqueta}
            </Button>
          )}
          <Button className="gap-2" onClick={() => {
            setEditingMacro(null)
            setErrorDialogo(null)
            setIsMacroDialogOpen(true)
          }}>
            <IconPlus className="size-4" />
            Nuevo Macro-Sector
          </Button>
        </div>
      </div>

      <Dialog open={isMacroDialogOpen} onOpenChange={setIsMacroDialogOpen}>
        <DialogContent>
          <form onSubmit={handleSaveMacro}>
            <DialogHeader>
              <DialogTitle>{editingMacro ? "Editar" : "Nuevo"} Macro-Sector</DialogTitle>
            </DialogHeader>
            {errorDialogo && (
              <div className="bg-destructive/10 border border-destructive/30 rounded-md p-3 text-sm text-destructive font-medium mt-4">
                {errorDialogo}
              </div>
            )}
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Categoría</Label>
                <Select name="etiqueta" defaultValue={editingMacro?.etiqueta || categoriasMacro[0]?.nombre || ""}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categoriasMacro.map(c => (
                      <SelectItem key={c.id} value={c.nombre}>{c.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Nombre</Label>
                <Input name="nombre" defaultValue={editingMacro?.nombre} required />
              </div>
              <div className="space-y-2">
                <Label>Descripción</Label>
                <Input name="descripcion" defaultValue={editingMacro?.descripcion} />
              </div>
            </div>
            <DialogFooter><Button type="submit">Guardar</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {macroSectores.length === 0 ? (
        <Card className="p-8 text-center border-dashed">
          <CardHeader>
            <CardTitle className="text-lg">Faltan sectores reales</CardTitle>
            <CardDescription className="space-y-2">
              {/* Antes esta frase afirmaba "las categorías que creaste en Maestros
                  Administrativos", y en una comunidad recién sembrada eso es falso: no
                  creaste nada. El disparador (cero macro-sectores) sí es real; la prosa
                  no debe afirmar lo que no comprueba. */}
              <p>
                Todavía no hay sectores <strong>concretos</strong>. Los tipos de sector
                (<em>Torre</em>, <em>Piso</em>…) se definen en{" "}
                <strong>Maestros Administrativos</strong>; aquí se crean los sectores
                reales, por ejemplo <em>Torre A</em> y <em>Piso 1</em>.
              </p>
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-3">
            <Button onClick={() => {
              setEditingMacro(null)
              setIsMacroDialogOpen(true)
            }}>
              <IconPlus className="size-4 mr-2" />
              Crear primer Macro-Sector
            </Button>
            <p className="text-[10px] text-muted-foreground">
              
              Después de crear el macro, agrega al menos un sub-sector y ahí podrás crear la unidad.
            </p>
          </CardContent>
        </Card>
      ) : (
      <Tabs value={selectedMacro} onValueChange={handleMacroTabChange} className="w-full">
        <ScrollArea className="w-full whitespace-nowrap rounded-md border bg-muted/50 p-1 mb-6">
          <TabsList className="inline-flex w-max">
            <TabsTrigger value="todos" className="gap-2 font-black text-primary uppercase text-[10px] tracking-widest">
              <IconStack2 className="size-4" />
              Vista Global
            </TabsTrigger>
            {macroSectores.map((macro) => (
              <TabsTrigger key={macro.id} value={macro.id} className="gap-2 uppercase text-[10px] font-bold">
                <IconBuilding className="size-4" />
                {macro.etiqueta} {macro.nombre}
              </TabsTrigger>
            ))}
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <div className="pt-4">
          <EstadosDonut
            estados={filteredUnidades.map(u => u.estadoId)}
            scopeLabel={scopeLabel}
            selectedId={filterStatus === "todos" ? undefined : filterStatus}
            onSelect={(id) => setFilterStatus(filterStatus === id ? "todos" : id)}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-6">
          <Card className="md:col-span-1 h-fit">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <IconStack2 className="size-4" />
                Sub-Sectores
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="flex flex-col">
                {selectedMacro === "todos" ? (
                  <div className="p-6 text-center bg-muted/20 border-y border-dashed space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-tighter">Ningún Macro-Sector seleccionado</p>
                    <p className="text-[10px] text-muted-foreground">
                      
                      Selecciona un sector arriba (ej: Torre A) para crear y ver sus sub-sectores.
                    </p>
                  </div>
                ) : (
                  <>
                    <button
                      onClick={() => setSelectedMicro("todos")}
                      className={`flex items-center justify-between px-4 py-3 text-xs transition-colors hover:bg-muted ${
                        selectedMicro === "todos" ? "bg-muted font-bold border-l-4 border-primary" : "border-l-4 border-transparent opacity-70"
                      }`}
                    >
                      VER TODO EL SECTOR
                      <IconChevronRight className="size-4 opacity-50" />
                    </button>
                    {filteredMicros.map((micro) => (
                      <button
                        key={micro.id}
                        onClick={() => setSelectedMicro(micro.id)}
                        className={`flex items-center justify-between px-4 py-3 text-xs transition-colors hover:bg-muted ${
                          selectedMicro === micro.id ? "bg-muted font-medium border-l-4 border-primary" : "border-l-4 border-transparent opacity-70"
                        }`}
                      >
                        {micro.etiqueta} {micro.nombre}
                        <IconChevronRight className="size-4 opacity-50" />
                      </button>
                    ))}
                    <div className="p-3 border-t">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-[10px] font-bold uppercase"
                        onClick={() => { setErrorDialogo(null); setIsMicroDialogOpen(true) }}
                      >
                        <IconPlus className="size-3 mr-1" />
                        Crear Sub-Sector en {currentMacro?.etiqueta} {currentMacro?.nombre}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

              <Card className="md:col-span-3">
                <CardHeader className="flex flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle>Unidades</CardTitle>
                    <CardDescription>
                      {unidadesVisibles.length} unidades con este filtro · el padrón tiene {totalUnidades}.
                    </CardDescription>
                  </div>
                  <FormularioUnidad
                    macroSectorId={selectedMacro}
                    microSectorId={selectedMicro}
                    onSave={(data) => handleSaveUnidad(data)}
                  />
                </CardHeader>
                <CardContent>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="relative max-w-xs flex-1">
                          <IconSearch className="absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            placeholder="Buscar por N°, etiqueta o rol SII…"
                            className="h-8 pl-8 text-xs"
                          />
                        </div>
                        {/* Búsqueda en vuelo: las filas previas quedan en pantalla, sin salto. */}
                        <span className="text-[10px] text-muted-foreground min-w-16" role="status" aria-live="polite">
                          {validandoUnidades ? "Buscando…" : ""}
                        </span>
                        {busqueda && (
                          <Button variant="ghost" size="sm" className="h-8 text-[10px]" onClick={() => setBusqueda("")}>
                            Limpiar
                          </Button>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mb-4 bg-muted/30 p-2 rounded-md border border-dashed overflow-x-auto no-scrollbar">
                        <span className="text-[9px] font-black text-muted-foreground uppercase px-2 shrink-0">Filtro Rápido:</span>
                    <Button 
                      variant={filterStatus === "todos" ? "default" : "ghost"} 
                      size="sm" 
                      className="h-6 text-[9px] font-bold px-2"
                      onClick={() => setFilterStatus("todos")}
                    >
                      TODOS
                    </Button>
                    {estadosOcupacion.map(est => (
                      <Button 
                        key={est.id}
                        variant={filterStatus === est.id ? "default" : "ghost"} 
                        size="sm" 
                        className={`h-6 text-[9px] font-bold px-2 ${filterStatus === est.id ? "" : "text-muted-foreground hover:text-foreground"}`}
                        onClick={() => setFilterStatus(est.id)}
                      >
                        {est.nombre.toUpperCase()}
                      </Button>
                    ))}
                  </div>

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>N° Unidad</TableHead>
                        {(selectedMacro === "todos" || selectedMicro === "todos") && (
                          <>
                            <TableHead>Macro Zona</TableHead>
                            <TableHead>Micro Zona</TableHead>
                          </>
                        )}
                        <TableHead>Estado</TableHead>
                        <TableHead>Metraje</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                          {unidadesPagina.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={7} className="text-center text-xs text-muted-foreground py-8">
                                Sin unidades para este filtro.
                              </TableCell>
                            </TableRow>
                          )}
                          {unidadesPagina.map((unidad) => {
                          const configEstado = estadosOcupacion.find(e => e.id === unidad.estadoId);
                          const customClasses = configEstado?.color || "bg-zinc-100 text-zinc-800";
                          
                          const micro = microSectores.find(m => m.id === unidad.microSectorId);
                          const macro = macroSectores.find(m => m.id === micro?.macroSectorId);

                          return (
                            <TableRow key={unidad.id}>
                              <TableCell className="font-medium">{unidad.etiqueta} {unidad.numero}</TableCell>
                              {(selectedMacro === "todos" || selectedMicro === "todos") && (
                                <>
                                  <TableCell className="text-[10px] uppercase font-bold text-muted-foreground">
                                    {macro?.nombre || "---"}
                                  </TableCell>
                                  <TableCell className="text-[10px] uppercase font-bold text-muted-foreground">
                                    {micro?.nombre || "---"}
                                  </TableCell>
                                </>
                              )}
                              <TableCell>
                                <Badge className={`${customClasses} font-bold uppercase text-[9px] px-2 py-0.5 rounded-md`}>
                                  {configEstado?.nombre || unidad.estadoId}
                                </Badge>
                              </TableCell>
                            <TableCell>{unidad.metraje} m²</TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <FormularioUnidad 
                                  unidad={unidad} 
                                  onSave={(data) => handleSaveUnidad(data, unidad.id)}
                                  trigger={<Button variant="ghost" size="icon"><IconPencil className="size-4" /></Button>} 
                                />
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className={`h-8 w-8 ${vinculos.some(v => v.unidadId === unidad.id) ? "text-blue-600" : "text-muted-foreground opacity-40"}`}
                                  onClick={() => setHistorialSelect(unidad)}
                                >
                                  <IconHistory className="size-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                        </TableBody>
                      </Table>
                      {unidadesVisibles.length > POR_PAGINA && (
                        <div className="flex items-center justify-between gap-2 mt-3 flex-wrap">
                          <span className="text-[10px] text-muted-foreground">
                            Mostrando {desde}–{hasta} de {unidadesVisibles.length} cargadas
                          </span>
                          <div className="flex items-center gap-1">
                            <Button variant="outline" size="sm" className="h-7 text-[10px]" disabled={paginaSegura <= 1} onClick={() => setPagina(paginaSegura - 1)}>
                              Anterior
                            </Button>
                            <span className="text-[10px] text-muted-foreground px-2">
                              Página {paginaSegura} de {totalPaginas}
                            </span>
                            <Button variant="outline" size="sm" className="h-7 text-[10px]" disabled={paginaSegura >= totalPaginas} onClick={() => setPagina(paginaSegura + 1)}>
                              Siguiente
                            </Button>
                          </div>
                        </div>
                      )}
                      {/* Paginación real del servidor: la tabla pagina 20 filas de las cargadas y
                          este pie pide las páginas que faltan del padrón (o de la búsqueda). */}
                      <VerMas
                        mostrados={unidades.length}
                        total={totalUnidades}
                        cargando={cargandoMas}
                        onCargarMas={cargarMas}
                      />
                    </CardContent>
              </Card>
            </div>
      </Tabs>
      )}

      {/* MODAL DE HISTORIAL (TRAZABILIDAD DE UNIDADES) */}
      <Dialog open={!!historialSelect} onOpenChange={() => setHistorialSelect(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IconHistory className="size-5 text-primary" />
              Historial de Asignaciones: {historialSelect?.etiqueta} {historialSelect?.numero}
            </DialogTitle>
            <DialogDescription>
              Trazabilidad completa de vínculos de la unidad.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            {(() => {
              const vinculosUnidad = vinculos
                .filter(v => v.unidadId === historialSelect?.id)
                .sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio))
              
              if (vinculosUnidad.length === 0) {
                return (
                  <div className="text-center py-8 text-muted-foreground italic text-sm">
                    No hay registros históricos para esta unidad.
                  </div>
                )
              }

              return (
                <div className="relative border-l-2 border-primary/20 ml-3 space-y-6">
                  {vinculosUnidad.map((v) => {
                    const persona = personas.find(p => p.id === v.personaId)
                    const isActive = !v.fechaFin
                    return (
                      <div key={v.id} className="relative pl-6">
                        <div className="absolute -left-[9px] top-1 size-4 rounded-full bg-primary border-2 border-background shadow-sm" />
                        <div className="space-y-1">
                          <div className="text-sm font-bold text-primary">
                            {persona ? `${persona.nombres} ${persona.apellidos}` : "Persona desconocida"}
                          </div>
                          <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                            {v.rol}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
                            <IconCalendarEvent className="size-3" />
                            {v.fechaInicio} — {v.fechaFin || "Actualidad"}
                          </div>
                          {isActive && (
                            <Badge variant="default" className="text-[8px] h-4 mt-1 bg-green-600">Periodo Activo</Badge>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })()}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isMicroDialogOpen} onOpenChange={setIsMicroDialogOpen}>
        <DialogContent>
          <form onSubmit={handleSaveMicro}>
            <DialogHeader>
              <DialogTitle>Nuevo Sector en {currentMacro?.nombre}</DialogTitle>
            </DialogHeader>
            {errorDialogo && (
              <div className="bg-destructive/10 border border-destructive/30 rounded-md p-3 text-sm text-destructive font-medium mt-4">
                {errorDialogo}
              </div>
            )}
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Categoría</Label>
                <Select name="etiqueta" defaultValue={categoriasMicro[0]?.nombre || ""}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {categoriasMicro.map(c => (
                      <SelectItem key={c.id} value={c.nombre}>{c.nombre}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Nombre / Número</Label>
                <Input name="nombre" placeholder="Ej: 1, 2, Norte" required />
              </div>
            </div>
            <DialogFooter><Button type="submit">Crear Sector</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
