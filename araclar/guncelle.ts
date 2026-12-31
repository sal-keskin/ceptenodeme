import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { Veri } from '../src/motor/tipler.ts';
import type { Dizin } from '../src/site/veri.ts';
import { denetle } from './denetci.ts';
import { derle, type ElleDosyalar } from './derle.ts';
import { hamListeleriOku } from './hamveri.ts';
import { kuralMetinleri, zipIndir } from './toplayici.ts';
import { yururlukBul } from './yururluk.ts';

const HEDEF = 'public/veri';
const KAYNAK = 'veri-kaynak';
const UYARI = 'uyari.md';
const oku = <T>(yol: string): T => JSON.parse(readFileSync(yol, 'utf8'));
const elle = (ad: string) => oku<any>(`src/veri/${ad}.json`);
const secenek = (ad: string) => process.argv.find((a) => a.startsWith(`--${ad}=`))?.split('=')[1];

for (const k of [HEDEF, `${KAYNAK}/ham`, `${KAYNAK}/metin`]) mkdirSync(k, { recursive: true });
rmSync(UYARI, { force: true });
const uyarilar: string[] = [];
const dizinYolu = `${HEDEF}/dizin.json`;
const dizin: Dizin = existsSync(dizinYolu) ? oku(dizinYolu) : { sonDenetim: '', sutTarihi: '', surumler: [] };

const bugun = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const { sutTarihi, metinler } = await kuralMetinleri(bugun);
for (const [ad, metin] of Object.entries(metinler)) {
  const yol = `${KAYNAK}/metin/${ad}.txt`;
  const eski = existsSync(yol) ? readFileSync(yol, 'utf8') : null;
  if (eski !== null && eski !== metin) uyarilar.push(`Kural metni değişti: ${ad}. Farkı git geçmişinde inceleyin; src/veri/kurallar.json kendiliğinden değişmez.`);
  writeFileSync(yol, metin);
}

const { zip, ozet } = await zipIndir();
const onceki = dizin.surumler.at(-1);
if (onceki?.ozet !== ozet) {
  const { ham, sayfalar } = hamListeleriOku(zip);
  const elleDosyalar: ElleDosyalar = { tahlilBasliklari: elle('tahlil-basliklari'), baslikEslemesi: elle('baslik-eslemesi'), araliklar: elle('ucretsiz-araliklar') };
  const yururluk = secenek('yururluk') ?? yururlukBul(sayfalar);
  const yeni: Veri = { yururluk: yururluk ?? '', kaynakOzeti: ozet, ...derle(ham, elleDosyalar) };

  const engeller = onceki ? denetle(oku<Veri>(`${HEDEF}/${onceki.dosya}`), yeni) : [];
  if (!yururluk) engeller.push('Yürürlük tarihi kesin okunamadı. Tarihi --yururluk=YYYY-AA-GG ile verin.');
  const kodlar = new Set([...yeni.tahliller, ...yeni.ameliyatlar].map((x) => x.kod));
  const gerekli = [...(elle('standart-tahliller') as [string, string][]), ...Object.values(elle('bolum-tahlilleri') as Record<string, [string, string][]>).flat(), ...(elle('sik-islemler') as { islemler: [string, string][] }[]).flatMap((g) => g.islemler)];
  for (const [kod, ad] of gerekli) if (!kodlar.has(kod)) engeller.push(`Sık kullanılan kayıt listede yok: ${kod} ${ad}`);

  if (engeller.length && !process.argv.includes('--onayla')) {
    uyarilar.push('Yeni liste yayımlanmadı:', ...engeller.slice(0, 50));
  } else {
    if (!yururluk) throw new Error('Yürürlük tarihi olmadan yayımlanamaz');
    const dosya = `${yururluk}-${ozet.slice(0, 8)}.json`;
    writeFileSync(`${HEDEF}/${dosya}`, JSON.stringify(yeni));
    writeFileSync(`${KAYNAK}/ham/${ozet.slice(0, 8)}.zip`, zip);
    dizin.surumler.push({ yururluk, dosya, ozet });
    console.log(`Yayımlandı: ${dosya} (${yeni.branslar.length} bölüm, ${yeni.tahliller.length} tahlil, ${yeni.ameliyatlar.length} işlem)`);
  }
}
dizin.sonDenetim = bugun;
dizin.sutTarihi = sutTarihi;
writeFileSync(dizinYolu, JSON.stringify(dizin, null, 2) + '\n');
if (uyarilar.length) writeFileSync(UYARI, uyarilar.map((u) => `- ${u}`).join('\n') + '\n');
console.log(uyarilar.length ? uyarilar.join('\n') : 'Uyarı yok.');
