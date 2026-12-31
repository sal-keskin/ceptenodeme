import type { HamListeler } from './derle.ts';
import { branslariOku, ekA2Oku, islemleriOku, kodListesi, type Satir } from './satirlar.ts';
import { dosyaBul, sayfaOku, zipAc } from './xlsx.ts';

const DESEN = { A: /EK-2A AYAK.*\.xlsx$/, A2: /EK-2A-2\.xlsx$/, B: /EK-2B .*\.xlsx$/, C: /EK-2C TAN.*\.xlsx$/, G: /EK-2G\.xlsx$/, istisnai: /EK-1C\.xlsx$/ };

export function hamListeleriOku(zip: Uint8Array): { ham: HamListeler; sayfalar: Satir[][] } {
  const d = zipAc(zip);
  const s = (k: keyof typeof DESEN) => sayfaOku(dosyaBul(d, DESEN[k]));
  const [A, A2, B, C, G, I] = [s('A'), s('A2'), s('B'), s('C'), s('G'), s('istisnai')];
  return {
    ham: { branslar: branslariOku(A), ekB: islemleriOku(B, 3), ekC: islemleriOku(C, 5, 4), ekA2: ekA2Oku(A2), istisnai: kodListesi(I), ucretsiz: kodListesi(G) },
    sayfalar: [A, A2, B, C, G, I],
  };
}
