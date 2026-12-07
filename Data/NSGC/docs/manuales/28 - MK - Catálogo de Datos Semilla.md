# 🧪 MK - Catálogo de Datos Semilla

> Documento de referencia de los **datos semilla**: qué registros existen en `apps/web/data/`, qué contienen y qué escribe el seeder en la base. La fuente de verdad del sistema es la base de datos (Prisma); `data/` no es la fuente ni un lugar donde inventar datos.
> Todo el sistema ya funciona contra la base: este documento sirve para saber qué escribe el seeder y con qué patrón de IDs.

---

## 📍 Ubicación Base

Los datos semilla viven en `data/`; las colecciones de módulos que todavía no salieron del store legacy viven en `lib/store.ts` (seeds vacíos):
```
k0mp4ss_fe/apps/web/data/
├── maestros.ts                    ← Categorías estructurales y estados de ocupación
├── admin/
│   ├── maestros.ts                ← AFP, salud, mutuales, feriados, bancos, etc. (MA)
│   └── configuracion.ts           ← Configuración Global por defecto (CF)
├── comunidad/
│   ├── personas.ts                ← Maestro de Personas (identidades + roles)
│   ├── vinculos.ts                ← Vínculos persona ↔ unidad (VU)
│   ├── titulares.ts               ← Titularidad de cada unidad: quién responde (VU)
│   ├── plantillas-co.ts           ← Seed del Maestro de Plantillas (CO, Sesión 2)
│   └── plantillas-cv.ts           ← Seed del Maestro de Plantillas Rápidas (CV, Sesión 4)
├── finanzas/
│   ├── tipos-infraccion.ts        ← Seed del Catálogo de Faltas (IN, Sesión 3)
│   └── punto-cero-2324.json       ← Fixture histórico 2023-2024 (P2): fondo Cuenta Corriente + 182 egresos +44 ingresos +24 saldos CC (fuente INGvsEGR.xlsx, 4+1 con monto 0 filtrados)
├── inventario/
│   └── estructura.ts              ← Tipos de unidad, sectores y unidades (incluye plazas u-E-*)
└── set2-carga/                    ← Las 9 planillas del Set 2 de carga (escenario ficticio completo; ver sección 17)
```

> **⚠️ Desde ST**, casi todo vive en el store `compass-store` (`lib/store.ts`) con migraciones versionadas. Las colecciones PI/AD/GD (Sesión 1) nacen **vacías por diseño** dentro del store — ver sección 5. Las colecciones CO/GE (Sesión 2) siguen el mismo patrón; la excepción es `plantillasCO`, que se **siembra** desde `data/comunidad/plantillas-co.ts` — ver sección 6. En la Sesión 3 el patrón se repite para **IR/IN/MT**: `tiposInfraccionIN` se siembra desde `data/finanzas/tipos-infraccion.ts`; `activosIR`, `solicitudesInsumoIR`, `entregasEPP`, `infraccionesIN`, `trabajosMT` y `proyectosMT` nacen vacías — ver sección 7. En la **Sesión 4** lo hace **RA/CV**: `plantillasCV` se siembra desde `data/comunidad/plantillas-cv.ts`; `elementosRA`, `reservasRA` y `avisosCV` nacen vacías — ver sección 8. En la **Sesión 5** llega **FI**: `fondosFI` se siembra inline desde el propio store (3 fondos NSGC); `egresosFI`, `emisionesGC` y `cobrosFI` nacen vacías — ver sección 9. **P2 Punto Cero** añade `punto-cero-2324.json` (fixture versionado) y migra 4º fondo + 182 egresos +44 ingresos vía v27 idempotente.

> **⚠️ Ojo con el dataset de demo**: `scripts/seed-demo-consistente.ts` **no vive en `data/`** — siembra la base con la comunidad de demostración (80 deptos, 4 locales, 100 estacionamientos, 73 dueños, finanzas y portería del día). Sus conteos y patrones de id están en la **sección 15** al final, y no coinciden con los dumps de `data/` porque son datasets distintos.
>
> **⚠️ El Set 2 de carga es un tercer dataset**, con sus planillas versionadas dentro de `data/`: `scripts/set2-escenario.ts` genera las nueve planillas de `k0mp4ss_fe/apps/web/data/set2-carga/` (80 deptos, 4 locales, **73** estacionamientos, 73 dueños, personal de servicio y finanzas de 2026-06 a 2026-11). Sus conteos están en la **sección 17**.

---

## 🏠 Invariante de titularidad de la semilla

Toda unidad de la comunidad de demo tiene **exactamente un propietario vigente** (`rol: propietario`, `fechaFin: null`). Sin eso la semilla no sirve para probar: una unidad sin dueño no se puede cobrar, no admite convenio de pago y ensucia cualquier lista de morosos. Antes del 2026-11-14 la demo tenía **132 de 166 unidades sin dueño**; hoy tiene 166 de 166.

El surtido está pensado para que las pantallas tengan casos reales que mirar: unidades **habitadas** por su dueño, unidades **desocupadas con dueño** (el dueño no vive ahí y paga igual), **en venta**, **arrendadas** (con arrendatario, y una de ellas con `puedeDeclararRegistro` para probar el camino del residente), y unidades con **copropietario** (dos dueños, **un solo voto**: la asamblea vota una vez por unidad y lo emite el propietario).

Los datos **rotos a propósito** no viven acá: `scripts/fixture-integridad-titularidad.ts` los aplica y los quita a demanda, para poder probar que el chequeo detecta las dos causas —«nunca declarado» y «vínculo cerrado sin reemplazo»— sin ensuciar la semilla de demo.

El chequeo es `npm run check:titularidad` (`--strict` hace fallar el comando); el panel de métricas muestra el mismo número.

## 📦 Archivo por Archivo

### 1. `data/maestros.ts`
| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/data/maestros.ts` |
| **Propósito** | Catálogos/enums del sistema. Son los "maestros administrativos" que alimentan dropdowns, badges y filtros en todo el frontend. |
| **Líneas** | ~46 |

#### Contenido exportado:

| Export | Tipo | Cantidad | Para qué se usa |
|--------|------|----------|-----------------|
| `CATEGORIAS_MACRO` | `{ id, nombre }[]` | 7 items | Tipos de agrupación mayor: Torre, Manzana, Etapa, Sector, Parcela, Calle, Edificio |
| `CATEGORIAS_MICRO` | `{ id, nombre }[]` | 5 items | Subdivisiones: Piso, Nivel, Pasaje, Bloque, No Aplica |
| `CATEGORIAS_UNIDAD` | `{ id, nombre }[]` | 6 items | Tipos de propiedad: Departamento, Casa, Local, Oficina, Bodega, Estacionamiento |
| `ESTADOS_OCUPACION` | `{ id, nombre, color, hex }[]` | 5 items | Estados de una unidad: id + clases CSS (`color`) para badges y `hex` para gráficos (Vacante, En Uso, En Arriendo, En Venta, En Mantención) |
| `UBICACIONES_ESTACIONAMIENTO` | `{ id, nombre }[]` | 4 items | Niveles físicos de estacionamiento: Superficie, Subterráneo -1/-2, Visitas |

#### Consumido por:

| Página/Componente | Qué importa |
|-------------------|-------------|
| `lib/store.ts` | `ESTADOS_OCUPACION`, `CATEGORIAS_MACRO`, `CATEGORIAS_MICRO` (seed de `MaestroCollections`) |
| `app/inventario/estacionamientos/page.tsx` | `UBICACIONES_ESTACIONAMIENTO` |

> **⚠️ Nota:** Desde la capa de datos persistente (ST), las colecciones `ESTADOS_OCUPACION`, `CATEGORIAS_MACRO` y `CATEGORIAS_MICRO` viven en el store (`MaestroCollections`) y las páginas las leen vía `useCompassStore`. Los estados nuevos creados en MA reciben un `hex` automático (`hexDesdeId`).

> **⚠️ Este es el archivo más transversal.** Casi toda la app lo importa. Cuando se migre a API, este será el primero que se deba resolver.

---

### 2. `data/inventario/estructura.ts`

| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/data/inventario/estructura.ts` |
| **Propósito** | Todo el inventario inmobiliario: tipos de unidad, sectores macro/micro, y las unidades generadas algorítmicamente. |
| **Líneas** | ~159 |

#### Interfaces definidas:

| Interface | Campos clave | Relación |
|-----------|-------------|----------|
| `TarifaHistorica` | `id`, `monto`, `fechaVigencia`, `creadoEn` | Hijo de `TipoUnidad` |
| `TipoUnidad` | `id`, `nombre`, `categoria`, `metraje`, `montoBaseGc`, `activo`, `historialTarifas[]` | Plantilla de unidad |
| `MacroSector` | `id`, `nombre`, `etiqueta`, `descripcion?` | Torre/Sector |
| `MicroSector` | `id`, `macroSectorId`, `nombre`, `etiqueta` | Piso/Nivel dentro de un MacroSector |
| `Unidad` | `id`, `microSectorId`, `numero`, `etiqueta`, `tipoUnidadId`, `metraje`, `prorrateo`, `rolSii`, `estadoId`, `servicios` | La unidad habitacional concreta (el estado se guarda por id → `estadosOcupacion`) |

