/** Colores y tipografías. Se convierten en variables CSS en el <head>. */
export const theme = {
  colors: {
    obsidian: '#090909',
    carbon: '#101010',
    graphite: '#191919',
    surface: '#212121',
    line: '#2a2a2a',
    /** Dorados tomados del logotipo: claro del poste, medio de la letra, oscuro de la sombra. */
    gold: '#d9b25c',
    champagne: '#f0d98c',
    goldDeep: '#8a601c',
    white: '#f5f3ee',
    muted: '#a6a6a6',
    /** Blanco frío de los tubos LED del techo. Solo para efectos de luz. */
    led: '#eef3ff',
    ok: '#8fd19e',
    danger: '#ff9d8a',
  },
  fonts: {
    display: "'Barlow Condensed', 'Arial Narrow', sans-serif",
    body: "'Manrope Variable', system-ui, sans-serif",
  },
  motion: { micro: '200ms', ui: '360ms', editorial: '800ms', ease: 'cubic-bezier(.2,.7,.1,1)' },
};

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

export const themeCss = `:root{${[
  ...Object.entries(theme.colors).map(([k, v]) => `--${kebab(k)}:${v}`),
  `--font-display:${theme.fonts.display}`,
  `--font-body:${theme.fonts.body}`,
  `--t-micro:${theme.motion.micro}`,
  `--t-ui:${theme.motion.ui}`,
  `--t-edit:${theme.motion.editorial}`,
  `--ease:${theme.motion.ease}`,
].join(';')}}`;
