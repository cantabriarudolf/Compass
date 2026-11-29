"use client"

import * as React from "react"
import {
  IconLayoutDashboard,
  IconBook,
  IconReceipt,
  IconSpeakerphone,
  IconBuildingSkyscraper,
  IconSettings,
  IconUserHeart,
  IconChevronRight,
  IconCommand,
  IconClock,
} from "@tabler/icons-react"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { useComunidadActual } from "@/lib/api/use-configuracion"
import { normalizaRol } from "@/lib/authz"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarRail,
} from "@workspace/ui/components/sidebar"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"

// Rutas del menú cuyo page.tsx aún no existe — se destacan en el sidebar para
// evitar 404 silenciosos y señalar trabajo pendiente sin ocultar la opción.
// SERIE-MENU-100 P5: todas las rutas pendientes implementadas — Set vacío (menú 100%).
const RUTAS_PENDIENTES = new Set<string>([])

export const SIDEBAR_GROUPS = [
  "Inicio",
  "Operaciones",
  "Finanzas",
  "Comunidad",
  "Inventario",
  "Personas",
  "Arranque",
  "Gestión",
  "Control",
  "Configuración",
  "Mantención y reservas",
] as const

// Exportado para las pruebas del menú: el candado de inventario compara la lista de rutas
// de cada rol contra la que existía antes de reagrupar.
export const data = {
  navMain: [
    {
      title: "Inicio",
      url: "/dashboard",
      icon: IconLayoutDashboard,
      roles: ["administrador", "conserjeria", "residente", "comite", "mantencion"],
      items: [
        { title: "Resumen", url: "/dashboard" },
      ],
    },
    {
      title: "Operaciones",
      url: "/operaciones",
      icon: IconBook,
      roles: ["administrador", "conserjeria", "residente", "mantencion"],
      items: [
        // Los registros de acceso (visitas, encomiendas y trabajos) viven en un solo módulo:
        // /operaciones/accesos ya muestra la lista consolidada del día, así que el menú deja
        // una única entrada para todos ellos. Las páginas /operaciones/bitacora y
        // /operaciones/paqueteria quedaron retiradas y redirigen en el servidor a esta ruta,
        // así que tampoco se listan acá para no duplicar el registro.
        { title: "Accesos", url: "/operaciones/accesos" },
        { title: "Reservas y Amenities", url: "/operaciones/reservas" },
        { title: "Solicitudes", url: "/operaciones/solicitudes" },
        { title: "Proveedores y Servicios", url: "/operaciones/proveedores" },
      ],
    },
    {
      title: "Finanzas",
      url: "/finanzas",
      icon: IconReceipt,
      roles: ["administrador", "residente", "comite"],
      items: [
        { title: "Gastos Comunes", url: "/finanzas/gastos-comunes" },
        { title: "Recaudación", url: "/finanzas/pagos" },
        { title: "Multas", url: "/finanzas/multas" },
        { title: "Remuneraciones", url: "/finanzas/remuneraciones", roles: ["administrador"] },
      ],
    },
    {
      title: "Comunidad",
      url: "/comunidad",
      icon: IconSpeakerphone,
      // El grupo se declara también para conserjería y mantención porque el
      // directorio de emergencias (`pe:directorio` ver) es de TODOS los roles: si
      // el grupo no incluyera a esos dos, la única entrada que les corresponde
      // quedaría invisible. Para que eso no les abra el resto de Comunidad, cada
      // ítem de abajo lleva sus propios roles (antes heredaban del grupo).
      roles: ["administrador", "conserjeria", "residente", "comite", "mantencion"],
      items: [
        {
          title: "Directorio de Emergencias",
          url: "/comunidad/directorio",
          // Mismos roles que el permiso `pe:directorio` ver en la matriz RP
          // (`lib/authz.ts`) + el comodín del administrador. El page.tsx además
          // exige sesión y ese permiso en el servidor.
          roles: ["administrador", "conserjeria", "residente", "comite", "mantencion"],
        },
        { title: "Directorio de Personas", url: "/comunidad/personas", roles: ["administrador", "residente", "comite"] },
        { title: "Comunicación", url: "/comunidad/comunicacion", roles: ["administrador", "residente", "comite"] },
        {
          // F35 serie A: el archivo de documentos de la comunidad (Ley 21.442
          // art. 9). Mismos roles que la clave `doc` ver: administración,
          // comité y residente. El page.tsx además exige el permiso y la sesión
          // en el servidor, y la API valida cada lectura y escritura.
          title: "Archivo",
          url: "/comunidad/archivo",
          roles: ["administrador", "residente", "comite"],
        },
        { title: "Visor de Mensajes", url: "/comunidad/visor", roles: ["administrador", "residente", "comite"] },
        { title: "Directiva", url: "/comunidad/directiva", roles: ["administrador", "residente", "comite"] },
        // Acuerdos del comité: el registro expone quién votó qué, así que la
        // pantalla no se le ofrece al residente aunque `gd:ver` lo tendría para
        // el acta. El portón real está en la página y en el GET.
        {
          title: "Acuerdos",
          url: "/comunidad/directiva/acuerdos",
          roles: ["administrador", "comite"],
        },
        { title: "Certificados", url: "/comunidad/certificados", roles: ["administrador", "residente", "comite"] },
        {
          // F27: el aviso de cobro con el que se cobra. Mismos roles que la
          // lectura de la ruta: el residente ve el de sus unidades
          // (`fi:aviso:propio`), administración y comité los de la comunidad
          // (`fi:gasto_comun`).
          title: "Avisos de Cobro",
          url: "/comunidad/avisos-cobro",
          roles: ["administrador", "residente", "comite"],
        },
        {
          // La deuda PROPIA del residente, siempre y solo la suya. Mismos roles
          // que la compuerta de la ruta (`fi:aviso:propio` ver): el residente y
          // el comodín de la administración. La bandera `residenteVeMorosidad`
          // NO interviene (decisión del owner 2026-11-08): lo que garantiza el
          // alcance es el filtro por fila de la API, no un interruptor. El
          // comité no entra porque la clave está vacía para su rol, y el menú
          // no puede ofrecer una pantalla que el servidor va a rechazar.
          title: "Mi Estado de Cuenta",
          url: "/comunidad/mi-estado-cuenta",
          roles: ["administrador", "residente"],
        },
        {
          // T10 de la serie «Permisos por objeto»: la liquidación de sueldo de su
          // persona. Mismos roles que la lectura de la ruta: conserjería por
          // `pl:propia` ver (el trabajador) y la administración por `pl` ver (y su
          // comodín). El page.tsx además exige el permiso en el servidor.
          title: "Mis Liquidaciones",
          url: "/comunidad/mis-liquidaciones",
          roles: ["administrador", "conserjeria"],
        },
        { title: "Portal Inmobiliario", url: "/comunidad/portal", roles: ["administrador", "residente", "comite"] },
      ],
    },
    {
      title: "Inventario",
      url: "/inventario",
      icon: IconBuildingSkyscraper,
      roles: ["administrador", "mantencion"],
      items: [
        { title: "Estructura Física", url: "/inventario/estructura", roles: ["administrador"] },
        { title: "Tipos de Unidad", url: "/inventario/tipos", roles: ["administrador"] },
        { title: "Recursos y EPP", url: "/inventario/recursos", roles: ["administrador", "mantencion"] },
        { title: "Mantenimiento", url: "/inventario/proyectos", roles: ["administrador", "mantencion"] },
      ],
    },
    {
      title: "Personas",
      url: "/personas",
      icon: IconUserHeart,
      roles: ["administrador"],
      items: [
        { title: "Residentes", url: "/personas/residentes" },
        { title: "Personal", url: "/personas/personal" },
      ],
    },
    // El antiguo grupo «Sistema» juntaba las 19 opciones del administrador en un solo
    // bloque interminable. Se parte en cinco grupos por foco —arranque, gestión del día,
    // control, configuración y mantenciones— sin cambiar ninguna ruta ni ningún rol de
    // sus items: cada grupo declara la unión de los roles de lo que contiene, y el item
    // sigue llevando los suyos cuando es más angosto (p. ej. métricas y auditoría).
    {
      // Primer día: qué le falta a la comunidad para operar. Se consulta al empezar y
      // después casi nunca, así que no comparte bloque con la operación corriente.
      title: "Arranque",
      url: "/admin/arranque",
      icon: IconSettings,
      roles: ["administrador", "comite"],
      items: [
        // F47: el arranque de la comunidad va primero en la lista porque es lo que
        // un administrador nuevo necesita ver antes que nada — qué le falta para operar.
        { title: "Arranque de la comunidad", url: "/admin/arranque", roles: ["administrador", "comite"] },
        { title: "Carga inicial", url: "/admin/carga-inicial", roles: ["administrador"] },
      ],
    },
    {
      // La administración del día a día: presupuesto, reparto, convenios, conciliación y
      // la vigencia del Registro. Todo cuelga de /admin/gestion salvo la vigencia.
      title: "Gestión",
      url: "/admin/gestion",
      icon: IconSettings,
      roles: ["administrador", "comite"],
      items: [
        { title: "Gestión Administrativa", url: "/admin/gestion", roles: ["administrador"] },
        {
          title: "Presupuesto por Partidas",
          url: "/admin/gestion/presupuestos",
          roles: ["administrador", "comite"],
        },
        {
          title: "Reparto por Sector",
          url: "/admin/gestion/repartos-sector",
          roles: ["administrador", "comite"],
        },
        {
          title: "Convenios de Pago",
          url: "/admin/gestion/convenios",
          roles: ["administrador", "comite"],
        },
        {
          title: "Conciliación Bancaria",
          url: "/admin/gestion/conciliacion",
          roles: ["administrador", "comite"],
        },
        // Vigencia del Registro de Copropietarios (Ley 21.442 art. 9): la ley
        // obliga a la administración a requerir la actualización cada año y el
        // Comité debe ver el estado. La entrada refleja la matriz (`ad` + `editar`),
        // no la amplía: el portón real está en la página y en las cuatro rutas.
        {
          title: "Vigencia del Registro",
          url: "/admin/gestion/vigencia-registro",
          roles: ["administrador", "comite"],
        },
      ],
    },
    {
      // Lectura y control: reportería, métricas y auditoría son consultas, no operación.
      // Logs y métricas son pantallas distintas (/admin/logs y /admin/metricas), así que
      // las dos entradas se conservan.
      title: "Control",
      url: "/admin/reporteria",
      icon: IconSettings,
      roles: ["administrador", "comite"],
      items: [
        { title: "Reportería y Dashboards", url: "/admin/reporteria", roles: ["administrador", "comite"] },
        { title: "Auditoría y Métricas", url: "/admin/metricas", roles: ["administrador"] },
        { title: "Logs de Auditoría", url: "/admin/logs", roles: ["administrador"] },
      ],
    },
    {
      // Configuración de la comunidad y sus accesos. El grupo incluye al comité porque
      // «Credencial de correo» lo declara (`cf` ver, F33); el resto de los items es del
      // administrador y se gatea con sus propios roles.
      title: "Configuración",
      url: "/admin/configuracion",
      icon: IconSettings,
      roles: ["administrador", "comite"],
      items: [
        { title: "Configuración", url: "/admin/configuracion", roles: ["administrador"] },
        {
          title: "Credencial de correo",
          url: "/admin/configuracion/correo",
          roles: ["administrador", "comite"],
        },
        { title: "Maestros Administrativos", url: "/admin/maestros", roles: ["administrador"] },
        { title: "Permisos", url: "/admin/permisos", roles: ["administrador"] },
        // Cuentas y acceso (F42): acá nace el acceso al sistema —alta con persona
        // del padrón, rol de acceso y estado de la invitación—, así que la entrada
        // va en Configuración, junto a Permisos. Refleja la matriz (`admin:usuarios`
        // ver, sólo el wildcard del administrador); el page.tsx y las tres rutas
        // vuelven a exigir la clave en el servidor.
        { title: "Cuentas y acceso", url: "/admin/usuarios", roles: ["administrador"] },
      ],
    },
    {
      // El otro mitad del módulo de reservas (catálogo de amenities y cola de autorización)
      // más el calendario preventivo. Es del administrador: el residente reserva desde
      // Operaciones y acá no entra.
      title: "Mantención y reservas",
      url: "/admin/mantenciones",
      icon: IconSettings,
      roles: ["administrador"],
      items: [
        // El calendario preventivo vivía dentro de /operaciones/proveedores; el owner
        // lo separó a un panel propio, así que la entrada va en Mantención y reservas
        // (grupo del administrador) y no en Operaciones. El page.tsx del panel además
        // exige rol administrador en el servidor.
        { title: "Mantenciones Preventivas", url: "/admin/mantenciones", roles: ["administrador"] },
        // Los elementos reservables se creaban dentro de la pestaña "Elementos" de
        // /operaciones/reservas; el owner pidió esa misma opción en el menú del
        // administrador. Acá se administra el catálogo de amenities (crear, editar,
        // habilitar/deshabilitar) y las reservas de los residentes siguen en
        // Operaciones. El page.tsx del panel además exige rol administrador en el servidor.
        { title: "Elementos", url: "/admin/elementos", roles: ["administrador"] },
        // Alerta de reservas: la cola de autorización del administrador. Va junto a
        // Elementos porque es la otra mitad del mismo módulo (el dueño del pedido: la
        // lista de reservas de Operaciones no dice qué autorizar). El page.tsx del panel
        // exige rol administrador en el servidor y la API de la cola exige `editar` en RA.
        { title: "Alerta de reservas", url: "/admin/reservas", roles: ["administrador"] },
      ],
    },
  ],
}

