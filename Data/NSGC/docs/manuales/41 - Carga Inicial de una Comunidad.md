# 📥 41 - Carga Inicial de una Comunidad

Partir una comunidad nueva no debería significar picar unidad por unidad ni persona por persona.
Este módulo te deja bajar **planillas de Excel**, llenarlas con los datos reales de la comunidad y
subirlas al sistema para que la carga sea una vez y sin duplicados.

## 🚦 El orden importa: estructura → personas → vínculos → finanzas

Hay **nueve bloques** y se cargan en este orden, porque cada uno necesita el anterior:

1. **Estructura**: los sectores (macro y micro) y las unidades con su Rol SII, metraje, prorrateo,
   tipo y estado de ocupación.
2. **Medidores**: agua, luz y gas de cada unidad que ya existe (por Rol SII). Cada servicio va con
   su cliente y su medidor; el bloque no crea unidades y no borra los medidores que no trae.
3. **Personas**: el padrón de gente (propietarios, residentes, personal, directiva, contratistas),
   una fila por persona con su RUT.
4. **Personal**: la ficha laboral del personal de servicio, por RUT. Necesita que la persona ya
   esté en el padrón (no crea personas), le suma el rol «personal» y resuelve AFP y previsión
   contra el catálogo del país. No genera nóminas.
5. **Vínculos**: quién vive o trabaja en cada unidad. El vínculo necesita **la unidad ya cargada**
   (la busca por Rol SII) y **la persona ya cargada** (la busca por RUT). Si lo subís antes, el
   sistema rechaza fila por fila con el motivo — no hay vuelta que darle.
6. **Egresos**: los gastos históricos de la comunidad, un documento por fila.
7. **Ingresos**: los ingresos históricos a los fondos, con el mismo formato que los egresos.
8. **Pagos históricos**: lo que cada unidad ya pagó, comprobante por comprobante. Va después de que
   exista el cobro del período: se anexa a los pagos de ese cobro y **no crea** cobros ni asientos.
9. **Saldos de apertura**: la deuda anterior de cada unidad al día de corte. Va **al final**: crea
   un cobro por unidad imputado al fondo de gasto común activo y **rechaza la importación entera**
   si ya hay una emisión de gastos comunes del período del corte o de uno anterior — si no, el mes
   se cobraría dos veces.

Los dos bloques del historial financiero van **después de los fondos**: el importador imputa a un
fondo que ya existe **y está activo**, y **nunca lo crea**. Si el nombre del fondo no aparece, esa
fila falla con el motivo y hay que crearlo primero en la pantalla de Finanzas; si está inactivo,
también falla, y hay que activarlo ahí mismo.

> La pantalla anuncia arriba el orden recomendado y sus dependencias: la estructura primero, las
> finanzas después de los fondos.

## 🖥️ Dónde está la pantalla

La pantalla es **`/admin/carga-inicial`** (entrada **«Carga inicial»** en el menú de **Sistema**),
y es **sólo para administrador**. Un residente u otro rol no la ve en su menú y, si intentara
usarla, el servidor le responde **403 Permiso denegado**.

Lo que se ve:

- **Nueve tarjetas iguales**: *Estructura*, *Medidores*, *Personas*, *Personal*, *Vínculos*,
  *Egresos*, *Ingresos*, *Pagos históricos* y *Saldos de apertura*, cada una con su descripción.
- En cada tarjeta:
  1. Un **aviso amarillo** permanente: que un `.xlsx` hay que guardarlo como CSV, y que las filas
     de ejemplo de la plantilla vienen marcadas con «EJEMPLO-» y el importador las rechaza a
     propósito.
  2. Botón **«Descargar plantilla de ejemplo»**. La plantilla trae **3 filas de ejemplo** para
     mostrar el formato; no es el padrón de la comunidad. Los archivos preparados de un escenario
     concreto se suben aparte.
  3. Zona de **archivo CSV**: se puede **arrastrar** el archivo a la tarjeta o buscarlo con el
     selector; después, botón **«Ver vista previa»**.
  4. El **reporte fila por fila** (con badges: Total, Válidas, Con error, Crear, Actualizar,
     Sin cambios).
  5. Botón **«Importar»**, que queda deshabilitado hasta que la vista previa salga sin errores.
