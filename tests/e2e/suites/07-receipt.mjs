// The receipt look: the Pay sheet itemizes what you owe, and the Review receipt fits every phone.
import { SIZES } from '../helpers.mjs';

export default async function ({ ok, api, getTable, phone, openAsOrganizer, createTable, noPageScroll, base }) {
  const c = await createTable({ tax: 1450, tip: 3000 });
  const t = await getTable(c.id);
  const id = name => t.people.find(p => p.name === name).id;
  for (const [who, item] of [['Paolo', 0], ['Sam', 0], ['Alex', 0], ['Paolo', 1]])
    await api({ action: 'claim', id: c.id, personId: id(who), itemId: t.items[item].id, selected: true, hostToken: c.hostToken });
  await api({ action: 'finalize', id: c.id, hostToken: c.hostToken });

  const { page } = await phone(SIZES.se);
  await openAsOrganizer(page, c);
  await page.locator('.pay-button').click();
  await page.waitForSelector('.pay-receipt');
  const receipt = await page.locator('.pay-receipt').innerText();
  ok(receipt.includes('Test table') && receipt.includes('Paolo'), 'the receipt is headed with the table and your name');
  ok(/Tacos/.test(receipt) && /Beer/.test(receipt) && !/Nachos/.test(receipt), 'it lists only your dishes');
  ok(/split 3 ways with (Sam and Alex|Alex and Sam)/.test(receipt), 'shared dishes name who you split with');
  const prices = await page.locator('.pay-receipt .price').allInnerTexts();
  const cents = v => Math.round(Number(v.replace(/[^0-9.]/g, '')) * 100);
  const [food, tax, tip, owe] = prices.slice(-4).map(cents);
  const dishes = prices.slice(0, -4).map(cents).reduce((a, b) => a + b, 0);
  ok(dishes === food && food + tax + tip === owe, `dishes, tax and tip add up to the total (${food} + ${tax} + ${tip} = ${owe})`);
  ok((await page.locator('.pay-sheet a.button').innerText()).includes('$' + (owe / 100).toFixed(2)), 'the Venmo button shows the same amount');

  for (const [label, size] of Object.entries({ tiny: SIZES.tiny, se: SIZES.se, i15: SIZES.i15 })) {
    const { ctx, page: p } = await phone(size);
    await p.goto(base + '/');
    await p.getByText('Create a table').click();
    await p.getByText('Try sample bill').click();
    await p.waitForSelector('.review-receipt .draft-row');
    const m = await p.evaluate(() => ({
      next: Math.round(document.querySelector('.review-panel>.step-next').getBoundingClientRect().bottom),
      list: Math.round(document.querySelector('.draft-list').getBoundingClientRect().height),
      h: innerHeight,
    }));
    ok(await noPageScroll(p) && m.next <= m.h && m.list >= 44, `${label}: the Review receipt fits, with dishes visible (${m.list}px) and Next on screen`);
    await ctx.close();
  }
}
