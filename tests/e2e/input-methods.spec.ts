import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { control, providerState } from './helpers';

test('drop gambar dan Ctrl+V clipboard asli melewati decode tanpa AI', async ({ page, context }) => {
  await control({ reset: true });
  await page.goto('/');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  const base64 = (await readFile('public/examples/diagram-batang-3-kategori.png')).toString('base64');
  const transfer = await page.evaluateHandle((value) => {
    const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], 'drop-chart.png', { type: 'image/png' }));
    return data;
  }, base64);
  await page.getByText('Tarik gambar ke sini', { exact: true }).locator('..').locator('..').dispatchEvent('drop', { dataTransfer: transfer });
  await transfer.dispose();
  await expect(page.getByRole('img', { name: 'Gambar sumber drop-chart.png', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await expect(page.locator('button[aria-label^="Hapus warna "]')).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Mulai Ulang', exact: true }).click();

  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(async (value) => {
    const blob = await (await fetch(`data:image/png;base64,${value}`)).blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
  }, base64);
  await page.keyboard.press('Control+V');
  await expect(page.getByRole('img', { name: /^Gambar sumber clipboard-/ })).toBeVisible();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await expect(page.locator('button[aria-label="Hapus warna #45934F"]')).toHaveCount(1);
  expect((await providerState()).calls).toHaveLength(0);
});
