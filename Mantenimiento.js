const Mantenimiento = {

  _sincronizarCorrelativoIngresos() {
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
  },

  verEstadoSistema() {
    const props = PropertiesService.getScriptProperties().getProperties();

    const correlativo = props.correlativo_ingresos || 'NO DEFINIDO';
    const cacheKeys = Object.keys(props)
      .filter(k => k.startsWith('lista_') || k === 'modelos' || k === 'centrosCosto' || k === 'seriales');

    SpreadsheetApp.getUi().alert(
      'Estado del sistema',
      `Correlativo ingresos: ${correlativo}\nCaches activos: ${cacheKeys.length}`,
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  }
};