- Cada tarjeta muestra **«En la base: N»** con lo que hay cargado en ese bloque. Es una medición
  de la base, no un estado guardado: al cambiar de menú y volver, el número sigue ahí; si el dato se
  borra, baja.
- Los bloques **opcionales** (hoy, Medidores) van al final, en una sección **«Bloques opcionales»**.
  La tarjeta dice **«Opcional»** y, si ya hay datos, **«Cubierto: N»**; si no, avisa que puede venir
  en la planilla de estructura. Si ya está cubierto, **no hace falta subir el archivo**; si se sube
  igual, sólo actualiza los pares que trae.

Cada bloque usa **su propio archivo**: no se puede mezclar todo en una sola planilla.

## 📄 Las plantillas y qué significa cada columna

Las plantillas se bajan con el botón de cada tarjeta y llegan como CSV
(`plantilla-estructura.csv`, `plantilla-personas.csv`, `plantilla-vinculos.csv`), con la primera
fila de **encabezados** y debajo **tres filas de ejemplo** marcadas con `EJEMPLO-`. Los archivos
traen marca UTF-8 para que Excel no te destroce los acentos al abrirlos.

### Bloque Estructura (9 columnas + 6 opcionales de medidores)

Un solo CSV con los encabezados juntos, **una fila por unidad**. Los sectores no van en filas
aparte: se derivan de las columnas `macro_sector` / `micro_sector`, y si no existen en la
comunidad **se crean solos** (si existen, se reusan por nombre y no se tocan).

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `macro_sector` | Sector grande: Torre A, Estacionamientos, Centro Comercial | `Torre A` |
| `micro_sector` | Subsector dentro del macro: Piso 1, Subterráneo -1, Calle | `Piso 1` |
| `rol_sii` | **Rol SII de la unidad**: el identificador oficial que ya tenís en tus papeles. Es la clave: si la unidad ya existe, se actualiza; si no, se crea | `12345-1101` |
| `numero` | Número visible de la unidad | `1101` |
| `etiqueta` | Tipo visible de la unidad | `Depto` |
| `tipo_unidad` | **Tipo de unidad**: tiene que existir **ya creado** en la comunidad (se compara sin mayúsculas ni acentos) | `Depto Tipo A` |
| `metraje` | Metraje en m² | `55.5` |
| `prorrateo` | Coeficiente de prorrateo | `0.0125` |
| `estado_ocupacion` | **Estado de ocupación**: también tiene que existir ya creado (se compara sin mayúsculas ni acentos) | `Vacante` |

La planilla de estructura acepta **seis columnas opcionales** para los medidores: `agua_cliente`,
`agua_medidor`, `luz_cliente`, `luz_medidor`, `gas_cliente`, `gas_medidor`. Si vienen, la unidad se
crea o actualiza con sus servicios; si no vienen (o vienen vacías), los servicios existentes **no se
tocan**. Con esto, una carga nueva puede traer la unidad y sus medidores en la **misma fila**.

**Ojo**: el importador **nunca inventa maestros**. Si el `tipo_unidad` o el `estado_ocupacion` no
existen, esa fila da error y hay que crearlos primero por pantalla (Módulos 01 y 04 — Maestros
Administrativos). Las dos cosas que el CSV no trae: la etiqueta visual de los sectores (los
sectores nuevos quedan con la etiqueta genérica «Sector») y los medidores de servicios de la
unidad (quedan vacíos; se cargan por pantalla).

### Bloque Medidores (7 columnas)

Los **servicios de una unidad que ya existe**: agua, luz y gas. La plantilla es
`plantilla-medidores.csv`. Se sube **después de Estructura**; el archivo del escenario se llama
`09-medidores.csv` por el orden de los archivos preparados, pero la dependencia manda: la unidad
tiene que existir.

