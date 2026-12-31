export type Satir = string[];
export interface HamIslem { kod: string; ad: string; puan: number; baslik: string; yildiz?: true }
export interface HamBrans { kod: string; ad: string; OH2: number; OH3: number; OTM: number; VU: number }

const temiz = (h = '') => h.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
const mulga = (r: Satir) => r.some((h) => /Mülga satır/i.test(h ?? ''));

/** Hücrede tek başına bir işlem kodu varsa onu verir. Parantez içi dipnotlar yok sayılır. */
export function kodBul(h: string | undefined): string | null {
  const t = temiz(h);
  return /^(P?\d{6}|[A-Z]\d{6})$/.test(t) ? t : null;
}

/** Başlık karşılaştırması için boşluk, nokta, tırnak ve harf büyüklüğünü siler. */
export const baslikAnahtari = (s: string) => s.replace(/[\s."“”-]/g, '').toLocaleUpperCase('tr');

/** EK-2/B için puanUzakligi 3, EK-2/C için 5. EK-2/C'de (*) sütunu puandan bir öncedir. */
export function islemleriOku(satirlar: Satir[], puanUzakligi: number, yildizUzakligi?: number): HamIslem[] {
  const cikti: HamIslem[] = [];
  let baslik = '';
  for (const r of satirlar) {
    if (mulga(r)) continue;
    const i = r.slice(0, 3).findIndex((h) => kodBul(h) !== null);
    if (i < 0) {
      const b = r.slice(0, 3).map((x) => (x ?? '').trim()).find((x) => x.length > 3 && !/^\(?(Değişik|Ek|Mülga)/.test(x));
      if (b) baslik = b;
      continue;
    }
    const kod = kodBul(r[i])!;
    const puan = parseFloat(r[i + puanUzakligi]);
    if (!Number.isFinite(puan)) throw new Error(`Puan okunamadı: ${kod} (${r.join(' | ').slice(0, 120)})`);
    cikti.push({ kod, ad: temiz(r[i + 1]) || (r[i + 1] ?? '').trim(), puan: Math.round(puan * 1e6) / 1e6, baslik, ...(yildizUzakligi && (r[i + yildizUzakligi] ?? '').trim() === '*' ? { yildiz: true as const } : {}) });
  }
  return cikti;
}

export function branslariOku(satirlar: Satir[]): HamBrans[] {
  const bas = satirlar.find((r) => r.includes('ÖH2') && r.includes('ÖH3') && r.includes('ÖTM') && r.includes('U2'));
  if (!bas) throw new Error('EK-2/A başlık satırı bulunamadı');
  const [a, b, c, v] = ['ÖH2', 'ÖH3', 'ÖTM', 'U2'].map((x) => bas.indexOf(x));
  const sayi = (h: string | undefined) => { const n = parseFloat(h ?? ''); return Number.isFinite(n) ? n : 0; };
  return satirlar
    .filter((r) => /^\d{3,4}$/.test((r[0] ?? '').trim()))
    .map((r) => ({ kod: r[0].trim(), ad: r[1].replace(/\*/g, '').trim(), OH2: sayi(r[a]), OH3: sayi(r[b]), OTM: sayi(r[c]), VU: sayi(r[v]) }))
    .filter((x) => x.OH2 + x.OH3 + x.OTM + x.VU > 0);
}

export function ekA2Oku(satirlar: Satir[]): { kodlar: string[]; basliklar: string[] } {
  const kodlar: string[] = [];
  const basliklar: string[] = [];
  for (const r of satirlar) {
    if (mulga(r)) continue;
    const kod = r.slice(0, 3).map(kodBul).find((x) => x !== null);
    if (kod) { kodlar.push(kod); continue; }
    const m = r.join(' ').match(/[“"]([^”"]+)[”"]\s*başlığındaki/);
    if (m) basliklar.push(m[1]);
  }
  return { kodlar, basliklar };
}

/** EK-1/C ve EK-2/G: kodlar P'siz biçimde döner. */
export function kodListesi(satirlar: Satir[]): string[] {
  return [...new Set(satirlar.flatMap((r) => r.slice(0, 3).map(kodBul)).filter((x) => x !== null).map((x) => x!.replace(/^P/, '')))];
}
