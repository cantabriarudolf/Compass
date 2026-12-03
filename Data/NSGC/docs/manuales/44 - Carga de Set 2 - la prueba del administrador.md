# 44 — Carga de Set 2: la prueba del administrador

Esta es la guía para hacer, **como lo haría un administrador de comunidad**, la carga del escenario
de pruebas de Set 2: qué se sube, dónde, qué entra en bloque y qué se completa a mano.

El escenario ya está armado en siete archivos preparados. No hay que llenar planillas: se suben tal
cual. Lo que no tiene carga masiva se completa en pantalla, y está listado acá con la ruta y los
valores que corresponden a este escenario.

> **Regla de la prueba**: todo lo que se hace acá se hace **con la sesión del administrador**, en la
> aplicación. Los scripts de `data/` no forman parte de la prueba: sirven para regenerar los archivos.

---

## 0. Lo que ya está cargado en Set 2 (no lo repitas)

Set 2 se prepara con `wipe` + `seed`. Ese seed deja los defaults del sistema, así que en esta prueba
**no** hay que crear:

| Dato | Dónde está | Cuántos |
|---|---|---|
| Catálogo del país (AFP, salud, bancos, feriados…) | `/admin/maestros` | asegurado |
| Tipos de unidad | `/inventario/tipos` | 5 |
| Estados de ocupación | `/admin/maestros` | 5 |
| Fondos (gasto común, reserva, amenities) | `/finanzas/gastos-comunes` | 3 |
| Configuración de la comunidad | `/admin/configuracion` | 1 |
| Cuentas TEST (`admin@test.cl`, `conserjeria@test.cl`, `residente@test.cl`, `comite@test.cl`) | `/admin/usuarios` | 6 usuarios |

En un cliente real, esos datos son los pasos 1, 2 y 9 de la pauta
(`/admin/arranque/pauta`) y se cargan uno por uno: sólo el catálogo del país es un botón.

---

## 1. Carga masiva: las siete planillas

Los archivos de esta prueba están en `k0mp4ss_fe/apps/web/data/set2-carga/` (versionados). Para un
cliente real, la plantilla vacía de cada bloque se descarga desde la misma tarjeta de
`/admin/carga-inicial`.

**Se suben en este orden**, porque cada bloque necesita el anterior. Los números de la columna
«Filas» son los que debe decir la vista previa.

| # | Bloque | Archivo | Filas | Depende de |
|---|---|---|---|---|
| 1 | Estructura | `01-estructura.csv` | 157 | tipos y estados de ocupación |
| 2 | Personas | `02-personas.csv` | 115 | — |
| 3 | Vínculos | `03-vinculos.csv` | 198 | estructura y personas |
| 4 | Egresos | `04-egresos.csv` | 57 | fondos |
| 5 | Ingresos | `05-ingresos.csv` | 25 | fondos |
| 6 | Saldos de apertura | `06-saldos.csv` | 28 | estructura y fondo de gasto común |
| 7 | Pagos históricos | `07-pagos-historicos.csv` | 16 | saldos (crean el cobro de octubre) |

**Cómo se sube cada una**: `/admin/carga-inicial` → tarjeta del bloque → «Ver vista previa» →
revisar que «Con error» sea **0** → «Importar». Si una fila da error, se corrige el archivo y se
vuelve a subir completo: la carga es idempotente y no duplica.

**Ojo con el orden de las dos últimas**: los pagos históricos no crean cobros. En una base limpia el
cobro al que se anexan es el que crea el **saldo de apertura** (octubre de 2026), así que van
después de los saldos y fechados en octubre. Si se suben antes, fallan con «no existe el cobro del
período».

---

## 2. Carga a mano: lo que no tiene plantilla

Todo lo de esta sección se completa pantalla por pantalla. La pantalla **es** el formulario; no hay
CSV ni plantilla.

### 2.1 Ficha laboral del personal (5 fichas)

Dónde: **Personas → Personal** (`/personas/personal`). Cada persona ya existe (viene en la planilla
de personas con rol «personal»), pero la ficha laboral está vacía: se abre con «Crear ficha».

