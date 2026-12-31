import type { Ameliyat, Kat, Tahlil, Veri } from '../src/motor/tipler.ts';
import { baslikAnahtari, type HamBrans, type HamIslem } from './satirlar.ts';

export interface HamListeler {
  branslar: HamBrans[]; ekB: HamIslem[]; ekC: HamIslem[];
  ekA2: { kodlar: string[]; basliklar: string[] };
  istisnai: string[]; ucretsiz: string[];
}

export interface ElleDosyalar {
  tahlilBasliklari: { basliklar: string[]; kodlar: string[]; haric: string[] };
  baslikEslemesi: Record<string, string[]>;
  araliklar: { sifir: [string, string][]; belirsiz: [string, string][]; belirsizKelimeler: string[] };
}

const icinde = (kod: string, l: [string, string][]) => l.some(([a, b]) => kod >= a && kod <= b);

export function derle(h: HamListeler, e: ElleDosyalar): Omit<Veri, 'yururluk' | 'kaynakOzeti'> {
  const ucretsiz = new Set(h.ucretsiz);
  const istisnai = new Set(h.istisnai);
  const cHaritasi = new Map(h.ekC.map((x) => [x.kod, x]));
  const a2Kod = new Set(h.ekA2.kodlar);
  const a2Baslik = new Set(h.ekA2.basliklar.flatMap((b) => e.baslikEslemesi[b] ?? [b]).map(baslikAnahtari));
  const dahilBaslik = new Set(e.tahlilBasliklari.basliklar.map(baslikAnahtari));
  const dahilKod = new Set(e.tahlilBasliklari.kodlar);
  const haric = new Set(e.tahlilBasliklari.haric);
  const temelKat = (kod: string): Kat => (ucretsiz.has(kod) ? 0 : istisnai.has(kod) ? 3 : 2);

  const tahliller: Tahlil[] = [];
  for (const x of h.ekB) {
    const c = cHaritasi.get('P' + x.kod);
    const ayri = a2Kod.has(x.kod) || a2Baslik.has(baslikAnahtari(x.baslik));
    const durum = ayri ? 'ayri' : c || haric.has(x.kod) ? 'belirsiz' : dahilKod.has(x.kod) || dahilBaslik.has(baslikAnahtari(x.baslik)) ? 'dahil' : null;
    if (durum === null) continue;
    tahliller.push({ kod: x.kod, ad: x.ad, puan: !c ? x.puan : ayri ? c.puan : Math.max(c.puan, x.puan), ...(c?.yildiz ? { yildiz: true as const } : {}), durum, kat: temelKat(x.kod) });
  }

  // Türkçe küçük harfe çevirmeden /i bayrağı "KONJENİTAL" sözcüğünü kaçırır.
  const belirsizMi = (s: string) => { const k = s.toLocaleLowerCase('tr'); return e.araliklar.belirsizKelimeler.some((x) => k.includes(x)); };
  const ameliyatlar: Ameliyat[] = h.ekC.map((x) => {
    const taban = temelKat(x.kod.replace(/^P/, ''));
    const kat: Kat = taban !== 2 ? taban
      : icinde(x.kod, e.araliklar.sifir) ? 0
      : icinde(x.kod, e.araliklar.belirsiz) || belirsizMi(`${x.ad} ${x.baslik}`) ? null
      : 2;
    return { kod: x.kod, ad: x.ad, puan: x.puan, ...(x.yildiz ? { yildiz: true as const } : {}), kat };
  });

  const ikinci = h.ekB.find((x) => x.kod === '520030');
  if (!ikinci) throw new Error('EK-2/B listesinde 520030 (normal poliklinik muayenesi) yok');

  return { ikinciMuayenePuani: ikinci.puan, branslar: h.branslar.map((b) => ({ kod: b.kod, ad: b.ad, tutar: { OH2: b.OH2, OH3: b.OH3, OTM: b.OTM, VU: b.VU } })), tahliller, ameliyatlar };
}
