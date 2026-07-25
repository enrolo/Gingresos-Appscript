function onOpen(e) {
  Bootstrap.init();
}

const Bootstrap = {
  init() {
    const ui = SpreadsheetApp.getUi();

    try {
      Bootstrap._validarHojas();
    } catch (err) {
      ui.alert('Error de inicialización', err.message, ui.ButtonSet.OK);
      return;
    }

    ui.createMenu('Taller')
      .addItem('Nuevo Ingreso', 'menuNuevoIngreso')
      .addSeparator()
      .addSubMenu(
        ui.createMenu('Mantenimiento')
          .addItem('Ver estado del sistema', 'verEstadoSistema')
          .addItem('Sincronizar correlativo Ingresos', 'menuSyncCorrelativo')
          .addItem('Limpiar cache listas', 'menulimpiarCacheListas')
      )
      .addToUi();
  },

  _validarHojas() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const requeridas = [
      'INGRESOS_TALLER',
      'CLIENTES',
      'EQUIPOS',
      'MODELOS',
      'CENTROS_COSTO',
      'SERIALES'
    ];

    const faltantes = requeridas.filter(nombre => !ss.getSheetByName(nombre));

    if (faltantes.length) {
      throw new Error(
        'Faltan las siguientes hojas requeridas:\n' + faltantes.join('\n')
      );
    }
  }
};