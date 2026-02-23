function onOpen(e) {
  Bootstrap.init();
}

const Bootstrap = {
  init() {
    const ui = SpreadsheetApp.getUi();
    
    
    ui.createMenu('Taller')
      .addItem('Nuevo Ingreso', 'menuNuevoIngreso')
      .addSeparator()
      .addSubMenu( // 23-02 Mantenimiento y estado añadido
        ui.createMenu('Mantenimiento')
          .addItem('Ver estado del sistema', 'verEstadoSistema')
          .addItem('Sincronizar correlativo Ingresos', 'menuSyncCorrelativo')
          .addItem('Limpiar cache listas', 'menulimpiarCacheListas')
      )
      .addToUi();
  }
};