function onOpen(e) {
  Bootstrap.init();
}

const Bootstrap = {
  init() {
    const ui = SpreadsheetApp.getUi();
    ui.createMenu('Taller')
      .addItem('Nuevo Ingreso', 'menuNuevoIngreso')
      .addToUi();
  }
};