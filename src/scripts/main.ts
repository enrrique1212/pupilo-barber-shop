import { publicHours, specialDays } from '../data/hours';
import { services } from '../data/services';
import { whatsappNumber } from '../config/business';
import { features } from '../config/features';
import { consent, load as loadAnalytics, track, type EventName } from '../lib/analytics';
import { money } from '../lib/booking';
import { hoursFor, hoursText, localNow, openStatus } from '../lib/time';
import type { OpenRequest } from '../booking/Booking';

const $ = <T extends Element>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;

// ── Revelados ─────────────────────────────────────────────
const reveal = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { e.target.classList.add('on'); reveal.unobserve(e.target); }
}, { rootMargin: '0px 0px -9% 0px', threshold: 0.01 });
$$('[data-reveal],[data-light]').forEach((el) => reveal.observe(el));

// ── Barra superior, barra móvil y sección activa ──────────
const head = $<HTMLElement>('[data-head]')!;
const onScroll = () => head.toggleAttribute('data-solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// La barra móvil aparece cuando no hay otro botón de reservar grande a la vista.
const dock = $<HTMLElement>('[data-dock]');
const heroCta = $('#inicio .cta');
if (dock && heroCta) {
  const seen = new Set<Element>();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    dock.toggleAttribute('data-on', seen.size === 0);
  });
  [heroCta, $('.end .cta')].forEach((el) => el && io.observe(el));
}

const links = $$<HTMLAnchorElement>('[data-nav]');
const spy = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) {
    links.forEach((a) => (a.dataset.nav === e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }
}, { rootMargin: '-45% 0px -54% 0px' });
links.forEach((a) => { const s = document.getElementById(a.dataset.nav!); if (s) spy.observe(s); });

// ── Menú móvil ────────────────────────────────────────────
const menu = $<HTMLDialogElement>('[data-menu]')!;
const closeMenu = () => {
  if (!menu.open) return;
  if (calm) return menu.close();
  menu.setAttribute('data-closing', '');
  setTimeout(() => { menu.removeAttribute('data-closing'); menu.close(); }, 230);
};
$('[data-menu-open]')?.addEventListener('click', () => { menu.showModal(); document.documentElement.style.overflow = 'hidden'; });
menu.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
menu.addEventListener('cancel', (e) => { e.preventDefault(); closeMenu(); });
$$('[data-menu-close]').forEach((el) => el.addEventListener('click', () => {
  // El desplazamiento necesita que la página ya no esté bloqueada.
  document.documentElement.style.overflow = '';
  closeMenu();
}));

// ── Horario ───────────────────────────────────────────────
function paintHours() {
  if (!publicHours) return;
  const now = localNow();
  const s = openStatus(now, publicHours, specialDays);
  $$('[data-open-status]').forEach((el) => {
    el.dataset.open = String(s.open);
    $('b', el)!.textContent = s.label;
    $('span>span', el)!.textContent = s.detail;
  });
  const today = $('[data-today]');
  if (today) today.textContent = hoursText(hoursFor(now.date, publicHours, specialDays));
  $$('[data-day]').forEach((tr) => tr.toggleAttribute('data-now', Number(tr.dataset.day) === now.weekday));
}
paintHours();
setInterval(paintHours, 30_000);
$$('[data-year]').forEach((el) => { el.textContent = localNow().date.slice(0, 4); });

// ── Servicios ─────────────────────────────────────────────
const rows = $$<HTMLLIElement>('[data-services]>li');
const peek = $<HTMLElement>('.peek');
const showPhoto = (id: string) => {
  const next = $(`[data-peek="${id}"]`);
  if (!peek || !next || next.classList.contains('on')) return;
  $$('[data-peek]').forEach((p) => p.classList.toggle('on', p === next));
  peek.classList.toggle('re');
};
rows.forEach((li) => {
  li.addEventListener('pointerenter', () => showPhoto(li.dataset.id!));
  li.addEventListener('focusin', () => showPhoto(li.dataset.id!));
  li.addEventListener('click', (e) => {
    const add = (e.target as Element).closest<HTMLButtonElement>('[data-add]');
    if (!add) return;
    add.setAttribute('aria-pressed', String(add.getAttribute('aria-pressed') !== 'true'));
    const on = $$('[data-add][aria-pressed=true]', li);
    const sum = (k: 'price' | 'min') => on.reduce((n, b) => n + Number(b.dataset[k]), Number(li.dataset[k]));
    const total = $<HTMLElement>('[data-total]', li)!;
    total.textContent = money(sum('price'));
    total.classList.remove('tick'); void total.offsetWidth; total.classList.add('tick');
    $('[data-time]', li)!.textContent = String(sum('min'));
  });
});

