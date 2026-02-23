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
        key === 'centrosCosto' ||
        key === 'seriales'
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

//registro de seriales, si no existe la inserta, si existe no hace nada
Services.Seriales = {
  getLista() {
    const props = PropertiesService.getScriptProperties();
    const cached = props.getProperty('seriales');

    if (cached) {
      return JSON.parse(cached);
    }

    const data = Models.Seriales.listar();

    const lista = data.map(row => String(row[0])); // solo serial (cambiado a string para evitar problemas con números)

    // Guarda "cache" de seriales para validación rápida
    props.setProperty('seriales', JSON.stringify(lista));

    return lista;
  },

  registrarSiNoExiste(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000); // espera hasta 30 segundos

  try {
    const serial = String(data.serial).trim();
    if (!serial) return;

    const lista = this.getLista();

    if (lista.includes(serial)) return;

    Models.Seriales.agregar([
      serial,
      data.cliente,
      data.marca,
      data.modelo
    ]);

    PropertiesService
      .getScriptProperties()
      .deleteProperty('seriales');

  } finally {
    lock.releaseLock();
  }
}

};

//18-02 nuevo service para ingresos, con validación y uso de correlativo con lock para evitar condiciones de carrera en caso de múltiples ingresos simultáneos
Services.Ingresos = {
  guardar(data) {
  Utils.Validaciones.requeridos(data, [
    'cliente',
    'marca',
    'modelo',
    'serial',
    'centroCosto'
  ]);

  const numeroIngreso =
    Services.Correlativos.getSiguiente('ingresos');

  Models.Ingresos.insertar(data, numeroIngreso);

  return { ok: true };
}
};

// 18-02 prueba de nuevo service para correlativos, con lock para evitar condiciones de carrera en caso de múltiples ingresos simultáneos
Services.Correlativos = {
  getSiguiente(nombre) {
    const lock = LockService.getScriptLock();
    lock.waitLock(30000); // espera hasta 30 segundos

    try {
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

    } finally {
      lock.releaseLock();
    }
  }
};