> **Es opcional si la planilla de estructura ya trae las columnas de medidores.** Este bloque queda
> para **actualizar** medidores de una comunidad que ya tiene la estructura, o para cargarlos cuando
> la estructura vino sin esas columnas. Si lo subís después de Estructura, es idempotente: no
> duplica unidades y sólo cambia los pares que la fila trae.

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `rol_sii` | Rol SII de la unidad (clave) | `8842-1101` |
| `agua_cliente`, `agua_medidor` | Cliente y medidor de agua | `C-AG-88421101` / `M-AG-88421101` |
| `luz_cliente`, `luz_medidor` | Cliente y medidor de luz | `C-LZ-88421101` / `M-LZ-88421101` |
| `gas_cliente`, `gas_medidor` | Cliente y medidor de gas | vacío |

Cada servicio va como **par completo**: si mandas el cliente sin el medidor (o al revés), la fila
falla con el motivo. La fila tiene que traer **al menos un** par. El importador **no crea unidades**
ni sectores, y el merge **conserva** los servicios que la fila no trae: una planilla de sólo agua no
borra la luz ya cargada.

### Bloque Personas (6 columnas)

Sólo **padrón básico**: identidad, contacto y roles del sistema.

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `rut` | RUT de la persona (acepta con o sin puntos) o pasaporte. Es la clave: si la persona ya existe, se actualiza | `12.345.678-5` |
| `nombres` | Nombres | `María` |
| `apellidos` | Apellidos | `Rojas Soto` |
| `email` | Correo electrónico | `maria.rojas@ejemplo.cl` |
| `telefono` | Teléfono (móvil) | `+56 9 6123 4567` |
| `roles` | Roles del sistema **separados por `|`**: `propietario`, `residente`, `personal`, `directiva`, `contratista` | `propietario\|residente` |

El nombre completo se arma solo (`nombres` + espacio + `apellidos`); no hay columna para él.

### Bloque Personal (9 columnas)

La **ficha laboral** del personal de servicio. La plantilla es `plantilla-personal.csv`. Se sube
**después de Personas** (el archivo del escenario se llama `08-personal.csv` por el orden de los
archivos preparados; el número no manda sobre la dependencia).

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `rut` | RUT de una persona **que ya existe en el padrón**. Es la clave | `12.345.678-5` |
| `cargo` | Cargo que ejerce | `Conserje turno mañana` |
| `fecha_ingreso` | Fecha de ingreso, **AAAA-MM-DD** | `2024-03-01` |
| `tipo_contrato` | `indefinido`, `plazo_fijo` u `honorarios` (opcional) | `indefinido` |
| `afp` | AFP **del catálogo del país**, por nombre o id | `AFP Habitat` |
| `prevision_salud` | Previsión **del catálogo del país**, por nombre o id | `FONASA` |
| `jornada_horas` | Jornada semanal en horas (opcional, 1 a 80) | `45` |
| `sueldo_base` | Sueldo base mensual, **mayor que 0** | `780000` |
| `cargas` | Cargas familiares (opcional, entero ≥ 0) | `0` |

El importador **no crea personas ni maestros**: si el RUT no está en el padrón o la AFP no existe,
la fila falla con el motivo. Suma el rol «personal» a los roles que la persona ya tiene (un
administrador que además es propietario conserva `propietario|residente`) y **conserva** la ficha
médica, las horas extras y las evaluaciones que ya tuviera. **No genera nóminas**: las
liquidaciones se generan en Remuneraciones, con sus parámetros legales.

### Bloque Vínculos (5 columnas)

Una fila por tramo vigente: **persona + unidad + rol**.

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `rut_persona` | RUT de la persona, **igual al que quedó cargado en Personas** | `12.345.678-5` |
| `rol_sii_unidad` | Rol SII de la unidad, **igual al que quedó cargado en Estructura** | `12345-1101` |
| `rol` | Rol del vínculo, uno de: `propietario`, `arrendatario`, `copropietario`, `ocupante` | `propietario` |
| `fecha_inicio` | Fecha de inicio del tramo, formato **AAAA-MM-DD** | `2024-03-01` |
| `permite_ver_finanzas` | Si esa persona puede ver finanzas por esa unidad: `true` o `false` | `true` |

Al importar un vínculo, si la persona ya tenía un tramo vigente en esa unidad, **el sistema lo
cierra automáticamente** y deja vigente el nuevo (misma regla que el módulo de Vinculación de
Unidades; las reglas del módulo viven ahí, no en el importador).

