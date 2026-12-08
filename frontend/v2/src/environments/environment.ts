/**
 * Configuración de la V2.
 * useMocks = true: todas las llamadas /api/* las responde el interceptor con datos ficticios.
 * Para integrar con el backend Django real: useMocks = false y `ng serve --proxy-config proxy.conf.json`.
 */
export const environment = {
  useMocks: true,
};
