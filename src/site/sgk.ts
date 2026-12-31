import type { Veri } from '../motor/tipler.ts';

export interface SgkGirdisi { yer: 'hastane' | 'tip-merkezi'; amac: 'muayene' | 'islem'; brans: string; tahliller: string[]; islem: string }

/** Seçimlerin SGK ekranında karşılığı. İşlem seçilmediyse null. */
export function sgkSecimi(s: SgkGirdisi, veri: Veri): { satirlar: [string, string][]; kodlar: string[] } | null {
  const islemMi = s.amac === 'islem';
  if (islemMi && !s.islem) return null;
  // Ayrıca istenemeyen tahlil SGK ekranında aranınca bulunmaz.
  const kodlar = islemMi ? [s.islem] : s.tahliller.filter((k) => { const t = veri.tahliller.find((x) => x.kod === k); return t && t.durum !== 'dahil' && t.kat !== 0; });
  const satirlar: [string, string][] = [['Hastanenin türü', s.yer === 'hastane' ? 'Özel - Hastane' : 'Özel - Tıp Merkezi']];
  satirlar.push(islemMi ? ['Tedavi türü', 'Yatarak'] : ['Branş', veri.branslar.find((b) => b.kod === s.brans)?.ad ?? '']);
  return { satirlar, kodlar };
}
