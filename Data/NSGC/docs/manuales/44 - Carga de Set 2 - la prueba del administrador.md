# 44 — Carga de Set 2: la prueba del administrador

Esta es la guía para hacer, **como lo haría un administrador de comunidad**, la carga del escenario
de pruebas de Set 2: qué se sube, dónde, qué entra en bloque y qué se completa a mano.

El escenario ya está armado en nueve archivos preparados. No hay que llenar planillas: se suben tal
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

## 1. Carga masiva: las nueve planillas

Los archivos de esta prueba están en `k0mp4ss_fe/apps/web/data/set2-carga/` (versionados); el
`00-LEEME.md` de esa carpeta es el índice con el nombre, las filas y la dependencia de cada uno. Para
un cliente real, la plantilla vacía de cada bloque se descarga desde la misma tarjeta de
`/admin/carga-inicial`.

**Se suben en este orden**, porque cada bloque necesita el anterior. Los números de la columna
«Filas» son los que debe decir la vista previa.

| # | Bloque | Archivo | Filas | Depende de |
|---|---|---|---|---|
| 1 | Estructura | `01-estructura.csv` | 157 | tipos y estados de ocupación (ya trae medidores) |
| 2 | Personas | `02-personas.csv` | 114 | — |
| 3 | Personal | `03-personal.csv` | 5 | personas (el RUT ya tiene que existir) |
| 4 | Vínculos | `04-vinculos.csv` | 198 | estructura y personas |
| 5 | Egresos | `05-egresos.csv` | 57 | fondos |
| 6 | Ingresos | `06-ingresos.csv` | 25 | fondos |
| 7 | Saldos de apertura | `07-saldos.csv` | 28 | estructura y fondo de gasto común |
| 8 | Pagos históricos | `08-pagos-historicos.csv` | 16 | saldos (crean el cobro de octubre) |
| 9 | Medidores (**opcional**) | `09-medidores.csv` | 84 | estructura (sólo si el 01 no los trajo) |

**Cómo se sube cada una**: `/admin/carga-inicial` → tarjeta del bloque → **arrastra el CSV** a la
zona o búscalo con el selector → «Ver vista previa» → revisar que «Con error» sea **0** →
«Importar». Cada tarjeta muestra **«En la base: N»**: al volver a la pantalla, ese número te dice
qué bloque ya está cargado (no hace falta recordar la sesión anterior).

**La plantilla no es el escenario**: el botón «Descargar plantilla de ejemplo» baja 3 filas de
ejemplo para ver el formato. Los datos completos de esta prueba son los archivos preparados de
`data/set2-carga/` (`01-estructura.csv` tiene **157 filas**: 80 deptos en 5 edificios × 4 pisos × 4,
4 locales y 73 estacionamientos; no 3). Si una fila da error, se corrige el archivo y se
vuelve a subir completo: la carga es idempotente y no duplica.

**El `01` del escenario ya trae los medidores** en las seis columnas opcionales (`agua_cliente`,
`agua_medidor`, `luz_cliente`, `luz_medidor`, `gas_cliente`, `gas_medidor`). Por eso el `09` es
**opcional**: aparece al final, en **«Bloques opcionales»**, con el badge **«Opcional»**; si el `01`
ya los cargó, la tarjeta dice **«Cubierto: 84 unidades con servicios»** y no hace falta subirla. Si
la subís igual, es idempotente y sólo actualiza los pares que trae; no crea unidades ni duplica.

**El nombre del archivo es el paso de la carga.** Se suben en el orden `01` → `08`; el `09` es el
único opcional y va al final. El **03-personal** necesita el `02-personas` (la ficha se cuelga de una
persona del padrón) y el **07-saldos** va antes del **08-pagos** (los pagos se anexan al cobro que
crea el saldo).
- Los **pagos históricos** van **después de los saldos de apertura**: no crean cobros. En una base
  limpia el cobro al que se anexan es el que crea el saldo de apertura (octubre de 2026), así que
  van fechados en octubre. Si se suben antes, fallan con «no existe el cobro del período».

---

## 2. Carga a mano: lo que no tiene plantilla

Todo lo de esta sección se completa pantalla por pantalla. La pantalla **es** el formulario; no hay
CSV ni plantilla.

### 2.1 Ficha laboral: ya viene en la planilla

No se completa a mano: la carga `03-personal.csv` (después de `02-personas`) deja las cinco fichas
con cargo, fecha de ingreso, AFP, previsión, jornada y sueldo. El bloque **no crea personas**: usa
el RUT que ya está en el padrón y le suma el rol «personal» sin borrarle los roles que tenía.

| RUT | Nombre | Cargo | Jornada | Sueldo base | Movilización | Colación | Bono |
|---|---|---|---|---|---|---|---|
| 15.400.008-9 | Javiera Sánchez | Administrador de la comunidad (además propietaria) | 45 h | 1.250.000 | 55.000 | 65.000 | 40.000 |
| 15.400.110-7 | Fernanda Valenzuela | Nochero de domingo | **8 h** | 320.000 | 20.000 | 25.000 | 0 |
| 15.400.111-5 | Pablo Tapia | Conserje turno mañana | 45 h | 780.000 | 55.000 | 65.000 | 40.000 |
| 15.400.112-3 | Josefa Vásquez | Conserje turno tarde | 45 h | 780.000 | 55.000 | 65.000 | 40.000 |
| 15.400.113-1 | Antonia Morales | Conserje turno noche | 45 h | 820.000 | 55.000 | 65.000 | 40.000 |

El administrador es **una sola persona**: el mismo RUT que ya es dueño y residente de una unidad,
con el rol «personal» sumado y su vínculo de propiedad intacto. No hay dos fichas ni dos personas.

