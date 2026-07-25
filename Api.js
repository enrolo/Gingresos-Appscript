/**
 * =========================
 * MENÚS (wrappers)
 * =========================
 */

function menuNuevoIngreso() {
  Controllers.NuevoIngreso.abrir();
}

function menuCambioEstado() {
  Controllers.CambioEstado.abrir();
}

function menuHistorial() {
  Controllers.Historial.abrir();
}

/**
 * =========================
 * LLAMADAS DESDE HTML
 * =========================
 */

// Guardar ingreso
function guardarNuevoIngreso(data) {
  return Controllers.NuevoIngreso.guardar(data);
}

// Verificar si un serial ya existe en la hoja Seriales (usado por el frontend)
function verificarSerial(serial) {
  return Models.Seriales.existe(serial);
}

// (Opcional si luego cargas clientes dinámicamente)
function obtenerClientes() {
  return Services.ListasMaestras.get('Clientes', 'Cliente');
}

// opcional para obtención dinámica de marcas
function obtenerMarcas() {
  return Services.ListasMaestras.get('Equipos', 'Marca');
}



/**
 * =========================
 * MANTENIMIENTO
 * =========================
 */

// Limpia el cache de listas maestras
function menulimpiarCacheListas() {
  Services.ListasMaestras.clear();
}

function verEstadoSistema() {
  Mantenimiento.verEstadoSistema();
}

//23-02 Mantenimiento añadido para sincronizar correlativo de ingresos con el último valor en la hoja
function menuSyncCorrelativo() {
  const ui = SpreadsheetApp.getUi();

  const resp = ui.alert(
    'Mantenimiento',
    'Se sincronizará el correlativo con la hoja.\n¿Continuar?',
    ui.ButtonSet.YES_NO
  );

  if (resp !== ui.Button.YES) return;

  Mantenimiento._sincronizarCorrelativoIngresos();
}