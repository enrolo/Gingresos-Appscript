# INFORME TÉCNICO — Sistema de Gestión de Taller

---

## 1. Resumen del proyecto

**Nombre:** Gestión de taller (Acuicultura)
**Tecnología:** Google Apps Script V8 + Google Sheets + clasp (CLI)
**Repositorio:** `github.com/oxyselecdepb/Gingresos-Appscript`
**Autor:** Rolando Andrade

El sistema gestiona el ingreso de equipos de medición acuícola a un taller de reparación/mantención. Permite registrar un equipo con su cliente, marca, modelo, número de serie, centro de costo y observaciones. Los datos se persisten en hojas de Google Sheets. El sistema también maneja un correlativo numérico de ingreso y mantiene un registro histórico de seriales.

**Módulos existentes (7 archivos fuente + 1 HTML):**

| Archivo | Rol |
|---|---|
| `Bootstrap.js` | Inicializa menú personalizado en la UI de Sheets |
| `Api.js` | Puente entre menús/HTML y Controllers; wrappers de funciones expuestas |
| `Controllers.js` | Prepara vistas, inyecta datos en templates, orquesta flujo de guardado |
| `Services.js` | Lógica de negocio, caché, validaciones, LockService, correlativos |
| `Models.js` | Lectura/escritura directa sobre hojas de Sheets |
| `Utils.js` | Funciones utilitarias transversales (validaciones) |
| `Mantenimiento.js` | Herramientas administrativas (sincronizar correlativo, estado del sistema) |
| `NuevoIngreso.html` | Formulario modal de ingreso de equipos |

---

## 2. Arquitectura

### 2.1 Diagrama de capas

```
┌─────────────────────────────────────────────┐
│  Google Sheets UI (menú "Taller")           │
│  onOpen() → Bootstrap.init()                │
└─────────────────┬───────────────────────────┘
                  │ llama a funciones globales
                  ▼
┌─────────────────────────────────────────────┐
│  Api.js  (capa de entrada / API wrappers)   │
│  - menuNuevoIngreso()                       │
│  - menuCambioEstado()                       │
│  - menuHistorial()                          │
│  - guardarNuevoIngreso(data)                │
│  - verEstadoSistema()                       │
│  - menuSyncCorrelativo()                    │
│  - menulimpiarCacheListas()                 │
└────────┬──────────────────┬─────────────────┘
         │                  │
         ▼                  ▼
┌──────────────┐   ┌──────────────────────────┐
│ Controllers  │   │  Mantenimiento.js        │
│ - NuevoIngr. │   │  - _sincronizarCorrel.   │
│ - CambioEst. │   │  - verEstadoSistema()    │
│ - Historial  │   └──────────────────────────┘
└──────┬───────┘
       │
       ▼
┌─────────────────────────────────────────────┐
│  Services.js  (lógica de negocio + caché)   │
│  - ListasMaestras.get/clear                 │
│  - Modelos.getPorMarca/limpiarCache         │
│  - CentrosCosto.getPorCliente/limpiarCache  │
│  - Seriales.getLista/registrarSiNoExiste    │
│  - Ingresos.guardar                         │
│  - Correlativos.getSiguiente                │
└────────┬────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────┐
│  Models.js  (acceso a datos)                │
│  - ListasMaestras.leer                      │
│  - Ingresos.insertar                        │
│  - Modelos.listar                           │
│  - CentrosCosto.listar                      │
│  - Seriales.listar / agregar                │
└────────┬────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────┐
│  Google Sheets (hojas de cálculo)           │
│  - INGRESOS_TALLER                          │
│  - CLIENTES (columna "Cliente")             │
│  - EQUIPOS (columna "Marca")                │
│  - MODELOS (columnas Marca, Modelo)         │
│  - CENTROS_COSTO (columnas Cliente, Centro) │
│  - SERIALES (4 columnas)                    │
└─────────────────────────────────────────────┘
```

### 2.2 Dependencias entre módulos

```
Bootstrap → Api
Api → Controllers, Mantenimiento
Api → Services.ListasMaestras (obtenerClientes, obtenerMarcas)
Controllers → Services (ListasMaestras, Modelos, CentrosCosto, Ingresos, Seriales)
Services → Models (todas las operaciones de lectura/escritura)
Services → Utils.Validaciones
Services → PropertiesService (caché)
Services → LockService (concurrencia)
Mantenimiento → SpreadsheetApp, PropertiesService
```

### 2.3 Hojas de Google Sheets referenciadas

