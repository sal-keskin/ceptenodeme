import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime('2027-01-15T10:00:00+03:00');
  await page.goto('/');
  await expect(page.locator('#guncelleme')).toContainText('20');
});

test('kardiyoloji muayenesi katılım payıyla birlikte, üç yer türünde', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await expect(page.locator('#ust')).toHaveText('535,60 TL');
  await expect(page.locator('#dokum')).toContainText('435,60 TL');
  await expect(page.locator('#dokum')).toContainText('üçüncü basamaksa (Bakanlık onaylı büyük hastane) üst sınır 22,00 TL artar');
  await page.getByRole('button', { name: 'Tıp merkezi' }).click();
  await expect(page.locator('#ust')).toHaveText('487,20 TL');
  await page.getByRole('button', { name: 'Özel üniversite hastanesi' }).click();
  await expect(page.locator('#ust')).toHaveText('1.037,20 TL');
  await expect(page.locator('#dokum')).toContainText('eczanede alınır');
  await page.locator('#bolum').selectOption({ label: 'Spor Hekimliği' });
  await expect(page.locator('#ust')).toHaveText('810,60 TL');
  await page.getByRole('button', { name: 'Özel hastane', exact: true }).click();
  await expect(page.locator('#bolum option:checked')).not.toHaveText('Spor Hekimliği');
});

test('küçük fazlalıkta üçüncü basamak olasılığı hatırlatılır, dilekçe açılmaz', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await page.locator('#odenen').fill('550');
  await expect(page.locator('#denetim')).toContainText('üçüncü basamaksa');
  await expect(page.locator('#doc')).toBeHidden();
  await page.locator('#odenen').fill('600');
  await expect(page.locator('#denetim')).toContainText('64,40 TL fazla görünüyor. Dilekçeniz hazırlandı. Hastane bir özel üniversiteye bağlı');
});

test('ikinci bölüm ve listede olmayan tetkik eklenir', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await expect(page.locator('#ikinci')).toBeHidden();
  await page.getByText('Tetkik veya ikinci bölüm ekle').click();
  await page.locator('#ikinci').selectOption({ label: 'Göz Hastalıkları' });
  await expect(page.locator('#ust')).toHaveText('824,21 TL');
  await expect(page.locator('#devlet')).toHaveText('100 veya 180 TL');
  await expect(page.locator('#tahliller')).toContainText('Göz tomografisi');
  await page.locator('#tahlilAra').fill('MRG, Lomber vertebra, kontrastsız');
  await page.locator('#tahlilSonuc input').first().check();
  await expect(page.locator('#ust')).toHaveText('1.765,87 TL');
});

test('bölüm değişince tahlil listesi değişir', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Göz Hastalıkları' });
  await expect(page.locator('#tahliller')).toContainText('Göz tomografisi');
  await expect(page.locator('#tahliller')).not.toContainText('EKG');
});

test('standart kan ve idrar tahlilleri her bölümde eklenir, yinelenmez', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Göz Hastalıkları' });
  await page.getByText('Standart kan ve idrar tahlilleri').click();
  await expect(page.locator('#standart li')).toHaveCount(21);
  await page.locator('#standart').getByLabel(/Tam idrar/).check();
  await page.locator('#standart').getByLabel(/D vitamini/).check();
  await expect(page.locator('#standartSayi')).toHaveText('(2 seçili)');
  await expect(page.locator('#dokum')).toContainText('Tam idrar tahliliİstenemez');
  await expect(page.locator('#dokum')).toContainText('D vitamini291,54 TL');
  await page.locator('#bolum').selectOption({ label: 'İç Hastalıkları' });
  await expect(page.locator('#standart')).not.toContainText('hemogram');
  await expect(page.locator('#tahliller')).toContainText('hemogram');
});

test('sezaryende fazla ödeme dilekçeyi hazırlar', async ({ page }) => {
  await page.getByRole('button', { name: 'Doğum veya işlem' }).click();
  await page.getByRole('radio', { name: 'Sezaryen' }).check();
  await expect(page.locator('#ust')).toHaveText('11.735,48 TL');
  await page.locator('#odenen').fill('20.000');
  await expect(page.locator('#denetim')).toContainText('8.264,52 TL fazla görünüyor. Dilekçeniz hazırlandı.');
  await expect(page.locator('#doc')).toContainText('Sezaryen işlemi oldum');
});

