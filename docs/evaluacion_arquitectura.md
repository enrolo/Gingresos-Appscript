# Evaluación de Arquitectura — Sistema de Gestión de Taller

Fecha: 25-jul-2026 (última actualización)

Este documento consolida el análisis de arquitectura, riesgos y viabilidad del proyecto,
realizado a partir de la lectura completa del código fuente y la documentación existente.

> **Actualización 25-jul-2026:** P0 y P1 completados (ver sección 7).

---

## 1. Resumen de la documentación existente

El proyecto cuenta con 3 documentos en `docs/`:

| Documento | Contenido |
|---|---|
| `inspeccion_proyecto.md` | Avance del proyecto, comparativa tecnológica GAS vs AppSheet vs Next.js |
| `informe_tecnico.md` | Análisis técnico exhaustivo: arquitectura, flujos, riesgos, backlog priorizado (391 líneas) |
| `analisis_planilla.md` | Inspección de datos de prueba: estructura de hojas, bugs encontrados, sugerencias |

Los tres documentos son consistentes entre sí y con el código fuente. La documentación
es excepcionalmente detallada para un proyecto de esta escala.

### Backlog priorizado (consolidado)

| Prioridad | Tarea | Esfuerzo estimado |
|---|---|---|
| **P0 (crítico)** | Eliminar cache de seriales en PropertiesService (riesgo 9 KB) | 2-3 h |
| **P0** | Corregir `jsconfig.json` (apunta a `src/` inexistente) | 5 min |
| **P0** | Push del commit pendiente (1 commit ahead de origin) | 2 min |
| **P1 (alto)** | Validar existencia de hojas al inicio | 1 h |
| **P1** | Mejorar atomicidad del guardado (dos locks independientes) | 3-4 h |
| **P1** | Corregir `obtenerMarcas()` que apunta a hoja "Marcas" inexistente | 5 min |
| **P2 (medio)** | Implementar CambioEstado | 8-12 h |
| **P2** | Implementar Historial | 6-8 h |
| **P2** | Agregar TTL a cache de listas maestras | 3-4 h |
| **P2** | Módulo de Cotización | 10-15 h |
| **P2** | Generación de PDFs | 6-8 h |
| **P3 (bajo)** | Renovar UI del formulario | 3-4 h |
| **P3** | Limpiar código comentado | 30 min |
| **P3** | Implementar ID_Cliente | 2 h |

---

## 2. Evaluación de arquitectura limpia

### Lo bueno

- **Separación de capas clara y consistente:**
  ```
  Bootstrap (onOpen trigger)
    → Api (wrappers de funciones públicas)
      → Controllers (orquestación de flujos)
        → Services (lógica de negocio, cache, concurrencia)
          → Models (lectura/escritura sobre Sheets)
  ```
- **Cada archivo tiene una responsabilidad bien definida** y el patrón de namespaces
  (`const Models = {}`, `const Services = {}`) es uniforme en todo el proyecto.
- **LockService con `try-finally`:** correcto, garantiza liberación del lock incluso ante errores.
- **Defensa en profundidad:** validación en HTML (client-side) y en Controller+Service
  (server-side), evitando depender solo de una capa.
- **Anti-doble-clic** implementado con flag `guardando` y botón deshabilitado durante
  el envío, evitando duplicados por clics repetidos.
- **Migración desde monolito bien ejecutada:** el commit más reciente eliminó
  `Gestion_Taller.js` (-276 líneas), consolidando la arquitectura modular.

### Violaciones

- **`Mantenimiento.js` rompe las capas:** accede directamente a `SpreadsheetApp`
  y `PropertiesService`, saltándose Services y Models. Debería consumir los
  servicios existentes o tener sus propias funciones en Models.
- **`Api.js` mezcla responsabilidades:**
  - Wrappers de menú (`menuNuevoIngreso`, `menuCambioEstado`)
  - Endpoints para `google.script.run` (`guardarNuevoIngreso`, `obtenerClientes`)
  - Lógica de UI directamente (`SpreadsheetApp.getUi()` en `menuSyncCorrelativo`)
- **`Models.Ingresos.insertar()` contiene un `switch` gigante** que mapea headers
  de hoja a campos del objeto `data`. Esto es lógica de negocio/mapping en la
  capa de datos. Debería estar en Services o en un mapper dedicado.
- **Funciones globales obligatorias:** Google Apps Script impone que las funciones
  expuestas a triggers y `google.script.run` sean globales. Esto es una limitación
  de la plataforma, no un error de diseño, pero fuerza contaminación del scope global.
