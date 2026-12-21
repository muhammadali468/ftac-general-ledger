FTAConsultancy - General Ledger (poora code)
============================================

Is folder mein:
  index.html  -> poori General Ledger app (logo, Print / PDF, voucher print sab shamil)
  logo.png    -> aap ka FTAC logo (app khud isay utha leti hai)

Kaise chalayein:
  1. Ye dono files ek hi folder mein rakhein.
  2. Netlify par: poora folder Netlify mein drag-and-drop kar dein.
     NestJS / Railway par: dono files "public" folder mein rakh dein.
  3. Browser mein index.html kholein.

Kahan kya milega:
  - Dashboard: upar logo, firm ka naam, address + "Print / PDF" button
  - Vouchers: har voucher ke saath "Print" button (letterhead, client, narration,
    table, amount in words, 4 signature lines)
  - Ledger, Trial balance, Profit & loss, Balance sheet: "Print / PDF" button
  - Clients & backup -> "Letterhead on prints": firm ka naam/address/phone badlein
    ya naya logo upload karein

Zaroori:
  - Print / PDF ke liye internet chahiye (PDF banane wali library online se aati hai).
  - Is standalone version mein data usi browser mein save hota hai.
    "Clients & backup" se backup regularly download karte rahein.
  - Naya logo lagana ho to logo.png ko apni behtar quality wali file se badal dein
    (naam logo.png hi rahe), ya app mein Upload logo se lagayein.
