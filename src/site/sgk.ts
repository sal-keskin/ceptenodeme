import type { Veri } from '../motor/tipler.ts';

const EKRAN = 'https://gss.sgk.gov.tr/SaglikHizmetSunuculari/pages/ilaveUcretHesaplama.faces';

export interface SgkGirdisi { yer: 'hastane' | 'tip-merkezi'; amac: 'muayene' | 'islem'; brans: string; tahliller: string[]; islem: string }

/** Seçimlerin SGK ekranındaki karşılığı. `adres`in sonundaki kısmı sgk-betik.js okur. İşlem seçilmediyse null. */
export function sgkSecimi(s: SgkGirdisi, veri: Veri, bransKodlari: Record<string, string>): { adres: string; satirlar: [string, string][] } | null {
  const islemMi = s.amac === 'islem';
  if (islemMi && !s.islem) return null;
  // Ayrıca istenemeyen tahlil SGK ekranında aranınca bulunmaz.
  const kodlar = islemMi ? [s.islem] : s.tahliller.filter((k) => { const t = veri.tahliller.find((x) => x.kod === k); return t && t.durum !== 'dahil' && t.kat !== 0; });
  const brans = islemMi ? '' : bransKodlari[s.brans] ?? '';
  const parca = [s.yer === 'hastane' ? '8' : '16', islemMi ? 'Y' : 'A', brans, kodlar.join(',')].join('~');
  const satirlar: [string, string][] = [
    ['Hastanenin türü', s.yer === 'hastane' ? 'Özel - Hastane' : 'Özel - Tıp Merkezi'],
    ['Tedavi türü', islemMi ? 'Yatarak' : 'Ayaktan'],
  ];
  if (!islemMi) satirlar.push(['Branş', veri.branslar.find((b) => b.kod === s.brans)?.ad ?? '']);
  if (kodlar.length) satirlar.push([kodlar.length > 1 ? 'İşlem kodları' : 'İşlem kodu', kodlar.join(', ')]);
  return { adres: `${EKRAN}#ilave=${parca}`, satirlar };
}