#### Contenido exportado:

| Export | Cantidad | Cómo se genera |
|--------|----------|----------------|
| `tiposUnidad` | 5 registros | Hardcodeados manualmente (Tipo A, B, Local A, B, Estacionamiento) |
| `macroSectores` | 6 registros | Hardcodeados (Torres A-E + Centro Comercial) |
| `microSectores` | 21 registros | **Generados algorítmicamente** → 4 pisos × 5 torres + 1 nivel comercial |
| `unidades` | 83 registros | **Generados algorítmicamente** → 4 deptos × 4 pisos × 5 torres (80) + 3 locales comerciales manuales |

> **💡 Dato clave:** Las unidades se generan con IDs predecibles tipo `u-A-101`, `u-B-201`, etc. Esto es fundamental porque `personas.ts` y `estacionamientos.ts` referencian estos IDs.

#### Consumido por:

| Página/Componente | Qué importa |
|-------------------|-------------|
| `app/admin/metricas/page.tsx` | `unidades`, `tiposUnidad`, `macroSectores` |
| `app/inventario/estructura/page.tsx` | `tiposUnidad`, `macroSectores`, `microSectores`, `unidades`, `Unidad` |
| `app/inventario/tipos/page.tsx` | `tiposUnidad`, `unidades`, `TipoUnidad` |
| `app/inventario/estacionamientos/page.tsx` | `macroSectores` |
| `components/inventario/formulario-unidad.tsx` | `tiposUnidad`, `macroSectores`, `microSectores`, `Unidad` |
| `components/inventario/formulario-estacionamiento.tsx` | `unidades`, `tiposUnidad`, `macroSectores`, `microSectores` |

---

### 3. `data/inventario/estacionamientos.ts` — ❌ ELIMINADO (v8)

| Campo | Detalle |
|-------|---------|
| **Estado** | **Eliminado.** El módulo ES fue absorbido por EF: las plazas hoy son unidades `u-E-*` dentro de `estructura.ts` (83 plazas: Superficie 1–20, Subterráneo -1 21–41, Subterráneo -2 42–62, Visitas 63–83). |
| **Impacto en docs** | Los dumps históricos de plazas `es-*` quedaron obsoletos; el patrón vigente es `u-E-{NNN}`. |

---

### 4. `data/comunidad/personas.ts`

| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/data/comunidad/personas.ts` |
| **Propósito** | Maestro de identidades del sistema. Cada persona tiene roles y extensiones (laboral, gobernanza, vínculos con unidades). |
| **Líneas** | ~208 |
| **Depende de** | `maestros.ts` → `ESTADOS_OCUPACION`, `estructura.ts` → `unidades`, `estacionamientos`, `lib/schemas.ts` → `EstadoCuentaPersona` (tipo, no dato) |

#### Interfaces definidas:

| Interface | Campos clave | Propósito |
|-----------|-------------|-----------|
| `VinculoUnidad` | `id`, `unidadId`, `rol`, `fechaInicio`, `fechaFin?`, `estadoOcupacionPropiedad?`, `permiteVerFinanzas` | Relación persona ↔ unidad (tabla join) |
| `ExtensionLaboral` | `id`, `cargo`, `afp`, `prevision`, `fechaIngreso` | Datos de personal contratado |
| `ExtensionGobernanza` | `id`, `cargoDirectiva`, `firmaDigital?`, `fechaAsuncion` | Datos de cargos de directiva |
| `Persona` | `id`, `rut`, `nombreCompleto`, `nombres`, `apellidos`, `email`, `telefonoMovil`, `telefonoFijo?`, `fotografiaUrl?`, `estadoCuenta`, `condicionesEspecialesIds[]`, `roles[]`, `vinculosUnidad?`, `datosLaborales?`, `datosGobernanza?` | La identidad atómica del sistema |

> **Estado de cuenta (2026-11-22):** los registros de la semilla **no cambiaron**. El campo
> `estadoCuenta` se tipa desde el catálogo único `EstadoCuentaPersona` (`lib/schemas.ts`), cuyos
> valores son `activa` / `inactiva` / `bloqueada`. Un registro nuevo a mano tiene que usar una de
> esas tres palabras: cualquier otra la rechaza el alta y el filtro `?estadoCuenta=`.

#### Los 10 personajes del dataset:

| ID | Nombre | RUT | Roles | Caso que simula |
|----|--------|-----|-------|----------------|
| `p-1` | Juan Pérez González | 15.123.456-7 | propietario, residente, directiva | **Caso complejo:** vive en su depto, es presidente de la directiva |
| `p-2` | María López Soto | 18.987.654-3 | residente | **Arrendatario vulnerable:** movilidad reducida (`c-2`) |
| `p-3` | Roberto Gómez Bolaños | 12.345.678-9 | propietario | **Inversionista:** 3 propiedades (depto arrendado, depto próxima vacancia, local en venta), no vive en el edificio |
| `p-4` | Ana María Silva | 19.111.222-K | personal, residente | **Personal que vive ahí:** conserje con 2 vulnerabilidades (electrodependiente + adulto mayor solo) |
| `p-5` | Carlos Castillo Ruiz | 13.555.666-8 | personal | **Administrador puro:** no vive en el edificio, solo trabaja |
| `p-6` | Laura Martínez Cárdenas | 14.222.333-4 | propietario, residente, directiva | **Tesorera:** propietaria que vive en su depto |
| `p-7` | Pedro Valdés Orellana | 17.444.555-6 | contratista | **Externo:** mantención de ascensores, sin datos laborales internos |
| `p-8` | Tomás Alarcón | 20.123.987-5 | residente | **Inactivo:** ex-arrendatario con `fechaFin`, mantiene trazabilidad |
| `p-9` | Rosa Meléndez | 11.234.567-0 | personal | **Auxiliar de aseo:** personal estándar con datos laborales |
| `p-10` | Esteban Dido | 16.777.888-7 | residente | **Bloqueado:** moroso extremo, cuenta bloqueada |

> **⚠️ Actualización:** el maestro creció a **54 personas** (`p-1` … `p-54`, incluye empresas SpA) y todos los RUT fueron migrados a DV válido (`scripts/fix-rut-seeds.cjs`). Los RUT de esta tabla histórica pueden diferir; el dump vigente es el código fuente.

#### Consumido por:

| Página/Componente | Qué importa |
|-------------------|-------------|
| `app/comunidad/personas/page.tsx` | `personas`, `Persona` |
| `app/comunidad/personas/[id]/page.tsx` | `personas` |
| `components/comunidad/formulario-persona.tsx` | `Persona` (solo la interface) |

---

### 5. Colecciones del Store — Sesión 1 NSGC (PI / AD / GD)

Estas colecciones **no viven en `data/`**: nacen en `lib/store.ts` con seeds vacíos por diseño (el usuario las puebla desde la UI) y sus esquemas están en `lib/schemas.ts`. Documentadas por estructura/campos según la norma.

#### 5.1 `publicacionesPortal` (PI, store v11)

| Campo | Tipo | Notas |
|-------|------|-------|
| `id` | string | Patrón: id de entidad |
| `unidadId` | string | FK a unidades (`u-*`) |
| `operacion` | `"venta" \| "arriendo"` | Trigger desde VU |
| `precio` | number ≥ 0 | |
| `moneda` | `"CLP" \| "UF"?` | |
| `dormitorios`, `banos`, `etiquetaEstado`, `descripcion`, `urlMapa`, `condicionesContractuales` | opcionales | Ficha pública |
| `imagenes` | array referencia | URL/metadatos, jamás base64 (D1) |
| `activa` | boolean | |
| `fechaPublicacion` | ISO date | |

Consumidor: `app/comunidad/portal/page.tsx`. Acciones: `removePublicacionPortal`, `syncPublicacionesDesdeVinculos`; alta/edición/baja server-side vía API REST `/api/publicaciones-portal`.

#### 5.2 `leadsPortal` (PI, store v11)

| Campo | Tipo | Notas |
|-------|------|-------|
| `id` | string | |
| `publicacionId` | string | FK a `publicacionesPortal` |
| `nombreContacto`, `contacto` | string | Contacto seguro, no revela datos del dueño |
| `mensaje?` | string | |
| `fecha` | ISO date | |
| `atendido` | boolean | |

Acción: `POST /api/leads-portal` → crea la notificación D3 (`email_simulado`) al propietario.

#### 5.3 `notificaciones` (D3, transversal, store v11+)

| Campo | Tipo | Notas |
|-------|------|-------|
| `id` | string | |
| `destinatarioRol` | `"administracion" \| "propietario" \| "residente" \| "directiva" \| "personal"` | |
| `destinatarioPersonaId?` | string | |
| `asunto`, `cuerpo` | string | |
| `canal` | `"email_simulado"` (literal) | Correo simulado, sin SMTP real |
| `moduloOrigen` | string | PI/AD/GD/... |
| `fecha` | ISO date | |
| `leida` | boolean | |

Acciones: `notify()` (store); lectura vía API REST `/api/notificaciones/[id]`. Tope: 500 eventos.

#### 5.4 `controlesPropiedades` (AD, store v12)

| Campo | Tipo | Default sin registro |
|-------|------|---------------------|
| `id` | string | |
| `unidadId` | string | FK a unidades |
| `residenteVeActas` | boolean | `false` |

Consumidor: `app/admin/gestion/page.tsx`; gobierna visibilidad en GD. Acciones: `saveControlPropiedad`, `removeControlPropiedad`. Las dos banderas que el store v12 declaraba de más —`residenteVeMorosidad` y `alertasResidentesActivas`— ya no se siembran ni existen en la base: la migración `20261113000000_retira_banderas_muertas` las retiró de `controles_propiedad` y de `controles_propiedad_archivados` sin perder filas (dev y producción, carril `db-prod`, run `42697576526`).

#### 5.5 `actasGD` (GD, store v13)

| Campo | Tipo | Notas |
|-------|------|-------|
| `id` | string | |
| `fecha`, `hora` (HH:MM), `lugar` | | Datos de reunión |
| `tablaTemas` | string[] | |
| `presentes`, `ausentes` | ids personas | Miembros con `datosGobernanza` |
| `invitados` | string[] | Nombres libres |
| `minuta` | string | |
| `adjuntos` | array referencia | D1 |
| `estado` | `"borrador" \| "publicada"` | Publica al quórum 100% |
| `aprobaciones` | ids personas | Firmas de directiva vigente |
| `fechaPublicacion?` | ISO date | |
| `avisoCVReferencia?` | string | `"pendiente"` hasta que CV publica; luego id del aviso |

Consumidor: `app/comunidad/directiva/page.tsx`. Acciones: `saveActaGD`, `removeActaGD`, `aprobarActaGD`.

---

### 6. Store + Seed — Sesión 2 NSGC (CO / GE)

#### 6.0 `data/comunidad/plantillas-co.ts` (seed real de `plantillasCO`, store v14)

| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/data/comunidad/plantillas-co.ts` |
| **Propósito** | Las 5 plantillas prefijadas de ejemplo del NSGC (§2), sembradas en `plantillasCO` vía migrate aditivo. |
| **Export** | `plantillasComunicacion: PlantillaCO[]` (5 registros: asamblea/comunidad, corte-agua/urgente, recordatorio-gc/cobranza, ascensores/informacion, bienvenida/onboarding). El cuerpo soporta variables `[Nombre_Usuario]`, `[Nombre_Torre]`, `[Nombre_Comunidad]`. |

