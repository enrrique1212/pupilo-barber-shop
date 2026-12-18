import { published } from './publicado';

/** Se muestran solo dentro de las fechas. */
export interface Promotion { title: string; detail: string; from: string; to: string; serviceId?: string }
export const promotions: Promotion[] = published?.promotions ?? [];
