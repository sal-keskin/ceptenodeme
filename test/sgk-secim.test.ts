import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sgkSecimi, type SgkGirdisi } from '../src/site/sgk.ts';
import { veri } from './ornek.ts';

const oku = (yol: string) => JSON.parse(readFileSync(yol, 'utf8'));
const sec = (s: Partial<SgkGirdisi>) => sgkSecimi({ yer: 'hastane', amac: 'muayene', brans: '1100', tahliller: [], islem: '', ...s }, veri, { 1100: '13' });

test('muayene ve ayrıca ücretlenen tahlil aktarılır, dahil olan aktarılmaz', () => {
  assert.match(sec({ tahliller: ['700610', '700600'] })!.adres, /#ilave=8~A~13~700610$/);
});
test('işlem yatarak tedavi olarak aktarılır, seçilmediyse bağlantı yoktur', () => {
  assert.match(sec({ yer: 'tip-merkezi', amac: 'islem', islem: 'P619930' })!.adres, /#ilave=16~Y~~P619930$/);
  assert.equal(sec({ amac: 'islem' }), null);
});
test('listedeki her bölümün SGK karşılığı vardır', () => {
  const gercek = oku(`public/veri/${oku('public/veri/dizin.json').surumler[0].dosya}`);
  const kodlar = oku('src/veri/sgk-branslari.json');
  assert.deepEqual(gercek.branslar.filter((b: { kod: string }) => !kodlar[b.kod]).map((b: { ad: string }) => b.ad), []);
  assert.equal(new Set(Object.values(kodlar)).size, Object.keys(kodlar).length);
});