| Hoja | Columnas clave | Uso |
|---|---|---|
| `INGRESOS_TALLER` | N°_Ingreso, Cliente, ID_Cliente, Marca, Modelo, Serial_Equipo, Estado_Proceso, Centro_Costo, Fecha_Ingreso, Observaciones | Tabla principal de ingresos |
| `CLIENTES` | Cliente | Lista maestra de clientes |
| `EQUIPOS` | Marca | Lista maestra de marcas |
| `MODELOS` | [Marca, Modelo] | Relación marca→modelos |
| `CENTROS_COSTO` | [Cliente, Centro] | Relación cliente→centros de costo |
| `SERIALES` | [Serial, Cliente, Marca, Modelo] (4 col.) | Registro de seriales únicos |

---

## 3. Flujo de datos

### 3.1 Flujo de carga (apertura del formulario)

```
1. Usuario abre Google Sheet
2. onOpen() → Bootstrap.init() → crea menú "Taller"
3. Usuario hace clic en "Nuevo Ingreso"
4. Google Sheets → menuNuevoIngreso() en Api.js
5. Api.js → Controllers.NuevoIngreso.abrir()
6. Controller llama a Services en paralelo:
   - Services.ListasMaestras.get('Clientes', 'Cliente')
   - Services.ListasMaestras.get('Equipos', 'Marca')
   - Services.Modelos.getPorMarca()
   - Services.CentrosCosto.getPorCliente()
7. Cada Service:
   a. Verifica PropertiesService (caché)
   b. Si no hay caché → Models leer hoja de Sheets
   c. Guarda en PropertiesService
   d. Retorna datos
8. Controller inyecta datos en NuevoIngreso.html vía template
9. HtmlService.evaluate() → showModalDialog()
10. HTML renderiza dropdowns de cliente, marca, modelo, centro de costo
11. Eventos onchange vinculan dropdowns (cascada)
```

### 3.2 Flujo de guardado (submit del formulario)

```
1. Usuario llena campos y presiona "Guardar"
2. HTML: validación client-side (campos vacíos)
3. HTML: bloqueo anti-doble-clic (flag guardando, botón disabled)
4. google.script.run.guardarNuevoIngreso(data)
5. Api.js → Controllers.NuevoIngreso.guardar(data)
6. Controller: validación de campos obligatorios
7. Controller → Services.Ingresos.guardar(data)
   a. Utils.Validaciones.requeridos(data, campos)
   b. Services.Correlativos.getSiguiente('ingresos')
      - LockService.waitLock(30000)
      - Lee correlativo_ingresos de PropertiesService
      - Incrementa y guarda
      - releaseLock()
   c. Models.Ingresos.insertar(data, numeroIngreso)
      - Mapea data a columnas de INGRESOS_TALLER
      - sheet.getRange.append row con valores
8. Controller → Services.Seriales.registrarSiNoExiste(data)
   a. LockService.waitLock(30000)
   b. Verifica si serial ya existe en lista (caché o Sheets)
   c. Si no existe → Models.Seriales.agregar(fila)
      - setNumberFormat("@") para forzar texto
      - setValues([fila])
   d. Invalida caché de seriales
   e. releaseLock()
9. HTML recibe { ok: true } → cierra modal
```

---

## 4. Estado actual del proyecto

### 4.1 Funcionalidades terminadas

| Funcionalidad | Archivos | Estado |
|---|---|---|
| Menú personalizado en Sheets | `Bootstrap.js` | Completo |
| Formulario modal de nuevo ingreso | `NuevoIngreso.html`, `Controllers.js` | Completo |
| Carga dinámica de clientes, marcas, modelos, centros de costo | `Controllers.js`, `Services.js`, `Models.js` | Completo |
| Cascada cliente→centro de costo, marca→modelo | `NuevoIngreso.html` | Completo |
| Guardado de ingreso con correlativo | `Services.js:166`, `Models.js:29` | Completo |
| Registro de seriales únicos | `Services.js:115`, `Models.js:127` | Completo |
| Control de concurrencia con LockService | `Services.js:136,188` | Completo |
| Anti-doble-clic en botón guardar | `NuevoIngreso.html:123` | Completo |
| Caché en PropertiesService | `Services.js` (varios) | Completo |
| Limpieza selectiva de caché (preserva correlativo) | `Services.js:19` | Completo |
| Sincronización manual de correlativo | `Mantenimiento.js:3` | Completo |
| Ver estado del sistema | `Mantenimiento.js:32` | Completo |
| Forzar formato texto en seriales | `Models.js:152` | Completo |

