// Phone layout: the table screen fits without page scrolling at every size, and rows never jump.
import { SIZES } from '../helpers.mjs';

const LONG = 'Carne asada tacos with grilled onions, fresh cilantro and a very long description of the dish';

export default async function ({ ok, api, getTable, phone, openAsOrganizer, createTable, finalize, noPageScroll }) {
  const items = ['Guac', 'Chips & salsa', LONG, 'Fish tacos', 'Elote', 'Margarita pitcher for the table (frozen, salt rim, extra lime)', 'Horchata', 'Churros', 'Al pastor burrito']
    .map((name, i) => ({ name, cents: 900 + i * 350 }));
  const open = await createTable({ guests: ['Sam', 'Alex', 'Jordan'], items });
  const t = await getTable(open.id);
  for (const p of t.people.filter(p => p.name !== 'Paolo')) await api({ action: 'claim', id: open.id, personId: p.id, itemId: t.items[0].id, selected: true, hostToken: open.hostToken });
  const locked = await createTable({ items });
  await finalize(locked);

  for (const [label, size] of Object.entries(SIZES)) {
    const { ctx, page } = await phone(size);
    for (const [kind, table] of [['open', open], ['locked', locked]]) {
      await openAsOrganizer(page, table);
      const m = await page.evaluate(() => ({
        bar: Math.round(document.querySelector('.your-share').getBoundingClientRect().bottom),
        h: innerHeight,
        pos: getComputedStyle(document.querySelector('.active-table')).position,
      }));
      ok(await noPageScroll(page) && m.bar === m.h && m.pos === 'fixed', `${label} ${kind}: no page scroll, bottom bar flush with the screen (${m.bar}/${m.h})`);
    }

    await openAsOrganizer(page, open);
    const heights = () => page.evaluate(() => [...document.querySelectorAll('.dish')].map(d => Math.round(d.getBoundingClientRect().height * 10) / 10));
    const before = await heights();
    let jumped = '';
    for (let i = 0; i < before.length; i++) {
      await page.locator('.dish').nth(i).scrollIntoViewIfNeeded();
      await page.locator('.dish').nth(i).click(); await page.waitForTimeout(350);
      const after = await heights();
      if (!jumped && after.some((h, j) => h !== before[j])) jumped = `row ${i}`;
      await page.locator('.dish').nth(i).click(); await page.waitForTimeout(350);
    }
    ok(!jumped, `${label}: selecting a dish never changes any row's height${jumped ? ' (' + jumped + ')' : ''}`);
    const long = await page.evaluate(long => {
      const row = [...document.querySelectorAll('.dish')].find(d => d.textContent.includes('Carne asada'));
      const name = row.querySelector('.dish-name-line>span');
      return { full: name.textContent === long && name.scrollHeight <= name.clientHeight + 1, tall: row.getBoundingClientRect().height > 60 };
    }, LONG);
    ok(long.full && long.tall, `${label}: a long dish name wraps in full`);

    if (label === 'se' || label === 'i15') {
      ok(JSON.stringify(await page.$$eval('.tabs button', b => b.map(x => x.textContent))) === '["My Dishes","Whole Table"]', `${label}: tabs read My Dishes / Whole Table`);
      ok((await page.locator('.claim-intro').innerText()).startsWith('Select what you had or shared'), `${label}: instruction line is shown`);
      await page.getByText('Whole Table').click(); await page.waitForSelector('.matrix');
      const wrap = await page.evaluate(() => {
        const th = [...document.querySelectorAll('.matrix tbody th')].find(t => t.textContent.includes('Margarita'));
        const name = th.querySelector('.dish-name-line>span');
        return getComputedStyle(name).whiteSpace === 'normal' && name.scrollWidth <= name.clientWidth + 1 && th.getBoundingClientRect().height > 50;
      });
      ok(wrap && await noPageScroll(page), `${label}: Whole Table wraps long names and does not scroll the page`);
    }
    await ctx.close();
  }
}
