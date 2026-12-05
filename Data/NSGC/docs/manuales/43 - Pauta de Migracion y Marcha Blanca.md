# 43 - Pauta de migración y marcha blanca

Esta es la pauta para **pasar de la planilla al sistema**.

> **En el sistema:** `/admin/arranque/pauta` (misma pauta, para leerla y seguirla sin abrir un
> repositorio). Este archivo es el registro del repo; si cambia una regla, se cambian los dos en el
> mismo commit. No es un manual de pantallas: es lo que hay
que decidir y hacer **antes**, para que la carga no deje dos verdades.

---

## 1. La regla que ordena todo: una fecha de corte

Se elige **un día** (la «fecha de corte»). Hasta ese día, la comunidad vive en la planilla. Desde el día
siguiente, vive en el sistema.

- **La deuda que se carga es la del día de corte**, no la de ayer ni la de fin de mes.
- **La primera emisión de gasto común del sistema es del período siguiente al corte.** Si el corte es
  el 31 de marzo, la primera emisión es abril. Si se emite marzo, marzo se cobra dos veces.

Sin una fecha de corte única, cada planilla que se carga trae su propio criterio y la deuda de una
unidad termina sumando dos veces el mismo mes.

## 2. La ventana de congelamiento

Durante la carga **no se opera en el sistema**: no se emite, no se cobra, no se registra ningún pago,
no se da de alta a nadie. Dura lo que dura la carga (una tarde, no una semana).

Por qué: un pago que entra en medio de la carga deja el saldo de apertura desactualizado por ese monto,
y nadie lo detecta hasta que el vecino reclama. **Una sola carga, con el sistema quieto, evita el
problema de raíz.**

Lo que sí puede seguir pasando: la vida del edificio (visitas, encomiendas, reservas). Lo que se
congela es **todo lo que mueve plata o padrón**.

## 3. Qué hay que preparar antes (todo junto, antes de empezar)

Nueve planillas en CSV. Las plantillas se descargan desde `/admin/carga-inicial`; no hay que
armarlas a mano.

| # | Qué | De dónde sale |
|---|---|---|
| 1 | **Estructura**: sectores y unidades | La planilla del edificio: torre/piso, número, rol SII, tipo, estado de ocupación |
| 2 | **Medidores** (opcional) | Agua, luz y gas de cada unidad, con cliente y medidor. Puede venir en las columnas opcionales de Estructura |
| 3 | **Personas**: el padrón | Nómina de copropietarios y residentes, con RUT y correo |
| 4 | **Personal**: ficha laboral | Cargo, fecha de ingreso, contrato, AFP, previsión, jornada y sueldo del personal de servicio |
| 5 | **Vínculos**: quién vive dónde | Qué persona es propietaria, arrendataria, ocupante de cada unidad |
| 6 | **Egresos**: gastos históricos | El libro de gastos de los años que se quieran cargar |
| 7 | **Ingresos**: plata que entró | El libro de ingresos de esos años |
| 8 | **Saldos de apertura** | Una fila por unidad: cuánto debe a la fecha de corte |
| 9 | **Pagos históricos** | El detalle de lo ya pagado, si se quiere: se anexa al cobro del período |

**Antes de la ventana**, dos cosas que el sistema no puede adivinar y que deben existir cargadas:
los **tipos de unidad** y los **estados de ocupación** de esa comunidad. Si faltan, la estructura se
rechaza con el motivo, fila por fila.

## 4. El orden (no es opcional)

```
1. Catálogo del país        (un botón en Maestros: AFP, salud, bancos, índices, feriados)
2. Tipos de unidad y estados de ocupación
3. Estructura               (crea los sectores y las unidades)
3b. Medidores (opcional)     (si no vinieron en las columnas de Estructura)
4. Personas                 (el padrón)
5. Personal                 (la ficha laboral; necesita el RUT del padrón)
6. Vínculos                 (falla si falta la persona o la unidad)
7. Egresos e ingresos       (el histórico de movimientos)
8. Saldos de apertura       (la deuda a la fecha de corte)
9. Configuración            (identidad, firmante, casilla de correo)
10. Fondos                  (sin fondo de gasto común no se puede emitir)
11. Acuerdo aprobado → presupuesto
12. Primera emisión         (del período siguiente al corte; exige la versión del reglamento)
13. Usuarios                (para que cada vecino entre y vea su deuda)
```

Los **pagos históricos** van después de los saldos: no crean cobros, se anexan al que exista —
el de la emisión del período o, en una carga desde cero, el del saldo de apertura.

