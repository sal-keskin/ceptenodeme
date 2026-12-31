import type { Satir } from './satirlar.ts';

const iso = (g: string, a: string, y: string) => `${y}-${a.padStart(2, '0')}-${g.padStart(2, '0')}`;

/** Listelerdeki en yeni Resmî Gazete değişikliğinin yürürlük tarihini bulur. Kesin değilse null. */
export function yururlukBul(listeler: Satir[][]): string | null {
  const satirlar = listeler.flat().map((r) => r.join(' ').replace(/\s+/g, ' '));
  let enYeni = '';
  for (const s of satirlar)
    for (const m of s.matchAll(/RG-\s?(\d{1,2})\/(\d{1,2})\/(\d{4})/g)) {
      const t = iso(m[1], m[2], m[3]);
      if (t > enYeni) enYeni = t;
    }
  if (!enYeni) return null;

  const [y, a, g] = enYeni.split('-').map(Number);
  const isaret = new RegExp(`RG-\\s?0?${g}/0?${a}/${y}`);
  const tarihler = new Set<string>();
  let belirsiz = false;
  for (const liste of listeler) {
    const metin = liste.map((r) => r.join(' ').replace(/\s+/g, ' '));
    if (!metin.some((s) => isaret.test(s))) continue;
    const ilgili = metin.filter((s) => /yürürlüğe girer/.test(s) && (isaret.test(s) || /^\s*\*/.test(s)));
    if (!ilgili.length) belirsiz = true;
    for (const s of ilgili) {
      const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}) tarihinde yürürlüğe girer/);
      if (m) tarihler.add(iso(m[1], m[2], m[3]));
      else belirsiz = true;
    }
  }
  return !belirsiz && tarihler.size === 1 ? [...tarihler][0] : null;
}
