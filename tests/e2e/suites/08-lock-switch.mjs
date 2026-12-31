// The Manage table lock switch acts immediately, keeps the dialog open and never loses anyone's work.
import { SIZES } from '../helpers.mjs';

export default async function ({ ok, api, getTable, phone, openAsOrganizer, createTable, base }) {
  const c = await createTable();
  const { page } = await phone(SIZES.se);
  await openAsOrganizer(page, c);
  const guest = await phone(SIZES.i15);
  await guest.page.goto(`${base}/?table=${c.id}`);
  await guest.page.locator('.guest-seat', { hasText: 'Sam' }).click();
  await guest.page.waitForSelector('.dish');

  const toggle = page.locator('.lock-switch');
  const dialog = page.locator('.manage-modal');
  const done = page.locator('.manage-footer .primary', { hasText: 'Done' });
  const save = page.locator('.manage-footer .primary', { hasText: 'Save changes' });
  const name = dialog.locator('fieldset input').first();

  await page.locator('.manage-button').click();
  await toggle.click();
  await done.waitFor();
  ok((await getTable(c.id)).isFinal === 1 && await dialog.count() === 1, 'switching on locks right away and the dialog stays open');
  ok(await name.isDisabled() && await page.locator('.manage-footer button').count() === 1, 'while locked, fields are disabled and the only button is Done');
  ok((await page.locator('.toast').innerText()).includes('3 dishes unassigned'), 'it says how many dishes are unassigned');
  await guest.page.waitForSelector('.pay-button', { timeout: 6000 });
  ok(true, "the guest's screen shows Pay");

  await toggle.click();
  await save.waitFor();
  ok((await getTable(c.id)).isFinal === 0 && await dialog.count() === 1, 'switching off unlocks right away and the dialog stays open');
  ok(await name.isEnabled(), 'fields are editable immediately');
  await guest.page.waitForSelector('.pay-button', { state: 'detached', timeout: 6000 });
  ok(true, "the guest's Pay button goes away");

  // Pending edits are saved by locking, and a guest who joined meanwhile survives.
  await api({ action: 'join', id: c.id, name: 'Latecomer' });
  await name.fill('Renamed dinner');
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Edit item 4').fill('Dessert');
  await page.getByLabel('Edit price 4').fill('6.50');
  await toggle.click();
  await done.waitFor();
  let t = await getTable(c.id);
  ok(t.isFinal === 1 && t.title === 'Renamed dinner' && t.items.some(i => i.name === 'Dessert' && i.cents === 650), 'locking saves the edits first');
  ok(t.people.some(p => p.name === 'Latecomer'), 'a guest who joined while the dialog was open is kept');
  await toggle.click();
  await save.waitFor();
  await save.click();
  await dialog.waitFor({ state: 'detached' });
  t = await getTable(c.id);
  ok(t.items.length === 4 && t.people.length === 4, 'saving again makes no duplicate dishes or guests');

  // Invalid edits: stays open and says why.
  await page.locator('.manage-button').click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Edit item 5').fill('No price');
  await toggle.click();
  await dialog.locator('[role=alert]').waitFor();
  ok((await getTable(c.id)).isFinal === 0 && !(await page.getByRole('switch').isChecked()), 'an invalid edit leaves the table open and the switch off');
  ok((await dialog.locator('[role=alert]').innerText()).includes('Item 5'), 'the message says what to fix');
  await page.getByRole('button', { name: 'Cancel' }).click();

  // Lost connection: the switch returns to the real position.
  await page.locator('.manage-button').click();
  await page.route('**/api/table**', route => route.request().method() === 'POST' ? route.abort() : route.continue());
  await toggle.click();
  await dialog.locator('[role=alert]').waitFor();
  ok(!(await page.getByRole('switch').isChecked()) && await page.getByRole('switch').isEnabled(), 'a failed connection puts the switch back');
  await page.unroute('**/api/table**');

  // The organizer can still remove a guest deliberately.
  await page.getByRole('button', { name: 'Remove guest 4' }).click();
  await save.click();
  await dialog.waitFor({ state: 'detached' });
  ok(!(await getTable(c.id)).people.some(p => p.name === 'Latecomer'), 'removing a guest on purpose still works');
}
