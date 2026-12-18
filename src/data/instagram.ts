/**
 * Selección manual de publicaciones. Para cambiarla: guarda la foto original en
 * assets/originales/local, ejecuta `npm run imagenes` y edita esta lista.
 */
export interface Post { image: string; alt: string; url: string; kind: 'foto' | 'reel' }
const local = 'https://www.instagram.com/pupilo_barber_shop/p/DfY2giXFTXx/';

export const posts: Post[] = [
  { image: 'local-sala', alt: 'Sala de la barbería con el techo hexagonal encendido', url: local, kind: 'foto' },
  { image: 'local-balon', alt: 'Balón y aro de baloncesto dentro de la barbería', url: local, kind: 'foto' },
  { image: 'local-estaciones', alt: 'Dos estaciones de corte con espejos y aros de luz', url: local, kind: 'foto' },
  { image: 'local-silla', alt: 'Sillón de barbero cubierto con una capa morada', url: local, kind: 'foto' },
];
