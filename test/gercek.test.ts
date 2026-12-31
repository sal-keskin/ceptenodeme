import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Veri } from '../src/motor/tipler.ts';
import { hesapla } from '../src/motor/motor.ts';

const oku = (yol: string) => JSON.parse(readFileSync(yol, 'utf8'));
// Her zaman ilk sürüm okunur; sonraki fiyat güncellemeleri bu testi bozmaz.
const veri: Veri = oku(`public/veri/${oku('public/veri/dizin.json').surumler[0].dosya}`);
const kurallar = { katsayi: 0.593, kdvYuzde: 10, katilimPayi: { ozel: 100, devletIkinci: 50, devletUcuncu: 90 } };
const t = (kod: string) => veri.tahliller.find((x) => x.kod === kod);
const temel = { brans: '1100', tahliller: [] as string[], muaf: false, tekrar: false };

test('SGK ekranıyla aynı tutarlar', () => {
  assert.equal(hesapla({ ...temel, sinif: 'OH2', amac: 'muayene' }, veri, kurallar).ust, 43560);
  assert.equal(hesapla({ ...temel, sinif: 'OTM', amac: 'muayene' }, veri, kurallar).ust, 38720);
  assert.equal(hesapla({ ...temel, sinif: 'OH2', amac: 'muayene', tahliller: ['700610'] }, veri, kurallar).ust, 159652);
  assert.equal(hesapla({ ...temel, sinif: 'OH2', amac: 'islem', islem: 'P619930' }, veri, kurallar).ust, 1173548);
});
test('MR, BT ve alerji testi ayrıca ücretlenir; kan sayımı, EKG ve eko muayeneye dahildir', () => {
  for (const kod of ['R103410', 'R100320', 'L108290', '700610']) assert.equal(t(kod)?.durum, 'ayri', kod);
  for (const kod of ['L107020', '530100', '700600']) assert.equal(t(kod)?.durum, 'dahil', kod);
  assert.equal(t('700810')?.durum, 'belirsiz');
});
test('liste boyutları makul', () => {
  assert.ok(veri.branslar.length > 60);
  assert.ok(veri.tahliller.length > 3000);
  assert.ok(veri.ameliyatlar.length > 2300);
});