### Bloque Egresos (5 columnas)

Los gastos históricos de la comunidad, **una fila por documento**. La plantilla es
`plantilla-egresos.csv`.

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `fecha` | Fecha del egreso, **AAAA-MM-DD**, real y no futura | `2024-05-14` |
| `monto` | Monto en pesos, **mayor que 0**, con punto decimal | `185000.50` |
| `descripcion` | Qué fue ese gasto | `Mantención ascensor` |
| `categoria` | Texto libre de hasta 120 caracteres. Puede ir vacío | `Mantención` |
| `fondo` | **Nombre o id de un fondo que ya existe y está activo**. El importador no crea fondos ni imputa a uno inactivo | `Fondo de Gasto Común` |

Cada egreso importado recibe su **`folio`** de la misma numeración que la pantalla de alta
(`FE-0043`, `FE-0044`…): el tramo se reserva una vez, con el archivo ya limpio, así que un archivo
con tres filas nuevas toma tres folios consecutivos y **no repite** el de un egreso que ya estaba.
Si el fondo que nombrás **existe pero está inactivo**, la fila falla con el motivo («el fondo … está
inactivo; un egreso debe imputarse a un fondo activo») y la importación queda bloqueada hasta
corregirla: darlo de alta como activo es de la pantalla de Finanzas.

### Bloque Ingresos (5 columnas)

Los ingresos históricos a los fondos, con **los mismos cinco encabezados** que Egresos y las
mismas reglas de fecha, monto y fondo. Cambia sólo a qué libro entran y que **no** lleva
`folio`: `IngresoFI` no tiene numeración propia. La plantilla es `plantilla-ingresos.csv`.

El **fondo también tiene que estar activo** acá: es la misma regla que la pantalla de alta de
Ingresos, que rechaza imputar a un fondo inactivo. Si el fondo existe pero está inactivo, la fila
falla con el motivo («el fondo … está inactivo; un ingreso debe imputarse a un fondo activo») y la
planilla entera queda bloqueada hasta corregirla.

### Bloque Pagos históricos (4 columnas)

El **detalle** de lo que cada unidad ya pagó, comprobante por comprobante. La plantilla es
`plantilla-pagos-historicos.csv`.

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `unidad` | Rol SII de una unidad que **ya existe** en la comunidad | `12345-1101` |
| `fecha` | Fecha del pago, **AAAA-MM-DD**, real. Su mes fija el período del cobro al que se imputa | `2024-03-08` |
| `monto` | Lo pagado, **mayor que 0**, con punto decimal | `45000.50` |
| `medio` | Cómo se pagó, texto libre | `Transferencia` |

Cada fila se anexa a los **pagos del cobro de ese período**, el de gasto común cuando la unidad
tiene más de uno. El pago histórico **no crea un cobro ni un asiento**: si la unidad no tiene cobro
en ese período, la fila falla con el motivo y hay que emitir el gasto común primero. En una
comunidad que se carga desde cero también sirve el cobro que crea el **saldo de apertura** del
bloque 7: en ese caso hay que cargar los saldos **antes** de los pagos (el importador prefiere el
cobro de gasto común cuando existen los dos). Es **idempotente** por unidad + fecha + monto + medio
dentro de la comunidad: reimportar el mismo archivo no duplica, cada fila vuelve como «Sin
cambios».

### Bloque Saldos de apertura (3 columnas)

La **deuda anterior** de cada unidad: lo que el vecino debía antes de empezar a usar el sistema.
La plantilla es `plantilla-saldos.csv`.

| Encabezado | Qué es | Ejemplo de valor |
| --- | --- | --- |
| `unidad` | Rol SII o número de una unidad que **ya existe** en la comunidad | `12345-1101` |
| `fecha_corte` | Hasta qué día llega esa deuda, **AAAA-MM-DD**, real y no futura | `2024-12-31` |
| `monto` | Lo que se debía a esa fecha, **mayor que 0** | `240000` |

