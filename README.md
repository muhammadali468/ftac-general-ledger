# FTA Consultancy General Ledger (NestJS version)

This is your General Ledger rebuilt as a proper server program. It has the same screens as before, plus:

- **A login for every person.** Admins see everything. Accountants post vouchers and edit the chart of accounts only for the clients you tick for them. Clients only view their own books.
- **Shared books.** Everyone works on the same books in one database, from any computer, instead of each browser keeping its own copy.
- **Reports worked out on the server** (trial balance, profit and loss, balance sheet, ledger, with the location filter).
- **Safety checks on the server.** Debits must equal credits, voucher numbers are given by the server, and a login can't open a client it isn't allowed to.

## A word on speed

The old page on Netlify was already fast, because everything ran inside your browser. The real gain here is shared books and separate logins, not speed. This version is also fast: in testing, posting a voucher took about 5 milliseconds and each report under 50 milliseconds with 1,000 vouchers.

## Run it on your Windows PC

1. Install **Node.js** (the "LTS" version, 22 or newer) from nodejs.org. Accept the default options.
2. Unzip this folder somewhere, for example `C:\Ledger`.
3. Double-click **start-ledger.bat**.
   - The first time, Notepad opens the settings file. Type a password after `ADMIN_PASSWORD=` (at least 8 characters), save, and close Notepad.
   - It then installs what it needs (a few minutes, first time only) and starts.
4. Open **http://localhost:3000** in Chrome and sign in with the admin username and password.
5. Keep the black window open while people use the ledger. Close it to stop.

If you prefer typing commands, open Command Prompt in the folder and run:

```
npm install
npm run build
npm start
```

Other computers in the same office can open it at `http://<this PC's address>:3000` (find the address with `ipconfig`). Windows may ask whether to allow Node.js through the firewall; allow it on private networks only.

## First steps after signing in

1. **Clients & backup:** use **Restore from backup** with a backup file from the old ledger. Your clients, accounts, locations and vouchers come across. (In the old page, open **Clients & backup** and press **Download backup** first.)
2. **Users & access:** add each accountant and client with a first password and tick which clients they can open. They must choose their own password the first time they sign in.
3. Download a backup regularly. The PC version also keeps a daily copy of the database in `data\daily-copies` (last 14 days).

The books are kept in `data\ledger.sqlite`. Back up that folder too.

**Forgot the admin password?** Close the black window, then in Command Prompt in the folder run:
`npm run set-password -- waqas NewPassword123`

## Putting it online

**Netlify alone can't run this.** Netlify only hosts plain pages. This program needs a host that keeps a server running. Hosts that can: **Render**, **Railway**, or your own **VPS** (a rented server, for example from DigitalOcean or Hostinger). Check each one's current prices before you sign up.

Online, use a **PostgreSQL** database instead of the file on disk, because many hosts wipe their disk when the program restarts. Render and Railway can create one for you.

Settings to enter on the host:

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Environment variables:
  - `DATABASE_URL` = the PostgreSQL address the host gives you
  - `JWT_SECRET` = any long random text (32+ characters)
  - `ADMIN_USERNAME` and `ADMIN_PASSWORD` for the first admin (you can remove the password after the first start)

The host gives you an `https://` web address. Always use the `https` address so passwords travel encrypted.

## For a developer

- NestJS 11, TypeORM, SQLite (sql.js, no native build needed) or PostgreSQL via `DATABASE_URL`.
- Passwords hashed with bcrypt; JWT sign-in; login attempts limited to 10 a minute per address.
- Amounts stored in paisa (whole numbers), so totals never drift.
- `src/books` holds clients, accounts, vouchers and reports; `src/users` and `src/auth` the logins; `public/index.html` is the screen.
- `npm test` runs 38 checks against a running server (it adds test data, so use a test copy).
- Tables are created automatically on start (`synchronize`). For a large production setup, switch to migrations.
