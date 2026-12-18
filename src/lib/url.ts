/** Ruta interna que respeta el subdirectorio de publicación (GitHub Pages). */
export const path = (p = '') =>
  `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${p.replace(/^\//, '')}`;
