import kuralDosyasi from '../veri/kurallar.json' with { type: 'json' };
import bolumTahlilleri from '../veri/bolum-tahlilleri.json' with { type: 'json' };
import standartTahliller from '../veri/standart-tahliller.json' with { type: 'json' };
import sikIslemler from '../veri/sik-islemler.json' with { type: 'json' };
import esAnlamlilar from '../veri/es-anlamlilar.json' with { type: 'json' };
import type { Kurallar, Secim, Sinif, Sonuc, Veri } from '../motor/tipler.ts';
import { hesapla } from '../motor/motor.ts';
import { tl, tutarOku } from '../motor/para.ts';
import { ara } from './arama.ts';
import { dilekceYaz } from './dilekce.ts';
import { sgkSecimi } from './sgk.ts';
import { denetimEski, surumSec, veriYukle, type Dizin } from './veri.ts';

const kurallar: Kurallar = kuralDosyasi;
const SIK = bolumTahlilleri as unknown as Record<string, [string, string][]>;
const STANDART = standartTahliller as unknown as [string, string][];
const ISLEMLER = sikIslemler as unknown as { grup: string; islemler: [string, string][] }[];

const gun = (t: string) => t.split('-').reverse().join('.');
const bugun = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }); // YYYY-AA-GG

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const giris = (id: string) => $<HTMLInputElement>(id);
function el(etiket: string, metin?: string, sinif?: string): HTMLElement {
  const e = document.createElement(etiket);
  if (metin !== undefined) e.textContent = metin;
  if (sinif) e.className = sinif;
  return e;
}

const durum = { sinif: 'OH2' as Sinif, amac: 'muayene' as 'muayene' | 'islem', tahliller: new Set<string>(), islem: '' };
const adlar = new Map<string, string>();
let veri: Veri;
let dizin: Dizin;
let dosya = '';
/** Hizmet tarihi elimizdeki ilk listeden eski. Hesap yine güncel listeyle yapılır, ekranda not düşülür. */
let listedenOnce = false;

function satir(tip: 'checkbox' | 'radio', kod: string, ad: string, etiket: string, secili: boolean, sec: (acik: boolean) => void): HTMLElement {
  const li = el('li');
  const l = el('label');
  const g = el('input') as HTMLInputElement;
  g.type = tip;
  if (tip === 'radio') g.name = 'islem';
  g.value = kod;
  g.checked = secili;
  g.addEventListener('change', () => sec(g.checked));
  l.append(g, el('span', ad));
  if (etiket) l.append(el('span', etiket, 'tag'));
  li.append(l);
  return li;
}

function tahlilSatiri(kod: string): HTMLElement {
  const t = veri.tahliller.find((x) => x.kod === kod)!;
  const etiket = t.durum === 'dahil' || t.kat === 0 ? 'Ayrıca ücret istenemez' : t.durum === 'ayri' && t.kat !== null ? 'Ayrıca ücret istenebilir' : 'Duruma göre değişir';
  return satir('checkbox', kod, adlar.get(kod) ?? t.ad, etiket, durum.tahliller.has(kod), (acik) => {
    if (acik) durum.tahliller.add(kod); else durum.tahliller.delete(kod);
    tahlilleriCiz();
    ciz();
  });
}

function odakKoru(is: () => void) {
  const kod = (document.activeElement as HTMLInputElement | null)?.value;
  const kap = document.activeElement?.closest('ul')?.id;
  is();
  if (kod && kap) document.querySelector<HTMLInputElement>(`#${kap} input[value="${kod}"]`)?.focus();
}

function tahlilleriCiz() {
  odakKoru(() => {
    const sik = [...new Set(['bolum', 'ikinci'].flatMap((id) => SIK[$<HTMLSelectElement>(id).value] ?? []).map(([kod]) => kod))];
    const standart = STANDART.map(([kod]) => kod).filter((k) => !sik.includes(k));
    const ek = [...durum.tahliller].filter((k) => !sik.includes(k) && !standart.includes(k));
    $('standart').replaceChildren(...standart.map(tahlilSatiri));
    const secili = standart.filter((k) => durum.tahliller.has(k)).length;
    $('standartSayi').textContent = secili ? `(${secili} seçili)` : '';
    $('tahliller').replaceChildren(...[...sik, ...ek].map(tahlilSatiri));
    $('ipucu').textContent = sik.length ? 'Bu bölümde sık istenen tahliller. Yapılanları işaretleyin.' : 'Yapılan tahlilleri aşağıdan arayıp işaretleyin.';
    const q = giris('tahlilAra').value;
    const bulunan = ara(q, veri.tahliller, esAnlamlilar);
    $('tahlilSonuc').replaceChildren(...bulunan.map((x) => tahlilSatiri(x.kod)));
    $('tahlilYok').textContent = q.trim().length > 1 && !bulunan.length ? 'Bulunamadı. Faturadaki adıyla deneyin.' : '';
  });
}