| RUT | Nombre | Cargo | Jornada semanal | Días trabajados | Sueldo base | Movilización | Colación | Bono |
|---|---|---|---|---|---|---|---|---|
| 15.400.110-7 | Fernanda Valenzuela | Administrador de la comunidad | 45 h | 30 | 1.250.000 | 55.000 | 65.000 | 40.000 |
| 15.400.111-5 | Pablo Tapia | Nochero de domingo | **8 h** | 30 | 320.000 | 20.000 | 25.000 | 0 |
| 15.400.112-3 | Josefa Vásquez | Conserje turno mañana | 45 h | 30 | 780.000 | 55.000 | 65.000 | 40.000 |
| 15.400.113-1 | Antonia Morales | Conserje turno tarde | 45 h | 30 | 780.000 | 55.000 | 65.000 | 40.000 |
| 15.400.114-K | Emilia Silva | Conserje turno noche | 45 h | 30 | 820.000 | 55.000 | 65.000 | 40.000 |

El nochero es un **contrato mensual de 8 horas semanales**: cubre las noches de domingo y se le paga
su salario completo. La parcialidad se declara en la jornada (8 h), no recortando los días del mes.

Además de esos campos, cada ficha pide AFP, previsión de salud y fecha de ingreso (2023-03-01 para
las cinco). AFP y previsión salen del catálogo del país.

### 2.2 Parámetros legales de remuneraciones (una vez)

Dónde: **Finanzas → Remuneraciones** (`/finanzas/remuneraciones`) → pestaña **Parámetros Legales**.
Sin esto la pantalla no deja generar ninguna nómina.

| Parámetro | Valor de prueba |
|---|---|
| UF mensual | 39.000 |
| Ingreso mínimo mensual | 529.000 |
| Tope de gratificación legal | 2.512.750 |
| Tasa SIS | 1,49 |

> Son **valores de prueba** para que el cálculo corra. En una comunidad real se cargan los valores
> legales vigentes del mes; no se copian de acá.

### 2.3 Nóminas (5, un período)

Dónde: la misma pantalla → pestaña **Liquidaciones** → «Generar liquidación». Se repite una vez por
trabajador:

1. Elegir el trabajador.
2. Período **2026-11** y días trabajados **30**.
3. Completar movilización, colación y bono con los valores de la tabla 2.1.
4. «Generar liquidación (borrador)».

Quedan las cinco en **borrador**: es la nómina por pagar del período. No hace falta confirmarlas
para la prueba; confirmar una genera el egreso y eso ya es operación, no carga.

### 2.4 Directiva: un período y tres cargos

Dónde: **Comunidad → Directiva** (`/comunidad/directiva`) → «Registrar período». Se eligen tres
personas del padrón y su cargo:

| Cargo | Persona | RUT | Capacidad |
|---|---|---|---|
| Presidente | Tomás Valenzuela | 15.400.000-3 | propietario |
| Tesorero | Constanza Silva | 15.400.001-1 | propietario |
| Secretario | Álvaro Rojas | 15.400.073-9 | apoderado (es arrendatario) |

Fecha de asunción: 2025-03-01. El período vigente es uno solo.

### 2.5 Cuentas de acceso y firmante

Dónde: **Configuración → Cuentas y acceso** (`/admin/usuarios`) → «Crear cuenta e invitación».
Se elige una persona del padrón, un rol de acceso y se emite la invitación. Es **una por persona**:
no hay invitación en bloque.

Dos cosas que conviene saber:

- **La cuenta inicial del arranque no tiene ficha de persona.** Los papeles (aviso de cobro,
  certificados, requerimientos) se firman con la persona del padrón ligada a la cuenta
  administradora; sin esa ligazón responden 409. Por eso, en un cliente real, además de la cuenta
  inicial se crea una cuenta **para la persona que administra** con rol «administrador». El
  firmante se deriva solo: no se escribe a mano en la configuración.
- En **esta prueba**, las cuentas TEST ya vienen enlazadas a una ficha del escenario (`admin@test.cl`
  → administrador de la comunidad, `conserjeria@test.cl` → conserje de mañana, `residente@test.cl`
  y `arrendatario@test.cl` → arrendatarios, `comite@test.cl` → presidente). Para entrar como
  residente alcanza con esas credenciales. Crear una cuenta nueva sirve para probar el camino real
  de la invitación, no para que la prueba funcione.

