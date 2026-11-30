import { expect, test } from '@playwright/test';

test('landing, panduan, workspace dan blocker Modul 1 tampil tanpa AI berbayar', async ({ page }) => {
  await page.route('**/api/**', () => { throw new Error('Test ini tidak boleh mengirim request AI'); });
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Navigasi utama' })).toBeVisible();
  await page.getByRole('button', { name: 'Panduan', exact: true }).click();
  await expect(page.getByRole('main')).toBeVisible();
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await expect(page.getByText('Pemrosesan gambar belum tersedia:', { exact: false })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles('public/examples/diagram-batang-3-kategori.png');
  await expect(page.getByText('Pemrosesan gambar belum tersedia:', { exact: false }).last()).toBeVisible();
  await expect(page.getByRole('button', { name: /Tahap 2:/ })).toBeDisabled();
  await page.screenshot({ path: 'test-results/workspace-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/workspace-mobile.png', fullPage: true });
});
