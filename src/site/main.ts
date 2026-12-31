import kuralDosyasi from '../veri/kurallar.json' with { type: 'json' };
import bolumTahlilleri from '../veri/bolum-tahlilleri.json' with { type: 'json' };
import sikIslemler from '../veri/sik-islemler.json' with { type: 'json' };
import esAnlamlilar from '../veri/es-anlamlilar.json' with { type: 'json' };
import sgkBranslari from '../veri/sgk-branslari.json' with { type: 'json' };
import sgkBetik from './sgk-betik.js?raw';
import type { Kurallar, Secim, Sonuc, Veri } from '../motor/tipler.ts';
import { hesapla, siniflar } from '../motor/motor.ts';
import { tl, tutarOku } from '../motor/para.ts';
import { ara } from './arama.ts';
import { dilekceYaz } from './dilekce.ts';
import { sgkSecimi } from './sgk.ts';
import { denetimEski, surumSec, veriYukle, type Dizin } from './veri.ts';

const kurallar: Kurallar = kuralDosyasi;
const SIK = bolumTahlilleri as unknown as Record<string, [string, string][]>;
const ISLEMLER = sikIslemler as unknown as { grup: string; islemler: [string, string][] }[];
const SINIF_ADI = { OH2: 'İkinci basamaksa', OH3: 'Üçüncü basamaksa', OTM: '' };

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

const durum = { yer: 'hastane' as 'hastane' | 'tip-merkezi', basamak: '?' as '2' | '3' | '?', amac: 'muayene' as 'muayene' | 'islem', tahliller: new Set<string>(), islem: '' };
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
  const etiket = t.durum === 'dahil' || t.kat === 0 ? 'Ayrıca istenemez' : t.durum === 'ayri' && t.kat !== null ? 'Ayrıca ücret istenebilir' : 'Duruma göre değişir';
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
    const sik = (SIK[$<HTMLSelectElement>('bolum').value] ?? []).map(([kod]) => kod);
    const ek = [...durum.tahliller].filter((k) => !sik.includes(k));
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

function sonuclar(): { ad: string; sonuc: Sonuc }[] {
  if (durum.amac === 'islem' && !durum.islem) return [];
  const temel: Omit<Secim, 'sinif'> = {
    amac: durum.amac, brans: $<HTMLSelectElement>('bolum').value, tahliller: [...durum.tahliller], islem: durum.islem,
    muaf: giris('muaf').checked || (durum.amac === 'islem' && giris('dogumsal').checked), tekrar: giris('tekrar').checked,
  };
  const hepsi = siniflar(durum.yer, durum.basamak).map((sinif) => {
    const sonuc = hesapla({ ...temel, sinif }, veri, kurallar);
    const kodlar = durum.amac === 'islem' ? [durum.islem] : ['', ...durum.tahliller];
    sonuc.kalemler.forEach((k, i) => { k.ad = adlar.get(kodlar[i]) ?? k.ad; });
    return { ad: SINIF_ADI[sinif], sonuc };
  });
  if (hepsi.length === 1) hepsi[0].ad = '';
  return hepsi.length === 2 && hepsi[0].sonuc.ust === hepsi[1].sonuc.ust ? [{ ad: '', sonuc: hepsi[1].sonuc }] : hepsi;
}

function kalemSatiri(ad: string, deger: string) {
  const r = el('div', undefined, 'row');
  r.append(el('span', ad), el('b', deger));
  return r;
}

function ciz() {
  const islemMi = durum.amac === 'islem';
  for (const id of ['yer', 'basamak', 'amac'] as const)
    $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === durum[id])));
  $('kBasamak').hidden = durum.yer !== 'hastane';
  $('kBolum').hidden = $('kTahlil').hidden = islemMi;
  $('kIslem').hidden = $('odaNotu').hidden = !islemMi;
  $('devletAciklama').hidden = islemMi;

  const s = sonuclar();
  const esas = s.reduce<Sonuc | null>((en, x) => (!en || x.sonuc.ust > en.ust ? x.sonuc : en), null);
  const kesin = esas?.kesin ?? false;
  const tutarVar = esas !== null && !esas.eksik;

  $('ust').replaceChildren();
  $('dokum').replaceChildren();
  if (!esas) $('ust').append(el('p', 'Bir işlem seçin', 'big'));
  else if (!tutarVar) $('ust').append(el('p', 'ALO 170’e sorun', 'big'), el('p', 'Bu bölümün tutarı resmî listede yok.'));
  else for (const x of s) { if (x.ad) $('ust').append(el('p', x.ad, 'soft small')); $('ust').append(el('p', tl(x.sonuc.ust), 'big')); }
  if (esas && tutarVar) for (const k of esas.kalemler) $('dokum').append(kalemSatiri(k.durum === 'belirsiz' ? `${k.ad} *` : k.ad, k.durum === 'istenemez' ? 'İstenemez' : tl(k.ust)));
  if (tutarVar && !kesin) $('dokum').append(el('p', '* Olası en yüksek tutar. Duruma göre hiç ilave ücret istenemiyor da olabilir. ALO 170’e sorabilirsiniz.', 'soft small'));
  if (s.length === 2 && tutarVar) $('dokum').append(el('p', 'Döküm yüksek olan tutara göredir.', 'soft small'));
  const istisnai = esas?.kalemler.some((k) => k.kat === 3) ?? false;
  if (istisnai) $('dokum').append(el('p', 'Listede istisnai sayılan işlem var. Onun sınırı 2 değil 3 kattır.', 'soft small'));

  const pay = kurallar.katilimPayi;
  $('ozel').textContent = esas && tutarVar ? tl(esas.ust + (islemMi ? 0 : pay.ozel * 100)) : '–';
  $('ozelNot').textContent = islemMi ? 'İlave ücret, oda ücreti hariç' : `İlave ücret ve ${pay.ozel} TL katılım payı`;
  $('devlet').textContent = istisnai ? 'Hastaneye sorun' : islemMi ? '0 TL' : `${pay.devletIkinci} veya ${pay.devletUcuncu} TL`;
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
    else if ((fazla = odenen - esas.ust) > 0) yaz('bad', `⚠ Üst sınırdan ${tl(fazla)} fazla görünüyor. Dilekçeniz hazırlandı.`);
    else yaz('ok', kesin ? '✓ Üst sınırın içinde görünüyor.' : '✓ Üst sınırın içinde görünüyor. Yıldızlı kalem için hiç ücret istenemiyor da olabilir.');
  }
  if (fazla > 0) $<HTMLDetailsElement>('ac').open = true;
  dilekceCiz(esas, odenen);
  sgkCiz();
}

