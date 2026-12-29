// Server-side rules: who may pick dishes, organizer powers, the final lock, join codes.
export default async function ({ ok, api, getTable, createTable, finalize }) {
  const c = await createTable();
  let t = await getTable(c.id);
  const [tacos, beer, nachos] = t.items.map(i => i.id);
  const org = c.identity.personId;
  const sam = t.people.find(p => p.name === 'Sam').id;
  const claim = body => api({ action: 'claim', id: c.id, selected: true, ...body });

  ok((await claim({ personId: org, itemId: tacos, token: c.identity.token })).status === 200, 'a person can pick their own dish');
  ok((await claim({ personId: sam, itemId: tacos, hostToken: c.hostToken })).status === 200, 'the organizer can pick for a guest who has not joined');
  t = await getTable(c.id);
  ok(t.claims.find(x => x.person_id === sam).added_by === org, 'the pick is recorded as added by the organizer');
  ok(t.claims.find(x => x.person_id === org).added_by === '', 'your own pick has no "added by"');

  const zed = await api({ action: 'join', id: c.id, name: 'Zed' });
  ok((await claim({ personId: sam, itemId: beer, token: zed.token })).status === 403, 'a guest cannot pick for someone else');
  ok((await claim({ personId: sam, itemId: beer })).status === 403, 'a request with no credentials is rejected');
  ok((await claim({ personId: sam, itemId: beer, hostToken: '11111111-1111-4111-8111-111111111111' })).status === 403, 'a wrong organizer key is rejected');

  ok((await getTable(c.id)).joinCode.length === 6, 'a 6-letter join code is created');
  ok((await api({ action: 'lookup', code: (await getTable(c.id)).joinCode.toLowerCase() })).id === c.id, 'the join code works, ignoring case');
  ok((await api({ action: 'lookup', code: 'ZZZZZZ' })).status === 404, 'a wrong code is rejected');

  ok((await api({ action: 'finalize', id: c.id })).status === 403, 'finalize without the organizer key is rejected');
  ok((await api({ action: 'finalize', id: c.id, hostToken: zed.token })).status === 403, "a guest's token cannot finalize");
  const done = await api({ action: 'finalize', id: c.id, hostToken: c.hostToken });
  ok(done.status === 200 && done.isFinal === 1, 'the organizer can finalize with the quick finalize action');
  ok(done.fxRate === 1 && /^\d{4}-\d{2}-\d{2}$/.test(done.fxDate), 'finalizing saves the exchange rate (1 for USD)');
  ok(done.claims.length === 2 && done.items.length === 3, 'finalizing keeps every dish and pick exactly as they were');

  const locked = await claim({ personId: org, itemId: nachos, token: c.identity.token });
  ok(locked.status === 409 && /locked/i.test(locked.error) && /organizer/i.test(locked.error), 'picking on a locked table explains that the organizer must unlock it');
  ok((await api({ action: 'finalize', id: c.id, hostToken: c.hostToken })).status === 409, 'finalizing twice is refused');
  ok((await api({ action: 'lookup', code: (await getTable(c.id)).joinCode })).status === 404, 'the join code stops working once locked');

  ok((await api({ action: 'reopen', id: c.id, hostToken: c.hostToken })).isFinal === 0, 'the organizer can reopen');
  ok((await claim({ personId: org, itemId: nachos, token: c.identity.token })).status === 200, 'picking works again after reopening');

  const eur = await createTable({ currency: 'EUR' });
  const eurDone = await api({ action: 'finalize', id: eur.id, hostToken: eur.hostToken });
  ok(eurDone.isFinal === 1, 'a euro table can be finalized (rate ' + eurDone.fxRate + ')');

  ok((await api({ action: 'profile', displayName: 'X', venmo: '', zelle: '' })).status === 401, 'saving details requires sign-in');
  ok((await api({ action: 'adopt', keys: [] })).status === 401, 'linking tables requires sign-in');

  void finalize;
}