Consumido por: `lib/store.ts` (seedData). Dump completo en `36 - MK - Data Dump Comunicación y Solicitudes.md`.

#### 6.1 Colecciones store CO/GE (vacías salvo `plantillasCO`)

| Colección | Store | Contenido | Acciones repository |
|-----------|-------|-----------|---------------------|
| `plantillasCO` | v14 | 5 plantillas seed (arriba); CRUD libre | `savePlantillaCO`, `removePlantillaCO` (bloqueo si envíos la usan) |
| `enviosCO` | v14 | Snapshot inmutable `{personaId, unidadId?}[]` + lecturas[] | `saveEnvioCO` (loop `notify()` + `CO_SEND_MASSIVE`), `registrarLecturaEnvioCO` (idempotente) |
| `mensajesBuzonCO` | v14 | Folio `BUZ-####`, clasificación felicitacion/sugerencia/reclamo, estado recibido→en_gestion→resuelto→cerrado, respuestas[], `visibilidadComite` | `saveMensajeBuzonCO`, `responderMensajeBuzonCO` (auto En Gestión), `cambiarEstadoBuzonCO` (matriz estricta), `removeMensajeBuzonCO` |
| ~~`documentosCO`~~ | v14 | **Retirada** (2026-11-07, `9f9c363`): la reemplazó `Documento` del Archivo de Documentos de la Comunidad (AD). La tabla `documentos_co` se soltó después de mover sus filas a `documentos`; no hay colección viva ni seed | Sin acción: `saveDocumentoCO`, `removeDocumentoCO`, `DocumentoCO`, `/api/co/documentos` y `useDocumentosCO` ya no existen |
| `solicitudesGE` | v15 | Folio `GE-####`, tipo insumos/grabaciones/buzon, estado workflow NSGC §1.4, comentarios[], historialEstados[] con timestamps SLA | `saveSolicitudGE`, `abrirSolicitudGE` (auto En Revisión), `responderSolicitudGE`, `resolverSolicitudGE`, `cerrarSolicitudGE`, `removeSolicitudGE` |

Consumidores: `app/comunidad/comunicacion/page.tsx` (CO), `app/operaciones/solicitudes/page.tsx` (GE). Eventos AM: `CO_SEND_MASSIVE`, `CO_TICKET_CREATED/RESPONDIDO/ESTADO`, `CO_DOC_DOWNLOAD`; `GE_TICKET_CREATED/STATE_CHANGE/RESOLVED`.

### 7. Store + Seed — Sesión 3 NSGC (IR / IN / MT)

#### 7.0 `data/finanzas/tipos-infraccion.ts` (seed real de `tiposInfraccionIN`, store v17)

| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/data/finanzas/tipos-infraccion.ts` |
| **Propósito** | Faltas de ejemplo al Reglamento de Copropiedad (IN §1) con sanción base monto fijo o % GC, sembradas en `tiposInfraccionIN` vía migrate aditivo. |
| **Export** | `tiposInfraccionSeed: TipoInfraccionIN[]` (5 registros: ruidos-molestos/grave/%GC-50, mascotas/leve/$15.000, basura/leve/$10.000, areas-comunes/grave/$50.000, obras/gravisima/%GC-100). |

Consumido por: `lib/store.ts` (seedData). Dump completo en `37 - MK - Data Dump Recursos, Multas y Mantenimiento.md`.

#### 7.1 Colecciones store IR/IN/MT (vacías salvo `tiposInfraccionIN`)

| Colección | Store | Contenido | Acciones repository |
|-----------|-------|-----------|---------------------|
| `activosIR` | v16 | Código `IR-A-####`, categoria infraestructura/mobiliario/insumo/epp/acceso, ubicación EF (microSectorId/unidadId), stock+umbral crítico, proveedor/factura D1, asignación vigente de accesos | `saveRecursoIR`, `removeRecursoIR` (integridad), cambio de estado/baja vía API REST `/api/ir/recursos/[id]` (`IR_ASSET_REPAIR`/baja), `asignarAccesoIR`, `devolverAccesoIR` |
| `solicitudesInsumoIR` | v16 | Folio `SI-####`, quién×qué×área destino, comodín con 3 salidas admin, entrega con descuento de stock | `saveSolicitudInsumoIR` (alerta comodín), `resolverComodinIR` (aprobar_crear/sustituir/rechazar), `entregarSolicitudInsumoIR` (`IR_STOCK_LOW` al cruzar umbral) |
| `entregasEPP` | v16 | Entregas individuales {recursoId, personaId, talla, estado, proximaRenovacion} | `registrarEntregaEPP` (`IR_DELIVERY_EPP`) |
| `tiposInfraccionIN` | v17 | Seed NSGC (arriba); CRUD libre | `saveTipoInfraccionIN`, `removeTipoInfraccionIN` (bloqueo si usada) |
| `infraccionesIN` | v17 | Folio `IN-####`, tipo catálogo XOR daño directo, unidad infractora, evidencias D1, estado en_revision/apelada/aplicada/desestimada, comentariosDirectiva[], respaldosDirectiva[], `cargoFIReferencia` = id del cobro multa_in al aplicar (v21; `"pendiente"` solo legacy) | `saveInfraccionIN` (`IN_REG_EVENT`), `apelarInfraccionIN` (`IN_APELACION`), `respaldarInfraccionIN`, `aplicarInfraccionIN` (grave exige respaldo; `IN_APPLY_FINE`; crea cobro FI), `desestimarInfraccionIN`, `removeInfraccionIN` |
| `trabajosMT` | v18 | Folio `MT-####`, ubicación EF/equipo IR, responsable interno o proveedor, prioridad, costo+origenFondos+estadoPago, garantías, evidencias D1 tipadas, preventivo{periodicidadMeses} | `saveTrabajoMT`, `iniciarTrabajoMT`, `finalizarTrabajoMT` (genera próximo preventivo), cancelación vía API REST `/api/mt/trabajos/[id]`, `actualizarPagoTrabajoMT`, `verificarGarantiasMT` (idempotente), `removeTrabajoMT` |
| `proyectosMT` | v18→v21 | Planes largo plazo {presupuestoEstimado, plazoMeses → cuota sugerida derivable, `fondoFinanciamientoId?`} | `saveProyectoMT` (v21: valida fondo FI activo con saldo ≥ presupuesto); alta/baja vía API REST `/api/mt/proyectos` y `/[id]` |

