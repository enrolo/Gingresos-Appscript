const Mantenimiento = {

  sincronizarCorrelativoIngresos() {
    const sheet = SpreadsheetApp
      .getActiveSpreadsheet()
      .getSheetByName('INGRESOS_TALLER');

    const headers = sheet
      .getRange(1, 1, 1, sheet.getLastColumn())
      .getValues()[0];

    const col = headers.indexOf('N°_Ingreso') + 1;
    if (col === 0) {
      throw new Error('No existe la columna N°_Ingreso');
    }

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      throw new Error('La hoja no tiene datos');
    }

    const ultimo = sheet.getRange(lastRow, col).getValue();

    PropertiesService
      .getScriptProperties()
      .setProperty('correlativo_ingresos', ultimo);

    SpreadsheetApp.getUi()
      .alert(`Correlativo sincronizado. Último valor: ${ultimo}`);
  }

};