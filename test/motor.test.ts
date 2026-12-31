import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hesapla } from '../src/motor/motor.ts';
import { islemKurus, muayeneKurus, tl, tutarOku } from '../src/motor/para.ts';
import { kurallar as k, secim, veri } from './ornek.ts';

test('SGK ekranında 31.12.2026 günü doğrulanan tutarlar', () => {
  assert.equal(muayeneKurus(198, k), 21780);
  assert.equal(muayeneKurus(176, k), 19360);
  assert.equal(islemKurus(889.88, k), 58046);
  assert.equal(islemKurus(8995.48, k), 586774);
  assert.equal(hesapla(secim({ tahliller: ['700610'] }), veri, k).ust, 159652);
  assert.equal(hesapla(secim({ amac: 'islem', islem: 'P619930' }), veri, k).ust, 1173548);
});
test('K4: istisnai işlemde sınır üç kattır', () => {
  assert.equal(hesapla(secim({ amac: 'islem', islem: 'P617341' }), veri, k).ust, 1546568);
});
test('K5 ve K9: ücretsiz işlem ve muaf kişi 0 TL', () => {
  assert.equal(hesapla(secim({ amac: 'islem', islem: 'P604910' }), veri, k).kalemler[0].durum, 'istenemez');
  const s = hesapla(secim({ muaf: true, tahliller: ['700610'] }), veri, k);
  assert.equal(s.ust, 0);
  assert.equal(s.kesin, true);
});
test('K6: muayeneye dahil tahlil ayrıca istenemez', () => {
  const s = hesapla(secim({ tahliller: ['700600'] }), veri, k);
  assert.equal(s.kalemler[1].durum, 'istenemez');
  assert.equal(s.ust, 43560);
});
test('aynı gün ikinci bölüm normal poliklinik bedelinden hesaplanır, sıra sonucu değiştirmez', () => {
  const s = hesapla(secim({ ikinciBrans: '2900' }), veri, k);
  assert.deepEqual(s.kalemler.map((x) => [x.ad, x.ust]), [['Muayene, Kardiyoloji', 43560], ['Aynı gün ikinci muayene, Göz Hastalıkları', 18861]]);
  assert.deepEqual([s.ust, s.katilim, s.kesin], [62421, 20000, true]);
  assert.equal(hesapla(secim({ brans: '2900', ikinciBrans: '1100' }), veri, k).ust, 62421);
});
test('vakıf üniversitesi: kendi muayene tutarı, tetkikte %10, yıldızlı işlemde %30', () => {
  assert.equal(hesapla(secim({ sinif: 'VU' }), veri, k).ust, 93720);
  // 889,88 × 1,1 = 978,87; × 0,593 = 580,46; × 2,2 = 1.277,01
  assert.equal(hesapla(secim({ sinif: 'VU', tahliller: ['700610'] }), veri, k).kalemler[1].ust, 127701);
  // 8995,48 × 1,3 = 11694,12; × 0,593 = 6934,61; × 2,2 = 15.256,14
  assert.equal(hesapla(secim({ sinif: 'VU', amac: 'islem', islem: 'P619930' }), veri, k).ust, 1525614);
  assert.equal(hesapla(secim({ sinif: 'VU', amac: 'islem', islem: 'P617341' }), veri, k).ust, 1546568);
  assert.equal(hesapla(secim({ sinif: 'OH3', amac: 'islem', islem: 'P619930' }), veri, k).ust, 1173548);
});
test('katılım payı yalnız muayenede vardır', () => {
  assert.equal(hesapla(secim({}), veri, k).katilim, 10000);
  assert.equal(hesapla(secim({ amac: 'islem', islem: 'P619930' }), veri, k).katilim, 0);
});
test('belirsiz durumlarda olası en yüksek tutar verilir', () => {
  const t = hesapla(secim({ tekrar: true }), veri, k);
  assert.deepEqual([t.ust, t.kesin, t.eksik], [43560, false, false]);
  assert.equal(hesapla(secim({ amac: 'islem', islem: 'P700640' }), veri, k).ust, 652300);
  assert.equal(hesapla(secim({ brans: '4800' }), veri, k).eksik, true);
});
test('K6a ve belirsiz durumlar sonucu kesin olmaktan çıkarır', () => {
  assert.equal(hesapla(secim({ tahliller: ['700810'] }), veri, k).kesin, false);
  assert.equal(hesapla(secim({ tekrar: true }), veri, k).kesin, false);
  assert.equal(hesapla(secim({ brans: '4800' }), veri, k).kesin, false);
  assert.equal(hesapla(secim({ amac: 'islem', islem: 'P700640' }), veri, k).kesin, false);
});
test('tutar okuma ve yazma', () => {
  assert.equal(tutarOku('1.500,50'), 150050);
  assert.equal(tutarOku('1500'), 150000);
  for (const kotu of ['', 'abc', '1,2,3', '15.00', '-5']) assert.equal(tutarOku(kotu), null);
  assert.equal(tl(1173548), '11.735,48 TL');
});
