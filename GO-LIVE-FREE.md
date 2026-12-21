# Put the ledger online for free (your office PC + Cloudflare)

This way costs nothing. The ledger runs on one computer in your office, and Cloudflare (a large, trusted internet company) gives it a public **https** address so staff and clients can open it from anywhere.

**Before you start, know these three things:**

- **The PC must stay on.** If that computer is off, asleep, or loses internet, nobody can open the ledger. Set Windows to never sleep: Settings > System > Power > Screen and sleep > "When plugged in, put my device to sleep after" > **Never**.
- **The free quick address changes.** Every time you run the go-live file again (after a restart, for example), you get a new address and have to send it to people again. Cloudflare also says quick addresses are meant for testing and give no uptime promise. For a fixed address like `ledger.ftacconsultancy.com`, see Part C.
- **It is public.** Anyone who has the address can see the sign-in page. Only people with a username and password get in, and the ledger blocks a computer after 10 wrong tries in a minute. Use strong passwords (at least 10 characters, mixed letters and numbers), and switch off a person's login in **Users & access** the day they leave.

---

## Part A: one-time setup

1. **Node.js:** go to **nodejs.org**, download the **LTS** version, install it with the normal options, and restart the computer.
2. **The ledger:** right-click the zip, choose **Extract All**, and open the folder that comes out. Keep it somewhere safe, for example `C:\Ledger`.
3. **Cloudflare's program (cloudflared):**
   - Open Cloudflare's download page: **developers.cloudflare.com/tunnel/downloads**
   - Under Windows, click the 64-bit file **cloudflared-windows-amd64.exe**. (It comes from Cloudflare's official GitHub page, `github.com/cloudflare/cloudflared`.)
   - Move the downloaded file into the ledger folder and rename it to **cloudflared.exe**.
   - You don't need a Cloudflare account for Part B.
4. **First start:** double-click **start-ledger.bat** once. Type your admin password in Notepad when it opens, save, close Notepad, and let it install. When Chrome shows the sign-in page, sign in once to check it works, then close the black window.

## Part B: go online (every time)

1. Double-click **go-live-free.bat**.
2. Two more windows open: **FTA General Ledger** and **Cloudflare tunnel**. Leave both open (you can minimise them).
3. After a short wait, the first window shows:

   ```
   YOUR LEDGER IS ONLINE AT:
   https://some-words-here.trycloudflare.com
   ```

   Chrome opens that address by itself. The address is also saved in the file **online-address.txt** in the ledger folder.
4. Send that address to your staff and clients, with their username and first password (from **Users & access**).

**To stop:** close the "Cloudflare tunnel" and "FTA General Ledger" windows.

**If no address shows:** check the internet connection, look at the "Cloudflare tunnel" window for a message, and send Claude a photo of both windows.

Your books stay on this PC in the `data` folder. The ledger keeps a daily copy for 14 days in `data\daily-copies`, but also download a backup from **Clients & backup** regularly and keep it on a USB stick or in your email.

---

## Part C (optional): a fixed address like ledger.ftacconsultancy.com

This keeps the same address forever and starts by itself with Windows. It is also free, but it needs a free Cloudflare account and your domain `ftacconsultancy.com` moved to Cloudflare's free plan.

**Careful:** moving the domain changes where its records live, including your website and email settings. Do this together with whoever manages your website or domain, and check that every existing record (especially email "MX" records) is copied into Cloudflare before you switch.

1. Go to **cloudflare.com**, choose **Sign up**, and make a free account.
2. **Add a domain** (left menu **Domains**): type `ftacconsultancy.com`, choose the **Free** plan. Cloudflare copies your current records; compare them with your current ones.
3. Cloudflare shows two **nameservers**. Change the nameservers to these at the company where you bought the domain. This can take a few hours to take effect.
4. In Cloudflare's left menu, open **Networking** > **Tunnels** and press **Create Tunnel**. Name it `ftac-ledger` and press **Create Tunnel** again.
5. Under **Setup Environment** pick **Windows** (64-bit). Cloudflare shows a command that starts with `cloudflared.exe service install` and a long code. Open the Start menu, type **cmd**, right-click **Command Prompt**, choose **Run as administrator**, go to the ledger folder (`cd C:\Ledger`), paste the command and press Enter. When the tunnel shows **Healthy**, press **Continue**. It now runs by itself whenever Windows starts. Keep that long code private.
6. Open the tunnel, and under **Routes** press **Add route** > **Published application**. Hostname: subdomain `ledger`, domain `ftacconsultancy.com`. Service URL: `http://localhost:3000`. Press **Add route**.
7. Make the ledger start with Windows: press **Windows key + R**, type `shell:startup`, press Enter. Right-click **start-ledger.bat** in the ledger folder, **Create shortcut**, and move the shortcut into the folder that opened.
8. Open **https://ledger.ftacconsultancy.com** from your phone to check it.

With Part C you no longer need go-live-free.bat.
