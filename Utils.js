const Utils = {};

Utils.Validaciones = {
  requeridos(obj, campos) {
    for (const campo of campos) {
      if (!obj[campo]) {
        throw new Error(`Falta campo obligatorio: ${campo}`);
      }
    }
  }
};

