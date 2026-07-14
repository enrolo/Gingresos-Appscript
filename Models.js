  const Models = {};

Models.ListasMaestras = {
  leer(nombreHoja, columnaHeader) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(nombreHoja);
    if (!sheet) throw new Error(`No existe la hoja ${nombreHoja}`);

    const headers = sheet
      .getRange(1, 1, 1, sheet.getLastColumn())
      .getValues()[0];

    const col = headers.indexOf(columnaHeader);
    if (col === -1) {
      throw new Error(`No existe columna ${columnaHeader}`);
    }

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];

    return sheet
      .getRange(2, col + 1, lastRow - 1, 1)
      .getValues()
      .flat()
      .filter(String);
  }
};

Models.Ingresos = {
  insertar(data, numeroIngreso) { //añadido numeroIngreso como parámetro para evitar condiciones de carrera
    const sheet = SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName('INGRESOS_TALLER');

    if (!sheet) {
      throw new Error('No existe la hoja INGRESOS_TALLER');
    }

    const headers = sheet
      .getRange(1, 1, 1, sheet.getLastColumn())
      .getValues()[0];

      //cambiado para usar numeroIngreso pasado como parámetro, evitando así condiciones de carrera en caso de múltiples ingresos simultáneos
      const nextRow = sheet.getLastRow() + 1;
    /* const lastRow = sheet.getLastRow();
    const nextRow = lastRow + 1;
    const numeroIngreso = lastRow; // correlativo simple por ahora
 */
    const row = new Array(headers.length).fill('');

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

    sheet
      .getRange(nextRow, 1, 1, headers.length)
      .setValues([row]);
  }
};

//lectura de lista modelos por marca en sheets, pedida por services
Models.Modelos = {
  listar() {
    const sheet = SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName('MODELOS');

    if (!sheet) throw new Error('No existe la hoja MODELOS');

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];

    return sheet
      .getRange(2, 1, lastRow - 1, 2)
      .getValues(); // [ [marca, modelo], ... ]
  }
};

Models.CentrosCosto = {
  listar() {
    const sheet = SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName('CENTROS_COSTO');

    if (!sheet) throw new Error('No existe la hoja CENTROS_COSTO');

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];

    return sheet
      .getRange(2, 1, lastRow - 1, 2)
      .getValues(); // [ [cliente, centro], ... ]
  }
};

Models.Seriales = {
  existe(serial) {
    const sheet = SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName('SERIALES');

    if (!sheet) throw new Error('No existe la hoja SERIALES');
    if (sheet.getLastRow() < 2) return false;

    const encontrado = sheet
      .createTextFinder(serial)
      .matchEntireCell(true)
      .findNext();

    return encontrado !== null;
  },

  listar() {
    const sheet = SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName('SERIALES');

    if (!sheet) throw new Error('No existe la hoja SERIALES');

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];

    return sheet
      .getRange(2, 1, lastRow - 1, 4)
      .getValues();
  },

  agregar(fila) {
  const sheet = SpreadsheetApp
    .getActiveSpreadsheet()
    .getSheetByName('SERIALES');

  const lastRow = sheet.getLastRow() + 1;
  const range = sheet.getRange(lastRow, 1, 1, fila.length);

  range.setNumberFormat("@");   // Fuerza formato texto
  range.setValues([fila]);      // Inserta datos
}
};