El nochero es un **contrato mensual de 8 horas semanales**: cubre las noches de domingo y se le paga
su salario completo. La parcialidad se declara en la jornada (8 h), no recortando los días del mes.

Si querés corregir una ficha, se edita en **Personas → Personal** (`/personas/personal`); reimportar
el CSV no duplica ni pisa la ficha médica, las horas extras ni las evaluaciones que ya tuviera.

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
- Si al final corrés `npm run set2:complementos` (el atajo del escenario), las cuentas TEST quedan
  enlazadas a una ficha (`admin@test.cl` → administrador, `conserjeria@test.cl` → conserje de
  mañana, `residente@test.cl` y `arrendatario@test.cl` → arrendatarios, `comite@test.cl` →
  presidente). Si hacés **toda la carga a mano**, esas cuentas no traen ficha: creá la cuenta de la
  persona que administra (Javiera Sánchez, RUT 15.400.008-9) con rol «administrador» y usá esa
  cuenta para firmar; las demás cuentas son opcionales.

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

## 3. Cerrar la carga y empezar de cero

- **Cerrar**: con estructura, personas y vínculos cargados, la tarjeta «Terminar la carga inicial»
  habilita **«Cerrar carga inicial»**. Desde ahí los importadores quedan bloqueados y la pantalla
  pasa a modo lectura; se revierte con **«Reabrir carga»**.
- **Limpiar**: **«Limpiar datos»** (escribiendo `LIMPIAR`) borra las nueve planillas y los
  complementos y deja la comunidad lista para una carga nueva. Conserva comunidad, usuarios,
  catálogos, fondos y configuración; si hay datos operativos, la rechaza con el detalle.
- Después de limpiar, las cuentas TEST quedan sin ficha: `npm run set2:complementos` las vuelve a
  enlazar (o se crean de nuevo desde Cuentas y acceso).

## 4. La sesión, en orden

- [ ] Entrar con `admin@test.cl` y confirmar que la comunidad activa es `comunidad-a`.
- [ ] Abrir `/admin/arranque`: debe mostrar hechos catálogo, tipos, estados, configuración, fondos y
      usuarios; pendientes estructura, personas y vínculos.
- [ ] Subir `01-estructura.csv` (157, con medidores) y verificar el conteo en
      `/inventario/estructura` y una unidad con sus medidores.
- [ ] Subir `02-personas.csv` (114) y verificar en `/personas/residentes`.
- [ ] Subir `03-personal.csv` (5) y verificar en `/personas/personal` que las cinco fichas
      tengan cargo y sueldo (el administrador conserva además su unidad como propietario).
- [ ] Subir `04-vinculos.csv` (198) y verificar una unidad con su propietario.
- [ ] Subir `05-egresos.csv` (57) y `06-ingresos.csv` (25).
- [ ] Subir `07-saldos.csv` (28).
- [ ] Subir `08-pagos-historicos.csv` (16).
- [ ] (Opcional) Subir `09-medidores.csv` (84) sólo si querés actualizar los medidores; no duplica.
- [ ] Cargar los parámetros legales (2.2) y generar las 5 nóminas de 2026-11 (2.3).
- [ ] Registrar el período de directiva con los tres cargos (2.4).
- [ ] Revisar en `/admin/arranque` que el paso «Configuración de la comunidad» diga
      «firmante designado». Si no, crear la cuenta de la persona que administra (2.5).
- [ ] (Opcional) Crear una cuenta e invitación para un residente (2.5).
- [ ] Volver a `/admin/arranque`: estructura, personas, vínculos y usuarios en «hecho»; acuerdo,
      presupuesto y emisión siguen pendientes, y eso es lo esperado en esta prueba.

---

## 5. Cómo saber que quedó

| Qué | Dónde se mira | Debe decir |
|---|---|---|
| Unidades | `/inventario/estructura` | **157** (80 deptos, 4 locales, 73 estacionamientos) |
| Medidores | `/inventario/estructura` (ficha de una unidad) | **84** unidades con servicios (80 deptos con agua+luz y 4 locales con agua) |
| Personas | `/personas/residentes` + `/personas/personal` | **114** (73 dueños, 33 arrendatarios, 4 ocupantes, 4 de servicio nuevos; el administrador es uno de los dueños) |
| Vínculos vigentes | `/comunidad/personas` | **198** |
| Egresos / ingresos | `/finanzas/gastos-comunes` | **57** / **25** |
| Cobros de apertura | `/finanzas/gastos-comunes` → Morosidad | **28** cobros (16 con pago aplicado) |
| Nóminas en borrador | `/finanzas/remuneraciones` | **5** (una por trabajador del período 2026-11) |
| Directiva | `/comunidad/directiva` | **3** cargos en el período vigente |
| Fichas laborales | `/personas/personal` | **5**, cargadas por `03-personal`; ninguna «Sin ficha laboral» |
| Firmante | `/admin/arranque` → Configuración | «Configuración creada · firmante designado» |

Si una de estas cifras no coincide, el error está en el bloque que la produce: se corrige el archivo
y se vuelve a subir completo, o se corrige la fila en pantalla. No se sigue con el bloque siguiente
hasta que la cifra cierre.

---

## 6. Lo que esta prueba **no** hace

- No emite gasto común: para eso falta la versión del reglamento y su documento legal (2.6).
- No crea presupuesto ni acuerdo del comité.
- No carga amenities, proveedores, mantenciones, multas ni convenios.
- No reemplaza la pauta de migración: la fecha de corte, la ventana de congelamiento y el orden
  general están en `/admin/arranque/pauta` y en el manual 43.

*Última actualización: 07 de Diciembre 2026 — incluye la ficha laboral en bloque (`03-personal`), los medidores (`09-medidores` opcional) y el administrador propietario.*
