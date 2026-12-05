# 45 — Carga masiva: qué se puede cargar en bloque y qué no

Después de sumar los bloques **Personal** (ficha laboral) y **Medidores** a la carga inicial, quedan datos que todavía
se completan pantalla por pantalla. Esta es la evaluación de cada uno: si se **puede** convertir en
una planilla, cuánto vale, cuánto cuesta y qué riesgo tiene. No es una lista de deseos: es el
registro para decidir qué se desarrolla después, con el criterio de que una planilla se justifica
cuando el dato es **repetitivo y verificable**, no cuando es un acto legal o un archivo binario.

## Lo que ya entra en bloque

Nueve planillas en `/admin/carga-inicial`: estructura, **medidores**, personas, **personal**, vínculos,
egresos, ingresos, saldos de apertura y pagos históricos. Todas con plantilla descargable, vista previa que no
escribe, recarga idempotente y validación por fila.

## La evaluación

Escala de esfuerzo: **chico** = una planilla nueva con la misma forma que las existentes; **medio** =
toca otra entidad, una regla de negocio o una pantalla; **grande** = un pipeline nuevo (archivos,
invitaciones, cálculo legal).

| Dato que hoy es manual | ¿Se puede en bloque? | Cómo sería | Valor | Esfuerzo | Riesgo / límite | Recomendación |
|---|---|---|---|---|---|---|
| **Medidores** | **Sí, hecho (04/12/2026)** | **Columnas opcionales en la planilla de estructura** (agua, luz y gas, par cliente+medidor) y, además, el bloque `09-medidores.csv` para actualizar o para estructuras que ya existen | Alto: era el dato más tedioso de completar unidad por unidad | Chico/medio, ya implementado | Las columnas son opcionales: si no vienen, los servicios existentes no se tocan; el bloque 09 hace merge y no crea unidades; `mp:importar` sólo administrador | **Hecho.** El `01` del escenario trae 84 unidades con medidores; el 09 quedó opcional. La **etiqueta de sector** sigue a mano (es del sector, no de la unidad) |
| **Cargos de directiva** (presidente, tesorero, secretario) | **Sí** | CSV `rut, cargo, fecha_asuncion, capacidad`; valida un cargo por persona y un período vigente; escribe `datosGobernanza` | Medio: son 3 a 9 filas, pero se equivocan seguido | Chico/medio | La elegibilidad (propietario/conyugue/apoderado) y el período vigente tienen reglas; el importador no debe crear el período, sólo los cargos | **Segunda candidata.** Es la deuda que queda de F62 junto con nóminas |
| **Proveedores** (PE) | **Sí** | CSV `rut, nombre, rubro, contacto, telefono, email, sitio_web`; RUT único por comunidad | Medio en comunidades con muchos proveedores | Chico | El RUT comparte espacio con el padrón de personas (ya resuelto en otros seeds); no crear desde acá las mantenciones | **Tercera candidata.** Bajo riesgo, sirve para el onboarding real |
| **Amenities reservables** (RA) | **Sí** | CSV `nombre, tipo, aforo, tarifa, garantia, duracion_bloque_horas` | Bajo/medio: son pocos (2 quinchos, salón, piscina) | Chico | Reglas de reserva (anticipación, cancelación, penalización) tienen defaults; la planilla debe declararlos o usar los de la comunidad | **Cuarta candidata.** Barata, pero no bloquea el arranque |
| **Mantenciones preventivas** (PE) | **Sí, condicionada** | CSV `proveedor_rut, descripcion, periodicidad_meses, proxima_fecha, alerta_dias_antes` | Bajo en el arranque; alto cuando la comunidad ya opera | Chico/medio | Depende de que los proveedores existan; fechas y alertas son configuración operativa | **Después de proveedores.** No es dato de onboarding |
| **Presupuesto por partidas** | **Sí, condicionada** | CSV `partida, monto` | Medio | Medio | Exige un **acuerdo aprobado** y el total debe cuadrar con el presupuesto aprobado; importar montos sin ese respaldo deja dos verdades | **No ahora.** Primero el acuerdo; después se evalúa |
| **Nóminas** (liquidaciones) | **Parcial** | No importar montos crudos: un CSV de **insumos** (período, RUT, días, bonos) que llame al mismo cálculo y deje borradores, o un botón “generar el período para todo el personal” | Medio | Medio/grande | Cálculo legal, confirmación, adelantos y cierre del período; importar montos crudos rompería la trazabilidad | **Mejor un lote que un CSV.** Es operación mensual, no arranque; F62 lo registra |
| **Cuentas de acceso** | **Técnicamente sí, pero no conviene** | CSV `rut, email, rol` que emita invitaciones | Medio | Medio/grande | Cada alta emite un enlace de un solo uso y un correo; un CSV de 100 filas dispara 100 invitaciones y hay que reportar 100 desenlaces (enviado/pendiente/fallido). Es un acto de seguridad, no un dato | **No.** Una por una, con invitación explícita |
| **Documentos del archivo** (reglamento, actas, pólizas) | **No por CSV** | Requeriría un ZIP con manifiesto (nombre, tipo, vigencia, referencia) y un pipeline de archivos | Bajo | Grande | Son binarios y documentos legales; el archivo ya tiene su carga unitaria y su validación de tipo | **No.** Se suben uno por uno |
| **Versión del reglamento** | **No** | Es un registro único con selección del documento legal de respaldo | Bajo | Chico | Es una declaración con consecuencia legal (habilita la emisión); no es una fila de planilla | **No.** Formulario, una vez |
| **Acuerdos y actas de directiva** | **No** | Votos, quórum, firmas y documentos | — | Grande | Es un acto legal con trazabilidad inmutable; una planilla no puede sustituir la firma ni el voto | **No.** Se registran en su módulo |
| **Configuración de la comunidad** | **No** | Es un registro único (nombre, RUT, dirección, firmante, SMTP) | — | Chico | No es repetitivo; ya tiene su formulario y su prueba de correo | **No.** Formulario |
| **Multas y tipos de infracción** | **No por ahora** | El catálogo son 5 faltas del sistema, ya sembradas; aplicar multas es una operación | Bajo | Chico | Las multas tienen notificación y descargo; no son un dato de arranque | **No.** Catálogo del sistema + operación |
| **Conciliación bancaria** | **Ya es masiva** | Se importa el archivo que exporta el banco, no una plantilla del sistema | — | — | Fuera del onboarding: es operación corriente | **Nada que hacer** |

## Lectura de conjunto

1. **Lo que se justifica**: medidores en la planilla de estructura y cargos de directiva. Los dos son
   datos repetitivos, verificables y con bajo riesgo; el primero ahorra la tarea más tediosa del
   onboarding y el segundo cierra la deuda de F62.
2. **Lo que se justifica después**: proveedores, amenities y mantenciones. Son baratos, pero no
   bloquean el arranque y su volumen es bajo.
3. **Lo que no conviene**: nóminas como importación de montos, cuentas de acceso como CSV,
   documentos binarios, acuerdos/actas y la versión del reglamento. Son actos legales, de seguridad o
   archivos; su costo de automatizar supera el ahorro y el riesgo es alto.
4. **Criterio para el futuro**: si un dato se repite por unidad o por persona, tiene una clave
   natural (RUT, rol SII, nombre) y su validación se puede escribir fila por fila, es candidato a
   planilla. Si es un acto (firmar, invitar, votar) o un binario, no.

*Última actualización: 03 de Diciembre 2026 — evaluación posterior al bloque Personal.*
