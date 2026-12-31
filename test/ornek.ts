import type { Kurallar, Secim, Veri } from '../src/motor/tipler.ts';

export const kurallar: Kurallar = { katsayi: 0.593, kdvYuzde: 10, katilimPayi: { ozel: 100, devletIkinci: 50, devletUcuncu: 90 } };

export const veri: Veri = {
  yururluk: '2027-01-01', kaynakOzeti: 'ornek', ikinciMuayenePuani: 144.57,
  branslar: [{ kod: '1100', ad: 'Kardiyoloji', tutar: { OH2: 198, OH3: 208, OTM: 176, VU: 426 } }, { kod: '2900', ad: 'Göz Hastalıkları', tutar: { OH2: 141, OH3: 148, OTM: 124, VU: 280 } }, { kod: '4800', ad: 'Aile Hekimliği', tutar: { OH2: 0, OH3: 0, OTM: 0, VU: 288 } }],
  tahliller: [
    { kod: '700610', ad: 'Transözefajiyal ekokardiyografi', puan: 889.88, durum: 'ayri', kat: 2 },
    { kod: '700600', ad: 'Transtorasik ekokardiyografi', puan: 245.55, durum: 'dahil', kat: 2 },
    { kod: '802060', ad: 'Defekografi', puan: 706.26, durum: 'ayri', kat: 2 },
    { kod: '700810', ad: 'Selektif koroner anjiyografi', puan: 2117.89, durum: 'belirsiz', kat: 2 },
  ],
  ameliyatlar: [
    { kod: 'P619930', ad: 'Sezaryen', puan: 8995.48, yildiz: true, kat: 2 },
    { kod: 'P617341', ad: 'Katarakt, çok odaklı mercek', puan: 7903.168, yildiz: true, kat: 3 },
    { kod: 'P604910', ad: 'Koroner by-pass', puan: 100000, kat: 0 },
    { kod: 'P700640', ad: 'Kalp pili', puan: 5000, kat: null },
  ],
};

export const secim = (s: Partial<Secim>): Secim => ({ sinif: 'OH2', amac: 'muayene', brans: '1100', tahliller: [], muaf: false, tekrar: false, ...s });
