import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Booking, type OpenRequest } from './Booking';

let show: ((r: OpenRequest) => void) | null = null;
let count = 0;

function Host() {
  const [request, setRequest] = useState<(OpenRequest & { key: number }) | null>(null);
  show = (r) => {
    // "Atrás" en el teléfono cierra la reserva en vez de salir de la página.
    if (!history.state?.reserva) history.pushState({ ...history.state, reserva: true }, '');
    setRequest({ ...r, key: ++count });
  };
  return request && <Booking request={request} onClose={() => { if (history.state?.reserva) history.back(); }} />;
}

addEventListener('popstate', () => {
  const d = document.querySelector<HTMLDialogElement>('dialog.bk');
  if (d?.open) d.close();
});

export function open(r: OpenRequest) {
  if (!show) {
    const el = document.createElement('div');
    document.body.append(el);
    flushSync(() => createRoot(el).render(<Host />));
  }
  show!(r);
}