- **Sin tests automatizados:** `package.json` tiene un stub `"test": "echo Error: no test specified && exit 1"`.
  La arquitectura por capas facilitaría tests unitarios si GAS lo permitiera nativamente.

### Veredicto

Para un proyecto Google Apps Script de 7 archivos fuente, la arquitectura es
**notablemente limpia**. No cumple todos los principios de Clean Architecture
hexagonal, pero sigue patrones sólidos de separación de responsabilidades.
La documentación demuestra que las decisiones arquitectónicas fueron deliberadas,
no accidentales.

---

## 3. Adecuación de la arquitectura al objetivo del proyecto

### ¿Es la mejor arquitectura para los objetivos actuales?

**Sí**, para la escala actual:
- 1-2 usuarios concurrentes
- Operaciones CRUD simples sobre un taller de reparación
- Costo $0 (sin servidores, sin infraestructura)
- Tiempo de desarrollo rápido (15 commits, ~2-3 meses de trabajo)
- El "cliente" es una hoja de Google Sheets que el usuario ya conoce

GAS + Sheets es la herramienta correcta para este nicho: herramienta interna
departamental, baja concurrencia, sin requisitos de compliance ni auditoría.

### ¿Cuándo deja de ser adecuada?

Los límites de la plataforma se volverán críticos si:

1. **La hoja de seriales crece:** PropertiesService tiene límite de 9 KB por valor.
   Almacenar todos los seriales como JSON crashea cuando hay >~200 registros.
   _Mitigable con búsqueda directa en hoja (P0-1)._

2. **Aparecen features complejas:** Cotización con cálculos de precios, generación de PDFs
   con formato legal, dashboards con gráficos — todo esto es técnicamente posible en GAS
   pero el costo de desarrollo se dispara comparado con un stack web moderno.

3. **Aumenta la concurrencia:** LockService es rudimentario (un solo lock global, 30s timeout).
   No hay colas, ni reintentos, ni transacciones distribuidas.

4. **Se necesitan relaciones estrictas:** Google Sheets no tiene integridad referencial,
   constraints, ni transacciones ACID. Los datos inconsistentes son inevitables a largo plazo.

El propio informe técnico lo anticipa:
> _"GAS es sumamente conveniente para la escala inicial. Si la concurrencia crece mucho o se requieren relaciones estrictas, migrar a web dedicado."_

---

## 4. Análisis: refactorizar vs. rehacer desde cero

### Refactorizar el proyecto GAS actual

| Rubro | Horas |
|---|---|
| Arreglar P0 (PropertiesService + jsconfig + push) | 3 h |
| Arreglar P1 (validación hojas, atomicidad, obtenerMarcas) | 5 h |
| Implementar CambioEstado + Historial | 18 h |
| Implementar Cotización + PDFs | 20 h |
| Mejoras P2-P3 (TTL cache, UI, limpieza código) | 10 h |
| **Total refactorización completa** | **~56-60 h** |

**Ventajas:**
- El núcleo ya funciona y está probado en producción
- Los bugs están perfectamente documentados y acotados
- El usuario ya conoce la interfaz (Google Sheets)
- Cero costo de infraestructura
- Sin curva de aprendizaje de nuevas tecnologías

**Desventajas:**
- Los límites de GAS son permanentes (6 min ejecución, sin transacciones reales)
- El código crecerá en complejidad al agregar features (sin módulos reales)
- Testing automatizado es impracticable
- La UI siempre estará limitada a lo que `HtmlService` permite

### Rehacer como aplicación web (Next.js + PostgreSQL/Supabase)

| Rubro | Horas |
|---|---|
| Setup del proyecto, DB schema, migraciones | 8 h |
| CRUD de ingresos (reimplementar todo el flujo actual) | 16 h |
| Autenticación y autorización | 8 h |
| CambioEstado + Historial | 12 h |
| Cotización + PDFs | 16 h |
| UI/UX moderna (Tailwind/shadcn) | 16 h |
| Testing + deploy | 8 h |
| **Total rebuild** | **~84-90 h** |

**Ventajas:**
- Transacciones reales, integridad referencial, constraints
- Testing automatizado completo (unitario, integración, e2e)
- PDFs y documentos con librerías maduras (jsPDF, Puppeteer)
- UI moderna, responsive, accesible
- Escalabilidad ilimitada
- Múltiples usuarios concurrentes sin problemas

**Desventajas:**
- ~50% más horas que refactorizar
- Costo de infraestructura (aunque bajo en plan gratuito de Supabase + Vercel)
- Reimplementar TODO lo que ya funciona
- El usuario pierde la integración nativa con Google Sheets

