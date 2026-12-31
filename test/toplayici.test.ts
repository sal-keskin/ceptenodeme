import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bolumAl, duzMetin, sutTarihiBul } from '../araclar/toplayici.ts';

test('HTML düz metne çevrilir', () => assert.equal(duzMetin('<style>x</style><p>1.9&nbsp;-  İlave <b>&#252;cret</b></p>').trim(), '1.9 - İlave ücret'));
test('bölüm, içindekiler değil gövdeden alınır', () => {
  const m = '1.9 - İlave ücret ... 1.10 - Sağlık rapor içindekiler 1.9 - İlave ücret alınabilir. 1.10 - Sağlık raporları';
  assert.equal(bolumAl(m, /1\.9 ?- ?İlave ücret/, /1\.10 ?- ?Sağlık rapor/), '1.9 - İlave ücret alınabilir.');
  assert.throws(() => bolumAl(m, /9\.9/, /x/), /bulunamadı/);
});
test('en yeni SUT değişikliği bulunur, gelecek tarih sayılmaz', () => {
  assert.equal(sutTarihiBul('(Değişik:RG-9/5/2024-32541) (Ek:RG-31/12/2026-33477) (RG-1/1/2072-1)', '2026-12-31'), '2026-12-31');
  assert.throws(() => sutTarihiBul('yok', '2026-12-31'), /bulunamadı/);
});
