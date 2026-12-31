import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { derle, type ElleDosyalar } from '../araclar/derle.ts';

const oku = (ad: string) => JSON.parse(readFileSync(new URL(`../src/veri/${ad}.json`, import.meta.url), 'utf8'));
const elle: ElleDosyalar = { tahlilBasliklari: oku('tahlil-basliklari'), baslikEslemesi: oku('baslik-eslemesi'), araliklar: oku('ucretsiz-araliklar') };
const b = (kod: string, baslik: string, puan = 100) => ({ kod, ad: kod, puan, baslik });

const v = derle({
  branslar: [{ kod: '1100', ad: 'Kardiyoloji', OH2: 198, OH3: 208, OTM: 176, VU: 426 }],
  ekB: [b('520030', 'HEKİM MUAYENELERİ', 144.57), b('700600', 'EKOKARDİYOGRAFİ'), b('700610', 'EKOKARDİYOGRAFİ'), b('R103410', '8.3.2. MANYETİK REZONANS GÖRÜNTÜLEME (MRG)'), b('L108290', 'Spesifik IgE'), b('700810', 'TANISAL KALP KATETERİZASYONU'), b('608310', 'TRAKEA VE BRONŞ'), b('701281', '7.4. SİNDİRİM SİSTEMİ'), b('600230', 'DERİ')],
  ekC: [b('P700810', 'TANISAL KALP KATETERİZASYONU'), b('P608310', 'TRAKEA VE BRONŞ', 777), b('P619930', 'DOĞUM İŞLEM PUANLARI'), b('P604910', 'KORONER ARTER'), b('P617341', 'İRİS VE LENS'), b('P600040', 'DERİ'), b('P612150', 'KONJENİTAL ANOMALİLER')],
  ekA2: { kodlar: ['700610', '608310', '701281'], basliklar: ['8.3.2. MANYETİK REZONANS GÖRÜNTÜLEME (MRG)', 'Alerji Testleri'] },
  istisnai: ['701281', '617341'], ucretsiz: ['600040'],
}, elle);
const t = (kod: string) => v.tahliller.find((x) => x.kod === kod);
const a = (kod: string) => v.ameliyatlar.find((x) => x.kod === kod)!.kat;

test('ikinci muayene puanı 520030 satırından okunur', () => assert.equal(v.ikinciMuayenePuani, 144.57));
test('tahlil durumları', () => {
  assert.equal(t('700600')!.durum, 'dahil');
  for (const kod of ['700610', 'R103410', 'L108290']) assert.equal(t(kod)!.durum, 'ayri', kod);
  assert.equal(t('700810')!.durum, 'belirsiz');
  assert.equal(t('600230'), undefined);
});
test('K8: P’li karşılığı varsa puan oradan gelir', () => assert.equal(t('608310')!.puan, 777));
test('katlar', () => {
  assert.equal(t('701281')!.kat, 3);
  assert.deepEqual(['P619930', 'P604910', 'P617341', 'P600040', 'P612150'].map(a), [2, 0, 3, 0, null]);
});