### 4.2 Funcionalidades incompletas (stubs)

| Funcionalidad | Ubicación | Descripción |
|---|---|---|
| **Cambio de Estado** | `Controllers.js:55` | Solo muestra alerta: "Aquí se abrirá el formulario de Cambio de Estado" |
| **Historial** | `Controllers.js:61` | Solo muestra alerta: "Aquí se mostrará el historial del equipo" |
| **Cotización** | No existe | Mencionado en documentación como pendiente |
| **Generación de PDFs / documentos** | No existe | Mencionado en documentación como pendiente (acta de recepción, órdenes de trabajo) |

### 4.3 Código obsoleto / comentado

| Ubicación | Contenido |
|---|---|
| `Api.js:7-9` | `onOpen(e)` comentado (trasladado a `Bootstrap.js`) |
| `Controllers.js:10-11` | Llamadas a `Services.Seriales.getLista()` comentadas en `abrir()` |
| `Controllers.js:21` | `template.seriales` comentado (ya no se inyectan seriales en formulario) |
| `Models.js:45-48` | Código antiguo de correlativo comentado |
| `Models.js:143-150` | `Models.Seriales.agregar()` versión antigua con `appendRow()` comentada como "obsoleta" |
| `Models.js:59-60` | `ID_Cliente` se deja en blanco con comentario "futuro" |

### 4.4 Código duplicado

- `Services.Modelos.getPorMarca()` y `Services.CentrosCosto.getPorCliente()` siguen el mismo patrón casi idéntico: verificar caché → leer de Models → agrupar → guardar caché → retornar. Esto es deliberado (mismo patrón, datos distintos) pero podría refactorizarse en el futuro si se agregan más entidades similares.
- Las validaciones existen en dos niveles: HTML (`NuevoIngreso.html:160`) y Controller (`Controllers.js:33`) + Service (`Services.js:168`). Esto es redundancia intencional por defensa en profundidad, no un defecto.

### 4.5 Funciones vacías

No se encontraron funciones completamente vacías. Los stubs de `CambioEstado` e `Historial` tienen una línea de código (alerta).

---

## 5. Revisión de commits

### 5.1 Línea de tiempo de commits (más reciente primero)

| # | Commit | Fecha | Descripción | Archivos |
|---|---|---|---|---|
| 15 | `a967163` | 08-may-2026 | Eliminar código deprecated de `Gestión_Taller.js`. Todas las funciones migradas a Controllers/Services/Models/Api. | `Gestión_Taller.js` (-276 líneas) |
| 14 | `926d2f7` | 25-feb-2026 | Forzar formato texto en seriales con `setNumberFormat("@")` antes de `setValues()` | `Models.js` (+15/-2) |
| 13 | `ac9d540` | 23-feb-2026 | Prefijo `menu` en funciones, alert de confirmación en `syncCorrelativo()`, prefijo `_` para función interna | `Api.js`, `Bootstrap.js`, `Mantenimiento.js`, `Services.js` |
| 12 | `9f21216` | 23-feb-2026 | Agregado `VerEstadoSistema` en Mantenimiento y menú | `Bootstrap.js`, `Mantenimiento.js` |
| 11 | `b477bd8` | 23-feb-2026 | Modificado `clear()` en Services para preservar `correlativo_ingresos` al limpiar caché | `Services.js` (+17/-2) |
| 10 | `25f1c74` | 23-feb-2026 | Agregada llamada a `Mantenimiento.syncCorrelativo` en Api | `Api.js` (+5) |
| 9 | `a69c282` | 23-feb-2026 | Agregado `Mantenimiento.js` con `syncCorrelativoIngresos` y entrada en menú | `Bootstrap.js`, `Mantenimiento.js` (+32, nuevo archivo) |
| 8 | `f4cbd7d` | 23-feb-2026 | Bloqueo de botón guardar anti-doble-clic con mensaje de espera | `NuevoIngreso.html` (+42/-3) |
| 7 | `c702332` | 18-feb-2026 | LockService y correlativo en Services para nuevo ingreso | `Models.js`, `Services.js` |
| 6 | `23ffaf9` | 18-feb-2026 | LockService con try/finally en `registrarSiNoExiste` | `Controllers.js`, `Services.js` |
| 5 | `a04982f` | — | Bloqueo botón guardado y LockService (por editar) | — |
| 4 | `39f9cf8` | — | Conversión a string de serial en `registrarSiNoExiste()` y `getLista()` | — |
| 3 | `2b7f02f` | — | Agregado `.gitignore`, `jsconfig.json`, `package.json` | `.gitignore`, `jsconfig.json`, `package.json` |
| 2 | `1db88f8` | — | Guardado de serial en hoja Seriales añadido en capas | — |
| 1 | `79d80df` | — | Primer commit: appscript control ingresos | — |

