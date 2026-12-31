import { test } from 'node:test';
import assert from 'node:assert/strict';
import { denetimEski, surumSec } from '../src/site/veri.ts';

test('hizmet tarihine uyan sürüm seçilir', () => {
  const s = (yururluk: string, dosya: string) => ({ yururluk, dosya, ozet: dosya });
  const d = { sonDenetim: '2027-03-01', sutTarihi: '2026-12-31', surumler: [s('2027-01-01', 'a'), s('2027-03-15', 'b')] };
  assert.equal(surumSec(d, '2027-03-01')!.dosya, 'a');
  assert.equal(surumSec(d, '2027-04-01')!.dosya, 'b');
  assert.equal(surumSec(d, '2026-12-31'), null);
  assert.equal(denetimEski(d, '2027-03-08'), false);
  assert.equal(denetimEski(d, '2027-03-09'), true);
});
