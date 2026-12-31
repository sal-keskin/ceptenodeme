import { unzipSync } from 'fflate';
import { DOMParser } from '@xmldom/xmldom';
import type { Satir } from './satirlar.ts';

type Dosyalar = Record<string, Uint8Array>;
const coz = new TextDecoder();

export const zipAc = (b: Uint8Array): Dosyalar => unzipSync(b);

export function dosyaBul(d: Dosyalar, desen: RegExp): Uint8Array {
  const adlar = Object.keys(d).filter((a) => desen.test(a));
  if (adlar.length !== 1) throw new Error(`${desen} için ${adlar.length} dosya bulundu`);
  return d[adlar[0]];
}

const sutun = (adres: string) => [...adres.match(/^[A-Z]+/)![0]].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0) - 1;

/** İlk sayfayı okur. Excel boş hücreleri yazmadığı için hücre adresi esas alınır. */
export function sayfaOku(xlsx: Uint8Array): Satir[] {
  const d = unzipSync(xlsx);
  const xml = (ad: string) => (d[ad] ? new DOMParser().parseFromString(coz.decode(d[ad]), 'text/xml') : null);
  const metin = (e: { getElementsByTagName(n: string): ArrayLike<{ textContent: string | null }> }) =>
    Array.from(e.getElementsByTagName('t'), (t) => t.textContent ?? '').join('');
  const ortak = xml('xl/sharedStrings.xml');
  const dizgeler = ortak ? Array.from(ortak.getElementsByTagName('si'), metin) : [];
  const sayfa = xml('xl/worksheets/sheet1.xml');
  if (!sayfa) throw new Error('sheet1.xml yok');
  return Array.from(sayfa.getElementsByTagName('row'), (r) => {
    const satir: string[] = [];
    for (const c of Array.from(r.getElementsByTagName('c'))) {
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      satir[sutun(c.getAttribute('r')!)] = c.getAttribute('t') === 's' && v ? dizgeler[+v] : v || metin(c);
    }
    return Array.from(satir, (x) => x ?? '');
  });
}
