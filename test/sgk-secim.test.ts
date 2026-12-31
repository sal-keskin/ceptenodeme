import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sgkSecimi, type SgkGirdisi } from '../src/site/sgk.ts';
import { veri } from './ornek.ts';

const sec = (s: Partial<SgkGirdisi>) => sgkSecimi({ yer: 'hastane', amac: 'muayene', brans: '1100', tahliller: [], islem: '', ...s }, veri);

test('muayenede branş ve ayrıca ücretlenen kodlar gösterilir, dahil olan gösterilmez', () => {
  assert.deepEqual(sec({ tahliller: ['700610', '700600'] }), { satirlar: [['Hastanenin türü', 'Özel - Hastane'], ['Branş', 'Kardiyoloji']], kodlar: ['700610'] });
});
test('işlem yatarak tedavi olarak gösterilir, seçilmediyse tarif yoktur', () => {
  assert.deepEqual(sec({ yer: 'tip-merkezi', amac: 'islem', islem: 'P619930' }), { satirlar: [['Hastanenin türü', 'Özel - Tıp Merkezi'], ['Tedavi türü', 'Yatarak']], kodlar: ['P619930'] });
  assert.equal(sec({ amac: 'islem' }), null);
});
