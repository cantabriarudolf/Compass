# Planillas del Set 2 de carga

Cada archivo se llama igual que el paso de la carga. Se suben en este orden desde
`/admin/carga-inicial`, uno por bloque, con la vista previa antes de importar:

| Paso | Archivo | Filas | Bloque | Depende de |
|---|---|---|---|---|
| 1 | `01-estructura.csv` | 157 | Estructura (incluye los medidores en las 6 columnas opcionales) | tipos y estados de ocupación |
| 2 | `02-personas.csv` | 114 | Personas | — |
| 3 | `03-personal.csv` | 5 | Personal (ficha laboral) | personas |
| 4 | `04-vinculos.csv` | 198 | Vínculos | estructura y personas |
| 5 | `05-egresos.csv` | 57 | Egresos | fondos |
| 6 | `06-ingresos.csv` | 25 | Ingresos | fondos |
| 7 | `07-saldos.csv` | 28 | Saldos de apertura | estructura y fondo de gasto común |
| 8 | `08-pagos-historicos.csv` | 16 | Pagos históricos | saldos (crean el cobro de octubre) |
| 9 (opcional) | `09-medidores.csv` | 84 | Medidores | estructura (sólo si el `01` no los trajo) |

**Notas**:

- El `01` ya trae los medidores; el `09` es **opcional**: si lo subís igual, no duplica y sólo
  actualiza los pares que trae.
- El `07-saldos` va antes del `08-pagos`: los pagos se anexan al cobro que crea el saldo.
- La plantilla que se descarga desde cada tarjeta es un **ejemplo de 3 filas** para ver el formato;
  no es el padrón. Los datos completos son estos archivos.
- Después de la carga, `npm run set2:complementos` completa nóminas, cargos de directiva y el
  enlace de las cuentas TEST.

*Generado por `npm run set2:csv` desde `scripts/set2-escenario.ts`.*
