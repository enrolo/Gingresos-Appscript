function onOpen(e) {
  Bootstrap.init();
}

const Bootstrap = {
  init() {
    const ui = SpreadsheetApp.getUi();
    ui.createMenu('Taller')
      .addItem('Nuevo Ingreso', 'menuNuevoIngreso')
      .addSeparator()
      .addSubMenu( // 23-02 Mantenimiento añadido
        ui.createMenu('Mantenimiento')
          .addItem('Sincronizar correlativo Ingresos', 'menuSyncCorrelativo')
          .addItem('Limpiar cache listas', 'limpiarCacheListas')
      )
      .addToUi();
  }
};