# Análisis de Planilla de Prueba

## Estructura de la planilla (8 hojas)

| # | Hoja | Columnas | Usada por código |
|---|---|---|---|
| 1 | **INGRESOS_TALLER** | 20 columnas (N°_Ingreso...Observaciones) | Sí — `Models.Ingresos.insertar()` (10 de 20) |
| 2 | Historial_Proceso | 6 col. (Fecha_Cambio, Estado_Anterior, etc.) | No — futura |
| 3 | **Clientes** | 7 col. (ID_Cliente, Cliente, Contacto, Correo, Teléfono, WhatsApp, Observaciones) | Sí — `ListasMaestras.leer('Clientes', 'Cliente')` |
| 4 | **Centros_Costo** | 2 col. (Cliente, Centro costo) | Sí — `CentrosCosto.listar()` |
| 5 | **Equipos** | 1 col. (Marca) | Sí — `ListasMaestras.leer('Equipos', 'Marca')` |
| 6 | **Modelos** | 2 col. (Marca, Modelo) | Sí — `Modelos.listar()` |
| 7 | **Seriales** | 4 col. (Serial, Cliente, Marca, Modelo) | Sí — `Seriales.existe()`, `agregar()` |
| 8 | Listas_desplegables | 1 col. (estados de proceso) | No — solo validación manual en Sheets |

---

## Inconsistencias encontradas

### 1. Bug en código: `obtenerMarcas()` apunta a hoja inexistente
`Api.js:36` — `Services.ListasMaestras.get('Marcas', 'Marca')` busca una hoja llamada **"Marcas"** que no existe. La hoja real se llama **"Equipos"**. Si alguien llama a `obtenerMarcas()` desde el frontend, lanzará error.

### 2. Modelos huérfanos: Epson sin marca en Equipos
La hoja `Equipos` tiene: YSI, OxyGuard, Biomark, Vaki. Pero `Modelos` tiene dos modelos de **Epson** (L3150, L5190). Epson no aparece en la lista de marcas → nunca se podrá seleccionar en el dropdown → esos modelos nunca se usarán.

### 3. Seriales con Cliente/Marca/Modelo vacíos
Filas 10 y 11 de Seriales: seriales `213` y `123` sin datos en columnas B, C, D. Fueron insertadas con `registrarSiNoExiste` pero con `data` incompleto o usando un flujo viejo.

### 4. Seriales duplicados en hoja SERIALES
`"aaa"` aparece dos veces (filas 2 y 3). Vestigio del código anterior — la versión con caché en PropertiesService permitía esta race condition entre el cache check y el insert. El código nuevo con LockService debería prevenir esto, pero los datos viejos quedaron.

### 5. Desalineación de correlativo en INGRESOS_TALLER
El N°_Ingreso se reinició a `1` en algún momento (fila 21 y siguientes). Esto sugiere que el correlativo en PropertiesService fue reseteado manualmente o se perdió. Hay filas con N°_Ingreso duplicados (ej: fila 38 y 41 son ambas N° 19, fila 43 y 45 son ambas N° 21).

---

## Causa raíz del bug: serial duplicado permitido

Código actual `Models.Seriales.existe()`:

```js
const encontrado = sheet
  .createTextFinder(serial)
  .matchEntireCell(true)
  .findNext();
```

**Posibles causas:**

A) `createTextFinder` busca en las 4 columnas de la hoja SERIALES. Si busca algo que casualmente coincide con un valor en columna B/C/D, hay falso positivo (no explica el falso negativo reportado). No se acota a columna A.

B) *(Más probable)* `matchEntireCell(true)` puede fallar con ciertos tipos de datos o formatos de celda. En GAS, `createTextFinder` procesa las celdas como las ve el motor de búsqueda interno de Sheets, no como `getValues()`. Si una celda tiene un formato que interfiere, `matchEntireCell` puede no hacer match con el string de entrada.

---

## Solución propuesta

Reemplazar `existe()` con lectura directa de columna A por `getValues()` + comparación de strings normalizados:

```js
existe(serial) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('SERIALES');
  if (!sheet) throw new Error('No existe la hoja SERIALES');
  if (sheet.getLastRow() < 2) return false;

  const valores = sheet
    .getRange(2, 1, sheet.getLastRow() - 1, 1)
    .getValues()
    .flat()
    .map(v => String(v).trim());

  return valores.includes(serial);
}
```

**Ventajas:**
- Lee solo 1 columna (más rápido que el viejo `getLista()` que leía 4)
- `String(v)` normaliza números↔texto → resuelve el mismatch
- Sin dependencia de `TextFinder` ni sus particularidades
- Sin PropertiesService → sin riesgo de 9 KB

---

## Sugerencias para planilla de prueba mejor confeccionada

### Datos realistas y consistentes
- Clientes con nombres de empresas reales del rubro acuícola (no "e1", "e2")
- Seriales que sigan un patrón real (ej: "YSI-2024-001", "OXY-MFP-089")
- Eliminar datos de prueba tipo "aaa", "asd", "prueba serial", "guena"

### Completar datos faltantes
- Agregar "Epson" a la hoja Equipos, o eliminar sus modelos de Modelos
- Completar columnas B/C/D vacías en Seriales (filas 10-11)
- Eliminar seriales duplicados ("aaa" ×2)

### Agregar edge cases para prueba
| Tipo | Ejemplo |
|---|---|
| Serial que empieza con cero | `00123` |
| Serial alfanumérico con guiones | `YSI-Pro-001` |
| Serial con espacios | `MFP 135` |
| Serial muy largo | `SN-2024-Q3-LAB-OCEANO-00042` |
| Dos clientes distintos con mismo centro de costo | `e1` y `e2` → ambos `Servicio` |

### Corregir el correlativo
- Borrar los N°_Ingreso duplicados
- Sincronizar el correlativo en PropertiesService con el último valor real
