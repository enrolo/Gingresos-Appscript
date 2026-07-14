# Informe de Inspección del Proyecto: Gestión de Taller (Acuicultura)

Este documento detalla el estado actual del desarrollo del sistema de gestión de taller basado en **Google Apps Script (GAS)** y **Google Sheets**, diseñado para administrar el ingreso, mantenimiento, reparación y cotización de equipos de medición acuícola.

---

## 1. Avance del Proyecto (Estado Actual)

El desarrollo cuenta con una arquitectura modular y estructurada que sigue buenas prácticas de organización de código, separando las responsabilidades de la siguiente manera:

*   **Estructura de Archivos**:
    *   [`appsscript.json`](file:///c:/Users/depar/taller/appsscript.json): Define el entorno de ejecución (V8) y la configuración regional (Santiago).
    *   [`Bootstrap.js`](file:///c:/Users/depar/taller/Bootstrap.js): Inicializa la interfaz de usuario en la hoja de cálculo agregando el menú personalizado "Taller" y el submenú de "Mantenimiento".
    *   [`Api.js`](file:///c:/Users/depar/taller/Api.js): Actúa como capa de entrada de la API expuesta tanto para triggers de Google Sheets como para llamadas remotas del frontend (`google.script.run`).
    *   [`Controllers.js`](file:///c:/Users/depar/taller/Controllers.js): Prepara las vistas inyectando los datos dinámicos requeridos (clientes, marcas, modelos, centros de costo) y gestiona el flujo de guardado.
    *   [`Services.js`](file:///c:/Users/depar/taller/Services.js): Aloja la lógica de negocio, validaciones, control de concurrencia y manejo del almacenamiento en caché local.
    *   [`Models.js`](file:///c:/Users/depar/taller/Models.js): Capa encargada de realizar lecturas y escrituras físicas sobre las pestañas de Google Sheets (`INGRESOS_TALLER`, `MODELOS`, `CENTROS_COSTO`, `SERIALES`).
    *   [`NuevoIngreso.html`](file:///c:/Users/depar/taller/NuevoIngreso.html): Vista del formulario de registro de ingreso para el taller.
    *   [`Utils.js`](file:///c:/Users/depar/taller/Utils.js): Proveedor de funciones utilitarias transversales.

*   **Funcionalidades Operativas**:
    *   **Formulario de Nuevo Ingreso**: Interfaz que carga dinámicamente y valida la información.
    *   **Cascada de Selección**: Los dropdowns están vinculados. La selección de un *Cliente* filtra automáticamente sus *Centros de Costo*, y la selección de una *Marca* hace lo propio con los *Modelos*.
    *   **Control de Concurrencia (Bloqueos)**: Implementación de `LockService` en la obtención del correlativo numérico de ingreso y registro de números de serie, evitando colisiones o duplicaciones de registros si múltiples usuarios guardan a la vez.
    *   **Caché en Script Properties**: Para optimizar los tiempos de carga, se almacenan temporalmente las listas maestras de datos, reduciendo las lecturas repetitivas a la hoja de cálculo.

---

## 2. Historial de Commits en Git

El análisis del historial del repositorio muestra una evolución orientada a la robustez y limpieza del código:
*   **Reestructuración**: Eliminación del archivo centralizado monolítico (`Gestión_Taller.js`) y distribución del código en el patrón modular actual (Controllers/Services/Models/Api).
*   **Formatos Numéricos**: Ajuste en la inserción de números de serie (`setNumberFormat("@")`) para forzar formato texto en la hoja de Sheets. Esto previene que números de serie que inician con ceros pierdan dígitos o se formateen erróneamente.
*   **Seguridad y UX**: Implementación de controles asíncronos en el botón "Guardar" del HTML para evitar múltiples clics sucesivos mientras la petición se procesa, y uso de bloques `try-finally` para asegurar la liberación del candado de ejecución (`LockService`).

---

## 3. Errores, Riesgos y Mejoras Pendientes

### A. Funcionalidad Incompleta (Marcadores de Posición / Stubs)
*   Las opciones del menú **Cambio de Estado** y **Historial** en `Controllers.js` están declaradas de forma vacía y muestran alertas genéricas.
*   Aún no se ha desarrollado el módulo de **Cotización** ni de **Emisión de Documentación** (generación de PDFs a partir de plantillas en Drive para el acta de recepción u órdenes de trabajo).

### B. Riesgo de Desbordamiento de Memoria en Script Properties (Crítico)
*   En [`Services.js` (Línea 130)](file:///c:/Users/depar/taller/Services.js#L130), el sistema almacena todos los números de serie únicos registrados en la propiedad de script `seriales` como un string JSON.
*   **Limitación técnica**: `PropertiesService` tiene un límite estricto de **9 KB** por valor guardado. A medida que el taller registre más equipos, el tamaño del JSON superará este límite, provocando que la aplicación arroje errores en producción y detenga el flujo de ingresos.
*   *Solución recomendada*: Remover los seriales de la caché de propiedades y realizar validaciones mediante búsquedas directas en la hoja.

### C. Experiencia y Diseño Visual (UI/UX)
*   La interfaz actual en `NuevoIngreso.html` utiliza estilos por defecto del navegador muy sencillos. Es recomendable renovar el diseño visual aplicando un CSS premium que use una paleta de colores coherente, transiciones sutiles e inputs modernos para ofrecer un entorno de trabajo óptimo y profesional.

---

## 4. Comparativa de Viabilidad Tecnológica

A continuación, se evalúa si es conveniente continuar con el desarrollo en Google Apps Script en comparación con otras tecnologías alternativas:

| Criterio | **Google Apps Script + Sheets (Actual)** | **AppSheet (No-Code)** | **Web Stack Dedicado (Next.js + Postgres/Supabase)** |
| :--- | :--- | :--- | :--- |
| **Costo Operativo** | **$0** (Totalmente gratuito en cuentas Google). | Requiere licencias por usuario ($5 a $10 USD mensuales). | Gratis en planes básicos; escalable con costos bajos según tráfico. |
| **Tiempo de Entrega** | **Rápido** (Facilidad de integración inmediata). | **Ultra Rápido** (Configuración visual sin código). | **Lento/Medio** (Configuración de hosting, BD y desarrollo frontend/backend). |
| **Generación de Documentos** | **Muy simple** (Integración directa con Docs, Sheets y Drive para exportar PDFs). | Soporte nativo mediante flujos de automatización integrados. | Requiere desarrollo extra, APIs de terceros o librerías de generación de PDFs. |
| **Control de Base de Datos** | Básico (Sheets no cuenta con integridad referencial nativa o restricciones estrictas). | Dependiente del origen de datos conectado. | **Excelente** (Restricciones, relaciones, llaves foráneas y respaldos robustos). |

### Conclusión de Viabilidad:
El desarrollo actual en **Google Apps Script es sumamente conveniente** para la escala inicial del proyecto debido a su costo nulo de mantenimiento, rápida velocidad de implementación y facilidad nativa para automatizar y exportar documentos. Sin embargo, si en el futuro la concurrencia de técnicos se vuelve muy elevada, o si el inventario de piezas requiere relaciones relacionales estrictas y control de stock en tiempo real, se aconseja migrar a una arquitectura web dedicada.