/** Filtra una lista con transición entre posiciones cuando el navegador la admite. */
function filter(buttons: HTMLElement[], items: HTMLElement[], match: (el: HTMLElement, value: string) => boolean, key: string, done?: (n: number) => void) {
  buttons.forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset[key]!;
    const run = () => {
      buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      items.forEach((el) => { el.hidden = v !== '' && !match(el, v); el.classList.add('on'); });
      done?.(items.filter((el) => !el.hidden).length);
    };
    if (!calm && 'startViewTransition' in document) document.startViewTransition(run);
    else run();
  }));
}
filter($$('[data-cat]'), rows, (el, v) => el.dataset.category === v, 'cat');

// ── Galería y visor ───────────────────────────────────────
const items = $$<HTMLElement>('[data-gallery]>li');
const status = $('[data-gallery-status]');
filter($$('[data-style-filter]'), items, (el, v) => el.dataset.styles!.split(' ').includes(v), 'styleFilter',
  (n) => { if (status) status.textContent = `${n} ${n === 1 ? 'foto' : 'fotos'}`; });

const box = $<HTMLDialogElement>('[data-lightbox]');
if (box) {
  const img = $<HTMLImageElement>('[data-box-img]', box)!;
  let at = 0;
  const visible = () => items.filter((li) => !li.hidden);
  const paint = (dir = 0) => {
    const li = visible()[at];
    const b = $<HTMLButtonElement>('[data-open]', li)!;
    const set = () => {
      const ratio = Number(b.dataset.ratio);
      img.width = 1400; img.height = Math.round(1400 / ratio);
      img.src = b.dataset.large!;
      img.alt = $('img', b)!.getAttribute('alt') ?? '';
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.remove('swap')));
    };
    img.style.setProperty('--dir', String(dir));
    if (dir && !calm) { img.classList.add('swap'); }
    set();
    $('[data-box-title]', box)!.textContent = b.dataset.title!;
    const credit = $('[data-box-credit]', box)!;
    credit.textContent = b.dataset.author ? 'Foto de referencia: ' : '';
    if (b.dataset.author) {
      const a = document.createElement('a');
      a.href = b.dataset.authorUrl!; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = `${b.dataset.author}, Unsplash`;
      credit.append(a);
    }
    const book = $<HTMLElement>('[data-box-book]', box)!;
    book.dataset.style = li.dataset.item!; book.dataset.service = b.dataset.service!;
    $$('[data-box-step]', box).forEach((x) => { x.hidden = visible().length < 2; });
  };
  const step = (n: number) => { const len = visible().length; at = (at + n + len) % len; paint(n); };
  items.forEach((li) => $('[data-open]', li)!.addEventListener('click', () => {
    at = visible().indexOf(li); paint(); box.showModal();
    // El crédito se reescribe en cada foto: el foco no puede empezar ahí.
    $<HTMLElement>('[data-box-close]', box)!.focus({ preventScroll: true });
    document.documentElement.style.overflow = 'hidden';
    track('galeria_vista', { estilo: li.dataset.item! });
  }));
  $('[data-box-close]', box)!.addEventListener('click', () => box.close());
  box.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  $$('[data-box-step]', box).forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.boxStep))));
  document.addEventListener('keydown', (e) => {
    if (!box.open) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  let x0 = 0, y0 = 0;
  const stage = $<HTMLElement>('[data-stage]', box)!;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener('pointerup', (e) => {
    const dx = e.clientX - x0, dy = Math.abs(e.clientY - y0);
    if (Math.abs(dx) > 45 && dy < 80 && visible().length > 1) step(dx < 0 ? 1 : -1);
    else if (e.target === stage && Math.abs(dx) < 8) box.close();
  });
  img.draggable = false;
}

// ── Comparadores ──────────────────────────────────────────
$$('[data-compare]').forEach((c) => {
  const input = $<HTMLInputElement>('input', c)!;
  const set = (v: number) => { c.style.setProperty('--x', `${v}%`); input.setAttribute('aria-valuetext', `${Math.round(v)}%`); };
  let touched = false;
  input.addEventListener('input', () => { touched = true; set(Number(input.value)); });
  if (calm) return;
  const end = Number(input.value);
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const t0 = performance.now();
    const tick = (t: number) => {
      if (touched) return;
      const k = Math.min(1, Math.max(0, (t - t0) / 1300)), ease = 1 - (1 - k) ** 4;
      set(88 + (end - 88) * ease);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, { threshold: 0.35 });
  io.observe(c);
});

// ── Mapa, copiar, reseñas ─────────────────────────────────
$('[data-map-load]')?.addEventListener('click', (e) => {
  const btn = e.currentTarget as HTMLElement;
  const map = btn.closest<HTMLElement>('[data-map]')!;
  const f = document.createElement('iframe');
  f.src = map.dataset.map!; f.title = 'Mapa interactivo de Google'; f.referrerPolicy = 'no-referrer-when-downgrade';
  map.replaceChildren(f);
  f.focus();
});
$$<HTMLButtonElement>('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const label = $('span', b)!;
  const old = label.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copy!); label.textContent = 'Dirección copiada'; }
  catch { label.textContent = b.dataset.copy!; return; }
  setTimeout(() => { label.textContent = old; }, 2200);
}));
$$<HTMLButtonElement>('[data-rev]').forEach((b) => b.addEventListener('click', () => {
  const l = $<HTMLElement>('[data-reviews]')!;
  l.scrollBy({ left: Number(b.dataset.rev) * (l.firstElementChild!.clientWidth + 32), behavior: calm ? 'auto' : 'smooth' });
}));