### 2.6 Reglamento y emisión (sólo si se prueba finanzas de punta a punta)

No es parte de la carga de este escenario, pero es lo que falta para emitir gasto común:

1. **Archivo** (`/comunidad/archivo`): subir el reglamento como documento **legal**.
2. **Configuración** (`/admin/configuracion`) → «Reglamento de gasto común»: declarar la versión
   vigente desde 2026-11, con ese documento como respaldo.
3. **Gastos Comunes** (`/finanzas/gastos-comunes`) → «Emisión GC»: emitir **2026-11** (el período
   siguiente al corte de los saldos, que es 2026-10).
4. Multas, proveedores, amenities y presupuesto también son a mano, cada uno en su pantalla
   (`/finanzas/multas`, `/operaciones/proveedores`, `/admin/elementos`, `/admin/gestion/presupuestos`).

---

## 3. La sesión, en orden

- [ ] Entrar con `admin@test.cl` y confirmar que la comunidad activa es `comunidad-a`.
- [ ] Abrir `/admin/arranque`: debe mostrar hechos catálogo, tipos, estados, configuración, fondos y
      usuarios; pendientes estructura, personas y vínculos.
- [ ] Subir `01-estructura.csv` (157) y verificar el conteo en `/inventario/estructura`.
- [ ] Subir `02-personas.csv` (115) y verificar en `/personas/residentes`.
- [ ] Subir `03-vinculos.csv` (198) y verificar una unidad con su propietario.
- [ ] Subir `04-egresos.csv` (57) y `05-ingresos.csv` (25).
- [ ] Subir `06-saldos.csv` (28).
- [ ] Subir `07-pagos-historicos.csv` (16).
- [ ] Crear las 5 fichas laborales (2.1).
- [ ] Cargar los parámetros legales (2.2) y generar las 5 nóminas de 2026-11 (2.3).
- [ ] Registrar el período de directiva con los tres cargos (2.4).
- [ ] Revisar en `/admin/arranque` que el paso «Configuración de la comunidad» diga
      «firmante designado». Si no, crear la cuenta de la persona que administra (2.5).
- [ ] (Opcional) Crear una cuenta e invitación para un residente (2.5).
- [ ] Volver a `/admin/arranque`: estructura, personas, vínculos y usuarios en «hecho»; acuerdo,
      presupuesto y emisión siguen pendientes, y eso es lo esperado en esta prueba.

---

## 4. Cómo saber que quedó

| Qué | Dónde se mira | Debe decir |
|---|---|---|
| Unidades | `/inventario/estructura` | **157** (80 deptos, 4 locales, 73 estacionamientos) |
| Personas | `/personas/residentes` + `/personas/personal` | **115** (73 dueños, 33 arrendatarios, 4 ocupantes, 5 de servicio) |
| Vínculos vigentes | `/comunidad/personas` | **198** |
| Egresos / ingresos | `/finanzas/gastos-comunes` | **57** / **25** |
| Cobros de apertura | `/finanzas/gastos-comunes` → Morosidad | **28** cobros (16 con pago aplicado) |
| Nóminas en borrador | `/finanzas/remuneraciones` | **5** (una por trabajador del período 2026-11) |
| Directiva | `/comunidad/directiva` | **3** cargos en el período vigente |
| Fichas laborales | `/personas/personal` | **5**, ninguna «Sin ficha laboral» |
| Firmante | `/admin/arranque` → Configuración | «Configuración creada · firmante designado» |

Si una de estas cifras no coincide, el error está en el bloque que la produce: se corrige el archivo
y se vuelve a subir completo, o se corrige la fila en pantalla. No se sigue con el bloque siguiente
hasta que la cifra cierre.

---

## 5. Lo que esta prueba **no** hace

- No emite gasto común: para eso falta la versión del reglamento y su documento legal (2.6).
- No crea presupuesto ni acuerdo del comité.
- No carga amenities, proveedores, mantenciones, multas ni convenios.
- No reemplaza la pauta de migración: la fecha de corte, la ventana de congelamiento y el orden
  general están en `/admin/arranque/pauta` y en el manual 43.

*Última actualización: 03 de Diciembre 2026.*
