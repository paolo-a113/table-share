// Organizer tools: choosing for others, the Whole Table confirmation, Manage table's lock switch, the Pay sheet.
import { SIZES } from '../helpers.mjs';

export default async function ({ ok, getTable, phone, openAsOrganizer, createTable, base }) {
  const c = await createTable();
  const { page } = await phone(SIZES.se);
  await openAsOrganizer(page, c);
  const t = await getTable(c.id);
  const sam = t.people.find(p => p.name === 'Sam').id;

  ok(await page.locator('.acting-select').count() === 1, 'the organizer sees the "For:" picker');
  await page.selectOption('.acting-select', sam);
  await page.waitForSelector('.acting-banner');
  ok((await page.locator('.acting-banner').innerText()).includes('Sam'), 'a warning banner names the person being edited');
  await page.locator('.dish').first().click(); await page.waitForTimeout(500);
  ok((await page.locator('.dish.selected').innerText()).includes('Sam’s share'), "the pick shows as Sam's share");
  await page.getByText('Back to mine').click();
  ok(await page.locator('.acting-banner').count() === 0 && await page.locator('.dish.selected').count() === 0, 'Back to mine returns to your own dishes');

  await page.getByText('Whole Table').click(); await page.waitForSelector('.matrix');
  const col = await page.evaluate(() => [...document.querySelectorAll('.matrix thead th')].findIndex(th => th.textContent.includes('Sam')));
  const cell = row => page.locator(`.matrix tbody tr:nth-child(${row}) td`).nth(col - 1).locator('button');
  await cell(2).click(); await page.waitForSelector('#ask-heading');
  ok((await page.locator('#ask-heading').innerText()).includes('Sam'), "tapping someone else's cell asks to confirm");
  await page.getByRole('button', { name: 'Cancel' }).click();
  ok((await getTable(c.id)).claims.filter(x => x.person_id === sam).length === 1, 'cancelling changes nothing');
  await cell(2).click(); await page.getByRole('button', { name: /Yes, edit for Sam/ }).click(); await page.waitForTimeout(600);
  ok((await getTable(c.id)).claims.filter(x => x.person_id === sam).length === 2, 'confirming applies the change');
  await cell(3).click(); await page.waitForTimeout(600);
  ok(await page.locator('#ask-heading').count() === 0, 'it only asks once per person');

  await page.locator('.manage-button').click(); await page.waitForSelector('.manage-modal');
  ok((await page.evaluate(() => document.querySelector('.manage-body').firstElementChild.className)).includes('lock-switch'), 'the lock switch is first in Manage table');
  ok((await page.locator('.manage-footer .primary').innerText()) === 'Save changes', 'the save button reads Save changes while open');
  await page.locator('.lock-switch').click();
  await page.locator('.manage-footer .primary', { hasText: 'Done' }).waitFor();
  ok((await getTable(c.id)).isFinal === 1 && (await page.locator('.lock-text strong').innerText()).includes('Locked'), 'switching on locks the table immediately');
  await page.locator('.manage-footer .primary').click();
  await page.waitForSelector('.pay-button:not(.finalize-button)');

  await page.locator('.pay-button').click(); await page.waitForSelector('.pay-sheet');
  const sheet = await page.locator('.pay-sheet').innerText();
  ok(/Pay with Venmo/.test(sheet) && !/website/i.test(sheet), 'the Pay sheet has the Venmo button and no website link');
  ok(/Zelle · \(415\) 555-0123/.test(sheet) && /Copy details/.test(sheet), 'the Pay sheet shows the Zelle number on one line');
  await page.locator('.zelle-toggle').click();
  ok(await page.locator('.zelle-row').count() === 3, 'Copy details opens the recipient, amount and memo copy buttons');
  const href = await page.locator('.pay-sheet a.button').getAttribute('href');
  ok(href.startsWith('venmo://paycharge') && href.includes('note=Test%20table') && /amount=\d+\.\d\d/.test(href), 'Venmo opens the app with the amount and table name filled in');

  // a guest sees "added by" and cannot use the organizer tools
  const g = await phone(SIZES.i15);
  await g.page.goto(`${base}/?table=${c.id}`);
  await g.page.locator('.guest-seat', { hasText: 'Sam' }).click(); await g.page.waitForSelector('.dish');
  ok((await g.page.locator('.dish.selected').first().innerText()).includes('added by Paolo'), 'the guest sees "added by Paolo" on dishes picked for them');
  ok(await g.page.locator('.acting-select').count() === 0 && await g.page.locator('.finalize-button').count() === 0, 'the guest has no picker and no Finalize button');
}
