import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Secim, Veri } from '../src/motor/tipler.ts';
import { hesapla } from '../src/motor/motor.ts';
import { islemKurus, muayeneKurus, tutarOku } from '../src/motor/para.ts';
import { kurallar } from './ornek.ts';

const oku = (yol: string) => JSON.parse(readFileSync(yol, 'utf8'));
const veri: Veri = oku(`public/veri/${oku('public/veri/dizin.json').surumler[0].dosya}`);
const sgk = oku('test/sgk-karsilastirma.json');
const temel: Secim = { sinif: 'OH2', amac: 'muayene', brans: '1100', tahliller: [], muaf: false, tekrar: false };
const hesap = (s: Partial<Secim>) => hesapla({ ...temel, ...s }, veri, kurallar);

for (const [kod, sinif, ad, oder, ust] of sgk.muayeneler) test(`SGK: ${ad}`, () => {
  assert.equal(muayeneKurus(veri.branslar.find((b) => b.kod === kod)!.tutar[sinif as 'OH2'], kurallar), tutarOku(oder));
  assert.equal(hesap({ brans: kod, sinif }).ust, tutarOku(ust));
});
for (const [kod, ad, oder, ust] of sgk.tahliller) test(`SGK: ${ad}`, () => {
  assert.equal(islemKurus(veri.tahliller.find((t) => t.kod === kod)!.puan, kurallar), tutarOku(oder));
  assert.equal(hesap({ tahliller: [kod] }).kalemler[1].ust, tutarOku(ust));
});
for (const [kod, ad, oder, ust] of sgk.islemler) test(`SGK: ${ad}`, () => {
  assert.equal(islemKurus(veri.ameliyatlar.find((t) => t.kod === kod)!.puan, kurallar), tutarOku(oder));
  assert.equal(hesap({ amac: 'islem', islem: kod }).ust, tutarOku(ust));
});
test('SGK: toplam, yuvarlanmamış kalemlerden alınır', () => {
  assert.equal(hesap({ tahliller: sgk.tahliller.map((t: string[]) => t[0]) }).ust, tutarOku(sgk.kardiyolojiVe15TahlilToplami));
});
