import type { Kalem, Kat, Kurallar, Secim, Sinif, Sonuc, Veri } from './tipler.ts';
import { islemKdvsiz } from './para.ts';

/** `tam`: üst sınırın yuvarlanmamış hâli, kuruşun yüzde biri. SGK toplamı bunlardan alır. */
interface Hesap { kalem: Kalem; tam: number }

/** SGK gibi: KDV ve kat uygulanır, yuvarlama en sonda bir kez yapılır. */
function kalem(ad: string, kdvsiz: number, kat: Kat, k: Kurallar): Hesap {
  if (kat === 0) return { kalem: { ad, durum: 'istenemez', ust: 0, kat }, tam: 0 };
  const tam = kdvsiz * (100 + k.kdvYuzde) * (kat ?? 2);
  return { kalem: { ad, durum: kat === null ? 'belirsiz' : 'tutar', ust: Math.round(tam / 100), kat }, tam };
}

function muayene(s: Secim, veri: Veri, k: Kurallar): Hesap {
  const brans = veri.branslar.find((b) => b.kod === s.brans);
  if (!brans) throw new Error(`Bölüm bulunamadı: ${s.brans}`);
  const tutar = brans.tutar[s.sinif];
  return kalem('Muayene', Math.round(tutar * 100), s.tekrar || tutar === 0 ? null : 2, k);
}

export function hesapla(s: Secim, veri: Veri, k: Kurallar): Sonuc {
  let hesaplar: Hesap[];
  if (s.amac === 'islem') {
    const a = veri.ameliyatlar.find((x) => x.kod === s.islem);
    if (!a) throw new Error(`İşlem bulunamadı: ${s.islem}`);
    hesaplar = [kalem(a.ad, islemKdvsiz(a.puan, k), a.kat, k)];
  } else {
    hesaplar = [muayene(s, veri, k)];
    for (const kod of s.tahliller) {
      const t = veri.tahliller.find((x) => x.kod === kod);
      if (!t) throw new Error(`Tahlil bulunamadı: ${kod}`);
      const kat: Kat = t.durum === 'dahil' ? 0 : t.durum === 'belirsiz' ? null : t.kat;
      hesaplar.push(kalem(t.ad, islemKdvsiz(t.puan, k), kat, k));
    }
  }
  if (s.muaf) hesaplar = hesaplar.map((x) => ({ kalem: { ...x.kalem, durum: 'istenemez', ust: 0, kat: 0 }, tam: 0 }));
  const kalemler = hesaplar.map((x) => x.kalem);
  return {
    kalemler,
    ust: Math.round(hesaplar.reduce((t, x) => t + x.tam, 0) / 100),
    eksik: kalemler.some((x) => x.durum === 'belirsiz' && x.ust === 0),
    kesin: kalemler.every((x) => x.durum !== 'belirsiz'),
  };
}

/** Basamak bilinmiyorsa iki sınıf da hesaplanır; suçlama yüksek olana göre yapılır. */
export function siniflar(yer: 'hastane' | 'tip-merkezi', basamak: '2' | '3' | '?'): Sinif[] {
  if (yer === 'tip-merkezi') return ['OTM'];
  return basamak === '2' ? ['OH2'] : basamak === '3' ? ['OH3'] : ['OH2', 'OH3'];
}
