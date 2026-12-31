import type { Kalem, Kat, Kurallar, Secim, Sinif, Sonuc, Veri } from './tipler.ts';
import { islemKurus, muayeneKurus } from './para.ts';

function kalem(ad: string, sgk: number, kat: Kat): Kalem {
  if (kat === null) return { ad, durum: 'belirsiz', ust: 0, kat };
  if (kat === 0) return { ad, durum: 'istenemez', ust: 0, kat };
  return { ad, durum: 'tutar', ust: sgk * kat, kat };
}

function muayene(s: Secim, veri: Veri, k: Kurallar): Kalem {
  const brans = veri.branslar.find((b) => b.kod === s.brans);
  if (!brans) throw new Error(`Bölüm bulunamadı: ${s.brans}`);
  const tutar = brans.tutar[s.sinif];
  return kalem('Muayene', muayeneKurus(tutar, k), s.tekrar || tutar === 0 ? null : 2);
}

export function hesapla(s: Secim, veri: Veri, k: Kurallar): Sonuc {
  let kalemler: Kalem[];
  if (s.amac === 'islem') {
    const a = veri.ameliyatlar.find((x) => x.kod === s.islem);
    if (!a) throw new Error(`İşlem bulunamadı: ${s.islem}`);
    kalemler = [kalem(a.ad, islemKurus(a.puan, k), a.kat)];
  } else {
    kalemler = [muayene(s, veri, k)];
    for (const kod of s.tahliller) {
      const t = veri.tahliller.find((x) => x.kod === kod);
      if (!t) throw new Error(`Tahlil bulunamadı: ${kod}`);
      const kat: Kat = t.durum === 'dahil' ? 0 : t.durum === 'belirsiz' ? null : t.kat;
      kalemler.push(kalem(t.ad, islemKurus(t.puan, k), kat));
    }
  }
  if (s.muaf) kalemler = kalemler.map((x) => ({ ...x, durum: 'istenemez', ust: 0, kat: 0 }));
  return {
    kalemler,
    ust: kalemler.reduce((t, x) => t + x.ust, 0),
    kesin: kalemler.every((x) => x.durum !== 'belirsiz'),
  };
}

/** Basamak bilinmiyorsa iki sınıf da hesaplanır; suçlama yüksek olana göre yapılır. */
export function siniflar(yer: 'hastane' | 'tip-merkezi', basamak: '2' | '3' | '?'): Sinif[] {
  if (yer === 'tip-merkezi') return ['OTM'];
  return basamak === '2' ? ['OH2'] : basamak === '3' ? ['OH3'] : ['OH2', 'OH3'];
}
