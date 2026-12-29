// The organizer's Finalize button, and the "table is locked" hints.
import { SIZES } from '../helpers.mjs';

export default async function ({ ok, api, getTable, phone, openAsOrganizer, createTable, noPageScroll, base }) {
  const c = await createTable();
  const t = await getTable(c.id);
  await api({ action: 'claim', id: c.id, personId: c.identity.personId, token: c.identity.token, itemId: t.items[0].id, selected: true });

  for (const [label, size] of [['tiny', SIZES.tiny], ['se', SIZES.se], ['i15', SIZES.i15]]) {
    const { ctx, page } = await phone(size);
    await openAsOrganizer(page, c);
    const bar = await page.evaluate(() => ({ h: Math.round(document.querySelector('.your-share').getBoundingClientRect().height), btn: document.querySelector('.finalize-button')?.textContent.trim() }));
    ok(bar.btn === 'Finalize', `${label}: the organizer's bottom bar has a Finalize button`);
    ok((await page.locator('.share-status').innerText()) === '2 dishes still unassigned', `${label}: the bar counts unassigned dishes`);
    ok(await noPageScroll(page) && bar.h < 120, `${label}: the bar stays compact (${bar.h}px) and the page does not scroll`);
    await ctx.close();
  }

  const { page } = await phone(SIZES.se);
  await openAsOrganizer(page, c);
  await page.locator('.finalize-button').click(); await page.waitForSelector('.finalize-sheet');
  const sheet = await page.locator('.finalize-sheet').innerText();
  ok(sheet.includes('Finalize amounts?') && ['Paolo', 'Sam', 'Alex'].every(n => sheet.includes(n)), "the confirmation lists everyone's total");
  ok(/2 dishes are unassigned/.test(sheet) && sheet.includes('Beer') && sheet.includes('Nachos'), 'it warns which dishes are unassigned');
  await page.getByRole('button', { name: 'Not yet' }).click();
  ok((await getTable(c.id)).isFinal === 0 && await page.locator('.finalize-sheet').count() === 0, '"Not yet" closes it without locking');

  // A guest picks the last dishes; the organizer finalizes. Guest picks made meanwhile are kept.
  const guest = await phone(SIZES.i15);
  await guest.page.goto(`${base}/?table=${c.id}`);
  await guest.page.locator('.guest-seat', { hasText: 'Sam' }).click(); await guest.page.waitForSelector('.dish');
  await guest.page.locator('.dish').nth(1).click(); await guest.page.locator('.dish').nth(2).click(); await guest.page.waitForTimeout(500);
  await page.waitForTimeout(2600);
  ok((await page.locator('.share-status').innerText()).startsWith('All dishes assigned?'), 'once everything is picked, the bar invites the organizer to finalize');
  await page.locator('.finalize-button').click(); await page.waitForSelector('.finalize-sheet');
  ok(!/unassigned/.test(await page.locator('.finalize-sheet').innerText()), 'no warning when every dish is assigned');
  await page.getByRole('button', { name: /Lock & finalize/ }).click();
  await page.waitForSelector('.pay-button:not(.finalize-button)');
  const after = await getTable(c.id);
  ok(after.isFinal === 1 && after.claims.length === 3, "locking keeps the guest's last picks");
  ok((await page.locator('.share-status').innerText()) === 'Final amount · table locked', 'the organizer now sees Pay and "Final amount"');
  await guest.page.waitForSelector('.pay-button', { timeout: 6000 });
  ok(true, "the guest's screen switches to Pay on its own");

  // Locked hints. Locked rows are aria-disabled, which Playwright treats as unclickable;
  // a real tap still reaches them, so force the click the way a finger would.
  await page.locator('.dish').first().click({ force: true }); await page.waitForSelector('.toast');
  ok((await page.locator('.toast').innerText()).includes('unlock it in Manage table'), 'organizer tapping a dish on a locked table: "unlock it in Manage table"');
  await guest.page.locator('.dish').first().click({ force: true }); await guest.page.waitForSelector('.toast');
  ok((await guest.page.locator('.toast').innerText()).includes('ask the organizer to unlock it'), 'guest tapping a dish: "ask the organizer to unlock it"');
  await guest.page.getByText('Whole Table').click(); await guest.page.waitForSelector('.matrix');
  await guest.page.waitForTimeout(3600);
  await guest.page.locator('.matrix-cell').first().click({ force: true }); await guest.page.waitForSelector('.toast');
  ok((await guest.page.locator('.toast').innerText()).includes('organizer to unlock'), 'the same hint appears in Whole Table');
  ok((await getTable(c.id)).claims.length === 3, 'none of those taps changed anything');

  const late = await phone(SIZES.se);
  await late.page.goto(`${base}/?table=${c.id}`); await late.page.waitForSelector('.join-panel');
  ok((await late.page.locator('.locked-hint').innerText()).includes('Ask the organizer to unlock it'), 'someone arriving late is told the table is locked');

  // Copyright on the landing page
  await late.page.goto(base + '/'); await late.page.waitForSelector('.landing');
  const footer = await late.page.locator('footer').innerText();
  const visible = await late.page.locator('footer').isVisible();
  ok(footer === 'Copyright © Paolo Arguelles' && visible, 'the landing page shows "Copyright © Paolo Arguelles"');
  ok(await noPageScroll(late.page), 'the landing page still fits without scrolling');
}