Consumidores: `app/inventario/recursos/page.tsx` (IR), `app/finanzas/multas/page.tsx` (IN), `app/inventario/proyectos/page.tsx` (MT). Eventos AM: `IR_STOCK_LOW/DELIVERY_EPP/ASSET_REPAIR/COMODIN_ALERTA`; `IN_REG_EVENT/APPLY_FINE/APELACION`; `MT_WORK_CREATED/STARTED/FINISHED/PREVENTIVE_GENERATED/GUARANTEE_EXPIRED`.

### 8. Store + Seed — Sesión 4 NSGC (RA / CV)

#### 8.0 `data/comunidad/plantillas-cv.ts` (seed real de `plantillasCV`, store v20)

| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/data/comunidad/plantillas-cv.ts` |
| **Propósito** | Las 4 plantillas rápidas de las categorías NSGC (§2: Falla de Servicios, Control de Acceso, Cortes Programados, Habilitación de Áreas), sembradas en `plantillasCV` vía migrate aditivo. |
| **Export** | `plantillasCVSeed: PlantillaCV[]` (4 registros: hidropack/peligro-15s, porton/advertencia-10s, corte/peligro-20s-pantalla-completa, piscina/exito-10s). Multimedia por URL remota (D1); imagen y video excluyentes. |

Consumido por: `lib/store.ts` (seedData). Dump completo en `36 - MK - Data Dump Comunicación y Solicitudes.md`.

#### 8.1 Colecciones store RA/CV (vacías salvo `plantillasCV`)

| Colección | Store | Contenido | Acciones repository |
|-----------|-------|-----------|---------------------|
| `elementosRA` | v19 | Tipo espacio_fisico/activo_mobiliario, ubicación EF (microSectorId) o IR (activoIRId), franja bloques_horas/dia_completo, tarifa ($0 gratis), garantía, aforo/stock, reglas anticipación/tardía+penalización | `saveElementoRA`; baja vía API REST `/api/ra/elementos/[id]` (bloqueada con reservas vigentes) |
| `reservasRA` | v19→v21 | Folio `RA-####`, solicitante MP, fecha + tramo HH:MM, snapshots tarifa/garantía, cancelación {tardia, penalizacion}, retención de garantía, `cargoFIReferencia` = id del cobro del fondo amenities (v21; `"pendiente"` solo legacy) | `saveReservaRA` (overbooking por solape con stock concurrente; gate morosidad FI activo desde v21), `cancelarReservaRA` (crea cobro penalización), `retenerGarantiaRA` (crea cobro garantía) |
| `avisosCV` | v20 | Tipología info/exito/advertencia/peligro, duración ≥3s, expiresAt caducidad, imagen URL D1 XOR video YouTube, pantallaCompleta, tags, ciclo borrador/publicado/archivado, origen manual/plantilla/acta_gd | `saveAvisoCV` (`CV_DRAFT_CREATED`/`CV_EDITED`), `publicarAvisoCV` (VB), `caducarAvisosCV` (idempotente); baja/archivado vía API REST `/api/cv/avisos/[id]` |
| `plantillasCV` | v20 | Seed NSGC (arriba); CRUD administración | API REST `/api/cv/plantillas` (baja bloqueada si avisos la usan), `activarPlantillaCV` (aviso publicado instantáneo) |

Integraciones: `publicarActaEnCV(actaId)` consume `actasGD.avisoCVReferencia === "pendiente"`, crea el aviso origen `acta_gd` y marca la referencia con el id del aviso. Flags de soporte: `permiteCreacionManualCV` (MP) y `cvRequiereVistoBueno` (CF, default true). Consumidores: `app/operaciones/reservas/page.tsx` (RA), `app/comunidad/visor/page.tsx` (panel CV), `app/visor-mensajes/page.tsx` (carrusel público con próximas reservas RA). Eventos AM: `RA_BOOKING_CREATED/CANCELLED/WARRANTY_RETAINED`; `CV_DRAFT_CREATED/PUBLISHED/EDITED/ARCHIVED`.

### 9. Store + Seed — Sesión 5 NSGC (FI) + Punto Cero 2023-2024 (P2)

#### 9.0 Seed inline de `fondosFI` (store v21 → v27 con punto cero)

| Campo | Detalle |
|-------|---------|
| **Ubicación** | `lib/store.ts` → constante `FONDOS_FI_SEED` (3 fondos base NSGC) + `PUNTO_CERO_FONDO` importado de `data/finanzas/punto-cero-2324.json` |
| **Propósito** | Los 3 fondos base del NSGC sembrados vía migrate aditivo v20→v21 + fondo histórico **Cuenta Corriente** (`fondo-cc-punto-cero`, gasto_comun, saldoInicial 17082694) que cuadra el libro INGvsEGR.xlsx (P2) |
| **Registros** | `fondo-gc` (Gasto Común), `fondo-reserva` (Reserva, 5%), `fondo-amenities` (Amenities) + `fondo-cc-punto-cero` (Cuenta Corriente, saldoInicial 17082694) = **4 fondos** en seedData v27 |

Dump completo en `38 - MK - Data Dump Finanzas.md`.

#### 9.1 Colecciones store FI (operativas con históricos P2)

| Colección | Store | Contenido | Acciones repository |
|-----------|-------|-----------|---------------------|
| `fondosFI` | v21→v27 | Maestro de cajas {nombre, tipo gasto_comun/reserva/especial/amenities, porcentajeAporte? para reserva, activo, **saldoInicial?**}; saldo derivable `saldoInicial + ingresosCobros + aportes − egresos`. **P2** añade 4º fondo `fondo-cc-punto-cero` (Cuenta Corriente, saldoInicial 17082694) | `saveFondoFI` (unicidad nombre, saldoInicial validado); baja vía API REST `/api/fondos-fi/[id]` (bloqueada con movimientos imputados, incluye ingresos manuales) |
| `egresosFI` | v21→v27 | Folio `FE-####` continuo (respetando max existente), categoría sueldos/mantencion/servicios/administracion/uso_de_fondo/otro, fondo obligatorio, recurrente flag, comprobante D1, microSectoresIds, aprobacionActaGDId. **P2**: 182 históricos `fi-egr-hist-001..182` desde `data/finanzas/punto-cero-2324.json` (4 con monto 0 filtrados del libro) | `saveEgresoFI` (`FI_EGRESS_CREATED`), `retirarFondoFI`; alta/baja vía API REST `/api/egresos-fi` y `/[id]` |
| `ingresosFI` | v27 | Ingreso manual a fondo {fecha ISO, monto>0, concepto, fondoId FK, familia?}; **P2**: 44 históricos `fi-ing-hist-001..044` (1 con monto 0 filtrado) imputados a Cuenta Corriente | API REST `/api/ingresos-fi` (`FI_INGRESO_REGISTRADO`) |
| `emisionesGC` | v21 | Periodo `AAAA-MM` único, modo snapshot fijo/variable, gastoTotal, líneas {unidadId, responsablePersonaId, monto, cobroId}, fondoReservaAporte {fondoId, monto} | `emitirGastoComun` (gate "CF no cargado", responsable por unidad, prorrateo = round(gastoTotal × coeficiente), aporte % reserva, `FI_EMISION_GC`) |
| `cobrosFI` | v21 | Libro unificado: concepto gc/cuota_extraordinaria/multa_in/consumo/reserva_ra/penalizacion_ra/garantia_ra, origenModulo FI/IN/RA + origenRef, fondo, montoBase, fechaVencimiento desde diaCortePago, moras[] idempotentes por día, pagos[], diferencias[] inmutables | `aplicarMoraFI` (pro-rata, `FI_MORA_APPLIED`), `registrarPagoFI` (`FI_RECEIVE_PAYMENT` + `FI_MANUAL_DISCOUNT` si ajusta), `enviarCobranzaFI` (`FI_COBRANZA_SENT`) |

