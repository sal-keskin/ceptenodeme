import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bolumAl, duzMetin } from '../araclar/toplayici.ts';

test('HTML düz metne çevrilir', () => assert.equal(duzMetin('<style>x</style><p>1.9&nbsp;-  İlave <b>&#252;cret</b></p>').trim(), '1.9 - İlave ücret'));
test('bölüm, içindekiler değil gövdeden alınır', () => {
  const m = '1.9 - İlave ücret ... 1.10 - Sağlık rapor içindekiler 1.9 - İlave ücret alınabilir. 1.10 - Sağlık raporları';
  assert.equal(bolumAl(m, /1\.9 ?- ?İlave ücret/, /1\.10 ?- ?Sağlık rapor/), '1.9 - İlave ücret alınabilir.');
  assert.throws(() => bolumAl(m, /9\.9/, /x/), /bulunamadı/);
});