Cada fila crea un cobro de concepto **«Deuda anterior (saldo de apertura)»** con vencimiento en la
fecha de corte, para que la mora y el estado de cuenta lo vean. Es **idempotente por unidad y
período**: volver a subir el mismo archivo no duplica la deuda.

## 📏 Formatos que importan

- **Fechas**: formato ISO `AAAA-MM-DD` (`2024-03-01`). Si viene con otro formato, la fila da error.
- **`roles` (personas)**: lista separada por `|` — ejemplo `residente|directiva`. Con espaciados o
  mayúsculas el sistema te tira el error y te nombra los roles válidos.
- **`permite_ver_finanzas` (vínculos)**: exactamente `true` o `false`, en minúscula. Nada de
  «sí»/«no»/«Sí»/«VERDADERO».
- **Decimales**: con **punto** (`55.5`). La coma también la acepta el sistema (Excel en español
  exporta con coma), pero el punto es lo recomendable para no llevarse sorpresas.
- **Encabezados**: el sistema los normaliza (sin mayúsculas, acentos ni espacios: «Rol SII» →
  `rol_sii`), así que si Excel te los desordena un poco no pasa nada — pero no cambies los nombres
  ni borres columnas.
- **RUT**: acepta la grafía con o sin puntos; la comparación es tolerante. Lo que **no** perdona es
  un dígito verificador malo (ver errores frecuentes).

## 🔒 La regla de oro: guardar el Excel como CSV

1. Llena la planilla en Excel con calma, con filtros y lo que quieras.
2. Al terminar: **Excel → Archivo → Guardar como → CSV**. Ese es el archivo que se sube; el
   `.xlsx` de trabajo te lo guardai aparte.
3. Las **filas de ejemplo** de la plantilla (las que empiezan con `EJEMPLO-` en una celda) son
   **sólo guía**: muestran cómo se llenan los campos con valores realistas. El importador las
   **rechaza a propósito** y por cada una te dice:
   > «Esta fila es del ejemplo de la plantilla: reemplazala por tus datos o borrala.»

   Reemplázalas por tus datos o bórralas antes de importar. Nada del ejemplo se escribe nunca en
   tu comunidad.

## 🧭 El flujo recomendado

1. **Baja la plantilla** del bloque y llénala.
2. **Guárdala como CSV**.
3. Elige el archivo y aprieta **«Ver vista previa»**. La vista previa **no escribe nada**: es un
   ensayo completo.
4. **Lee los errores por línea**: el reporte muestra la **línea real del archivo** (el encabezado
   cuenta como línea 1), la acción de cada fila (Crear / Actualizar / Sin cambios) y el detalle de
   cada error con su columna. Corrige el CSV y vuelve a la vista previa las veces que necesites.
5. Cuando la vista previa sale **sin errores**, el botón **«Importar»** se habilita. Al apretarlo,
   el sistema pide una **confirmación explícita** que dice cuántas filas se van a crear y cuántas
   actualizar. Las filas con error (si quedara alguna) no se tocan.
6. Importado. El badge **«Importado»** queda visible y el resumen te muestra lo que se escribió.

**¿Y si te equivocaste? No pasa nada: volvé a subir el mismo archivo.** La carga es
**idempotente**, no se puede duplicar:

- Unidad: la clave es el **Rol SII**. Existe → se actualiza; no existe → se crea.
- Persona: la clave es el **RUT**.
- Vínculo: la clave es **persona + unidad + rol**; si ese tramo ya está vigente, la fila reporta
  «Sin cambios».

Esto es justamente para el caso real: el administrador reenvía la planilla corregida y se sube
otra vez sin miedo.

## 🔒 Cerrar y limpiar la carga inicial

Cuando terminaste de cargar los bloques, **cierra la carga** en la misma pantalla:

- El cierre exige **estructura, personas y vínculos** vigentes; sin esos tres no bloquea nada útil.
- Desde ese momento los importadores responden **409** y la pantalla queda en modo lectura. Se
  revierte con **«Reabrir carga»**, sin borrar nada.
- La tarjeta **«En la base: N»** y el arranque (`/admin/arranque`) muestran el cierre; los pasos que
  quedan pendientes en el arranque (acuerdo, presupuesto, emisión) son de operación, no de carga
  masiva.

