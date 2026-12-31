import type { Kurallar } from './tipler.ts';

/** K1: EK-2/A tutarı TL'dir, KDV eklenir. */
export function muayeneKurus(tl: number, k: Kurallar): number {
  return Math.round(tl * (100 + k.kdvYuzde));
}

/** K2: puan iki basamağa yuvarlanır, katsayıyla çarpılıp iki basamakta kesilir. KDV'siz kuruş döner. */
export function islemKdvsiz(puan: number, k: Kurallar): number {
  return Math.floor(Math.round(puan * 100 + 1e-6) * k.katsayi + 1e-6);
}

/** SGK'nın hastaneye ödediği tutar. */
export function islemKurus(puan: number, k: Kurallar): number {
  return Math.round((islemKdvsiz(puan, k) * (100 + k.kdvYuzde)) / 100);
}

export function tl(kurus: number): string {
  return (kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
}

/** "1500", "1.500" ve "1500,50" kabul edilir. Anlaşılmazsa null. */
export function tutarOku(metin: string): number | null {
  const s = metin.trim();
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s.replace(/\./g, '').replace(',', '.')) * 100);
}