Integraciones entrantes (patrón inverso): `aplicarInfraccionIN` crea cobro `multa_in` (% GC resuelto contra último GC emitido de la unidad) y materializa `cargoFIReferencia`; `saveProyectoMT` valida `fondoFinanciamientoId` contra fondosFI y saldo ≥ presupuesto; `saveReservaRA`/`cancelarReservaRA`/`retenerGarantiaRA` crean cobros del fondo amenities y materializan `cargoFIReferencia`; gate de morosidad RA activo vía deuda vencida en unidades vinculadas. Helpers puros en `lib/finanzas-utils.ts`. Consumidores: `app/finanzas/gastos-comunes/page.tsx`, `app/finanzas/pagos/page.tsx`. Eventos AM: los listados arriba.

---

### 10. Store + Seed — Sesión 6 NSGC (PE)

#### 10.1 Nuevos seeds en `admin/maestros.ts` (store v22)

| Maestro | ID pattern | Registros | Consumidor |
|---------|-----------|-----------|------------|
| `ASIGNACION_FAMILIAR` → `maestros.asignacionFamiliar` | `asf-<tramo>` | 4 tramos con monto y rango de rentas | Fichas PE (`asignacionFamiliarId`) |
| `JORNADAS` → `maestros.jornadas` | `j-<slug>` | Mañana / Tarde / Noche | Visitas, contratistas, cierre de turno |
| `COURIERS` → `maestros.couriers` | `cour-<slug>` | Chilexpress, Starken, PedidosYa, Uber Flash, Correos Chile, Otro | Encomiendas |
| `CONTRATISTAS` → `maestros.contratistas` | `cont-<slug>` | 4 empresas autorizadas con rubro/teléfono | Ingresos de contratistas |

Cierra el pendiente D3/MA: la colección legal `asignacionFamiliar` ya referenciable por fichas. `removeMaestro` bloquea estos maestros en uso.

#### 10.2 Colecciones store PE (vacías salvo maestros)

| Colección | Store | Contenido | Acciones repository |
|-----------|-------|-----------|---------------------|
| `bitacoraVisitasPE` | v22 | Visitas con jornada FK, pre-agenda o sin aviso, hora sellada al ingresar | `saveBitacoraVisitaPE`, `ingresarBitacoraVisitaPE`, `removeBitacoraVisitaPE` (bloquea ingresadas) |
| `encomiendasPE` | v22 | Courier FK + evidencia D1 + retiro registrado | `saveEncomiendaPE` (`PE_ENCOMIENDA_RECIBIDA`), `registrarRetiroEncomiendaPE`, `removeEncomiendaPE` |
| `ingresosContratistasPE` | v22 | Contratista FK, motivo obligatorio ≥5, agendadoPor residente/admin | `saveIngresoContratistaPE`, `confirmarIngresoContratistaPE`, `removeIngresoContratistaPE` |
| `proveedoresPE` | v22 | RUT validado, nombre único, rubro, activo | `saveProveedorPE` (dedupe); baja vía API REST `/api/pe/proveedores/[id]` (bloqueada con historial) |
| `mantencionesPreventivasPE` | v22 | Ciclo {periodicidadMeses, proximaFecha, alertaDiasAntes} | `saveMantencionPE`; baja vía API REST `/api/pe/mantenciones/[id]` |
| `visitasTecnicasPE` | v22 | Libro inmutable; reprograma la mantención vinculada | `registrarVisitaTecnicaPE` (`PE_VISITA_TECNICA`) |
| `cierresTurnoPE` | v22 | Protocolo anti-negligencia, checklist snapshot por jornada, historialCambios inmutable | `cerrarTurnoPE` (notify admin + copia trabajador); edición vía API REST `PUT /api/pe/cierres-turno/[id]` (`PE_CIERRE_EDITADO`); baja vía `DELETE /api/pe/cierres-turno/[id]` (solo día en curso o TEST) |
| `proyeccionesPE` | v22 | Proyección feriados→costos enviada a FI con `liquidacionPLReferencia:"pendiente"` | `enviarProyeccionCostoFI` (`PE_PROYECCION_ENVIADA`) |

Profundización aditiva de `ExtensionLaboralSchema` dentro de `personas` (FKs legales validadas en `savePersona`; evento `PE_FICHA_SAVED`). Helpers puros en `lib/personal-utils.ts`. Consumidores: `/personas/personal`, `/operaciones/bitacora`, `/operaciones/proveedores`. Dump completo en `39 - MK - Data Dump Personal y Servicios.md`.

---

## 🔗 Mapa de Dependencias

```
maestros.ts (RAÍZ - sin dependencias)
    │
    ├──→ estructura.ts (importa: UnidadEtiqueta de maestros)
    │       └──→ [unidades u-* incluidas las plazas u-E-*]
    │
    ├──→ admin/maestros.ts + admin/configuracion.ts (Rank 0, seed dual MA/CF)
    │
    └──→ comunidad/
            ├──→ personas.ts (importa: ESTADOS_OCUPACION de maestros,
            │                 unidades de inventario)
            └──→ vinculos.ts (importa: personas + unidades + estadosInmobiliarios)

lib/store.ts consume TODOS los seeds anteriores y añade las colecciones
PI/AD/GD vacías por diseño (v13) + CO/GE de la Sesión 2 (v14/v15):
plantillasCO (sembrada), enviosCO, mensajesBuzonCO, solicitudesGE.
(`documentosCO` se retiró el 2026-11-07: el Archivo de Documentos de la
comunidad, entidad `Documento` de AD, es la única lista documental.)
```

---

## 🚀 Hoja de Ruta: Migración a Backend Real

Cuando se conecte cada módulo al backend NestJS, este es el orden sugerido:

| Prioridad | Dato semilla | Endpoint | Módulos afectados |
|-----------|-------------------|--------------------|--------------------|
| 🔴 1 | `maestros.ts` + `admin/` | `GET /api/maestros/*`, `GET /api/configuracion` | **TODOS** (transversales) |
| 🟠 2 | `estructura.ts` | `GET /api/inventario/tipos-unidad`, `GET /api/inventario/sectores`, `GET /api/inventario/unidades` | Inventario, Métricas |
| 🟡 3 | `personas.ts` | `GET /api/comunidad/personas` | Maestro Personas, Directorio, AD |
| 🟢 4 | `vinculos.ts` | `GET /api/comunidad/vinculos` | VU, PI (trigger portal) |
| 🟢 5 | Colecciones store PI/AD/GD | `/api/portal/*`, `/api/admin/controles/*`, `/api/directiva/actas` | Portal, Gestión, Directiva |

> **Regla de oro:** la base es la fuente. `data/` solo alimenta el seeder; un dato que no está en la base no existe para la aplicación, y ninguna pantalla debe mostrar datos que no vengan de la base.

---

*Última actualización: 25 de Agosto 2026 — Sesión 6 NSGC (seeds maestros legales/operativos PE + colecciones store PE v22)*
*Generado para trazabilidad del proyecto Compass/NSGC*

---

### 12. Plataforma P3 — C2-final + D5 (26/08/2026)

**C2-final (store v26)**: `data/admin/configuracion.ts` y `lib/schemas.ts:ConfiguracionGlobalSchema` **dejan de exponer** `smtpPassword` y `claveEliminacionMaestro`. El seed `configuracionDefault` ya no siembra secretos; viven solo como env servidor `SMTP_PASSWORD` / `CLAVE_ELIMINACION_MAESTRO` (documentadas en `.env.example`). `STORE_VERSION` 26 con `migrate` que borra ambas keys del persistido v25 sin romper el resto (patrón v8). `partialize` simplificado — persiste `configuracion` tal cual. UI `/admin/configuracion` tabs SMTP y Operación muestran nota "Gestionado por el servidor" sin `<Input type="password">`.

**D5 aviso duplicados (no bloqueante)**: formularios `app/inventario/tipos/page.tsx` (TU `nombre`), `app/inventario/estructura/page.tsx` (EF `macroSectores`/`microSectores` `nombre`+`etiqueta`) y `components/comunidad/formulario-persona.tsx` (MP `nombreCompleto`) detectan duplicado existente en el store (case-insensitive trim, excluyendo propio `id` en edición) y piden `window.confirm` advisory "¿Deseas continuar? (D5: repetidos permitidos)" — confirmar persiste, cancelar aborta. Store sigue permitiendo repetidos si se llama directo (`save*` sin bloqueo).

---

### 11. Store + Seed — Sesión 7 NSGC (PL + CT + RE)

Colecciones transaccionales nuevas (nacen vacías, sin seeds estáticos). Bumps v23→v24→v25 con migrate aditivo.