Para empezar **de cero**, la tarjeta ofrece **«Limpiar datos»**:

- Exige escribir **LIMPIAR**.
- Borra los datos de las nueve planillas y los complementos (nóminas, adelantos y períodos de
  directiva). **Conserva** la comunidad, los usuarios y membresías, la configuración, los fondos,
  los catálogos del país, los tipos de unidad, los estados de ocupación, los documentos y los
  proveedores.
- Las cuentas no se borran: quedan sin ficha (`personaId` nulo) hasta que se vuelvan a enlazar.
- Si hay **datos operativos** que apuntarían a unidades o personas borradas (avisos, notificaciones,
  bitácora, reservas, multas, actas, acuerdos, convenios, cortes, solicitudes, visitas técnicas o
  amenities), la limpieza se **rechaza entera** con el detalle. No se borra una operación real para
  “dejar limpio” un entorno.

## 🚫 Qué NO se puede cargar todavía (por CSV)

El importador cubre **nueve bloques** y nada más. Todavía **no** se puede cargar por CSV:

- **Emisiones y cobros de gastos comunes**: se generan emitiendo en la pantalla de Gastos Comunes.
- **Nóminas**: la ficha laboral sí entra por CSV, pero la liquidación es una operación mensual con
  parámetros legales y confirmación; no es un dato de arranque.
- **Datos de gobernanza** (directiva, períodos, actas).
- **Cuentas de acceso**: se crean una por una, con invitación de un solo uso.
- **Fotos ni documentos** (imágenes, certificados, actas en PDF).

Esos módulos **siguen cargándose por su pantalla** de siempre. En el padrón de personas vía CSV
van sólo los datos básicos: lo laboral y lo de gobernanza se completa módulo a módulo.

Un límite del historial financiero que conviene tener a la vista: el bloque de **pagos históricos**
no emite nada. Si el período no tiene gasto común emitido, no hay dónde registrar el pago y la fila
falla — primero se emite, después se carga el detalle de lo pagado.

## 🪜 El arranque completo: los doce pasos

Los nueve bloques de arriba son la mitad de la puesta en marcha. La otra mitad vive en
**`/admin/arranque`** (menú de **Sistema**): una pantalla que mide **doce pasos** contra la base y
anuncia cuántos faltan («faltan N de 12»). Cada paso muestra **el número medido** —«0 unidades», «2
fondos de gasto común activos»— y el enlace a la pantalla donde se resuelve.

Nada se guarda como «paso hecho»: se vuelve a medir en cada visita, así que si borrás el dato, el
paso vuelve a **pendiente**. El orden es este y la pantalla no lo reordena:

| # | Paso | Qué mide | Pantalla |
| --- | --- | --- | --- |
| 1 | Catálogo del país | AFP y previsiones de salud cargadas. Es un maestro **compartido**: lo que asegura una comunidad lo ven todas | `/admin/maestros` |
| 2 | Tipos de unidad | Tipos creados en la comunidad | `/inventario/tipos` |
| 3 | Estados de ocupación | Estados creados en la comunidad | `/admin/maestros` |
| 4 | Estructura física | Unidades cargadas | `/inventario/estructura` |
| 5 | Personas del padrón | Personas cargadas | `/personas/residentes` |
| 6 | Vínculos con la unidad | Vínculos vigentes (sin fecha de término) | `/comunidad/personas` |
| 7 | Configuración de la comunidad | La fila de configuración **y** que haya firmante derivado: sin firmante no se emite ningún papel | `/admin/configuracion` |
| 8 | Fondo de gasto común | Fondos de tipo gasto común **activos** | `/finanzas/gastos-comunes` |
| 9 | Acuerdo aprobado | Acuerdos en estado aprobado | `/comunidad/directiva/acuerdos` |
| 10 | Presupuesto vigente | Presupuesto **vigente del año en curso** | `/admin/gestion/presupuestos` |
| 11 | Emisión de gasto común | Emisiones hechas | `/finanzas/gastos-comunes` |
| 12 | Usuarios de la comunidad | Usuarios **además de tu cuenta**: una comunidad de una sola cuenta no tiene a quién notificar | `/admin/usuarios` |