function islemSatiri(kod: string): HTMLElement {
  const a = veri.ameliyatlar.find((x) => x.kod === kod)!;
  return satir('radio', kod, adlar.get(kod) ?? a.ad, '', durum.islem === kod, () => { durum.islem = kod; ciz(); });
}

function islemleriCiz() {
  const q = giris('islemAra').value;
  const bulunan = ara(q, veri.ameliyatlar, esAnlamlilar);
  $('islemSonuc').replaceChildren(...bulunan.map((x) => islemSatiri(x.kod)));
  $('islemYok').textContent = q.trim().length > 1 && !bulunan.length ? 'Bulunamadı. Faturadaki adıyla deneyin.' : '';
}

function sonucAl(sinif: Sinif): Sonuc | null {
  if (durum.amac === 'islem' && !durum.islem) return null;
  const sonuc = hesapla({
    sinif, amac: durum.amac, brans: $<HTMLSelectElement>('bolum').value, ikinciBrans: $<HTMLSelectElement>('ikinci').value || undefined,
    tahliller: [...durum.tahliller], islem: durum.islem,
    muaf: giris('muaf').checked || (durum.amac === 'islem' && giris('dogumsal').checked), tekrar: giris('tekrar').checked,
  }, veri, kurallar);
  const kodlar = durum.amac === 'islem' ? [durum.islem] : [...durum.tahliller];
  const muayeneSayisi = sonuc.kalemler.length - kodlar.length;
  kodlar.forEach((kod, i) => { const k = sonuc.kalemler[muayeneSayisi + i]; k.ad = adlar.get(kod) ?? k.ad; });
  return sonuc;
}

function kalemSatiri(ad: string, deger: string) {
  const r = el('div', undefined, 'row');
  r.append(el('span', ad), el('b', deger));
  return r;
}

