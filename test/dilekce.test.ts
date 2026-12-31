import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hesapla } from '../src/motor/motor.ts';
import { dilekceYaz, type DilekceGirdisi } from '../src/site/dilekce.ts';
import { kurallar, secim, veri } from './ornek.ts';

const yaz = (s: Parameters<typeof secim>[0], g: Partial<DilekceGirdisi> = {}) =>
  dilekceYaz({ adSoyad: '', il: 'izmir', hastane: '', tarih: '2027-01-05', amac: s.amac ?? 'muayene', bolum: 'Kardiyoloji', sonuc: hesapla(secim(s), veri, kurallar), bugun: '12.01.2027', odenen: null, onayAlinmadi: false, ...g });

test('fazla ödeme tabloda yazar', () => {
  const d = yaz({ amac: 'islem', islem: 'P619930' }, { odenen: 2000000 });
  assert.equal(d.baslik, 'İZMİR SOSYAL GÜVENLİK İL MÜDÜRLÜĞÜNE');
  assert.match(d.giris[1], /^05\.01\.2027 .*Sezaryen işlemi oldum\. Benden ilave ücret olarak 20\.000,00 TL alındı\.$/);
  assert.deepEqual(d.tablo.at(-1), ['Fazla alınan tutar', '8.264,52 TL']);
});
test('muayenede katılım payı toplama girer, iki bölüm birlikte yazılır', () => {
  const d = yaz({ ikinciBrans: '2900' }, { odenen: 100000, ikinciBolum: 'Göz Hastalıkları' });
  assert.match(d.giris[1], /Kardiyoloji ve Göz Hastalıkları bölümlerinde .*muayene katılım payı ve ilave ücret olarak toplam 1\.000,00 TL/);
  assert.deepEqual(d.tablo.slice(2, 4), [['Muayene katılım payı', '200,00 TL'], ['Toplam üst sınır', '824,21 TL']]);
});
test('sınır içindeyken fazla tutar satırı yoktur', () => {
  assert.equal(yaz({}, { odenen: 100 }).tablo.at(-1)![0], 'Alınan tutar');
});
test('tutarı listede olmayan bölümde tutar iddiası yoktur', () => {
  const d = yaz({ brans: '4800' }, { odenen: 500000 });
  assert.equal(d.tablo.length, 0);
  assert.match(d.giris[2], /Kurumunuzca incelenmesini/);
});
test('belirsiz kalem yıldızlanır ve en yüksek tutarla karşılaştırılır', () => {
  const d = yaz({ tekrar: true }, { odenen: 500000 });
  assert.deepEqual(d.tablo[0], ['Muayene *', '435,60 TL']);
  assert.deepEqual(d.tablo.at(-1), ['Fazla alınan tutar', '4.464,40 TL']);
  assert.match(d.giris.at(-1)!, /hiç ilave ücret alınamıyor olabilir/);
});
test('eski tarihli hizmette kullanılan liste yazılır', () => {
  assert.match(yaz({}, { listeTarihi: '01.01.2027' }).giris[3], /01\.01\.2027 tarihli liste/);
});
test('dayanaklar duruma göre değişir', () => {
  const metin = (d: { dayanaklar: string[] }) => d.dayanaklar.join('\n');
  assert.doesNotMatch(metin(yaz({})), /\(c\) bendi/);
  assert.match(metin(yaz({ tahliller: ['700600'] })), /\(c\) bendi/);
  assert.match(metin(yaz({ amac: 'islem', islem: 'P617341' })), /üç katını/);
  assert.match(metin(yaz({ muaf: true })), /1\.9\.2 ve 1\.9\.3/);
  assert.doesNotMatch(metin(yaz({ muaf: true })), /iki katını|\(c\) bendi/);
  assert.match(metin(yaz({}, { onayAlinmadi: true })), /yazılı onay/);
});
test('muayeneye dahil tahliller tek satırda toplanır', () => {
  const v = structuredClone(veri);
  v.tahliller.push({ kod: 'L1', ad: 'Kan sayımı', puan: 10, durum: 'dahil', kat: 2 });
  const d = dilekceYaz({ adSoyad: '', il: '', hastane: '', tarih: '', bugun: '12.01.2027', amac: 'muayene', bolum: 'Kardiyoloji', sonuc: hesapla(secim({ tahliller: ['700600', '700610', 'L1'] }), v, kurallar), odenen: null, onayAlinmadi: false });
  assert.deepEqual(d.tablo.slice(0, 3), [['Muayene', '435,60 TL'], ['Transözefajiyal ekokardiyografi', '1.160,92 TL'], ['Muayeneye dahil olanlar: Transtorasik ekokardiyografi, Kan sayımı', 'Alınamaz']]);
  assert.equal(d.imza[0], 'Tarih: 12.01.2027');
});
