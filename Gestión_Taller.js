function menuNuevoIngresoDeprecated() {
  // 1️⃣ Obtener datos (usa cache internamente)
  const clientes = obtenerListaClientes();

  // 2️⃣ Crear template
  const template = HtmlService.createTemplateFromFile('NuevoIngreso');

  // 3️⃣ Inyectar datos al HTML
  template.clientes = clientes;

  // 4️⃣ Evaluar template
  const html = template
    .evaluate()
    .setWidth(400)
    .setHeight(500);

  // 5️⃣ Mostrar diálogo
  SpreadsheetApp.getUi().showModalDialog(html, 'Nuevo Ingreso');
}


function menuCambiarEstadoDeprecated() {
  SpreadsheetApp.getUi().alert('Aquí se abrirá el formulario de Cambio de Estado');
}

function menuVerHistorialDeprecated() {
  SpreadsheetApp.getUi().alert('Aquí se mostrará el historial del equipo');
}

//pensada para llenar lista desplegable para nuevo ingreso
/*function obtenerListaClientes1() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('clientes');

  // 1️⃣ Si está en cache, devolver inmediatamente
  if (cached) {
    return JSON.parse(cached);
  }

  // 2️⃣ Si no está en cache, leer Sheets
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Clientes');

  if (!sheet) {
    throw new Error('No existe la hoja CLIENTES');
  }

  const headers = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0];

  const colCliente = headers.indexOf('Cliente');

  if (colCliente === -1) {
    throw new Error('No existe la columna "Cliente"');
  }

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const clientes = sheet
    .getRange(2, colCliente + 1, lastRow - 1, 1)
    .getValues()
    .flat()
    .filter(String);

  // 3️⃣ Guardar en cache (6 horas)
  cache.put('clientes', JSON.stringify(clientes), 21600);

  return clientes;
}*/

function obtenerListaClientesDeprecated() {
  return obtenerListaMaestra('Clientes', 'Cliente');
}

//llamada por otra función de obtención
function obtenerListaMaestra(nombreHoja, columnaHeader) {
  /*const props = PropertiesService.getScriptProperties();
  const key = `lista_${nombreHoja}_${columnaHeader}`;*/

  const start = Date.now();

  const props = PropertiesService.getScriptProperties();
  const key = `lista_${nombreHoja}_${columnaHeader}`;

  const cached = props.getProperty(key);
  if (cached) {
    console.log(`PROPERTIES (${Date.now() - start} ms)`);
    return JSON.parse(cached);
  }

  console.log(`SHEETS (${Date.now() - start} ms)`);
  /*const cached = props.getProperty(key);
  if (cached) {
    console.log(`LISTA ${key} DESDE PROPERTIES`);
    return JSON.parse(cached);
  }

  console.log(`LISTA ${key} DESDE SHEETS`);*/

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(nombreHoja);
  if (!sheet) throw new Error(`No existe la hoja ${nombreHoja}`);

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const col = headers.indexOf(columnaHeader);
  if (col === -1) throw new Error(`No existe columna ${columnaHeader}`);

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const data = sheet
    .getRange(2, col + 1, lastRow - 1, 1)
    .getValues()
    .flat()
    .filter(String);

  props.setProperty(key, JSON.stringify(data));
  return data;
}

function guardarNuevoIngresoDeprecated(data) {
  // 1️⃣ Validación de seguridad (segunda capa)
  if (
    !data ||
    !data.cliente ||
    !data.marca ||
    !data.modelo ||
    !data.serial ||
    !data.centroCosto
  ) {
    return {
      ok: false,
      mensaje: 'Faltan campos obligatorios. Revise el formulario.'
    };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('INGRESOS_TALLER');

  if (!sheet) {
    throw new Error('No existe la hoja INGRESOS_TALLER');
  }

  // 2️⃣ Leer encabezados (fila 1)
  const headers = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0];

  // 3️⃣ Calcular fila destino y correlativo simple
  const lastDataRow = sheet.getLastRow();
  const lastRow = lastDataRow + 1;
  const numeroIngreso = lastDataRow; // correlativo simple por ahora

  // 4️⃣ Crear fila vacía del tamaño de los encabezados
  const row = new Array(headers.length).fill('');

  // 5️⃣ Asignar valores según nombre del encabezado
  headers.forEach((h, i) => {
    switch (h) {
      case 'N°_Ingreso':
        row[i] = numeroIngreso;
        break;
      case 'Cliente':
        row[i] = data.cliente;
        break;
      case 'ID_Cliente':
        row[i] = ''; // futuro
        break;
      case 'Marca':
        row[i] = data.marca;
        break;
      case 'Modelo':
        row[i] = data.modelo;
        break;
      case 'Serial_Equipo':
        row[i] = data.serial;
        break;
      case 'Estado_Proceso':
        row[i] = 'Ingresado';
        break;
      case 'Centro_Costo':
        row[i] = data.centroCosto;
        break;
      case 'Fecha_Ingreso':
        row[i] = new Date();
        break;
      case 'Observaciones':
        row[i] = data.obs || '';
        break;
    }
  });

  // 6️⃣ Escribir la fila completa
  sheet
    .getRange(lastRow, 1, 1, headers.length)
    .setValues([row]);

  return { ok: true };
}



/*function guardarNuevoIngreso1(data) {
  // Validación de seguridad (segunda capa)
  if (
    !data ||
    !data.cliente ||
    !data.marca ||
    !data.modelo ||
    !data.serial ||
    !data.centroCosto
  ) {
    return {
      ok: false,
      mensaje: 'Faltan campos obligatorios. Revise el formulario.'
    };
    //throw new Error('msDatos incompletos. No se puede guardar el ingreso.'); //antes del cambio a return
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('INGRESOS_TALLER');

  if (!sheet) {
    throw new Error('No existe la hoja INGRESOS_TALLER');
  }

  const lastRow = sheet.getLastRow() + 1;
  const numeroIngreso = lastRow - 1; // correlativo simple por ahora

  sheet.getRange(lastRow, 1, 1, 20).setValues([[
    numeroIngreso,        // N°_Ingreso 
    data.cliente,         // Cliente
    '',                   // ID_Cliente (futuro)
    data.marca,           // Marca
    data.modelo,          // Modelo
    data.serial,          // Serial_Equipo
    'Ingresado',          // Estado_Proceso
    data.centroCosto,     // Centro_Costo
    new Date(),           // Fecha_Ingreso
    '',                   //
    '',                   //
    '',                   //
    '',                   //
    '',                   //
    '',                   //
    '',                   //
    '',                   //
    '',                   //
    '',                   //
    data.obs || ''        // Observaciones
  ]]);
}
*/
function test_parte() {
  let estado = "OK";
  console.log("Estado:", estado);
}

function invalidarCacheClientes() {
  PropertiesService.getScriptProperties()
    .deleteProperty('lista_Clientes_Cliente');
}
function borrarCacheClientes() {
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty('lista_Clientes_Cliente');
  console.log('Cache de clientes eliminada');
}

function borrarTodasLasProperties() {
  const props = PropertiesService.getScriptProperties();
  props.deleteAllProperties();
  Logger.log('Todas las Script Properties fueron eliminadas');
}

