export type Sinif = 'OH2' | 'OH3' | 'OTM';

/** Üst sınır katsayısı. null: güvenle hesaplanamıyor. */
export type Kat = 0 | 2 | 3 | null;

export interface Brans { kod: string; ad: string; tutar: Record<Sinif, number> }
export interface Tahlil { kod: string; ad: string; puan: number; durum: 'ayri' | 'dahil' | 'belirsiz'; kat: Kat }
export interface Ameliyat { kod: string; ad: string; puan: number; kat: Kat }

export interface Veri {
  yururluk: string;
  kaynakOzeti: string;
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
  tahliller: string[];
  islem?: string;
  /** İlave ücret alınamayan kişi veya durum (SUT 1.9.2, 1.9.3). */
  muaf: boolean;
  /** Son 10 günde aynı bölüm veya aynı gün başka bölüm. */
  tekrar: boolean;
}

/** `belirsiz`: ust, olası en yüksek tutardır; duruma göre hiç istenemiyor olabilir. */
export interface Kalem { ad: string; durum: 'tutar' | 'istenemez' | 'belirsiz'; ust: number; kat: Kat }

/** Bütün tutarlar kuruştur. */
export interface Sonuc { kalemler: Kalem[]; ust: number; /** Belirsiz kalem yok. */ kesin: boolean; /** Listede tutarı olmayan kalem var, üst sınır verilemez. */ eksik: boolean }
