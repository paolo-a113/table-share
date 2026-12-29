// Google sign-in, saved details, My tables, managing from a second device, and the profile photo.
import { SIZES } from '../helpers.mjs';
import { PHOTO } from '../mock-google.mjs';

export default async function ({ ok, getTable, phone, signIn, base }) {
  const a = await phone(SIZES.se);
  await a.page.goto(base + '/');
  ok(await a.page.locator('.signin-link').count() === 1, 'signed out: the landing page offers Google sign-in');
  await signIn(a.page);
  ok((await a.page.locator('.account-row img').getAttribute('src')) === PHOTO, 'signed in: your Google photo is on the landing page');
  const session = (await a.ctx.cookies()).find(c => c.name === 'session');
  ok(session && session.httpOnly && session.sameSite === 'Lax', 'the session cookie is HttpOnly and SameSite=Lax');

  await a.page.getByText('Edit details').click(); await a.page.waitForSelector('.profile-modal');
  const fields = a.page.locator('.profile-modal input');
  ok((await fields.nth(0).inputValue()) === 'Paolo', 'Edit details starts with your first name');
  await fields.nth(1).fill('@paolo-a'); await fields.nth(2).fill('(415) 555-0123');
  await a.page.getByRole('button', { name: 'Save details' }).click();
  await a.page.waitForSelector('.profile-modal', { state: 'detached' });

  await a.page.getByText('Create a table').click();
  await a.page.getByText('Try sample bill').click();
  await a.page.getByText('Next: people & payment').click();
  ok((await a.page.locator('input[placeholder="e.g. Paolo"]').inputValue()) === 'Paolo'
    && (await a.page.locator('input[placeholder="venmo.com/your-name"]').inputValue()) === 'https://venmo.com/paolo-a'
    && (await a.page.locator('input[placeholder="email or phone"]').inputValue()) === '4155550123', 'saved name, Venmo and Zelle fill in step 3');
  await a.page.getByText('Add a person').click();
  await a.page.locator('input[placeholder="Guest name"]').fill('Sam');
  await a.page.getByRole('button', { name: /Create table/ }).click();
  await a.page.waitForSelector('.dish');
  const id = new URL(a.page.url()).searchParams.get('table');

  ok((await a.page.locator('.me-chip img').getAttribute('src')) === PHOTO, 'the header shows your photo on the table screen');
  ok(await a.page.locator('.creator').count() === 0 && (await a.page.locator('.brand-block').textContent()).trim() === 'tableshare', 'the brand has no "Created by" subtitle');
  const cookie = 'session=' + session.value;
  const mine = await getTable(id, cookie);
  ok(mine.people.filter(p => p.you).length === 1 && mine.people.every(p => p.userId === undefined), 'only your seat is marked as yours, and no account ids are sent');
  ok((await getTable(id)).people.every(p => !p.you), 'signed out, no seat is marked');

  // second device, same account
  const b = await phone(SIZES.i15);
  await signIn(b.page);
  await b.page.waitForSelector('.my-table');
  ok((await b.page.locator('.my-table').first().innerText()).includes('Dinner with friends'), 'My tables lists the table on another device');
  await b.page.locator('.my-table').first().click(); await b.page.waitForSelector('.guest-seat');
  ok(await b.page.locator('.guest-seat', { hasText: 'Paolo' }).locator('img').count() === 1, 'your seat shows your photo before you claim it');
  await b.page.locator('.guest-seat', { hasText: 'Paolo' }).click(); await b.page.waitForSelector('.dish');
  ok(await b.page.locator('.manage-button').count() === 1 && await b.page.locator('.finalize-button').count() === 1, 'you can manage and finalize from the second device');

  // a guest never sees anyone's photo
  const g = await phone(SIZES.se);
  await g.page.goto(`${base}/?table=${id}`); await g.page.waitForSelector('.guest-seat');
  ok(await g.page.locator('.guest-seat img').count() === 0 && await g.page.locator('.me-chip').count() === 0, 'a signed-out guest sees initials only');

  await b.page.goto(base + '/'); await b.page.getByText('Sign out').click(); await b.page.waitForSelector('.signin-link');
  ok((await (await b.page.request.get(base + '/api/me')).json()).user === null, 'signing out ends the session');
}
