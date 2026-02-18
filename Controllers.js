const Controllers = {};

Controllers.NuevoIngreso = {
  abrir() {
    //llamada para buscar clientes, marcas y modelos (provisorio modelos)
    const clientes = Services.ListasMaestras.get('Clientes', 'Cliente');
    const marcas = Services.ListasMaestras.get('Equipos', 'Marca');
    
    //16-02
    //const seriales = Services.ListasMaestras.get('Seriales', 'Serial');
    //const seriales = Services.Seriales.getLista();
    
    const modelos = Services.Modelos.getPorMarca(); // objeto agrupado
    const centrosCosto = Services.CentrosCosto.getPorCliente();

    const template = HtmlService.createTemplateFromFile('NuevoIngreso');
    template.clientes = clientes;
    template.marcas = marcas;
    template.modelos = modelos;
    template.centrosCosto = centrosCosto;
    //template.seriales = seriales;
    
    const html = template
      .evaluate()
      .setWidth(400)
      .setHeight(500);

    SpreadsheetApp.getUi().showModalDialog(html, 'Nuevo Ingreso');
  },

  guardar(data) {
    // 1️⃣ Validación mínima de entrada (controller-level)
    if (
      !data ||
      !data.cliente ||
      !data.marca ||
      !data.modelo ||
      !data.serial ||
      !data.centroCosto
    ) {
      throw new Error('Datos incompletos. No se puede guardar el ingreso.');
    }

    // 2️⃣ Delegar la lógica de negocio al Service
    Services.Ingresos.guardar(data);
    
    // 3️⃣ Registrar el serial en la lista de seriales (si no existe)
    Services.Seriales.registrarSiNoExiste(data);
    
    // 4️⃣ Respuesta simple a la vista
    return { ok: true };
  }
};

Controllers.CambioEstado = {
  abrir() {
    SpreadsheetApp.getUi().alert('Aquí se abrirá el formulario de Cambio de Estado');
  }
};

Controllers.Historial = {
  abrir() {
    SpreadsheetApp.getUi().alert('Aquí se mostrará el historial del equipo');
  }
};
