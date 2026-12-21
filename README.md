# FTA Consultancy General Ledger (NestJS version)

This is your General Ledger rebuilt as a proper server program. It has the same screens as before, plus:

- **A login for every person.** Admins see and change everything. Accountants and clients can post, edit and delete vouchers and manage the chart of accounts and locations, but only in the client books ticked for their login, never in anyone else's.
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

Follow **GO-LIVE-GUIDE.md**, step by step. In short: upload this folder to a private GitHub repository, then in Render choose **New > Blueprint**. The included `render.yaml` makes the web server and a PostgreSQL database in one go, and asks you only for the admin username and password.

**Netlify alone can't run this.** Netlify only hosts plain pages; this program needs a host that keeps a server running (Render, Railway or a VPS). Free plans have limits, so check the host's current prices.

Settings, if you use another host:

- Build command: `npm install --include=dev && npm run build`
- Start command: `npm start`
- Environment variables: `DATABASE_URL` (PostgreSQL address), `JWT_SECRET` (32+ random characters), `ADMIN_USERNAME`, `ADMIN_PASSWORD`

Always use the `https://` address so passwords travel encrypted.

## For a developer

- NestJS 11, TypeORM, SQLite (sql.js, no native build needed) or PostgreSQL via `DATABASE_URL`.
- Passwords hashed with bcrypt; JWT sign-in; login attempts limited to 10 a minute per address.
- Amounts stored in paisa (whole numbers), so totals never drift.
- `src/books` holds clients, accounts, vouchers and reports; `src/users` and `src/auth` the logins; `public/index.html` is the screen.
- Tested on SQLite and PostgreSQL 16. `npm test` runs 38 checks against a running server (it adds test data, so use a test copy).
- Tables are created automatically on start (`synchronize`). For a large production setup, switch to migrations.