function ciz() {
  const islemMi = durum.amac === 'islem';
  for (const [id, v] of [['yer', durum.sinif], ['amac', durum.amac]]) $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  $('kBolum').hidden = $('kTahlil').hidden = islemMi;
  $('kIslem').hidden = $('odaNotu').hidden = !islemMi;
  $('devletAciklama').hidden = islemMi;

  const yerAdi = { OH2: 'Özel hastanede', OH3: 'Özel hastanede', OTM: 'Tıp merkezinde', VU: 'Vakıf üniversitesi hastanesinde' }[durum.sinif];
  $('qSonuc').textContent = islemMi ? 'En fazla istenebilecek ilave ücret' : `${yerAdi} en fazla ödemeniz gereken tutar`;
  $('qOdenen').textContent = islemMi ? 'Sizden ne kadar ilave ücret alındı?' : 'Toplam ne kadar ödediniz?';

  const esas = sonucAl(durum.sinif);
  const toplam = esas ? esas.ust + esas.katilim : 0;
  const tavan = (s: Sinif) => { const u = sonucAl(s)!; return u.ust + u.katilim; };
  const kesin = esas?.kesin ?? false;
  const tutarVar = esas !== null && !esas.eksik;

  $('ust').replaceChildren();
  $('dokum').replaceChildren();
  if (!esas) $('ust').append(el('p', 'Bir işlem seçin', 'big'));
  else if (!tutarVar) $('ust').append(el('p', 'ALO 170’e sorun', 'big'), el('p', 'Bu bölümün tutarı resmî listede yok.'));
  else $('ust').append(el('p', tl(toplam), 'big'));
  if (esas && tutarVar) for (const k of esas.kalemler) $('dokum').append(kalemSatiri(k.durum === 'belirsiz' ? `${k.ad} *` : k.ad, k.durum === 'istenemez' ? 'İstenemez' : tl(k.ust)));
  if (tutarVar && esas.katilim) $('dokum').append(kalemSatiri('Muayene katılım payı', tl(esas.katilim)), el('p', durum.sinif === 'VU' ? 'Katılım payı hastanede değil eczanede alınır, emekliyseniz aylığınızdan kesilir.' : 'Emekliyseniz katılım payı hastanede alınmaz, aylığınızdan kesilir.', 'soft small'));
  const basamakFarki = tutarVar && durum.sinif === 'OH2' ? tavan('OH3') - toplam : 0;
  if (basamakFarki > 0) $('dokum').append(el('p', `Hastane üçüncü basamaksa (Bakanlık onaylı büyük hastane) üst sınır ${tl(basamakFarki)} artar.`, 'soft small'));
  if (tutarVar && !kesin) $('dokum').append(el('p', '* Olası en yüksek tutar. Duruma göre hiç ilave ücret istenemiyor da olabilir. ALO 170’e sorabilirsiniz.', 'soft small'));
  const istisnai = esas?.kalemler.some((k) => k.kat === 3) ?? false;
  if (istisnai) $('dokum').append(el('p', 'Listede istisnai sayılan işlem var. Onun sınırı 2 değil 3 kattır.', 'soft small'));

  const pay = kurallar.katilimPayi;
  const muayeneSayisi = $<HTMLSelectElement>('ikinci').value ? 2 : 1;
  $('devlet').textContent = istisnai ? 'Hastaneye sorun' : islemMi ? '0 TL' : `${pay.devletIkinci * muayeneSayisi} veya ${pay.devletUcuncu * muayeneSayisi} TL`;
  $('devletNot').textContent = istisnai ? 'İstisnai listedeki işlem için devlet hastanesi de ilave ücret isteyebilir.' : islemMi ? 'Devlet hastanesi bu işlem için ilave ücret alamaz.' : 'Yalnızca muayene katılım payı. Tahliller için ilave ücret yok.';

  const metin = giris('odenen').value;
  const odenen = tutarOku(metin);
  const m = $('denetim');
  m.className = 'msg';
  m.textContent = '';
  const yaz = (sinif: string, t: string) => { m.classList.add(sinif); m.textContent = t; };
  let fazla = 0;
  if (metin.trim()) {
    if (odenen === null) yaz('bad', 'Tutarı rakamla yazın. Örneğin 1500 veya 1500,50');
    else if (!esas) yaz('bad', 'Önce yapılan işlemi seçin.');
    else if (!tutarVar) yaz('bad', 'Bu bölümün tutarı listede olmadığı için karşılaştıramıyoruz. Dilekçeyle SGK’dan inceleme isteyebilirsiniz.');
    else if ((fazla = odenen - toplam) > 0 && durum.sinif === 'OH2' && odenen <= tavan('OH3')) yaz('bad', `⚠ Üst sınırdan ${tl(fazla)} fazla görünüyor. Ama hastane üçüncü basamaksa sınırın içinde kalır; danışmadan öğrenin.`);
    else if (fazla > 0) {
      yaz('bad', `⚠ Üst sınırdan ${tl(fazla)} fazla görünüyor. Dilekçeniz hazırlandı.${durum.sinif === 'OH2' && odenen <= tavan('VU') ? ' Hastane bir özel üniversiteye bağlı veya onunla anlaşmalıysa önce yukarıdan “Özel üniversite hastanesi”ni seçin.' : ''}`);
      $<HTMLDetailsElement>('ac').open = true;
    }
    else yaz('ok', kesin ? '✓ Üst sınırın içinde görünüyor.' : '✓ Üst sınırın içinde görünüyor. Yıldızlı kalem için hiç ücret istenemiyor da olabilir.');
  }
  dilekceCiz(esas, odenen);
  sgkCiz();
}

