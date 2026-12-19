# How to see the ledger and put it online

There are two ways. Part A shows it on your own computer. Part B puts it on the internet so your staff and clients can sign in from anywhere.

If you only want to look at the screens, open **ledger-demo.html** with a double-click. That is a demo with sample data.

---

## Part A: on your own computer

1. Go to **nodejs.org** and download the **LTS** version. Install it with the normal options. Restart the computer once.
2. Right-click the zip and choose **Extract All**. Open the folder that comes out.
3. Double-click **start-ledger.bat**.
   - The first time, Notepad opens. After `ADMIN_PASSWORD=` type a password of at least 8 characters. Press **Ctrl+S** to save, then close Notepad.
   - Wait while it installs (a few minutes, the first time only).
4. Chrome opens **http://localhost:3000** by itself. If it doesn't, type that address yourself.
5. Sign in with username **waqas** and the password you typed.

Keep the black window open while you use the ledger.

**If it does not open**

- The black window now says what went wrong in plain words and stays open. Send a photo of it to Claude.
- "Node.js is not installed": do step 1, restart, and try again.
- "EADDRINUSE": the ledger is already running in another black window. Close the extra one.
- "This site can't be reached" in Chrome: the black window was closed or hasn't finished starting. Wait until it says **General Ledger is running**, then refresh Chrome.
- Don't double-click **index.html** inside the `public` folder. That page only works when the server is running.

---

## Part B: put it online (GitHub + Render)

You need two free accounts. GitHub keeps the program's files. Render runs the program and its database and gives you a web address that starts with https.

**About cost:** Render has free plans, but they have limits. A free web service goes to sleep when nobody uses it, so the first visit after a break can take about a minute to open. A free database may be deleted after a set time unless you upgrade. Check **render.com/pricing** before you rely on it for real client books, and keep downloading backups.

### Step 1: put the files on GitHub

1. Go to **github.com** and press **Sign up**. Make an account with your email.
2. When you are signed in, press the **+** at the top right, then **New repository**.
3. Repository name: `ftac-general-ledger`. Choose **Private**. Press **Create repository**.
4. On the next page, click the link **uploading an existing file**.
5. Open the unzipped ledger folder on your computer. Select **everything inside it** (Ctrl+A): the `src`, `public`, `test` and `dist` folders, and the files `package.json`, `render.yaml` and the rest.
   - Drag the things **inside** the folder, not the folder itself. `render.yaml` must end up at the top level.
   - Don't upload `node_modules`, `data` or `.env` if your folder has them. `.env` holds your password.
6. Wait until all files are listed, then press **Commit changes** at the bottom.

### Step 2: start it on Render

1. Go to **render.com** and press **Get Started**. Choose **Sign up with GitHub**, so the two accounts are linked.
2. In Render, press **New +**, then **Blueprint**.
3. Render asks to see your GitHub repositories. Allow it for `ftac-general-ledger`.
4. Pick `ftac-general-ledger` and press **Connect**.
5. Render shows it will make two things: **ftac-general-ledger** (the program) and **ftac-ledger-db** (the database). It asks for three values:
   - **ADMIN_USERNAME**: `waqas`
   - **ADMIN_PASSWORD**: a strong password (at least 8 characters). Write it down.
   - **ADMIN_NAME**: `Waqas Babar`
6. Press **Apply** (or **Deploy Blueprint**). If Render asks for a card or shows a price, stop and read it before you agree. The Blueprint asks for the free plans.
7. Wait 5 to 10 minutes. Open **ftac-general-ledger** in Render. When it shows **Live**, the web address is at the top, like `https://ftac-general-ledger.onrender.com`.
8. Open that address, sign in with `waqas` and your password.

### Step 3: first things after going live

1. **Clients & backup → Restore from backup:** load a backup from your old ledger page, so your clients come across.
2. **Users & access → Add a person:** add each accountant and client with a first password, and tick their client books. Give them the web address, their username and first password. They choose their own password the first time.
3. Download a backup regularly from **Clients & backup**.

### Changing the program later

When Claude gives you a new version, open your repository on GitHub, press **Add file → Upload files**, drag the new files in, and press **Commit changes**. Render updates the site by itself within a few minutes. Your books stay in the database.

### Forgot the admin password online

In Render open **ftac-general-ledger → Shell** and type:
`npm run set-password -- waqas NewPassword123`
Then sign in with the new password. The Shell may need a paid plan; if so, ask Claude for another way.
