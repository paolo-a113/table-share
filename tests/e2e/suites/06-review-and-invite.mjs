// The receipt Review step never gets stuck on empty or half-filled rows, and the invite sheet is simple.
import { SIZES } from '../helpers.mjs';

export default async function ({ ok, phone, noPageScroll, openAsOrganizer, createTable, base }) {
  const { page } = await phone(SIZES.se);
  await page.goto(base + '/');
  await page.getByText('Create a table').click();
  await page.getByText('Try sample bill').click();
  await page.waitForSelector('.draft-row');

  ok((await page.locator('.review-instruction').innerText()).startsWith('Check every dish and price against your receipt.'), 'the Review step tells you to check and correct dishes and prices');

  // Simulate a bad scan: 200 blank rows plus two half-filled ones.
  const add = page.getByText('Add another item');
  for (let i = 0; i < 200; i++) await add.click();
  const rows = page.locator('.draft-row');
  const n = await rows.count();
  await rows.nth(n - 1).locator('input').first().fill('Mystery dish');   // name, no price
  await rows.nth(n - 2).locator('input').nth(1).fill('7.50');            // price, no name
  ok((await page.locator('.draft-row.incomplete').count()) === 2, 'half-filled rows are outlined, blank rows are not');
  ok((await page.locator('.review-panel .warning').first().innerText()).includes("2 rows are missing a name or price"), 'a warning explains that incomplete rows will be removed');
  ok((await page.locator('.review-panel .count').innerText()).includes('6'), 'the item count only counts complete dishes');
  ok(await page.locator('.review-panel .step-next').isEnabled(), 'Next is enabled despite 200 blank rows');
  ok(await noPageScroll(page), 'the Review step still fits without page scrolling');

  await page.locator('.review-panel .step-next').click();
  await page.waitForSelector('.people-panel');
  await page.locator('.setup-progress .icon-button').click();
  ok((await page.locator('.draft-row').count()) === 6, 'continuing removed the blank and incomplete rows, keeping the 6 real dishes');

  // A mismatch with the receipt total warns but never blocks.
  await page.locator('.draft-row').first().locator('input').nth(1).fill('1.00');
  await page.locator('.review-panel .step-next').click();
  await page.fill('input[placeholder="e.g. Paolo"]', 'Paolo');
  ok(await page.locator('.create-button').isEnabled(), 'Create table is enabled');
  await page.locator('.create-button').click();
  await page.waitForSelector('.dish');
  ok((await page.locator('.dish').count()) === 6, 'the table is created with exactly the 6 dishes');

  // Simplified invite sheet.
  await page.locator('.invite-button').click();
  await page.waitForSelector('.share-modal img'); // the QR code is drawn a moment after the sheet opens
  const sheet = await page.locator('.share-modal').innerText();
  ok(sheet.includes('Scan to join the bill.'), 'the invite sheet says "Scan to join the bill."');
  ok(!/https?:\/\//.test(sheet) && await page.locator('.invite-link').count() === 0, 'the invite sheet no longer shows the https link');
  ok(/[A-Z]{6}/.test(await page.locator('.join-code strong').innerText()), 'the join code is still shown');
  ok(await page.locator('.share-modal img').count() === 1 && /Copy invite link/.test(sheet), 'the QR code and Copy invite link remain');
  ok(!/MAKE ROOM|Back to the table|Anyone with this link/i.test(sheet), 'the extra text and Back button are gone');
  ok(await noPageScroll(page), 'the page behind the sheet does not scroll');

  void openAsOrganizer; void createTable;
}
