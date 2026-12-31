/** VU: vakıf üniversitesi hastanesi (EK-2/A'da U2, aynı tutarlı PÖH-3 dahil). */
export type Sinif = 'OH2' | 'OH3' | 'OTM' | 'VU';

/** Üst sınır katsayısı. null: güvenle hesaplanamıyor. */
export type Kat = 0 | 2 | 3 | null;

export interface Brans { kod: string; ad: string; tutar: Record<Sinif, number> }
export interface Tahlil { kod: string; ad: string; puan: number; /** EK-2/C karşılığı (*) işaretli: VU'da %30 ilave. */ yildiz?: true; durum: 'ayri' | 'dahil' | 'belirsiz'; kat: Kat }
export interface Ameliyat { kod: string; ad: string; puan: number; yildiz?: true; kat: Kat }

export interface Veri {
  yururluk: string;
  kaynakOzeti: string;
  /** EK-2/B 520030 puanı: aynı gün gidilen ikinci bölümün muayenesi (SUT 2.2.1.B-1/6). */
  ikinciMuayenePuani: number;
  branslar: Brans[];
  tahliller: Tahlil[];
  ameliyatlar: Ameliyat[];
}

export interface Kurallar {
  katsayi: number;
  kdvYuzde: number;
  katilimPayi: { ozel: number; devletIkinci: number; devletUcuncu: number };
}

export interface Secim {
  sinif: Sinif;
  amac: 'muayene' | 'islem';
  brans?: string;
  /** Aynı gün aynı hastanede gidilen ikinci bölüm. */
  ikinciBrans?: string;
  tahliller: string[];
  islem?: string;
  /** İlave ücret alınamayan kişi veya durum (SUT 1.9.2, 1.9.3). */
  muaf: boolean;
  /** Son 10 günde aynı hastanede aynı bölüm. */
  tekrar: boolean;
}

/** `belirsiz`: ust, olası en yüksek tutardır; duruma göre hiç istenemiyor olabilir. */
export interface Kalem { ad: string; durum: 'tutar' | 'istenemez' | 'belirsiz'; ust: number; kat: Kat }

/** Bütün tutarlar kuruştur. */
export interface Sonuc { kalemler: Kalem[]; /** İlave ücret üst sınırı. */ ust: number; /** Muayene katılım payı. */ katilim: number; /** Belirsiz kalem yok. */ kesin: boolean; /** Listede tutarı olmayan kalem var, üst sınır verilemez. */ eksik: boolean }