| Colección | Store | Contenido | Acciones repository |
|-----------|-------|-----------|---------------------|
| `liquidacionesPL` | v23 | Snapshot LIQ: haberes §1.1, gratificación tope, descuentos AFP/salud/SIS/cesantía/APV, totales de control, `egresoFIReferencia`, `proyeccionPEReferencia` | API REST `/api/liquidaciones`: `POST` genera, `POST /[id]/confirmar` crea el egreso FI sueldos y `DELETE /[id]` elimina solo borrador |
| `adelantosPL` | v23 | Folio `ADE-####`, glosa obligatoria, ciclo pendiente→descontado amarrado a LIQ | `saveAdelantoPL` (notify trabajador), `removeAdelantoPL` |
| `certificadosCT` | v24 | Folio `CT-####` + código `VC-XXXXXXXX`, 4 tipologías con gates, snapshot del PDF emitido, firma por referencia D1 | `generarCertificadoCT`, `removeCertificadoCT` (historial inmutable salvo TEST) |
| `reportesRE` | v25 | Bloques gastos_mes/bitacora_seguridad/morosidad/consumo_insumos con payloadSnapshot inmutable; segmento EF+MP+tenencia; distribución idempotente | `registrarVistaDashboardRE`, `generarReporteRE`, `distribuirReporteRE` (resuelve destinatarios vigentes); baja vía API REST `/api/reportes-re/[id]` |

Extensión aditiva CF: parámetros legales `ufMensual/ingresoMinimoMensual/topeGratificacionLegal/tasaSIS` (opcionales, auditados `CF_UPDATE_PARAM`). Extensión aditiva PE: `datosLaborales.sueldoBase`. Motor documental **pdfmake** instalado (`lib/pdf-utils.ts`): el binario PDF y la firma viven solo en memoria del documento (D1). Helpers puros en `lib/pl-utils.ts` y `lib/reporteria-utils.ts`. Consumidores: `/finanzas/remuneraciones`, `/comunidad/certificados`, `/admin/reporteria`. Dump completo en `40 - MK - Data Dump Remuneraciones, Certificados y Reportería.md`.

### 13. Plataforma P4 — B3 Autorización por Roles (27/08/2026 — AU §4, RP, D3)

No bump de `STORE_VERSION` (permanece 26) — fundamento Prisma + authz server-side.

| Archivo | Ruta | Propósito | Consumers |
|---------|------|-----------|-----------|
| `prisma/schema.prisma` | `k0mp4ss_fe/apps/web/prisma/schema.prisma` | Modelos `Usuario`/`Membresia` (B3) + 66 previos con `comunidadId` | `lib/prisma.ts`, `lib/repos`, `seed-authz` |
| `lib/authz.ts` | `k0mp4ss_fe/apps/web/lib/authz.ts` | Matriz pura `puede(rol,accion,recurso)` + `tienePermiso(roles,accion,recurso)` — 5 roles RP, 5 acciones, recursos `FI/MP/PE/PL/CT/RE/IR/admin:usuarios/backup` | `app/api/admin/usuarios`, `app/api/backup`, tests |
| `lib/seed-authz.ts` | `k0mp4ss_fe/apps/web/lib/seed-authz.ts` | Helper `seedUsuariosMembresias()` idempotente: 2 comunidades (`comunidad-a`/`b`) + 5 usuarios TEST + 6 membresias (admin en A+B) | `/api/admin/seed-authz`, `/admin/qa-lab` |
| `lib/repos/index.ts` | `k0mp4ss_fe/apps/web/lib/repos/index.ts` | Expone `usuarios` global + `membresias` scoped por `comunidadId` (D3) | Handlers, tests |
| `app/api/admin/usuarios/route.ts` | `k0mp4ss_fe/apps/web/app/api/admin/usuarios/route.ts` | `GET ?comunidadId=` lista membresias+usuarios scoped, gate `puede(rol,"ver","admin:usuarios")` (solo `administrador`) — 401/400/403/200 | Admin UI / tests |
| `app/api/admin/seed-authz/route.ts` | `k0mp4ss_fe/apps/web/app/api/admin/seed-authz/route.ts` | `POST` seed dev B3 (admin-only tras seed, legacy bypass si `sub===ADMIN_EMAIL`) | QA Lab botón 👥 |

**Modelos Prisma (B3):**

| Model | Campos clave | Índices/Constraints |
|-------|--------------|---------------------|
| `Usuario` | `id cuid, email @unique, personaId? (0..1→MP), activo Boolean @default(true)` | `email @unique` global |
| `Membresia` | `id cuid, usuarioId FK Usuario Cascade, comunidadId FK Comunidad Cascade, rol String, createdAt` | `@@unique([usuarioId, comunidadId])`, `@@index([comunidadId])`, `@@index([usuarioId])` |

**Seed TEST (idempotente):**

| Comunidad | id | slug | Usuarios (rol) |
|-----------|----|------|----------------|
| Los Aromos TEST | `comunidad-a` | `los-aromos-test` | `admin@test.cl` (`administrador`), `comite@test.cl` (`comite`), `conserjeria@test.cl` (`conserjeria`), `residente@test.cl` (`residente`), `mantencion@test.cl` (`mantencion`) |
| Las Palmas TEST | `comunidad-b` | `las-palmas-test` | `admin@test.cl` (`administrador` en B también) |

**Matriz `puede()` (extracto RP):** `administrador` wildcard true; `comite` ver FI/balance/centro mando; `conserjeria` bitácora/cierre/directorio sin FI; `residente` CT propio/IR mantenimiento pero no IR interno/admin; `mantencion` MT + IR interno. Ver `lib/authz.ts:19` tabla completa y `lib/authz.test.ts` 12 suites.

**Mapa repos:** `crearRepositorio(comunidadId)` scopéa `membresias` (C1b) + `fondosFI/proveedoresPE` etc. Aislamiento A/B verificado en `lib/repos/repos.authz.test.ts` (6) y `test/api-admin-usuarios.test.ts` (6 endpoint 403/200).

**Hoja de ruta migración backend:** `prisma generate` crea cliente NestJS futuro; `authz` es sustituible por guard ABAC sin cambiar handlers.

### 14. Plataforma P5 — Auth.js + Rate Limit D-v (27/08/2026 — AU §3, C-extra-3)

No bump de `STORE_VERSION` (permanece 26) — reemplazo del scaffold HMAC por Auth.js JWT.

| Archivo | Ruta | Propósito | Consumers |
|---------|------|-----------|-----------|
| `lib/auth.config.ts` | `k0mp4ss_fe/apps/web/lib/auth.config.ts` | Config edge-safe Auth.js: `session {strategy: "jwt", maxAge 30d}`, `pages.signIn = "/ingresar"`, `trustHost: true`, `callbacks.session → session.user.id = token.sub` | `proxy.ts` (edge), `lib/auth.ts` |
| `lib/auth.ts` | `k0mp4ss_fe/apps/web/lib/auth.ts` | Instancia Node `NextAuth({...authConfig, adapter, providers: [Credentials]})`: `authorize` valida `Usuario.passwordHash` (bcrypt) + `activo`, aplica `lib/rate-limit.ts`, `sub = Usuario.id`, `handlers`/`auth`/`signIn`/`signOut` | `app/api/auth/[...nextauth]/route.ts`, `app/api/admin/*`, `app/api/backup`, tests |
| `lib/auth-adapter.ts` | `k0mp4ss_fe/apps/web/lib/auth-adapter.ts` | Contrato `Adapter` (next-auth/adapters) sobre Prisma/`Usuario` (mapea `getUserByEmail`/`getUser`/…; Account/Session/VerificationToken no-op) | `lib/auth.ts` |
| `lib/rate-limit.ts` | `k0mp4ss_fe/apps/web/lib/rate-limit.ts` | D-v persistente: `excedeIntentos`/`registrarFallo`/`limpiarIntentos` (10 fallos/15 min por `clave`, `await` Prisma, cleanup oportunista) | `lib/auth.ts:authorize`, tests |
| `test/helpers/sesion-authjs.ts` | `k0mp4ss_fe/apps/web/test/helpers/sesion-authjs.ts` | Minta cookies `authjs.session-token` reales vía `@auth/core/jwt.encode` (HKDF `AUTH_SECRET`+salt) | `test/auth/proxy.test.ts`, `test/api-admin-usuarios.test.ts`, `test/api-backup-authz.test.ts` |

**Modelos Prisma (P5 — migración `20260827140912_authjs_password_ratelimit`):**

| Model | Campos clave | Índices/Constraints |
|-------|--------------|---------------------|
| `Usuario` | `+ passwordHash String? (bcrypt P5)` | `email @unique` global |
| `RateLimitAttempt` | `id cuid, clave String (IP), createdAt DateTime @default(now())` | `@@index([clave, createdAt])` |

**Seed TEST (password P5):** `admin@test.cl` etc. ahora con `passwordHash = bcrypt("test1234")`; `lib/seed-authz.ts` + `scripts/seed-authz.mjs` idempotentes (`npm run seed:authz` primer arranque).

