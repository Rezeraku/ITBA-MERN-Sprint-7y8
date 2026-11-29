// Ruta a la que se vuelve después de iniciar sesión si no hay un destino guardado.
export const RUTA_PERFIL = '/perfil';

// Devuelve un destino interno seguro. Evita open redirects: solo acepta rutas
// del mismo origen ("/carrito", "/productos?x=1") y descarta URLs externas,
// "//otro-sitio.com" y esquemas como "javascript:".
export function destinoInterno(valor, porDefecto = RUTA_PERFIL) {
  if (typeof valor !== 'string' || !valor) return porDefecto;

  try {
    const base = window.location.origin;
    const url = new URL(valor, base);
    if (url.origin !== base) return porDefecto;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return porDefecto;
  }
}
