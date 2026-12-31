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

/**
 * Vakıf üniversitesinde puana ilave yapılır: ayrıca ücretlenen tetkikte %10 (SUT 2.2.1.B-1/10-c),
 * EK-2/C'de (*) işaretli işlemde %30 (SUT 2.2.2.B/5). İstisnai işlemde (*) dikkate alınmaz (SUT 1.9.5/2).
 */
function vuPuani(x: { puan: number; yildiz?: true; kat: Kat; durum?: string }, sinif: Sinif): number {
  if (sinif !== 'VU') return x.puan;
  if (x.durum === 'ayri') return x.puan * 1.1;
  if (x.yildiz && x.kat !== 3) return x.puan * 1.3;
  return x.durum === 'belirsiz' ? x.puan * 1.1 : x.puan;
}

/** Aynı gün iki bölümde: biri tam, öteki normal poliklinik muayenesi bedelinden. Üst sınır için pahalı olan tam sayılır. */
function muayeneler(s: Secim, veri: Veri, k: Kurallar): Hesap[] {
  const bul = (kod: string | undefined) => {
    const b = veri.branslar.find((x) => x.kod === kod);
    if (!b) throw new Error(`Bölüm bulunamadı: ${kod}`);
    return b;
  };
  const ilk = bul(s.brans);
  const hesap = (ad: string, b: typeof ilk) => kalem(ad, Math.round(b.tutar[s.sinif] * 100), (s.tekrar && b === ilk) || b.tutar[s.sinif] === 0 ? null : 2, k);
  if (!s.ikinciBrans) return [hesap('Muayene', ilk)];
  const [tam, ek] = [ilk, bul(s.ikinciBrans)].sort((a, b) => b.tutar[s.sinif] - a.tutar[s.sinif]);
  return [hesap(`Muayene, ${tam.ad}`, tam), kalem(`Aynı gün ikinci muayene, ${ek.ad}`, islemKdvsiz(veri.ikinciMuayenePuani, k), s.tekrar && ek === ilk ? null : 2, k)];
}

export function hesapla(s: Secim, veri: Veri, k: Kurallar): Sonuc {
  let hesaplar: Hesap[];
  let katilim = 0;
  if (s.amac === 'islem') {
    const a = veri.ameliyatlar.find((x) => x.kod === s.islem);
    if (!a) throw new Error(`İşlem bulunamadı: ${s.islem}`);
    hesaplar = [kalem(a.ad, islemKdvsiz(vuPuani(a, s.sinif), k), a.kat, k)];
  } else {
    hesaplar = muayeneler(s, veri, k);
    katilim = hesaplar.length * k.katilimPayi.ozel * 100;
    for (const kod of s.tahliller) {
      const t = veri.tahliller.find((x) => x.kod === kod);
      if (!t) throw new Error(`Tahlil bulunamadı: ${kod}`);
      const kat: Kat = t.durum === 'dahil' ? 0 : t.durum === 'belirsiz' ? null : t.kat;
      hesaplar.push(kalem(t.ad, islemKdvsiz(vuPuani(t, s.sinif), k), kat, k));
    }
  }
  if (s.muaf) hesaplar = hesaplar.map((x) => ({ kalem: { ...x.kalem, durum: 'istenemez', ust: 0, kat: 0 }, tam: 0 }));
  const kalemler = hesaplar.map((x) => x.kalem);
  return {
    kalemler,
    ust: Math.round(hesaplar.reduce((t, x) => t + x.tam, 0) / 100),
    katilim,
    eksik: kalemler.some((x) => x.durum === 'belirsiz' && x.ust === 0),
    kesin: kalemler.every((x) => x.durum !== 'belirsiz'),
  };
}