### 5.2 Análisis por fase

**Fase 1 — Fundación** (commits 1-3): Estructura base del proyecto, configuración de clasp, `.gitignore`, type definitions.

**Fase 2 — Concurrencia y robustez** (commits 4-7): LockService para evitar condiciones de carrera, conversión a string de seriales, correlativo atómico.

**Fase 3 — UX y seguridad** (commits 8): Anti-doble-clic en botón guardar.

**Fase 4 — Mantenimiento** (commits 9-12): Módulo `Mantenimiento.js`, sincronización de correlativo, `verEstadoSistema()`, `clear()` selectivo.

**Fase 5 — Refactor** (commits 13-14): Nombres con prefijo `menu`, alertas, formato texto en seriales.

**Fase 6 — Limpieza** (commit 15): Eliminación del archivo monolítico `Gestión_Taller.js`.

### 5.3 Qué quedó pendiente por commit

- El commit más reciente (`a967163`) elimina código deprecated. **No introduce funcionalidad nueva.** Es una limpieza.
- Los stubs de `CambioEstado` y `Historial` existen desde el inicio y nunca fueron implementados.
- No hay commits sobre cotización, generación de PDFs, o mejoras de UI.

---

## 6. Problemas abiertos

### Crítico

| # | Problema | Descripción | Riesgo |
|---|---|---|---|
| C1 | **Desbordamiento de PropertiesService (9 KB)** | `Services.Seriales.getLista()` almacena TODOS los seriales como JSON en `seriales`. El límite de PropertiesService es 9 KB por propiedad. Con ~100-200 seriales se alcanzará el límite y la app fallará en producción. | **Caída total del flujo de ingresos.** |
| C2 | **jsconfig.json apunta a ruta inexistente** | `"include": ["src/**/*.js"]` — no existe directorio `src/`. Esto impide que el type checking de VS Code funcione correctamente sobre los archivos fuente reales. | Errores de tipo no detectados en desarrollo. |

### Alto

| # | Problema | Descripción |
|---|---|---|
| A1 | **Branch local 1 commit ahead de origin** | El commit `a967163` no fue pusheado. Si el entorno local se pierde, ese commit desaparece. |
| A2 | **Caché de seriales inconsistente** | Cuando se registra un nuevo serial, se invalida la caché completa (`deleteProperty('seriales')`). La próxima lectura reconstruye TODO el array desde Sheets. Esto funciona pero es ineficiente: cada nuevo ingreso fuerza una lectura completa de SERIALES. |
| A3 | **Falta validación de existencia de hojas** | Algunas funciones de Models verifican `if (!sheet)`, pero no hay validación temprana al inicializar el sistema. Si una hoja requerida no existe, el error se descubre en runtime. |
| A4 | **No hay tests automatizados** | `package.json` define `"test": "echo \"Error: no test specified\" && exit 1"`. Cero cobertura de tests. |

### Medio

| # | Problema | Descripción |
|---|---|---|
| M1 | **`CambioEstado` y `Historial` son stubs** | Dos funcionalidades del menú no implementadas. El menú "Taller" solo tiene 1 ítem funcional (Nuevo Ingreso) + 3 de mantenimiento. |
| M2 | **UI básica sin diseño** | `NuevoIngreso.html` usa estilos mínimos. La documentación menciona la necesidad de un "CSS premium". |
| M3 | **`obtenerClientes()` y `obtenerMarcas()` en Api.js** | Funciones expuestas pero no usadas actualmente (los datos se inyectan vía template, no se obtienen dinámicamente desde el frontend). Son código muerto potencial. |
| M4 | **`ID_Cliente` en Models siempre vacío** | El campo existe en la hoja pero se rellena con `''` con comentario "futuro". |
| M5 | **Caché no tiene TTL** | Los datos en PropertiesService nunca expiran por tiempo. Solo se invalidan manualmente. Si se modifican las hojas maestras, los cambios no se reflejan hasta que un admin limpie el caché. |

### Bajo