Cada paso deja el sistema en un estado coherente. Si algo falla, se corrige y **se vuelve a subir el
mismo archivo**: las cargas son idempotentes (no duplican lo que ya estaba) y todas tienen vista previa
que **no escribe**.

## 5. Cómo saber que salió bien

Antes de dar la ventana por cerrada, cinco verificaciones:

1. **La vista previa de cada planilla terminó sin errores.** Si hay una fila con error, se corrige la
   fila, no se importa «lo que se pueda».
2. **Los números coinciden**: unidades cargadas = unidades de la planilla; personas = padrón;
   vínculos = cada unidad con al menos un propietario.
3. **La deuda total del sistema = la deuda total de la planilla** a la fecha de corte.
4. **El arranque no tiene faltantes**: `/admin/arranque` en cero (o sólo los pasos que se deciden no usar). Si acabas de cargar y la pantalla se ve vieja, el botón **«Actualizar»** vuelve a medir; al volver con el botón atrás, la pantalla se refresca sola.
5. **Un vecino de prueba entra y ve su unidad y su deuda.** Si eso funciona, el resto es repetir.

## 6. Qué es masivo y qué es a mano

Sólo **nueve datos** entran en bloque por CSV: estructura, medidores, personas, personal, vínculos,
egresos, ingresos, saldos de apertura y pagos históricos. Son los de la tabla de la sección 3; los pagos van
después del cobro del período. Todos tienen **plantilla descargable** en `/admin/carga-inicial`,
vista previa que no escribe y recarga idempotente.

Todo lo demás se completa **pantalla por pantalla** y **no tiene plantilla**:

| Dato | Dónde | Cuántos |
|---|---|---|
| Parámetros legales de remuneraciones | `/finanzas/remuneraciones` → «Parámetros Legales» | una vez (UF, ingreso mínimo, tope de gratificación y tasa SIS) |
| Nóminas | `/finanzas/remuneraciones` → «Generar liquidación» | una por trabajador y período; queda en borrador hasta confirmarla |
| Directiva y cargos | `/comunidad/directiva` → «Registrar período» | un período con sus miembros y el cargo de cada uno |
| Cuentas de acceso | `/admin/usuarios` → «Crear cuenta e invitación» | una por persona; no hay invitación en bloque |
| Documentos de la comunidad | `/comunidad/archivo` | uno por archivo (reglamento, actas, pólizas) |
| Versión del reglamento | `/admin/configuracion` → «Reglamento de gasto común» | una por versión, respaldada por un documento legal del archivo |
| Amenities reservables | `/admin/elementos` | uno por espacio, con aforo y tarifa |
| Proveedores y mantenciones | `/operaciones/proveedores` y `/admin/mantenciones` | uno por proveedor y un plan por mantención |
| Etiqueta de sector | `/inventario/estructura` | por sector: el CSV crea el sector con la etiqueta genérica |

Antes de la primera emisión hay dos pasos a mano que la bloquean si faltan: el **documento legal**
del reglamento en el archivo y la **versión del reglamento** declarada en Configuración con ese
documento como respaldo. Sin ellos la emisión responde `sin_version`.

## 7. Lo que el sistema **no** trae y conviene saber antes

- **Gobernanza**: directiva, períodos y actas se cargan a mano, uno por uno.
- **Nóminas**: la ficha laboral sí entra por CSV, pero la liquidación es una operación mensual con
  parámetros legales, no un dato de arranque.
- **Cuentas de acceso**: una por una, con invitación de un solo uso.
- **Fotos, PDF y documentos**: se suben a mano, uno por uno.
- **Etiqueta de sector**: el CSV crea el sector con la etiqueta genérica; se ajusta después.
- **Pagos históricos**: hay bloque CSV, pero necesita el cobro del período ya emitido (o el saldo de
  apertura). El saldo de cada unidad sigue siendo la fuente de la deuda.

## 8. Si la carga se hace más adelante y no al arranque

Se puede. No hay nada que lo impida técnicamente. Lo único que cambia: **hasta esa carga, el sistema
no ve a los morosos de antes**. Se opera con la deuda nueva y la vieja queda en la planilla — o sea, se
vuelve al problema de las dos verdades, que es justo lo que esta pauta evita.

**Por eso el momento natural de la carga es el arranque**, y por eso la ventana se acuerda primero con
la administración: no es una tarea de sistemas, es un acuerdo sobre cuándo se deja de usar la planilla.