export function AppSidebar({ roles = [], ...props }: React.ComponentProps<typeof Sidebar> & { roles?: string[] }) {
  const pathname = usePathname()
  // Marca desde la proyección /api/comunidad-actual (cualquier rol la consulta):
  // mientras carga o si falla, cae al fallback "Compass" + ícono sin romper la navegación.
  const { nombre: nombreComunidad, logoUrl } = useComunidadActual()
  const hasBrand = Boolean(logoUrl)

  // Roles reales de la sesión (unión de membresías vía Auth.js jwt/session callbacks, lib/auth.ts).
  // Filtrado por intersección: grupo/item visible si algún rol del usuario está en roles declarados.
  // Items sin `roles` heredan visibilidad del grupo.
  //
  // Se normaliza antes de comparar: lo que llega en la sesión es el valor CRUDO de
  // `membresia.rol`, y `puede()` acepta alias (`admin`, `directiva`, `personal`…). Comparar
  // crudo contra el rol canónico dejaba la barra VACÍA en una cuenta que el resto del
  // sistema autoriza —el dashboard se pintaba igual porque resuelve el perfil con
  // `puede()`— y no había forma de volver al menú. Un solo lugar, la misma regla.
  const userRoles = roles
  const rolesDeLaCuenta = React.useMemo(() => {
    const normalizados = new Set<string>()
    for (const rol of userRoles) {
      const canonico = normalizaRol(rol)
      if (canonico) normalizados.add(canonico)
    }
    return normalizados
  }, [userRoles])
  const alcanzaElRol = (declarado: string) =>
    rolesDeLaCuenta.has(normalizaRol(declarado) ?? declarado)
  const gruposVisibles = data.navMain.filter((group) => group.roles.some(alcanzaElRol))

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div className="flex aspect-square size-8 items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground">
                  {hasBrand ? (
                    <Image
                      src={logoUrl!}
                      alt={nombreComunidad}
                      width={32}
                      height={32}
                      unoptimized
                      className="size-full object-contain"
                    />
                  ) : (
                    <IconCommand className="size-4" />
                  )}
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    {nombreComunidad || "Compass"}
                  </span>
                  <span className="truncate text-xs">Administración</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {gruposVisibles.length === 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Sin menú</SidebarGroupLabel>
            <div className="flex flex-col gap-1.5 px-2 py-2 text-xs leading-relaxed text-muted-foreground">
              <p>
                Tu cuenta no tiene un rol que abra el menú. Rol recibido:{" "}
                <strong className="text-foreground">
                  {userRoles.length > 0 ? userRoles.join(", ") : "ninguno"}
                </strong>
                .
              </p>
              <a href="/admin/mis-datos" className="underline underline-offset-2 hover:text-foreground">
                Ver mi cuenta y mis roles
              </a>
            </div>
          </SidebarGroup>
        )}
        {gruposVisibles
          .map((group) => {
            // El grupo se abre solo si la ruta actual es suya O la de alguno de sus
            // items: reagrupar cambia la `url` del grupo y, si sólo se mirara esa,
            // la entrada de la pantalla en la que estás quedaría plegada (pasó al
            // partir «Sistema»: /admin/usuarios ya no abre «Configuración»).
            const isGroupActive =
              pathname.startsWith(group.url) ||
              group.items.some(
                (item: { url: string }) =>
                  pathname === item.url || pathname.startsWith(`${item.url}/`)
              )
            return (
              <SidebarGroup key={group.title}>
                <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
                <SidebarMenu>
                  {/* Abierto por defecto: con los grupos plegados hay que abrir
                      seis acordeones a mano para ver qué hay, y el nombre del grupo
                      no navega (sólo despliega). La barra scrollea; el grupo de la
                      ruta activa queda marcado por `isActive`, no por estar abierto. */}
                  <Collapsible asChild defaultOpen className="group/collapsible">
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton tooltip={group.title} isActive={isGroupActive}>
                          {group.icon && <group.icon />}
                          <span>{group.title}</span>
                          <IconChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {group.items
                            ?.filter((subItem: { roles?: string[] }) => !subItem.roles || subItem.roles.some(alcanzaElRol))
                            .map((subItem) => {
                            const isPendiente = RUTAS_PENDIENTES.has(subItem.url)
                            return (
                              <SidebarMenuSubItem key={subItem.title}>
                                {isPendiente ? (
                                  <SidebarMenuSubButton
                                    aria-disabled
                                    isActive={false}
                                    title="Próximamente — ruta aún no implementada"
                                    className="cursor-not-allowed opacity-60 border border-dashed border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 dark:border-amber-500/20"
                                  >
                                    <span className="flex w-full items-center gap-2">
                                      <span className="truncate">{subItem.title}</span>
                                      <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-100 px-1.5 py-0 text-[10px] font-medium leading-none text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-500/30">
                                        <IconClock className="size-3" />
                                        Próximamente
                                      </span>
                                    </span>
                                  </SidebarMenuSubButton>
                                ) : (
                                  <SidebarMenuSubButton asChild isActive={pathname === subItem.url}>
                                    <a href={subItem.url}>
                                      <span>{subItem.title}</span>
                                    </a>
                                  </SidebarMenuSubButton>
                                )}
                              </SidebarMenuSubItem>
                            )
                          })}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                </SidebarMenu>
              </SidebarGroup>
            )
          })}
      </SidebarContent>
      <SidebarFooter>
        <div className="p-4 text-xs text-muted-foreground text-center">
          v1.1.0 - Modular Architecture
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
