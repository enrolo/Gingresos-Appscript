const Services = {};

Services.ListasMaestras = {
  get(nombreHoja, columnaHeader) {
    const key = `lista_${nombreHoja}_${columnaHeader}`;
    const props = PropertiesService.getScriptProperties();

    const cached = props.getProperty(key);
    if (cached) {
      return JSON.parse(cached);
    }

    const data = Models.ListasMaestras.leer(nombreHoja, columnaHeader);

    props.setProperty(key, JSON.stringify(data));
    return data;
  },

  clear() {
    //23-02 cambiado para preservar correlativo ingreso
    //PropertiesService.getScriptProperties().deleteAllProperties();
    const props = PropertiesService.getScriptProperties();
    const all = props.getProperties();

    Object.keys(all).forEach(key => {
      // borrar solo caches
      if (
        key.startsWith('lista_') ||
        key === 'modelos' ||
        key === 'centrosCosto'
      ) {
        props.deleteProperty(key);
      }
    });
  }
};

//discriminando modelos según marca
Services.Modelos = {
  getPorMarca() {
    const props = PropertiesService.getScriptProperties();
    const cached = props.getProperty('modelos');

    // 1. Si existe en cache → devolver
    if (cached) {
      return JSON.parse(cached);
    }

    // 2. Leer desde Models
    const data = Models.Modelos.listar();

    // 3. Agrupar por marca
    const result = {};

    data.forEach(([marca, modelo]) => {
      if (!marca || !modelo) return;

      if (!result[marca]) {
        result[marca] = [];
      }

      result[marca].push(modelo);
    });

    // 4. Guardar en cache
    props.setProperty('modelos', JSON.stringify(result));

    return result;
  },

  limpiarCache() {
    PropertiesService.getScriptProperties().deleteProperty('modelos');
  }
};

//discriminando centros costo según cliente
Services.CentrosCosto = {
  getPorCliente() {
    const props = PropertiesService.getScriptProperties();
    const cached = props.getProperty('centrosCosto');

    // 1. Cache
    if (cached) {
      return JSON.parse(cached);
    }

    // 2. Leer desde Models
    const data = Models.CentrosCosto.listar();

    // 3. Agrupar por cliente
    const result = {};

    data.forEach(([cliente, centro]) => {
      if (!cliente || !centro) return;

      if (!result[cliente]) {
        result[cliente] = [];
      }

      result[cliente].push(centro);
    });

    // 4. Guardar cache
    props.setProperty('centrosCosto', JSON.stringify(result));

    return result;
  },

  limpiarCache() {
    PropertiesService.getScriptProperties().deleteProperty('centrosCosto');
  }
};



Services.Ingresos = {
  guardar(data) {
    Utils.Validaciones.requeridos(data, [
      'cliente',
      'marca',
      'modelo',
      'serial',
      'centroCosto'
    ]);

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);

    try {
      const numeroIngreso = Services.Correlativos._siguiente('ingresos');

      Models.Ingresos.insertar(data, numeroIngreso);

      const serial = String(data.serial).trim();
      if (serial && !Models.Seriales.existe(serial)) {
        Models.Seriales.agregar([
          serial,
          data.cliente,
          data.marca,
          data.modelo
        ]);
      }

    } finally {
      lock.releaseLock();
    }

    return { ok: true };
  }
};

Services.Correlativos = {
  _siguiente(nombre) {
    const props = PropertiesService.getScriptProperties();
    const key = `correlativo_${nombre}`;

    let valor = props.getProperty(key);

    if (!valor) {
      valor = 1;
    } else {
      valor = Number(valor) + 1;
    }

    props.setProperty(key, valor);

    return valor;
  }
};