// ── Botones con imán (solo con ratón) ─────────────────────
if (mouse && !calm) $$('.hero .btn,.end .btn').forEach((b) => {
  b.addEventListener('pointermove', (e) => {
    const r = b.getBoundingClientRect();
    b.style.transform = `translate(${(e.clientX - r.x - r.width / 2) * 0.16}px,${(e.clientY - r.y - r.height / 2) * 0.26}px)`;
  });
  b.addEventListener('pointerleave', () => { b.style.transform = ''; });
});

// ── Reservas ──────────────────────────────────────────────
// El sistema se descarga aparte, cuando la página ya está lista o alguien se acerca al botón.
const canBook = services.length > 0 && publicHours !== null
  && (features.backendBooking || (features.whatsappBooking && whatsappNumber !== null));
const booking = () => import('../booking/mount');

document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLElement>('[data-book]');
  if (!a) return;
  track('reservar_clic', { origen: a.dataset.book!, servicio: a.dataset.service ?? '' });
  if (!canBook) return;
  e.preventDefault();
  const row = a.closest<HTMLElement>('[data-services]>li');
  const style = a.dataset.style && $<HTMLElement>(`[data-item="${a.dataset.style}"]`);
  const pic = style && $<HTMLButtonElement>('[data-open]', style);
  const isPublic = location.protocol === 'https:' && location.hostname !== 'localhost';
  const request: OpenRequest = {
    from: a.dataset.book!,
    services: [a.dataset.service, ...(row ? $$('[data-add][aria-pressed=true]', row).map((b) => b.dataset.add) : [])].filter((s): s is string => !!s),
    barber: a.dataset.barber,
    reference: pic ? {
      title: pic.dataset.title!,
      url: isPublic ? new URL(pic.dataset.large!, location.href).href : undefined,
      thumb: $<HTMLImageElement>('img', pic)!.currentSrc,
    } : null,
  };
  if (box?.open) box.close();
  if (menu.open) menu.close();
  a.setAttribute('aria-busy', 'true');
  booking().then((m) => m.open(request), () => { window.location.href = (a as HTMLAnchorElement).href; })
    .finally(() => a.removeAttribute('aria-busy'));
});
if (canBook) {
  const warm = () => { booking().catch(() => {}); };
  document.addEventListener('pointerover', (e) => { if ((e.target as Element).closest?.('[data-book]')) warm(); }, { passive: true });
  addEventListener('load', () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(warm) : warm()), 3500));
}

// ── Medición ──────────────────────────────────────────────
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLElement>('[data-track]');
  if (a) track(a.dataset.track as EventName, a.dataset.from ? { origen: a.dataset.from } : {});
});
const gal = $('[data-view]');
if (gal) new IntersectionObserver(([e], io) => { if (e.isIntersecting) { track('galeria_vista'); io.disconnect(); } }, { threshold: 0.15 }).observe(gal);
const ck = $<HTMLElement>('[data-consent]');
if (ck && features.analytics) {
  if (consent.get() === null) ck.hidden = false;
  $$('[data-consent-set]', ck).forEach((b) => b.addEventListener('click', () => { consent.set(b.dataset.consentSet as 'si' | 'no'); ck.hidden = true; }));
  loadAnalytics();
}
