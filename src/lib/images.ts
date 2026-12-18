import type { ImageMetadata } from 'astro';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/fotos/*.{jpg,jpeg,png,webp}', { eager: true });

/** Busca una foto de src/assets/fotos por nombre, sin extensión. */
export function photo(name: string): ImageMetadata {
  const hit = Object.entries(files).find(([p]) => p.split('/').pop()!.replace(/\.\w+$/, '') === name);
  if (!hit) throw new Error(`No existe la foto "${name}" en src/assets/fotos`);
  return hit[1].default;
}