function sgkCiz() {
  const s = sgkSecimi({ yer: durum.yer, amac: durum.amac, brans: $<HTMLSelectElement>('bolum').value, tahliller: [...durum.tahliller], islem: durum.islem }, veri, sgkBranslari);
  $('sgkAc').hidden = !s;
  if (!s) { $('sgkSecim').replaceChildren(el('p', 'Önce yapılan işlemi seçin.')); return; }
  $<HTMLAnchorElement>('sgkAc').href = s.adres;
  $('sgkSecim').replaceChildren(...s.satirlar.map(([a, b]) => kalemSatiri(a, b)));
  $('sgkNot').textContent = `SGK ekranı istisnai işlemleri ve ilave ücret alınamayan durumları hesaba katmaz.${durum.yer === 'hastane' && durum.basamak !== '2' ? ' Basamak da sormaz, ikinci basamak tutarını gösterir.' : ''}`;
}

function dilekceCiz(sonuc: Sonuc | null, odenen: number | null) {
  const kap = $('doc');
  kap.replaceChildren();
  if (!sonuc) { kap.append(el('p', 'Dilekçe için önce yapılan işlemi seçin.')); return; }
  const d = dilekceYaz({
    adSoyad: giris('adSoyad').value, il: giris('il').value, hastane: giris('hastane').value, tarih: giris('tarih').value,
    amac: durum.amac, bolum: $<HTMLSelectElement>('bolum').selectedOptions[0]?.text ?? '', sonuc, odenen, onayAlinmadi: giris('onay').checked,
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
  for (const [kod, ad] of [...Object.values(SIK).flat(), ...ISLEMLER.flatMap((g) => g.islemler)]) adlar.set(kod, ad);
  const secici = $<HTMLSelectElement>('bolum');
  const grup = (ad: string, l: Veri['branslar']) => {
    const g = el('optgroup') as HTMLOptGroupElement;
    g.label = ad;
    g.append(...l.map((b) => new Option(b.ad, b.kod)));
    return g;
  };
  const sirali = [...veri.branslar].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  secici.append(grup('Sık gidilen bölümler', sirali.filter((b) => SIK[b.kod])), grup('Diğer bölümler', sirali.filter((b) => !SIK[b.kod])));
  for (const g of ISLEMLER) {
    const ul = el('ul', undefined, 'list');
    ul.append(...g.islemler.map(([kod]) => islemSatiri(kod)));
    $('islemler').append(el('h3', g.grup, 'g'), ul);
  }

  for (const id of ['yer', 'basamak', 'amac'] as const)
    $(id).addEventListener('click', (o) => {
      const v = (o.target as HTMLElement).closest('button')?.dataset.v;
      if (v) { (durum[id] as string) = v; ciz(); }
    });
  secici.addEventListener('change', () => { durum.tahliller.clear(); tahlilleriCiz(); ciz(); });
  giris('tahlilAra').addEventListener('input', tahlilleriCiz);
  giris('islemAra').addEventListener('input', islemleriCiz);
  for (const id of ['muaf', 'tekrar', 'dogumsal', 'onay']) $(id).addEventListener('change', ciz);
  for (const id of ['odenen', 'adSoyad', 'il', 'hastane']) $(id).addEventListener('input', ciz);
  $('tarih').addEventListener('change', tarihDegisti);
  const betik = $<HTMLAnchorElement>('betik');
  betik.href = `javascript:${encodeURIComponent(sgkBetik)}`;
  betik.addEventListener('click', (o) => { o.preventDefault(); betik.textContent = 'Tıklamayın, yer imleri çubuğuna sürükleyin'; });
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