| # | Problema | Descripción |
|---|---|---|
| B1 | **`onOpen` comentado en Api.js** | Código muerto que ya fue migrado a Bootstrap.js. Puede eliminarse. |
| B2 | **Comentarios con fechas como "16-02", "18-02", "19-02"** | Usan formato ambiguo (¿día-mes? ¿mes-día?). Sería más claro usar fechas completas o referencias a commits. |
| B3 | **Errores de tipeo en comentarios** | "agregago", "fotmato", "apscript". No afectan funcionalidad. |
| B4 | **`Mantenimiento._sincronizarCorrelativoIngresos` usa `getRange().getValue()`** | Si el último valor de la columna `N°_Ingreso` es texto en vez de número, `setProperty` guardará texto. El correlativo en `Services.Correlativos.getSiguiente` hace `Number(valor) + 1` y podría producir `NaN`. |

---

## 7. Riesgos técnicos

### 7.1 PropertiesService (límite de 9 KB)
**Riesgo:** Muy alto. Ya documentado como crítico (C1). La lista de seriales crecerá linealmente con cada equipo registrado. Cuando el JSON supere 9 KB, `props.setProperty('seriales', JSON.stringify(lista))` lanzará una excepción. Esto rompe `Services.Seriales.getLista()`, que es llamado por `registrarSiNoExiste()`, bloqueando todo el flujo de guardado.

### 7.2 LockService (bloqueos)
**Riesgo:** Medio. El uso de `LockService` es correcto (waitLock + try/finally + releaseLock). Sin embargo: (a) el timeout es de 30 segundos fijo, sin estrategia de reintento si falla; (b) hay dos locks independientes (uno en `Correlativos.getSiguiente`, otro en `Seriales.registrarSiNoExiste`), lo que introduce una ventana entre ambos donde podría ocurrir una condición de carrera si el proceso muere entre el primer unlock y el segundo lock.

### 7.3 Google Sheets como base de datos
**Riesgo:** Medio-Bajo.
- Sin integridad referencial: nada impide que se borre una fila manualmente y se rompa la secuencia de correlativos.
- Sin transacciones: si `Models.Ingresos.insertar` tiene éxito pero `Models.Seriales.agregar` falla, queda un ingreso huérfano (sin registro de serial).
- Límite de 10M celdas por spreadsheet (a largo plazo).

### 7.4 Caché (stale data)
**Riesgo:** Medio. `PropertiesService` no tiene mecanismo de expiración. Si un usuario edita las hojas `CLIENTES`, `EQUIPOS`, `MODELOS` o `CENTROS_COSTO`, los cambios no se reflejan hasta que se ejecute `menulimpiarCacheListas()` manualmente. No hay detección automática de cambios.

### 7.5 Apps Script (límites de ejecución)
**Riesgo:** Bajo actualmente.
- Tiempo máximo de ejecución: 6 minutos por script. El flujo actual es rápido.
- Límite de 20,000 llamadas a PropertiesService por día. Con poco tráfico no es problema, pero a escala podría serlo.
- Cuotas de SpreadsheetApp (lecturas/escrituras).

### 7.6 Mantenibilidad
**Riesgo:** Medio.
- `Controllers.js:55-64`: stubs que llevan meses sin implementar. Riesgo de que nunca se completen.
- `Api.js` mezcla wrappers de menú con wrappers de HTML (dos responsabilidades).
- `Mantenimiento.js` accede directamente a `SpreadsheetApp` y `PropertiesService`, saltando la capa de Services/Models. Rompe parcialmente la arquitectura por capas.
- `jsconfig.json` apunta a `src/**/*.js` pero los archivos están en la raíz. Esto inhabilita el type checking en VS Code.

### 7.7 Duplicación
**Riesgo:** Bajo actualmente. El patrón `Modelos.getPorMarca` y `CentrosCosto.getPorCliente` es casi idéntico. Si se agregan más entidades con agrupación, la duplicación crecerá. Por ahora es manejable.

---

## 8. Plan de trabajo (backlog priorizado)

### P0 — Crítico (debe resolverse antes de cualquier feature nueva)

| ID | Tarea | Objetivo | Archivos | Impacto | Riesgo | Estimación |
|---|---|---|---|---|---|---|
| **P0-1** | Eliminar caché de seriales en PropertiesService | Evitar crash por límite de 9 KB. Reemplazar `getLista()` con búsqueda directa en hoja `SERIALES`. | `Services.js:116-133`, `Models.js:127-141` | **Crítico:** desbloquea escalabilidad | Medio: toca lógica de caché y LockService | 2-3 horas |
| **P0-2** | Corregir `jsconfig.json` | Cambiar `"include": ["src/**/*.js"]` → `"include": ["*.js"]` para que el type checking funcione. | `jsconfig.json` | **Alto:** habilita detección de errores en desarrollo | Nulo | 5 minutos |