function sgkCiz() {
  const islemMi = durum.amac === 'islem';
  const s = sgkSecimi({ yer: durum.sinif, amac: durum.amac, brans: $<HTMLSelectElement>('bolum').value, tahliller: [...durum.tahliller], islem: durum.islem }, veri);
  $('sgkBos').hidden = !!s;
  $('sgkAdimlar').hidden = $('sgkNot').hidden = !s;
  if (!s) return;
  $('sgkSecim').replaceChildren(...s.satirlar.map(([a, b], i) => kalemSatiri(`${i + 1}. ${a}`, b)));
  $('sgkKodAdimi').hidden = !s.kodlar.length;
  $('sgkKodlar').textContent = s.kodlar.join(', ');
  const g = $<HTMLImageElement>('sgkForm');
  const ad = islemMi ? 'sgk-islem.jpg' : 'sgk-muayene.jpg';
  if (!g.src.endsWith(ad)) {
    [g.width, g.height] = islemMi ? [1020, 341] : [1098, 341];
    g.src = $<HTMLAnchorElement>('sgkFormBag').href = import.meta.env.BASE_URL + ad;
    g.alt = `SGK’nın hesaplama ekranı. 1: Hastanenin Türü, 2: ${islemMi ? 'Tedavi Türü' : 'Muayene Yapılan Branş'}, 3: işlem seçme düğmesi, 4: Hesapla düğmesi`;
  }
  $('sgkNot').textContent = 'SGK ekranı istisnai işlemleri ve ilave ücret alınamayan durumları hesaba katmaz.'
    + (durum.sinif === 'OH3' ? ' Basamak da sormaz, ikinci basamak tutarını gösterir.' : '')
    + (durum.sinif === 'VU' ? ' Vakıf üniversitesi tarifesini de henüz göstermiyor, orada daha düşük tutar çıkabilir.' : '')
    + ($<HTMLSelectElement>('ikinci').value && !islemMi ? ' İkinci bölüm orada seçilemez.' : '');
}

function dilekceCiz(sonuc: Sonuc | null, odenen: number | null) {
  const kap = $('doc');
  kap.replaceChildren();
  if (!sonuc) { kap.append(el('p', 'Dilekçe için önce yapılan işlemi seçin.')); return; }
  const d = dilekceYaz({
    adSoyad: giris('adSoyad').value, il: giris('il').value, hastane: giris('hastane').value, tarih: giris('tarih').value, bugun: gun(bugun),
    amac: durum.amac, bolum: $<HTMLSelectElement>('bolum').selectedOptions[0]?.text ?? '', sonuc, odenen, onayAlinmadi: giris('onay').checked,
    ikinciBolum: $<HTMLSelectElement>('ikinci').value ? $<HTMLSelectElement>('ikinci').selectedOptions[0].text : undefined,
    listeTarihi: listedenOnce ? gun(veri.yururluk) : undefined,
  });
  kap.append(el('h3', d.baslik), ...d.giris.map((x) => el('p', x)));
  if (d.tablo.length) {
    const t = el('table');
    for (const [i, [a, b]] of [['Hizmet', 'En fazla ilave ücret'] as [string, string], ...d.tablo].entries()) {
      const r = el('tr');
      const h = i === 0 || a.startsWith('Toplam') || a.startsWith('Fazla') ? 'th' : 'td';
      r.append(el(h, a), el(h, b));
      t.append(r);
    }
    kap.append(t);
  }
  const l = el('ol');
  l.append(...d.dayanaklar.map((x) => el('li', x)));
  const imza = el('p', d.imza.join('\n'));
  imza.style.whiteSpace = 'pre-line';
  kap.append(el('p', 'Dayanaklar:'), l, el('p', d.talep), el('p', d.ekler), imza);
}

/** A4'e sığana kadar yazıyı küçültür. 8 punto altına inmez, okunmaz olur. */
function kagidaSigdir() {
  $<HTMLDetailsElement>('ac').open = true;
  const kap = $('doc');
  kap.classList.add('kagit');
  const a4 = (297 / 25.4) * 96 - 2;
  for (let punto = 12; punto >= 8; punto -= 0.25) {
    kap.style.setProperty('--punto', `${punto}pt`);
    if (kap.offsetHeight <= a4) break;
  }
}

async function tarihDegisti() {
  const tarih = giris('tarih').value || bugun;
  const surum = surumSec(dizin, tarih) ?? dizin.surumler[0];
  listedenOnce = giris('tarih').value !== '' && tarih < surum.yururluk;
  $('tarihNotu').hidden = !listedenOnce;
  $('tarihNotu').textContent = `Hesap ${gun(surum.yururluk)} tarihli güncel listeye göredir. O günkü tutar farklı olabilir.`;
  if (surum.dosya !== dosya) {
    dosya = surum.dosya;
    veri = (await veriYukle(tarih)).veri;
    for (const kod of durum.tahliller) if (!veri.tahliller.some((t) => t.kod === kod)) durum.tahliller.delete(kod);
    tahlilleriCiz();
  }
  ciz();
}

