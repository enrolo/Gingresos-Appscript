/** lalala
 * =========================
 * TRIGGERS
 * =========================
 */

function onOpen(e) {
  Bootstrap.init();
}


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

// (Opcional si luego cargas clientes dinámicamente)
function obtenerClientes() {
  return Services.ListasMaestras.get('Clientes', 'Cliente');
}

// opcional para obtención dinámica de marcas
function obtenerMarcas() {
  return Services.ListasMaestras.get('Marcas', 'Marca');
}



/**
 * =========================
 * MANTENIMIENTO
 * =========================
 */

// Limpia el cache de listas maestras
function limpiarCacheListas() {
  Services.ListasMaestras.clear();
}

