import { createHash } from 'node:crypto';

export const ZIP_ADRESI = 'https://www.mevzuat.gov.tr/MevzuatMetin/yonetmelik/9.5.17229-ek.zip';
const SUT = 'https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatTur=9&MevzuatNo=17229&MevzuatTertip=5';
const KANUN = 'https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatTur=1&MevzuatNo=5510&MevzuatTertip=5';

async function getir(adres: string): Promise<Response> {
  const y = await fetch(adres, { signal: AbortSignal.timeout(60_000) });
  if (!y.ok) throw new Error(`${adres}: HTTP ${y.status}`);
  return y;
}

export async function zipIndir(): Promise<{ zip: Uint8Array; ozet: string }> {
  const zip = new Uint8Array(await (await getir(ZIP_ADRESI)).arrayBuffer());
  if (zip[0] !== 0x50 || zip[1] !== 0x4b) throw new Error('İndirilen dosya ZIP değil');
  return { zip, ozet: createHash('sha256').update(zip).digest('hex') };
}

export function duzMetin(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/\s+/g, ' ');
}

/** Başlangıcın son geçtiği yerden, sonraki bitişe kadar. İçindekiler tablosunu böyle atlar. */
export function bolumAl(metin: string, bas: RegExp, bit: RegExp): string {
  const yerler = [...metin.matchAll(new RegExp(bas.source, 'g'))];
  if (!yerler.length) throw new Error(`Bölüm bulunamadı: ${bas}`);
  const i = yerler.at(-1)!.index;
  const j = metin.slice(i + 10).search(bit);
  if (j < 0) throw new Error(`Bölüm sonu bulunamadı: ${bit}`);
  return metin.slice(i, i + 10 + j).trim();
}

/** Metne işlenmiş en yeni Resmî Gazete değişikliği, YYYY-AA-GG. Gelecek tarih yazım hatası sayılır. */
export function sutTarihiBul(metin: string, bugun: string): string {
  const t = [...metin.matchAll(/RG-\s?(\d{1,2})\/(\d{1,2})\/(\d{4})/g)]
    .map((m) => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`).filter((x) => x <= bugun).sort();
  if (!t.length) throw new Error('SUT metninde Resmî Gazete tarihi bulunamadı');
  return t.at(-1)!;
}

export async function kuralMetinleri(bugun: string): Promise<{ sutTarihi: string; metinler: Record<string, string> }> {
  const [sut, kanun] = await Promise.all([SUT, KANUN].map(async (a) => duzMetin(await (await getir(a)).text())));
  return { sutTarihi: sutTarihiBul(sut, bugun), metinler: {
    'sut-1.8.1': bolumAl(sut, /1\.8\.1 ?- ?Ayakta tedavide/, /1\.8\.2 ?- ?Ayakta/),
    'sut-1.9': bolumAl(sut, /1\.9 ?- ?İlave ücret/, /1\.10 ?- ?Sağlık rapor/),
    'sut-2.2-katsayi': bolumAl(sut, /\(15\) \(Değişik:RG-[^)]*\) ?\(94\) ?Kurumca finansmanı sağlanan/, /\(16\) \(Değişik/),
    'sut-2.2.1.B-1': bolumAl(sut, /2\.2\.1\.B-1 ?- ?Ayakta tedavilerde ödeme/, /2\.2\.1\.B-2 ?- ?Hizmet/),
    '5510-73': bolumAl(kanun, /MADDE 73- ?\(Değişik/, /MADDE 74-/),
  } };
}