### Conclusión del análisis costo-beneficio

El proyecto está en un **punto de inflexión**. La decisión depende de la visión a
mediano plazo:

- **Refactorizar:** recomendado si el sistema seguirá siendo herramienta interna
  para 1-2 personas en un solo taller. Los P0 se arreglan en ~3 horas y el resto
  se puede construir incrementalmente.

- **Rehacer:** recomendado si hay planes de expandir a múltiples talleres, múltiples
  usuarios con roles, o features complejos como cotización con precios, generación
  de documentos legales, o dashboards. El costo adicional (~30 horas extra) se
  amortiza en el primer mes de no tener que luchar contra límites de GAS.

---

## 5. Próximos pasos (actualizado 25-jul-2026)

### P0 — COMPLETADO (25-jul-2026)

| Tarea | Estado | Commit |
|---|---|---|
| Eliminar cache de seriales → `getValues()` + `String().trim()` | Hecho | `fa8342c` |
| Corregir `jsconfig.json` (`src/**/*.js` → `*.js`) | Hecho | `fa8342c` |
| Push del commit pendiente | Hecho | — |
| Corregir `obtenerMarcas()` → apuntar a hoja "Equipos" | Hecho | `fa8342c` |

### P1 — COMPLETADO (25-jul-2026)

| Tarea | Estado | Commit |
|---|---|---|
| Validación de hojas al iniciar (`Bootstrap._validarHojas()`) | Hecho | `fa8342c` |
| Mejorar atomicidad del guardado (un solo LockService para correlativo + inserción + serial) | Hecho | `fa8342c` |
| Eliminar `Services.Seriales` (absorbido en `Services.Ingresos.guardar()`) | Hecho | `fa8342c` |

### Fix: advertencia de serial existente en frontend (25-jul-2026)

| Tarea | Estado | Detalle |
|---|---|---|
| Corregir nombre de hoja en Models (`'SERIALES'` → `'Seriales'`) | Hecho | `getSheetByName()` es case-sensitive y la hoja real se llama "Seriales" |
| Endpoint `verificarSerial()` en Api.js | Hecho | Expone `Models.Seriales.existe()` al frontend vía `google.script.run` |
| Confirmación inline en `NuevoIngreso.html` | Hecho | Antes de guardar, verifica si el serial ya existe. Si existe, muestra mensaje: *"El serial 'X' ya está registrado anteriormente. ¿Desea continuar?"* con botones Continuar/Cancelar. Respeta el flag anti-doble-clic existente. |

**Flujo nuevo:**
```
Usuario presiona Guardar
  → Validación de campos obligatorios
  → google.script.run.verificarSerial(serial)
    → Si NO existe → guardar directo
    → Si SÍ existe → mostrar confirmación inline
      → Continuar → guardar normalmente
      → Cancelar → restaurar botón, usuario puede editar
```

### P2 — Pendiente

- **CambioEstado** (8-12h): formulario para cambiar estado de equipos
- **Historial** (6-8h): consulta de historial de movimientos por serial
- **TTL en caché** (3-4h): usar `CacheService` para datos que pueden expirar

### Decisión tomada (25-jul-2026)

**Se continuará en Google Apps Script** hasta terminar el proyecto ideado en principio (CambioEstado, Historial, Cotización, PDFs). Se pospone cualquier migración a web stack. Ver sección 4 para el análisis que fundamenta esta decisión.

---

## 6. Datos de prueba pendientes

La planilla de prueba actual (`docs/Planilla_prueba.xlsx`) tiene datos inconsistentes
(seriales duplicados, modelos huérfanos, correlativos desalineados). **Se requiere una planilla de prueba "decente"** con:
- Datos realistas del rubro acuícola (nombres de empresas, patrones de seriales como `YSI-2024-001`)
- Sin seriales vacíos, duplicados ni datos tipo "aaa", "asd", "prueba"
- Casos de borde: seriales que empiezan con cero, alfanuméricos con guiones, seriales con espacios
- Correlativos alineados con `PropertiesService`

La planilla actual está ignorada en `.gitignore` (`docs/Planilla_prueba.xlsx`).

---

## 7. Próximo paso inmediato

1. ~~Decidir camino~~ → **Decidido (25-jul-2026): continuar en GAS.**
2. **Conseguir/crear planilla de prueba realista** para validar los fixes de P0/P1 antes de implementar features nuevas.
3. **Comenzar con P2-1: CambioEstado** (8-12h).