**Sesión de prueba (test):** cookie `authjs.session-token` (dev http) / `__Secure-authjs.session-token` (prod https), JWE `A256CBC-HS512` con `AUTH_SECRET` (HKDF). Flujo login: `GET /api/auth/csrf` → `POST /api/auth/callback/credentials` (`X-Auth-Return-Redirect: 1`, respuesta `{url}` con `code=credentials|rate_limited`). Ver `test/auth/api-auth.test.ts` (8 integración CSRF) y `test/auth/rate-limit.test.ts` (5 D-v).

**Hoja de ruta:** adapter custom inactivo con JWT+credentials (listo para OAuth futuro sin duplicar modelos).

### 15. Datos de demo en BD — `scripts/seed-demo-consistente.ts` (2026-11-02)

| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/scripts/seed-demo-consistente.ts` |
| **Comando** | `npm run db:demo-consistente [-- --comunidad-id=comunidad-a]` (desde `k0mp4ss_fe/apps/web`) |
| **Propósito** | Dejar la comunidad de demo con números redondos y coherentes entre sí: antes las pantallas de finanzas y operaciones mostraban tablas vacías mientras la estructura física tenía datos a medias (3 locales, 83 estacionamientos, 1 amenity) |
| **Naturaleza** | **No vive en `data/`**: escribe en la base vía Prisma. Determinista (PRNG `mulberry32` con semilla `20261102`), idempotente (todo es `upsert` por id determinista, incluso la portería, cuyo id lleva la fecha del día) y **aditivo**: no borra personas con login (`p-3`…`p-7`, `p-arrendatario-1`) ni unidades contrato de `seed-authz`, `e2e/` o `test/`; solo purga artefactos de QA `test-*` |
| **RUT** | Válidos por construcción: el dígito verificador se calcula con el mismo algoritmo de `lib/rut.ts`, nunca se escribe a mano. El script termina con un conteo de RUT válidos y sale con código 1 si alguno falla |
| **Dependencia** | La comunidad debe existir antes (`npm run seed:authz`); si no existe, aborta con mensaje |

**Estructura física resultante**

| Qué | Cantidad | IDs / detalle |
|-----|----------|---------------|
| Macro-sectores | 5 edificios + comercial + estacionamientos | `torre-a`…`torre-e` rotulados «Edificio 1»…«Edificio 5», `comercial` «Sector Comercial», `estacionamientos` |
| Departamentos | **80** | `piso-torre-*` (4 por piso × 4 pisos × 5 edificios); los crea otro seed, este script solo los cuenta y los usa como destino |
| Locales | **4** | `u-LC-01`…`u-LC-04` (L-01 120 m² 5 %; L-02…L-04 60 m² 2,5 %), sector `piso-comercial-1`, rol SII `999-01`…`999-04` |
| Estacionamientos | **100** | `u-E-001`…`u-E-100`: **80 privados** (`tipo-es-1`, prorrateo 0,5 %) + **20 de visita** (`u-E-081`…`u-E-100`, `tipo-es-visita`, prorrateo 0, estado `comun`, sin gasto común) |
| Amenities | **4** | `ra-quincho-1` y `ra-quincho-2` (aforo 20, tarifa $15.000, garantía $30.000, bloque 3 h), `ra-salon-eventos` (aforo 80, $45.000, garantía $120.000, bloque 6 h), `ra-piscina` (aforo 40, gratis, bloque 2 h); anticipación 2 días, cancelación tardía 1 día con penalización $7.500 |
| Reservas RA | **0** | El seed no crea reservas: `/admin/reservas` nace vacío hasta que alguien reserva un elemento que exija autorización |

**Personas y ocupación**

| Qué | Cantidad | Regla |
|-----|----------|-------|
| Dueños | **73** | Cada uno con al menos una propiedad y rol `propietario`; el script verifica que no quede dueño sin unidad |
| Departamentos arrendados | **32** | 40 % de los 80: el resto (48) lo ocupa su dueño. `u-A-101` queda arrendada a `p-arrendatario-1` |
| Arrendatarios | `p-arr-01`… | Personas creadas por el seed; `p-arrendatario-1` es además secretario de la directiva |
| Directiva | 3 cargos | `p-5`, `p-1`, `p-6` con `datosGobernanza` y fecha de asunción 2025-03-01 |
| Trabajadores | **3** | `p-trab-conserje`, `p-trab-mayordomo`, `p-trab-aseo` con ficha laboral |

**Finanzas, servicios y portería**

| Qué | Cantidad | Detalle |
|-----|----------|---------|
| Fondos | **4** | `fondo-gc` (saldo inicial $3.450.000), `fondo-reserva` ($12.800.000, aporte 5 %), `fondo-amenities` ($1.250.000), `fondo-cc-punto-cero` ($17.082.694) |
| Emisiones de gasto común | **3** | Periodos `2026-08`, `2026-09`, `2026-10` en modo fijo, sobre deptos + locales + estacionamientos privados, con aporte de 5 % al fondo de reserva |
| Cobros | 1 por unidad y periodo + 8 multas | `cobro-<periodo>-<unidadId>`; las multas son `cobro-multa-001`…`008` (2 de cada 3 pagadas) |
| Infracciones | **8** | `inf-2026-001`…`008`, folio `IN-2026-001`…, sobre los primeros 8 departamentos, con cargo `multa_in` asociado |
| Nóminas | **3** | Liquidaciones en borrador del periodo `2026-10` (una por trabajador) |
| Proveedores | **6** | `prv-hidropack`, `prv-ascensores`, `prv-edificio`, `prv-aseo`, `prv-jardin`, `prv-seguridad` |
| Mantenciones preventivas | **6** | `mant-hidropack`, `mant-ascensores`, `mant-edificio`, `mant-aseo`, `mant-jardin`, `mant-seguridad` (vencimientos entre noviembre y diciembre de 2026) |
| Visitas técnicas | **6** | `vis-01`…`vis-06`, del 13 al 29 de octubre de 2026 |
| Visitas de portería | **22** | Del **día de la corrida**: 18 ingresadas, 2 agendadas y 2 canceladas; las «sin aviso» que ingresan quedan con autorización telefónica y su hora de gestión |
| Encomiendas | **11** | 9 del día (6 por retirar y 3 retiradas) + 2 recibidas el día anterior y aún pendientes: el panel cuenta las pendientes sin importar el día |
| Ingresos de contratistas | **6** | 4 `ingresado` y 2 `agendado`, atados a los proveedores sembrados; el maestro `contratistas` espeja esos ids para que la puerta muestre el nombre y no el id crudo |

Patrones de id de portería: `vis-<AAAA-MM-DD>-NN`, `enc-<AAAA-MM-DD>-NN`. La fecha es **la del día en que corre el script**, no una constante, porque el panel «Foto del día · Operaciones» del dashboard compara contra hoy. Al terminar, el script imprime un reporte con los conteos verificados (departamentos, dueños, arrendadas, locales, estacionamientos, amenities, emisiones, cobros, nóminas, proveedores, mantenciones, visitas técnicas, infracciones y movimiento de portería del día).

> **Nota**: los datos de `data/` son la semilla del poblamiento `seed-db-from-data`; el dataset de demo en base es otro y deja **184 unidades** (80 deptos + 4 locales + 100 plazas). Los conteos difieren del dump de `29 - MK - Data Dump Inventario.md` (83 unidades) porque son datasets distintos.

### 16. Archivo de documentos de la comunidad — `data/comunidad/documentos-archivo.ts` (06/11/2026)

| Campo | Detalle |
|-------|---------|
| **Ruta** | `k0mp4ss_fe/apps/web/data/comunidad/documentos-archivo.ts` |
| **Propósito** | Las cuatro filas con las que `/comunidad/archivo` nace con datos (AD/F35 serie A, T9): tres documentos **legales** con su referencia auténtica y una **circular comunitaria**. Sin esta semilla la pantalla queda vacía aunque el archivo exista. |
| **Export** | `documentosArchivo: DocumentoArchivoSeed[]` (4 registros). `DocumentoArchivoSeed` = `DocumentoArchivo` del dominio + `version` fija en `1` (la asigna el servidor para las altas nuevas) + `subidoPorPersonaId: null` (columna sin FK a propósito: la procedencia sobrevive a una fusión o baja del padrón). |
| **Consumidor** | `scripts/seed-db-from-data.ts`: upsert idempotente por id con la **misma comunidad destino** que el resto de la semilla (`--comunidad-id`, `COMUNIDAD_ID` o la primera comunidad; el archivo no declara `comunidadId`). El reporte final del script cuenta `documentos`. |
| **Naturaleza** | Datos **semilla**, no mocks de UI: la pantalla lee de `/api/documentos` (tabla `documentos`). Los legales son append-only: la semilla no reemplaza versiones, solo crea la v1. |

| id | naturaleza · tipoDocumental | glosa | referenciaAutentica | archivo |
|----|-----------------------------|-------|---------------------|---------|
| `doc-archivo-reglamento-copropiedad` | legal · `reglamento-copropiedad` | Reglamento de copropiedad vigente y sus modificaciones | Conservador de Bienes Raíces de Santiago, inscripción 4521 del año 2026 | `/archivo-documentos/reglamento-copropiedad.pdf` · 5 KB · vigente desde `2026-01-15` |
| `doc-archivo-acta-asamblea-2026` | legal · `actas-asamblea` | Acta de asamblea ordinaria de marzo 2026 | Notaría 4ª de Santiago, fojas 12, 15-03-2026 | `/archivo-documentos/acta-asamblea-2026.pdf` · 4 KB · vigente desde `2026-03-15` |
| `doc-archivo-poliza-seguro-2026` | legal · `polizas-seguro` | Póliza de seguro de áreas comunes 2026 | Póliza POL-2026-004871, corredora inscrita en la CMF | `/archivo-documentos/poliza-seguro.pdf` · 4 KB · vigente desde `2026-01-01` |
| `doc-archivo-circular-emergencia` | comunitario · `otros` | Circular del plan de emergencia | **sin referencia** (solo lo legal la exige) | `https://www.youtube.com/watch?v=dQw4w9WgXcQ` · 0 KB · vigente desde `2026-04-01` |