Los pasos 1 a 6 son los que resuelven los bloques de estructura, personas, vínculos y finanzas; medidores, personal y pagos históricos se cargan además por su tarjeta (el catálogo del
país va por su botón en `/admin/maestros`, los demás por CSV); el detalle de **pagos históricos**
necesita además el paso 11, la emisión del período. Del 7 en adelante se cargan por pantalla, uno
por módulo.

## 🩹 Errores frecuentes y qué significan

La línea donde aparece el error es la **línea real del archivo** (encabezado = línea 1), así que
ubicai la fila en tu CSV directo.

| Error que te muestra | Qué significa | Qué hacer |
| --- | --- | --- |
| «Esta fila es del ejemplo de la plantilla: reemplazala por tus datos o borrala.» | La fila viene tal cual de la plantilla (tiene una celda que parte con `EJEMPLO-`) | Reemplazar los datos de esa fila o borrarla |
| «tipo_unidad: no existe el tipo de unidad «…» en la comunidad; debe estar creado antes de importar» | El nombre del tipo de unidad no existe en los maestros. El importador nunca inventa maestros | Crear el tipo en el módulo de Tipos de Unidad, y corregir la grafía si corresponde |
| «estado_ocupacion: no existe el estado de ocupación «…» en la comunidad; debe estar creado antes de importar» | Ídem para el estado de ocupación | Crear el estado en Maestros Administrativos, y corregir la grafía |
| «RUT inválido (dígito verificador incorrecto) o pasaporte con formato no válido.» | El RUT tiene su dígito verificador malo (o el pasaporte no calza) | Corregir el RUT (revisalo contra la cédula); el sistema valida el dígito, no lo adivina |
| «rut_persona: no existe la persona con RUT «…» en el padrón de la comunidad» | Estás subiendo **vínculos** de alguien que no está cargado en Personas | Importar primero la planilla de Personas, o corregir el RUT si lo escribiste distinto |
| «rol_sii_unidad: no existe la unidad con Rol SII «…» en la comunidad» | El Rol SII de la fila de vínculos **no está en la planilla de estructura** (o difiere en la grafía) | El Rol SII del vínculo tiene que ser idéntico al de Estructura; subí primero la estructura o corregí el rol |
| «debe listar roles del sistema separados por «\|» (propietario, residente, personal, directiva, contratista); no se reconoce: «…».» | Un rol de la columna `roles` no es un rol del sistema (o los separaste con coma u otro carácter) | Usar `|` como separador y uno de los cinco roles válidos |
| «rol: debe ser uno de: propietario, arrendatario, copropietario, ocupante; se recibió «…».» | El rol del vínculo no es válido | Usar uno de los cuatro roles del vínculo |
| «fecha_inicio: debe tener formato AAAA-MM-DD (ej: 2024-03-01).» | La fecha no viene en ISO | Escribir `2024-03-01`, no `01-03-2024` ni `1/3/24` |
| «permite_ver_finanzas: debe ser «true» o «false».» | La celda no es exactamente `true` o `false` | Escribir `true` o `false` en minúscula |
| «email: debe ser un correo electrónico válido.» | El correo está mal escrito | Corregir el correo |
| «No se pudo detectar el separador del archivo. Revisiona la línea de encabezados: el separador debe ser coma (,), punto y coma (;) o tabulación. Si el archivo viene de Excel, usa «Guardar como» CSV.» | El archivo no se deja leer: separador raro o todo en una sola celda | Volver a guardar desde Excel como CSV y subir ese archivo |
| «El archivo CSV está vacío.» | Subiste un archivo sin contenido | Revisar que guardaste bien el CSV |
| «Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo (HTTP 401)» | Se te cayó la sesión | Volver a entrar con tu cuenta y repetir la carga |
| «No tienes permiso para usar el importador en esta comunidad (HTTP 403)» | Tu rol no es administrador en esa comunidad | Que lo haga el administrador |

**Nota sobre los maestros**: la comparación de nombres es tolerante (sin mayúsculas, acentos ni
espacios dobles), pero si el nombre de fondo no existe, da error — el sistema no lo crea por su
cuenta.
