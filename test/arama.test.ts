import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ara } from '../src/site/arama.ts';
import { veri } from './ornek.ts';

const es = { 'Kalp ultrasonu': ['700600'], 'Normal eko': ['700600'] };
const kodlar = (q: string) => ara(q, veri.tahliller, es).map((x) => x.kod);

test('yazım farkı sonucu değiştirmez', () => {
  for (const q of ['eko', 'EKO', 'EKOKARDİYOGRAFİ', 'ekokardiyografi', 'EKOKARDIYOGRAFI']) assert.ok(kodlar(q).includes('700600'), q);
});
test('eş anlamlı bulunur ve önce gelir', () => assert.equal(kodlar('kalp ultrasonu')[0], '700600'));
test('sözcük ortası eşleşmez', () => assert.ok(!kodlar('eko').includes('802060')));
test('tek harf arama yapmaz', () => assert.deepEqual(kodlar('e'), []));