**Origen de los PDF.** Los tres documentos legales apuntan a PDF **sintéticos** servidos desde `public/archivo-documentos/` (`reglamento-copropiedad.pdf`, `acta-asamblea-2026.pdf`, `poliza-seguro.pdf`). Cada uno dice **«DOCUMENTO DE PRUEBA — SIN VALOR LEGAL»** dos veces y se reemplaza por el documento real antes de producción. El `archivoTamanoKB` de la semilla es el tamaño redondeado de esos archivos.

**El cuarto PDF no lo usa ninguna fila.** `public/archivo-documentos/circular-comunidad.pdf` (4.675 bytes) también es un PDF sintético de prueba, pero la semilla no lo referencia: la fila comunitaria apunta a la URL del colorín (ver abajo). Queda en el repo como material de prueba y no se sirve desde el archivo; si se quiere un documento comunitario real, hay que cambiar el `archivoUrl` de esa fila por `/archivo-documentos/circular-comunidad.pdf` y ajustar `archivoTamanoKB` a 5.

**La fila comunitaria es la broma.** `doc-archivo-circular-emergencia` tiene como `archivoUrl` la URL del video `dQw4w9WgXcQ` **por decisión del owner** (L6 del plan de la serie A): no es un documento, es la fila de chiste para demostrar que lo comunitario se publica sin referencia. Se conservan `archivoNombre` (`plan-de-emergencia.pdf`) y `archivoTipoMime` (`application/pdf`) porque esas columnas son obligatorias; el tamaño va en `0` porque no hay binario medible. La pestaña «Biblioteca» de Comunicación **ya se retiró** (T11 de la misma serie): este archivo es la única lista de documentos de la UI.

**Riesgo de prueba:** la semilla deja el archivo con un solo registro por tipo, así que la marca «Vigente» de los legales se ve siempre en la v1; la marca «Reemplazado» aparece recién con una v2 real (la unidad A1 ya prueba esa regla en `test/api/documentos-archivo.test.ts`).

*Última actualización: 07 de Noviembre 2026 — sección 16 completada: el cuarto PDF de `public/archivo-documentos/` no lo referencia ninguna fila y la retirada de la pestaña «Biblioteca» ya ocurrió*
*Anterior: 06 de Noviembre 2026 — sección 16: semilla del archivo de documentos de la comunidad (3 legales + 1 circular comunitaria)*

### 17. Set 2 de carga — escenario ficticio en nueve planillas (03/12/2026)

> Este dataset **no** se siembra con `seed-db-from-data`: entra por la pantalla
> `/admin/carga-inicial` (los nueve CSV de `k0mp4ss_fe/apps/web/data/set2-carga/`). Es el juego de datos con el
> que se hacen las pruebas manuales del sistema en Set 2.

| Campo | Detalle |
|-------|---------|
| **Fuente única** | `k0mp4ss_fe/apps/web/scripts/set2-escenario.ts` — define unidades, personas, vínculos, movimientos, saldos, pagos y personal. No toca la base ni el disco. |
| **Generador** | `npm run set2:csv` (`scripts/generar-set2-carga.ts`) escribe los nueve archivos en `k0mp4ss_fe/apps/web/data/set2-carga/` (versionados). |
| **Complementos** | `npm run set2:complementos` (`scripts/seed-set2-complementos.ts`) corre **después** de la carga: nóminas en borrador, cargos de la directiva y enlace de las cuentas TEST con su ficha. La ficha laboral ya entra por `03-personal.csv`. |
| **Guardián** | `test/set2-carga.test.ts` (15 casos): escenario pedido, cada fila pasa la validación real del importador y los CSV versionados coinciden byte a byte con el generador. |
| **Documentación operativa** | `data/set2-carga/00-LEEME.md` (índice de los archivos y su orden), manual **44** (checklist del administrador) y `odd/pruebas-manuales/00-LEEME.md` (guía local: orden, conteos y trampas). |

| Archivo | Filas | Contenido |
|---------|-------|-----------|
| `01-estructura.csv` | 157 | 80 departamentos (5 edificios × 4 pisos × 4 deptos), 4 locales en un mismo sector, 73 estacionamientos privados. Incluye las seis columnas opcionales de medidores (84 unidades con servicios). Prorrateo = metraje / metraje total. |
| `02-personas.csv` | 114 | 73 dueños, 33 arrendatarios, 4 ocupantes y 4 personas de servicio nuevas. El administrador es una de las 73 personas dueñas (roles `propietario|residente|personal`): una sola ficha, un solo RUT. |
| `03-personal.csv` | 5 | Ficha laboral (cargo, fecha de ingreso, contrato, AFP, previsión, jornada y sueldo) del administrador, el nochero de domingo y los tres conserjes. Se sube después de `02-personas`. |
| `04-vinculos.csv` | 198 | 157 propietarios (uno por unidad), 33 arrendatarios, 4 copropietarios y 4 ocupantes. |
| `05-egresos.csv` | 57 | Gastos 2026-06 a 2026-11: mantención, servicios básicos, aseo, jardinería, seguros y amenities, imputados a los tres fondos. |
| `06-ingresos.csv` | 25 | Recaudación, arriendos, multas, intereses y un reembolso del seguro. |
| `07-saldos.csv` | 28 | Deuda de apertura al 2026-10-15 (24 deptos, 2 locales, 2 estacionamientos). Crea un `CobroFI` por unidad. |
| `08-pagos-historicos.csv` | 16 | Pagos de octubre de 2026 que se anexan al cobro de saldo de apertura. La mitad paga completo; el resto abona una parte. |
| `09-medidores.csv` | 84 | Agua, luz y gas de las 80 unidades residenciales y los 4 locales (los estacionamientos no tienen suministro). **Opcional**: el `01` ya trae los medidores; este bloque sirve para actualizarlos o para una estructura ya cargada. |

**Cómo se carga en Set 2** (después de `wipe` + `seed`, con el cliente de Prisma de Postgres):

1. `/admin/carga-inicial` → subir las planillas: `01` (con medidores) → `02` → `03` → `04` →
   `05` → `06` → `07` → `08`. El `03` va después de personas porque la ficha laboral se cuelga de
   una persona del padrón; los pagos históricos van después de los saldos de apertura porque el
   cobro al que se anexan es el que crea el saldo (una base limpia no tiene emisión de gasto común:
   la emisión exige versión del reglamento). El `09-medidores` es opcional: el `01` ya trae los
   medidores.
2. `npm run set2:complementos` → nóminas en borrador, cargos de directiva y enlace de cuentas TEST.
3. Verificar los conteos de la tabla de arriba; el detalle operativo y las trampas están en
   `odd/pruebas-manuales/00-LEEME.md` (guía local).

**Personal de servicio**: el administrador (que además es propietario de una unidad: una sola
persona con roles `propietario|residente|personal`), el nochero de domingo (jornada de 8 h,
part-time, con salario) y tres conserjes (turno mañana, tarde y noche). La ficha laboral entra por
`03-personal.csv`; las nóminas quedan en **borrador** para 2026-09, 2026-10 y 2026-11.

**Reparto de la estructura**: los 73 estacionamientos son privados y se asignan uno por dueño; los
4 locales son dos operados por su dueño, uno en venta y uno arrendado. Los departamentos cubren
dueño residente, arriendo (con cuatro arrendatarios que pueden ver finanzas), vacante, en venta y en
mantención, más cuatro unidades con copropietario y cuatro con ocupante.

*Última actualización: 03 de Diciembre 2026 — sección 17: escenario de Set 2 de carga con sus nueve planillas (medidores incluidos), personal de servicio y guardián*
