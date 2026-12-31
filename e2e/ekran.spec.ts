import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime('2027-01-15T10:00:00+03:00');
  await page.goto('/');
  await expect(page.locator('#guncelleme')).toContainText('20');
});

test('kardiyoloji muayenesi ve bilinmeyen basamak', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await expect(page.locator('#ust')).toContainText('435,60 TL');
  await expect(page.locator('#ust')).toContainText('457,60 TL');
  await page.locator('#basamak').getByRole('button', { name: 'İkinci' }).click();
  await expect(page.locator('#ust')).toHaveText('435,60 TL');
});

test('bölüm değişince tahlil listesi değişir', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Göz Hastalıkları' });
  await expect(page.locator('#tahliller')).toContainText('Göz tomografisi');
  await expect(page.locator('#tahliller')).not.toContainText('EKG');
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
  await expect(page.locator('#ust')).toContainText('435,60 TL');
  await page.locator('#odenen').fill('20.000');
  await page.locator('#tarih').fill('2026-11-01');
  await expect(page.locator('#tarihNotu')).toContainText('güncel listeye göredir');
  await expect(page.locator('#doc')).toContainText('tarihli liste kullanılmıştır');
});

test('kuralı değişen durumda en yüksek tutar notla gösterilir', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await page.locator('#basamak').getByRole('button', { name: 'İkinci' }).click();
  await page.locator('#tekrar').check();
  await expect(page.locator('#ust')).toHaveText('435,60 TL');
  await expect(page.locator('#dokum')).toContainText('hiç ilave ücret istenemiyor da olabilir');
});

test('seçimler SGK bağlantısına ve yer imine geçer', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await page.getByLabel(/Yemek borusundan eko/).check();
  await expect(page.locator('#sgkAc')).toHaveAttribute('href', /#ilave=8~A~13~700610$/);
  expect(await page.locator('#betik').getAttribute('href')).toMatch(/^javascript:.*gss\.sgk\.gov\.tr/);
  await page.getByRole('button', { name: 'Doğum veya işlem' }).click();
  await expect(page.locator('#sgkAc')).toBeHidden();
  await page.getByRole('radio', { name: 'Sezaryen' }).check();
  await expect(page.locator('#sgkAc')).toHaveAttribute('href', /#ilave=8~Y~~P619930$/);
});

test('yalnız klavyeyle tahlil seçilir ve odak kaybolmaz', async ({ page }) => {
  await page.locator('#bolum').selectOption({ label: 'Kardiyoloji' });
  await page.locator('#tahliller input').first().focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#tahliller input').first()).toBeChecked();
  await expect(page.locator('#tahliller input').first()).toBeFocused();
});

for (const genislik of [375, 1280])
  test(`${genislik} px: taşma ve erişilebilirlik sorunu yok`, async ({ page }) => {
    await page.setViewportSize({ width: genislik, height: 800 });
    await page.locator('#bolum').selectOption({ label: 'Plastik, Rekonstrüktif ve Estetik Cerrahi' });
    await page.locator('#tahlilAra').fill('MR');
    for (let i = 0; i < 5; i++) await page.locator('#tahlilSonuc input').nth(i).check();
    await page.getByText('Dilekçe örneğini göster').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const oran = await page.locator('figure img').evaluate((i: HTMLImageElement) => i.clientWidth / i.clientHeight / (i.naturalWidth / i.naturalHeight));
    expect(oran).toBeCloseTo(1, 1);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