### P1 — Alto (esencial para robustez)

| ID | Tarea | Objetivo | Archivos | Impacto | Riesgo | Estimación |
|---|---|---|---|---|---|---|
| **P1-1** | Push del commit pendiente | Sincronizar `origin/main` con el commit `a967163`. | — | Seguridad: respaldo del código | Nulo | 2 minutos |
| **P1-2** | Agregar validación de hojas al inicio | Verificar en `Bootstrap.init()` que todas las hojas requeridas existen. Alertar temprano si falta alguna. | `Bootstrap.js`, posible nuevo `Utils.js` | Reduce errores en runtime | Bajo | 1 hora |
| **P1-3** | Mejorar atomicidad del guardado | Evaluar si se puede unificar los dos locks (correlativo + serial) en una sola transacción lógica, o agregar rollback si `Seriales.registrarSiNoExiste` falla después de `Ingresos.insertar`. | `Controllers.js`, `Services.js` | Evita ingresos huérfanos | Medio | 3-4 horas |

### P2 — Medio (funcionalidades faltantes)

| ID | Tarea | Objetivo | Archivos | Impacto | Riesgo | Estimación |
|---|---|---|---|---|---|---|
| **P2-1** | Implementar `CambioEstado` | Formulario para cambiar el estado de un equipo (ej: Ingresado → En revisión → Cotizado → Reparado → Entregado). | `Controllers.js`, nuevo HTML, `Services.js`, `Models.js` | **Funcionalidad core faltante** | Alto: nuevo flujo completo | 8-12 horas |
| **P2-2** | Implementar `Historial` | Vista que muestra el historial de movimientos/estados de un equipo por serial. | `Controllers.js`, nuevo HTML, `Models.js` | **Funcionalidad core faltante** | Medio: lectura de datos | 6-8 horas |
| **P2-3** | Agregar TTL a la caché de listas maestras | Usar `CacheService` (en lugar de `PropertiesService`) para datos que pueden expirar (6 horas). Mantener `PropertiesService` solo para `correlativo_ingresos`. | `Services.js` (ListasMaestras, Modelos, CentrosCosto) | Reduce stale data | Medio: cambia mecanismo de caché | 3-4 horas |

### P3 — Bajo (mejoras)

| ID | Tarea | Objetivo | Archivos | Impacto | Riesgo | Estimación |
|---|---|---|---|---|---|---|
| **P3-1** | Renovar UI del formulario | Aplicar CSS moderno a `NuevoIngreso.html` (paleta de colores, tipografía, espaciado). | `NuevoIngreso.html` | Mejora experiencia de usuario | Bajo | 3-4 horas |
| **P3-2** | Limpiar código comentado | Eliminar `onOpen` comentado en `Api.js`, versiones viejas en `Models.js`, imports comentados en `Controllers.js`. | `Api.js`, `Models.js`, `Controllers.js` | Limpieza | Nulo | 30 minutos |
| **P3-3** | Implementar `ID_Cliente` | Resolver el campo actualmente vacío. Si existe una hoja de clientes con IDs, mapearlos. | `Models.js`, `Services.js` | Completitud de datos | Bajo (depende de si hay fuente de IDs) | 2 horas |
| **P3-4** | Módulo de Cotización | Nuevo formulario/flujo para generar cotizaciones desde un ingreso. | Nuevos archivos | Feature futuro | Alto: nuevo flujo | 10-15 horas |
| **P3-5** | Generación de PDFs | Generar acta de recepción / orden de trabajo desde plantilla de Google Docs. | Nuevos archivos | Feature futuro | Medio: integración Docs API | 6-8 horas |

---

## Notas finales

- **No se encontraron diagramas ni imágenes** en el proyecto.
- **No hay ramas alternativas** — todo el desarrollo es lineal sobre `main`.
- **No hay stashes** activos.
- El directorio `docs/` (con `inspeccion_proyecto.md`) está sin trackear en git.
- La documentación existente (`inspeccion_proyecto.md`) está alineada con el código actual.
- El proyecto **no tiene dependencias externas** más allá de `@types/google-apps-script` (dev only).
- La arquitectura por capas está **bien definida y respetada** en casi todos los módulos, con la excepción de `Mantenimiento.js` que accede directamente a `SpreadsheetApp` y `PropertiesService`.
