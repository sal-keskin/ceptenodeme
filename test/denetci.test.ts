import { test } from 'node:test';
import assert from 'node:assert/strict';
import { denetle } from '../araclar/denetci.ts';
import { yururlukBul } from '../araclar/yururluk.ts';
import { veri } from './ornek.ts';

const kopya = () => structuredClone(veri);

test('aynı veri ve küçük artış geçer', () => {
  assert.deepEqual(denetle(veri, kopya()), []);
  const y = kopya(); y.ameliyatlar[0].puan *= 1.3;
  assert.deepEqual(denetle(veri, y), []);
});
test('aşırı fiyat değişimi durdurur', () => {
  const y = kopya(); y.ameliyatlar[0].puan *= 1.6;
  assert.match(denetle(veri, y)[0], /P619930/);
});
test('kaybolan kayıtlar durdurur', () => {
  const y = kopya(); y.tahliller.pop();
  assert.match(denetle(veri, y)[0], /kayıt sayısı 4 iken 3/);
});
test('ayrıca ücretlenen tahlilin düşmesi durdurur', () => {
  const y = kopya(); y.tahliller[0].durum = 'dahil';
  assert.match(denetle(veri, y)[0], /700610/);
});
test('yürürlük tarihi yalnızca kesinse okunur', () => {
  const a = [['(Değişik:RG-12/12/2026-33458)*'], ['* Bu değişiklik 1/1/2027 tarihinde yürürlüğe girer.']];
  const eski = [['(Değişik:RG-29/6/2026-33295)']];
  assert.equal(yururlukBul([a, eski]), '2027-01-01');
  const b = [['5- (Değişik satır:RG-12/12/2026-33458) Bu değişiklik yayımı tarihinden 5 iş günü sonra yürürlüğe girer.']];
  assert.equal(yururlukBul([a, b]), null);
  assert.equal(yururlukBul([[['tarih yok']]]), null);
});
