import { test } from 'node:test';
import assert from 'node:assert/strict';
import { branslariOku, ekA2Oku, islemleriOku, kodBul, kodListesi } from '../araclar/satirlar.ts';

test('kod dipnotla birlikte de bulunur', () => {
  assert.equal(kodBul('P552001 \n(Değişik:RG-25/8/2022-31934 Mükerrer)'), 'P552001');
  assert.equal(kodBul('(Ek satır:RG-29/8/2026-33355) P603332'), 'P603332');
  assert.equal(kodBul('L107020'), 'L107020');
  assert.equal(kodBul('700600, 700610 ile birlikte faturalandırılmaz.'), null);
});
test('başlık izlenir, mülga satır atlanır', () => {
  const r = islemleriOku([
    ['', '', '8.3.2. MANYETİK REZONANS GÖRÜNTÜLEME (MRG)', '', ''],
    ['', 'R103410', 'MRG, Lomber vertebra, kontrastsız', '', '721.82'],
    ['6', '802220 (Mülga satır:RG-8/4/2026-33218)', '', '', ''],
  ], 3);
  assert.deepEqual(r, [{ kod: 'R103410', ad: 'MRG, Lomber vertebra, kontrastsız', puan: 721.82, baslik: '8.3.2. MANYETİK REZONANS GÖRÜNTÜLEME (MRG)' }]);
});
test('EK-2/C (*) işareti okunur', () => {
  const r = islemleriOku([['', 'P619930', 'Sezaryen', '', 'C', '*', '8995.48'], ['', 'P600040', 'x', '', 'C', '', '5']], 5, 4);
  assert.deepEqual(r.map((x) => x.yildiz), [true, undefined]);
});
test('puanı okunamayan satır sessizce geçilmez', () => {
  assert.throws(() => islemleriOku([['', '700600', 'Eko', '', 'yok']], 3), /Puan okunamadı: 700600/);
});
test('bölümler sütun adına göre okunur', () => {
  const r = branslariOku([['KODU', 'UZMANLIK DALLARI', 'U2', 'ÖH3', 'ÖH2', 'ÖTM'], ['1100', 'Kardiyoloji', '426', '208', '198', '176'], ['4400', 'Acil Tıp', '*', '*', '*', '*']]);
  assert.deepEqual(r, [{ kod: '1100', ad: 'Kardiyoloji', OH2: 198, OH3: 208, OTM: 176, VU: 426 }]);
});
test('EK-2/A-2 hem kod hem başlık verir', () => {
  assert.deepEqual(ekA2Oku([['', '700610', 'TEE'], ['', '', 'SUT eki EK-2/B Listesinde yer alan "8.3.1. BİLGİSAYARLI TOMOGRAFİ (BT)" başlığındaki tetkikler']]),
    { kodlar: ['700610'], basliklar: ['8.3.1. BİLGİSAYARLI TOMOGRAFİ (BT)'] });
});
test('kod listesi P harfini atar ve yinelemez', () => assert.deepEqual(kodListesi([['600040', 'x'], ['P600040', 'x']]), ['600040']));