function kur() {
  for (const [kod, ad] of [...STANDART, ...Object.values(SIK).flat(), ...ISLEMLER.flatMap((g) => g.islemler)]) adlar.set(kod, ad);
  const secici = $<HTMLSelectElement>('bolum');
  const grup = (ad: string, l: Veri['branslar']) => {
    const g = el('optgroup') as HTMLOptGroupElement;
    g.label = ad;
    g.append(...l.map((b) => new Option(b.ad, b.kod)));
    return g;
  };
  const sirali = [...veri.branslar].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  const ikinci = $<HTMLSelectElement>('ikinci');
  for (const x of [secici, ikinci]) x.append(grup('Sık gidilen bölümler', sirali.filter((b) => SIK[b.kod])), grup('Diğer bölümler', sirali.filter((b) => !SIK[b.kod])));
  const ayniyiKapat = () => {
    if (ikinci.value === secici.value) ikinci.value = '';
    for (const o of ikinci.options) o.hidden = o.disabled = o.value === secici.value || yok(o.value);
  };
  /** Bazı bölümlerin tutarı yalnız vakıf üniversitesinde var (örneğin spor hekimliği). */
  const yok = (kod: string) => kod !== '' && !veri.branslar.find((b) => b.kod === kod)!.tutar[durum.sinif];
  const bolumleriAyarla = () => {
    for (const o of secici.options) o.hidden = o.disabled = yok(o.value);
    if (yok(ikinci.value)) ikinci.value = '';
    if (yok(secici.value)) { secici.value = [...secici.options].find((o) => !o.disabled)!.value; durum.tahliller.clear(); }
    ayniyiKapat();
    tahlilleriCiz();
  };
  bolumleriAyarla();
  for (const g of ISLEMLER) {
    const ul = el('ul', undefined, 'list');
    ul.append(...g.islemler.map(([kod]) => islemSatiri(kod)));
    $('islemler').append(el('h3', g.grup, 'g'), ul);
  }

  $('yer').addEventListener('click', (o) => {
    const v = (o.target as HTMLElement).closest('button')?.dataset.v;
    if (v) { durum.sinif = v as Sinif; bolumleriAyarla(); ciz(); }
  });
  $('amac').addEventListener('click', (o) => {
    const v = (o.target as HTMLElement).closest('button')?.dataset.v;
    if (v) { durum.amac = v as typeof durum.amac; ciz(); }
  });
  ikinci.addEventListener('change', () => { tahlilleriCiz(); ciz(); });
  secici.addEventListener('change', () => { ayniyiKapat(); durum.tahliller.clear(); tahlilleriCiz(); ciz(); });
  giris('tahlilAra').addEventListener('input', tahlilleriCiz);
  giris('islemAra').addEventListener('input', islemleriCiz);
  for (const id of ['muaf', 'tekrar', 'dogumsal', 'onay']) $(id).addEventListener('change', ciz);
  for (const id of ['odenen', 'adSoyad', 'il', 'hastane']) $(id).addEventListener('input', ciz);
  $('tarih').addEventListener('change', tarihDegisti);
  addEventListener('beforeprint', kagidaSigdir);
  addEventListener('afterprint', () => $('doc').classList.remove('kagit'));
  $('yazdir').addEventListener('click', () => window.print());
  $('kopyala').addEventListener('click', async () => {
    const b = $('kopyala');
    try { await navigator.clipboard.writeText($('doc').innerText); b.textContent = 'Kopyalandı'; } catch { b.textContent = 'Kopyalanamadı'; }
    setTimeout(() => { b.textContent = 'Metni kopyala'; }, 2000);
  });
  tahlilleriCiz();
  ciz();
}

veriYukle(bugun).then((y) => {
  ({ dizin, veri } = y);
  dosya = (surumSec(dizin, bugun) ?? dizin.surumler[0]).dosya;
  $('sutTarihi').textContent = gun(dizin.sutTarihi);
  $('guncelleme').textContent = gun(dizin.sonDenetim);
  if (denetimEski(dizin, bugun)) { $('gRozet').classList.add('eski'); $('gRozet').append(' ⚠ gecikti'); }
  $('listeTarihi').textContent = ` Fiyat listesinin yürürlük tarihi: ${gun(veri.yururluk)}.`;
  kur();
}).catch((h) => {
  console.error(h);
  $('kaynak').textContent = 'Fiyat listeleri yüklenemedi. Sayfayı yenileyin.';
});