test('listeden önceki gün de güncel listeyle hesaplanır', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-31T10:00:00+03:00');
  await page.reload();
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await expect(page.locator('#ust')).toHaveText('535,60 TL');
  await page.locator('#odenen').fill('20.000');
  await page.locator('#tarih').fill('2026-11-01');
  await expect(page.locator('#tarihNotu')).toContainText('güncel listeye göredir');
  await expect(page.locator('#doc')).toContainText('tarihli liste kullanılmıştır');
});

test('kuralı değişen durumda en yüksek tutar notla gösterilir', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await page.getByText('Tetkik veya ikinci bölüm ekle').click();
  await page.locator('#tekrar').check();
  await expect(page.locator('#ust')).toHaveText('535,60 TL');
  await expect(page.locator('#dokum')).toContainText('hiç ilave ücret istenemiyor da olabilir');
});

test('SGK tarifi tek tuşla açılır ve seçimleri gösterir', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await page.getByLabel(/Yemek borusundan eko/).check();
  await expect(page.locator('#sgkAdimlar')).toBeHidden();
  await page.getByText('Aynı hesabı SGK ekranında yapın').click();
  await expect(page.locator('#sgkSecim')).toContainText('Kardiyoloji');
  await expect(page.locator('#sgkKodlar')).toHaveText('700610');
  for (const g of await page.locator('#sgkAdimlar img').all()) { await g.scrollIntoViewIfNeeded(); await expect.poll(() => g.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(500); }
  for (const b of await page.locator('#sgkAdimlar li > a[target]:has(img)').all()) expect((await page.request.get(await b.evaluate((a: HTMLAnchorElement) => a.href))).status()).toBe(200);
  await page.getByRole('button', { name: 'Doğum veya işlem' }).click();
  await expect(page.locator('#sgkBos')).toBeVisible();
  await page.getByRole('radio', { name: 'Sezaryen' }).check();
  await expect(page.locator('#sgkSecim')).toContainText('Yatarak');
});

test('yalnız klavyeyle tahlil seçilir ve odak kaybolmaz', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await page.locator('#tahliller input').first().focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#tahliller input').first()).toBeChecked();
  await expect(page.locator('#tahliller input').first()).toBeFocused();
});

test('dilekçe çok kalemle de tek A4 sayfaya sığar', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Çocuk Endokrinolojisi ve Metabolizma Hastalıkları' });
  for (const d of await page.locator('.ek > summary').all()) if (await d.isVisible()) await d.click();
  await page.locator('#ikinci').selectOption({ label: 'İç Hastalıkları' });
  await page.locator('#tekrar').check();
  for (const l of ['#tahliller', '#standart']) for (let i = 0; i < await page.locator(`${l} input`).count(); i++) await page.locator(`${l} input`).nth(i).check();
  await page.locator('#tahlilAra').fill('MRG');
  for (let i = 0; i < 12; i++) await page.locator('#tahlilSonuc input').nth(i).check();
  await page.locator('#odenen').fill('90.000');
  await page.locator('#onay').check();
  await page.locator('#tarih').fill('2026-11-01');
  await page.emulateMedia({ media: 'print' });
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1);
  expect(parseFloat(await page.locator('#doc').evaluate((e: HTMLElement) => e.style.getPropertyValue('--punto')))).toBeGreaterThanOrEqual(8);
});

for (const genislik of [375, 1280])
  test(`${genislik} px: taşma ve erişilebilirlik sorunu yok`, async ({ page }) => {
    await page.setViewportSize({ width: genislik, height: 800 });
    await page.locator('#bolum').selectOption({ label: 'Plastik, Rekonstrüktif ve Estetik Cerrahi' });
    for (const t of ['Standart kan ve idrar tahlilleri', 'Tetkik veya ikinci bölüm ekle', 'Aynı hesabı SGK ekranında yapın', 'İlave ücret hiç alınamayan durumlar']) await page.getByText(t).click();
    await page.locator('#tahlilAra').fill('MR');
    for (let i = 0; i < 5; i++) await page.locator('#tahlilSonuc input').nth(i).check();
    await page.getByText('Dilekçe örneğini göster').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator('.list label').evaluateAll((l) => l.filter((x) => x.scrollWidth > x.clientWidth + 1).length)).toBe(0);
    const oran = await page.locator('figure img').evaluate((i: HTMLImageElement) => i.clientWidth / i.clientHeight / (i.naturalWidth / i.naturalHeight));
    expect(oran).toBeCloseTo(1, 1);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
