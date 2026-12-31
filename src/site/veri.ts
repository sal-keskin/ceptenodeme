import type { Veri } from '../motor/tipler.ts';

export interface Dizin { sonDenetim: string; sutTarihi: string; surumler: { yururluk: string; dosya: string; ozet: string }[] }

/** Hizmet tarihinde yürürlükte olan en son sürüm. Yoksa null. */
export function surumSec(d: Dizin, tarih: string): Dizin['surumler'][number] | null {
  const uygun = d.surumler.filter((s) => s.yururluk <= tarih);
  return uygun.reduce<Dizin['surumler'][number] | null>((en, s) => (!en || s.yururluk >= en.yururluk ? s : en), null);
}

export const denetimEski = (d: Dizin, bugun: string) => (Date.parse(bugun) - Date.parse(d.sonDenetim)) / 86_400_000 > 7;

export async function veriYukle(tarih: string): Promise<{ dizin: Dizin; veri: Veri }> {
  const al = async (ad: string) => {
    const y = await fetch(`${import.meta.env.BASE_URL}veri/${ad}`);
    if (!y.ok) throw new Error(`${ad}: HTTP ${y.status}`);
    return y.json();
  };
  const dizin: Dizin = await al('dizin.json');
  const s = surumSec(dizin, tarih) ?? dizin.surumler[0];
  if (!s) throw new Error('Yayımlanmış liste yok');
  return { dizin, veri: await al(s.dosya) };
}
