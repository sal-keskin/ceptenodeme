import type { Sonuc } from '../motor/tipler.ts';
import { tl } from '../motor/para.ts';

export interface DilekceGirdisi {
  adSoyad: string; il: string; hastane: string; tarih: string;
  amac: 'muayene' | 'islem'; bolum: string;
  /** Dilekçenin tarihi, GG.AA.YYYY. */
  bugun: string;
  sonuc: Sonuc; odenen: number | null; onayAlinmadi: boolean;
  ikinciBolum?: string;
  /** Hizmet, kullanılan listeden önceyse listenin yürürlük tarihi (GG.AA.YYYY). */
  listeTarihi?: string;
}

export interface Dilekce { baslik: string; giris: string[]; tablo: [string, string][]; dayanaklar: string[]; talep: string; ekler: string; imza: string[] }

const bos = (deger: string, yer: string) => deger.trim() || `[${yer}]`;

export function dilekceYaz(g: DilekceGirdisi): Dilekce {
  const { sonuc } = g;
  const fazla = !sonuc.eksik && g.odenen !== null ? Math.max(0, g.odenen - sonuc.ust - sonuc.katilim) : 0;
  const tarih = g.tarih ? g.tarih.split('-').reverse().join('.') : '[tarih]';
  const yer = bos(g.hastane, 'hastanenin adı');
  const olay = g.amac === 'islem'
    ? `${tarih} tarihinde ${yer} kuruluşunda genel sağlık sigortalısı olarak ${sonuc.kalemler[0].ad} işlemi oldum.`
    : `${tarih} tarihinde ${yer} ${g.bolum}${g.ikinciBolum ? ` ve ${g.ikinciBolum} bölümlerinde` : ' bölümünde'} genel sağlık sigortalısı olarak ayaktan muayene oldum.`;
  const odenen = g.odenen === null ? '[ödenen tutar]' : tl(g.odenen);

  const giris = ['Konu: Alınan ilave ücretin incelenmesi ve fazla alınan tutarın iadesi talebi', `${olay} Benden ${sonuc.katilim ? 'muayene katılım payı ve ilave ücret olarak toplam' : 'ilave ücret olarak'} ${odenen} alındı.`];
  const tablo: [string, string][] = [];
  if (!sonuc.eksik) {
    giris.push('Sağlık Uygulama Tebliği (SUT) ve eki listelere göre alınabilecek en yüksek ilave ücreti aşağıdaki gibi hesapladım:');
    if (g.listeTarihi) giris.push(`Hesapta ${g.listeTarihi} tarihli liste kullanılmıştır. Hizmet tarihindeki tutarların Kurumunuzca esas alınmasını istiyorum.`);
    if (!sonuc.kesin) giris.push('Yıldızlı (*) kalem için olası en yüksek tutarı yazdım. Bu kalem için hiç ilave ücret alınamıyor olabilir; bunun da incelenmesini istiyorum.');
    // Ayrıca ücret istenemeyen tahliller tek satırda toplanır; dilekçe böyle tek sayfada kalır.
    const dahil = sonuc.kalemler[0].durum === 'istenemez' ? [] : sonuc.kalemler.filter((k) => k.durum === 'istenemez');
    for (const k of sonuc.kalemler) if (dahil.length < 2 || !dahil.includes(k)) tablo.push([k.durum === 'belirsiz' ? `${k.ad} *` : k.ad, k.durum === 'istenemez' ? 'Alınamaz' : tl(k.ust)]);
    if (dahil.length > 1) tablo.push([`Muayeneye dahil olanlar: ${dahil.map((k) => k.ad).join(', ')}`, 'Alınamaz']);
    if (sonuc.katilim) tablo.push(['Muayene katılım payı', tl(sonuc.katilim)]);
    tablo.push(['Toplam üst sınır', tl(sonuc.ust + sonuc.katilim)], ['Alınan tutar', odenen]);
    if (fazla > 0) tablo.push(['Fazla alınan tutar', tl(fazla)]);
  } else {
    giris.push('Alınabilecek en yüksek tutarı kendim belirleyemediğim için Kurumunuzca incelenmesini istiyorum.');
  }

  // İlk kalem de istenemiyorsa kişi veya hizmet bütünüyle muaftır.
  const muaf = sonuc.kalemler[0].durum === 'istenemez';
  const dayanaklar = [
    muaf
      ? 'SUT’un 1.9.2 ve 1.9.3 maddelerinde sayılan kişilerden ve sağlık hizmetleri için ilave ücret alınamaz.'
      : sonuc.kalemler.some((k) => k.kat === 3)
      ? '5510 sayılı Kanun’un 73. maddesine ve SUT’un 1.9.5 maddesine göre istisnai sağlık hizmetlerinde ilave ücret, belirlenen bedelin üç katını aşamaz.'
      : '5510 sayılı Kanun’un 73. maddesine göre ilave ücret, belirlenen sağlık hizmeti bedelinin iki katını aşamaz.',
  ];
  if (!muaf && g.amac === 'muayene' && sonuc.kalemler.some((k) => k.durum === 'istenemez'))
    dayanaklar.push('SUT’un 1.9.1 maddesinin birinci fıkrasının (c) bendine göre, muayene tutarına dahil işlemler için ayrıca ilave ücret alınamaz.');
  if (g.onayAlinmadi)
    dayanaklar.push('SUT’un 1.9.1 maddesinin beşinci fıkrasına göre ilave ücret için hizmetten önce yazılı onay alınması zorunludur. Benden yazılı onay alınmamıştır.');
  dayanaklar.push('5510 sayılı Kanun’un 103. maddesi, tavanın üzerinde ilave ücret alan sağlık hizmeti sunucuları hakkında işlem yapılmasını öngörür.');

  return {
    baslik: `${g.il.trim() ? g.il.trim().toLocaleUpperCase('tr') : '[İL]'} SOSYAL GÜVENLİK İL MÜDÜRLÜĞÜNE`,
    giris, tablo, dayanaklar,
    talep: 'Hastanenin bu başvuruma ilişkin Kuruma bildirdiği işlemlerin incelenmesini, fazla alınan tutarın tarafıma iadesinin sağlanmasını, aykırılık belirlenirse gerekli işlemin yapılmasını ve sonucun 3071 sayılı Kanun’un 7. maddesi uyarınca otuz gün içinde bildirilmesini arz ederim.',
    ekler: 'Ekler: Fatura veya fiş, ödeme belgesi, hizmet dökümü, varsa imzalanan onay formu',
    imza: [`Tarih: ${g.bugun}`, `Ad soyad: ${bos(g.adSoyad, 'adınız soyadınız')}`, `T.C. kimlik no: ${'.'.repeat(40)}`, `Adres: ${'.'.repeat(90)}`, `Telefon: ${'.'.repeat(40)}`, 'İmza:'],
  };
}
