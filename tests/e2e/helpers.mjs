// Shared helpers for the end-to-end suites.
import { chromium } from 'playwright-core';

export const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
export const SIZES = { tiny: [320, 568], se: [375, 667], seToolbars: [375, 560], i15: [393, 852], i15Toolbars: [393, 742], max: [430, 932] };

export function createContext(base, report) {
  const ok = (cond, message) => report(!!cond, message);
  const api = (body, cookie) =>
    fetch(base + '/api/table', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) })
      .then(async r => ({ status: r.status, ...(await r.json()) }));
  const getTable = (id, cookie) => fetch(`${base}/api/table?id=${id}`, { headers: cookie ? { cookie } : {} }).then(r => r.json());
  let browser;
  const launch = async () => (browser ??= await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }));
  const phone = async ([width, height] = SIZES.i15) => {
    const ctx = await (await launch()).newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IPHONE_UA });
    return { ctx, page: await ctx.newPage() };
  };
  // Open a table as its organizer by planting the organizer key the browser would have saved.
  const openAsOrganizer = async (page, created) => {
    await page.goto(base + '/');
    await page.evaluate(([id, c]) => {
      localStorage.setItem('table-share:' + id, JSON.stringify(c.identity));
      localStorage.setItem('table-share-host:' + id, c.hostToken);
    }, [created.id, created]);
    await page.goto(`${base}/?table=${created.id}`);
    await page.waitForSelector('.dish');
  };
  const signIn = async page => {
    await page.goto(base + '/');
    await page.locator('.signin-link').click();
    await page.waitForSelector('.account-row');
  };
  const createTable = (overrides = {}) =>
    api({ action: 'create', title: 'Test table', organizer: 'Paolo', guests: ['Sam', 'Alex'], currency: 'USD', venmo: '@paolo-a', zelle: '4155550123', tax: 500, tip: 900,
      items: [{ name: 'Tacos', cents: 1000 }, { name: 'Beer', cents: 700 }, { name: 'Nachos', cents: 500 }], ...overrides });
  const finalize = async created => {
    const t = await getTable(created.id);
    return api({ action: 'manage', id: created.id, hostToken: created.hostToken, isFinal: true, title: t.title, venmo: t.venmo, zelle: t.zelle, tax: t.tax, tip: t.tip,
      items: t.items.map(i => ({ id: i.id, name: i.name, cents: i.cents })), people: t.people.map(p => ({ id: p.id, name: p.name })) });
  };
  const noPageScroll = page => page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight <= 0);
  const close = async () => { if (browser) await browser.close(); browser = undefined; };
  return { base, ok, api, getTable, phone, openAsOrganizer, signIn, createTable, finalize, noPageScroll, close };
}
