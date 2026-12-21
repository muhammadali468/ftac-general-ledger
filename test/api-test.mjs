// Checks the main flows against a running server.
// Use: set BASE (default http://localhost:3000), ADMIN_USERNAME and ADMIN_PASSWORD, then: npm test
// It adds test clients and users, so run it on a test copy, not your real books.
const BASE = process.env.BASE || 'http://localhost:3000';
const AU = process.env.ADMIN_USERNAME, AP = process.env.ADMIN_PASSWORD;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('  FAIL ' + m); } };
async function call(token, method, path, body) {
  const r = await fetch(BASE + '/api' + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let d = null; try { d = await r.json(); } catch {}
  return { s: r.status, d };
}
const login = async (u, p) => (await call(null, 'POST', '/auth/login', { username: u, password: p })).d?.token;
const near = (a, b) => Math.abs(a - b) < 0.005;

console.log('Sign in');
ok((await call(null, 'GET', '/books')).s === 401, 'no token is refused');
ok((await call(null, 'POST', '/auth/login', { username: AU, password: 'wrong-password' })).s === 401, 'wrong password is refused');
const admin = await login(AU, AP);
ok(!!admin, 'admin signs in');

console.log('Clients, users and access');
const b1 = (await call(admin, 'POST', '/books', { name: 'Test Traders', ntn: '1234567-8', fyStart: 7 })).d;
const b2 = (await call(admin, 'POST', '/books', { name: 'Other Client' })).d;
ok(b1.accounts.length === 39 && b2.id, 'two clients made with the standard chart');
const tag = Date.now().toString(36);
const acc = (await call(admin, 'POST', '/users', { username: 'acc' + tag, name: 'Test Accountant', role: 'accountant', password: 'FirstPass1', bookIds: [b1.id] })).d;
const cli = (await call(admin, 'POST', '/users', { username: 'cli' + tag, name: 'Test Client', role: 'client', password: 'FirstPass1', bookIds: [b1.id] })).d;
ok(acc.id && cli.id, 'accountant and client logins made');
let at = await login('acc' + tag, 'FirstPass1');
ok((await call(at, 'GET', '/books')).s === 403, 'first password must be changed before use');
at = (await call(at, 'POST', '/auth/change-password', { current: 'FirstPass1', next: 'OwnPass123' })).d.token;
let ct = await login('cli' + tag, 'FirstPass1');
ct = (await call(ct, 'POST', '/auth/change-password', { current: 'FirstPass1', next: 'OwnPass123' })).d.token;
const accBooks = (await call(at, 'GET', '/books')).d;
ok(accBooks.length === 1 && accBooks[0].id === b1.id, 'accountant sees only the ticked client');
ok((await call(at, 'GET', `/books/${b2.id}`)).s === 404, 'accountant cannot open another client');
ok((await call(ct, 'GET', `/books/${b2.id}/reports/trial-balance?asAt=2026-12-31`)).s === 404, 'client cannot read another client\'s reports');
ok((await call(at, 'POST', '/books', { name: 'x' })).s === 403, 'accountant cannot add clients');
ok((await call(at, 'GET', '/users')).s === 403, 'accountant cannot manage users');

console.log('Chart of accounts and locations');
const B = `/books/${b1.id}`;
ok((await call(at, 'POST', B + '/locations', { name: 'Okara' })).s === 201, 'accountant adds location Okara');
await call(at, 'POST', B + '/locations', { name: 'Lahore' });
ok((await call(at, 'POST', B + '/accounts', { code: '4003', name: 'Sales Lahore', type: 'Income', location: 'Lahore' })).s === 201, 'account with a location added');
await call(at, 'PATCH', B + '/accounts/4001', { location: 'Okara' });
ok((await call(at, 'POST', B + '/accounts', { code: '4003', name: 'dup', type: 'Income' })).s === 409, 'duplicate code refused');
ok((await call(ct, 'POST', B + '/locations', { name: 'Client branch' })).s === 201, 'client can add a location to their own books');
ok((await call(ct, 'POST', `/books/${b2.id}/locations`, { name: 'X' })).s === 404, 'client cannot change another client\'s chart');

console.log('Vouchers');
const post = (t, v) => call(t, 'POST', B + '/vouchers', v);
let r = await post(at, { type: 'JV', date: '2026-07-01', narration: 'Opening capital', lines: [{ acc: '1001', dr: 100000 }, { acc: '3001', cr: 100000 }] });
ok(r.s === 201 && r.d.no === 1, 'JV-1 posted');
r = await post(at, { type: 'CRV', date: '2026-08-10', narration: 'Cash sale Okara', lines: [{ acc: '1001', dr: 50000.5 }, { acc: '4001', cr: 50000.5 }] });
ok(r.s === 201 && r.d.no === 1, 'CRV-1 posted with paisa');
r = await post(at, { type: 'CRV', date: '2026-08-11', narration: 'Cash sale Lahore', lines: [{ acc: '1001', dr: 20000 }, { acc: '4003', cr: 20000 }] });
ok(r.d.no === 2, 'next CRV is numbered 2');
r = await post(at, { type: 'CPV', date: '2026-09-01', narration: 'Rent', lines: [{ acc: '5102', dr: 15000 }, { acc: '1001', cr: 15000 }] });
const rentId = r.d.id;
ok((await post(at, { type: 'JV', date: '2026-09-01', lines: [{ acc: '1001', dr: 10 }, { acc: '3001', cr: 9 }] })).s === 400, 'unbalanced voucher refused');
ok((await post(at, { type: 'JV', date: '2026-09-01', lines: [{ acc: '9999', dr: 10 }, { acc: '3001', cr: 10 }] })).s === 400, 'unknown account refused');
ok((await post(at, { type: 'JV', date: '2026-02-30', lines: [{ acc: '1001', dr: 10 }, { acc: '3001', cr: 10 }] })).s === 400, 'impossible date refused');
ok((await post(at, { type: 'JV', date: '2026-09-01', lines: [{ acc: '1001', dr: 10, cr: 10 }, { acc: '3001', cr: 10 }] })).s === 400, 'debit and credit on one line refused');
r = await post(ct, { type: 'JV', date: '2026-12-01', narration: 'Client own entry', lines: [{ acc: '1001', dr: 10 }, { acc: '3001', cr: 10 }] });
ok(r.s === 201 && r.d.byName === 'Test Client', 'client can post in their own books');
ok((await call(ct, 'PUT', `${B}/vouchers/${r.d.id}`, { date: '2026-12-01', lines: [{ acc: '1001', dr: 20 }, { acc: '3001', cr: 20 }] })).s === 200, 'client can edit their own voucher');
ok((await call(ct, 'DELETE', `${B}/vouchers/${r.d.id}`)).s === 200, 'client can delete their own voucher');
ok((await call(ct, 'POST', `/books/${b2.id}/vouchers`, { type: 'JV', date: '2026-09-01', lines: [{ acc: '1001', dr: 10 }, { acc: '3001', cr: 10 }] })).s === 404, 'client cannot post in another client\'s books');
ok((await call(ct, 'GET', `/books/${b2.id}/vouchers`)).s === 404, 'client cannot see another client\'s vouchers');
ok((await call(ct, 'GET', '/books')).d.length === 1, 'client sees only their own client in the list');
ok((await call(ct, 'POST', '/books', { name: 'x' })).s === 403 && (await call(ct, 'GET', '/users')).s === 403, 'client cannot add clients or manage users');
r = await call(at, 'PUT', `${B}/vouchers/${rentId}`, { date: '2026-09-02', narration: 'Rent Sept', lines: [{ acc: '5102', dr: 16000 }, { acc: '1001', cr: 16000 }] });
ok(r.s === 200 && r.d.no === 1 && r.d.lines[0].dr === 16000, 'voucher edited, number kept');
ok((await call(at, 'DELETE', B + '/accounts/5102')).s === 400, 'account in use cannot be deleted');
const list = (await call(ct, 'GET', B + '/vouchers?q=rent')).d;
ok(list.total === 1 && list.vouchers[0].byName === 'Test Accountant', 'client can view and search vouchers; poster name kept');

console.log('Reports (worked out on the server)');
const tb = (await call(ct, 'GET', B + '/reports/trial-balance?asAt=2027-06-30')).d;
ok(near(tb.totalDr, 170000.5) && near(tb.difference, 0), 'trial balance agrees at 170,000.50');
const tbL = (await call(ct, 'GET', B + '/reports/trial-balance?asAt=2027-06-30&location=Lahore')).d;
ok(tbL.groups.length === 1 && near(tbL.totalCr, 20000), 'trial balance for Lahore shows only Lahore accounts');
const pl = (await call(ct, 'GET', B + '/reports/profit-loss?from=2026-07-01&to=2027-06-30')).d;
ok(near(pl.totalIncome, 70000.5) && near(pl.net, 54000.5), 'profit and loss: income 70,000.50, net 54,000.50');
const bs = (await call(ct, 'GET', B + '/reports/balance-sheet?asAt=2027-06-30')).d;
ok(near(bs.totalAssets, 154000.5) && near(bs.difference, 0), 'balance sheet balances');
const lg = (await call(ct, 'GET', B + '/reports/ledger?account=1001&from=2026-08-01&to=2027-06-30')).d;
ok(near(lg.opening, 100000) && lg.rows.length === 3 && near(lg.closing, 154000.5), 'cash ledger: opening 100,000, closing 154,000.50');
const dash = (await call(ct, 'GET', B + '/reports/dashboard?from=2026-07-01&to=2027-06-30')).d;
ok(near(dash.cash, 154000.5) && dash.recent.length === 4, 'dashboard figures');

console.log('Backup and restore');
const bk = (await call(admin, 'GET', '/backup')).d;
const mine = bk.clients.find((c) => c.id === b1.id);
ok(mine && mine.vouchers.length === 4, 'backup has the client and its vouchers');
const old = { app: 'ftac-gl', version: 2, clients: [{ id: 'oldbook' + tag, name: 'Old File Client', fyStart: 7, locations: [], accounts: [{ code: '1001', name: 'Cash', type: 'Asset', location: '' }, { code: '3001', name: 'Capital', type: 'Equity', location: '' }],
  vouchers: [{ id: 'v1' + tag, type: 'JV', no: 1, date: '2026-07-01', narration: 'Old opening', lines: [{ acc: '1001', memo: '', dr: 500, cr: 0 }, { acc: '3001', memo: '', dr: 0, cr: 500 }], by: 'user_x', at: '2026-07-01T00:00:00Z' },
    { id: 'v2' + tag, type: 'JV', no: 1, date: '2026-07-02', narration: 'Same number', lines: [{ acc: '1001', dr: 5, cr: 0 }, { acc: '3001', dr: 0, cr: 5 }] },
    { id: 'v3' + tag, type: 'JV', no: 3, date: '2026-07-03', narration: 'Broken', lines: [{ acc: '1001', dr: 5, cr: 0 }, { acc: '3001', dr: 0, cr: 4 }] }] }] };
ok((await call(at, 'POST', '/restore', old)).s === 403, 'accountant cannot restore');
const rep = (await call(admin, 'POST', '/restore', old)).d;
ok(rep.clients === 1 && rep.vouchers === 2 && rep.skipped.length === 1 && rep.renumbered.length === 1, 'old-format backup restored; unbalanced one skipped, clash renumbered');
const tb2 = (await call(admin, 'GET', `/books/oldbook${tag}/reports/trial-balance?asAt=2026-12-31`)).d;
ok(near(tb2.totalDr, 505), 'restored books give the right trial balance');

console.log('Switching off a login');
await call(admin, 'PATCH', `/users/${acc.id}`, { active: false });
ok((await call(at, 'GET', '/books')).s === 401, 'switched-off accountant is signed out at once');
ok(!(await login('acc' + tag, 'OwnPass123')), 'and cannot sign in again');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
