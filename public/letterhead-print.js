/*
 * Letterhead + Print (reports and vouchers) for the General Ledger dashboard
 * ---------------------------------------------------
 * HOW TO USE (3 steps):
 *
 * 1) Put your logo file (e.g. logo.png) in the same folder as your index.html
 *    (in NestJS: inside the "public" folder).
 *
 * 2) In your dashboard HTML, add these two lines where you want the
 *    logo + Print button to appear (top of the dashboard):
 *
 *      <div id="letterhead"></div>
 *
 *    and wrap whatever should be printed in:
 *
 *      <div class="print-area"> ... your ledger / report table ... </div>
 *
 *    (If there is no .print-area, the whole page is printed.)
 *
 * 3) Just before </body> add:
 *
 *      <script src="letterhead-print.js"></script>
 *
 * To print a single voucher, call printVoucher({...}) - see the example further down.
 * Change the firm details in FIRM below if needed.
 * A user can also upload a different logo from the page (it is saved in that browser).
 */
(function () {
  var FIRM = {
    name: 'FTAConsultancy',
    address: '86A Galla Mandi Road, Okara',
    phone: '0321-4359990',
    web: 'ftacconsultancy.com',
    logo: 'logo.png'          // file name of your logo, or '' for none
  };
  var LOGO_KEY = 'ftac_letterhead_logo';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function savedLogo() { try { return localStorage.getItem(LOGO_KEY) || ''; } catch (e) { return ''; } }
  function logoSrc() { return savedLogo() || FIRM.logo; }

  /* ---------- styles: screen + print ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.lh-bar{display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between;padding:14px 16px;border-radius:12px;background:rgba(255,255,255,.06);margin-bottom:16px}' +
    '.lh-firm{display:flex;gap:14px;align-items:center}' +
    '.lh-firm img{max-height:72px;max-width:180px;background:#fff;border-radius:8px;padding:6px}' +
    '.lh-name{font-size:22px;font-weight:600;line-height:1.2}' +
    '.lh-sub{font-size:13px;opacity:.75}' +
    '.lh-btns{display:flex;gap:8px;flex-wrap:wrap}' +
    '.lh-btn{border:0;border-radius:8px;padding:10px 16px;min-height:44px;font-weight:600;font-size:15px;cursor:pointer;background:#ff8fa3;color:#1a0f1f}' +
    '.lh-btn.sec{background:transparent;color:inherit;border:1px solid currentColor}' +
    '#lh-print-head,#lh-print-foot{display:none}' +
    '@media print{' +
    '  @page{size:A4;margin:14mm}' +
    '  body{background:#fff!important;color:#000!important}' +
    '  body *{visibility:hidden}' +
    '  #lh-print-head,#lh-print-head *,#lh-print-foot,#lh-print-foot *,.lh-target,.lh-target *{visibility:visible}' +
    '  #lh-print-head{display:flex!important;position:absolute;left:0;top:0;right:0;gap:14px;align-items:center;border-bottom:2px solid #333;padding-bottom:8px}' +
    '  #lh-print-head img{max-height:70px;max-width:180px}' +
    '  .lh-target{position:absolute;left:0;right:0;top:100px;color:#000!important;background:#fff!important}' +
    '  .lh-target *{color:#000!important;background:transparent!important;border-color:#bbb!important}' +
    '  .lh-target table{width:100%;border-collapse:collapse;font-size:12px}' +
    '  .lh-target th,.lh-target td{border-bottom:1px solid #ccc!important;padding:4px 6px}' +
    '  .lh-target button,.lh-target input,.lh-target select,.lh-bar{display:none!important}' +
    '  #lh-print-foot{display:flex!important;justify-content:space-between;position:fixed;bottom:0;left:0;right:0;font-size:11px}' +
    '}';
  document.head.appendChild(css);

  /* ---------- on-screen letterhead with Print button ---------- */
  function drawBar() {
    var box = document.getElementById('letterhead');
    if (!box) return;
    var src = logoSrc();
    box.innerHTML =
      '<div class="lh-bar"><div class="lh-firm">' +
      (src ? '<img src="' + esc(src) + '" alt="Logo" onerror="this.style.display=\'none\'">' : '') +
      '<div><div class="lh-name">' + esc(FIRM.name) + '</div>' +
      '<div class="lh-sub">' + esc(FIRM.address) + (FIRM.phone ? ' · ' + esc(FIRM.phone) : '') + '</div></div></div>' +
      '<div class="lh-btns">' +
      '<label class="lh-btn sec">Change logo<input type="file" accept="image/png,image/jpeg" style="display:none"></label>' +
      '<button class="lh-btn" type="button">Print</button></div></div>';
    box.querySelector('input[type=file]').onchange = function () { setLogo(this.files[0]); };
    box.querySelector('button.lh-btn').onclick = function () { window.printReport(); };
  }

  /* ---------- logo upload (shrunk and saved in this browser) ---------- */
  function setLogo(file) {
    if (!file || !/^image\/(png|jpeg)$/.test(file.type)) { alert('Please choose a PNG or JPG image.'); return; }
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var k = Math.min(1, 600 / img.width, 240 / img.height);
      var cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      try { localStorage.setItem(LOGO_KEY, cv.toDataURL('image/png')); } catch (e) { alert('Could not save the logo in this browser.'); }
      drawBar();
    };
    img.src = url;
  }

  /* ---------- print: letterhead on top, report below, signatures + date at bottom ---------- */
  window.printReport = function (areaSelector) {
    var target = document.querySelector(areaSelector || '.print-area') || document.querySelector('main') || document.body;
    var src = logoSrc();

    var head = document.getElementById('lh-print-head') || document.createElement('div');
    head.id = 'lh-print-head';
    head.innerHTML = (src ? '<img src="' + esc(src) + '" alt="">' : '') +
      '<div><div style="font-size:20px;font-weight:bold">' + esc(FIRM.name) + '</div>' +
      '<div>' + esc(FIRM.address) + '</div>' +
      '<div>' + esc([FIRM.phone && 'Phone: ' + FIRM.phone, FIRM.web].filter(Boolean).join('   ')) + '</div></div>';

    var foot = document.getElementById('lh-print-foot') || document.createElement('div');
    foot.id = 'lh-print-foot';
    var d = new Date();
    foot.innerHTML = (target.id === 'lh-voucher' ? '<span></span>' : '<span>Prepared by: ____________</span><span>Checked by: ____________</span>') +
      '<span>Printed ' + d.getDate() + '-' + (d.getMonth() + 1) + '-' + d.getFullYear() + '</span>';

    document.body.appendChild(head);
    document.body.appendChild(foot);
    target.classList.add('lh-target');

    var done = function () { target.classList.remove('lh-target'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);

    // wait for the logo to load so it appears on paper
    var im = head.querySelector('img');
    if (im && !im.complete) { im.onload = im.onerror = function () { window.print(); }; }
    else { window.print(); }
  };

  /* ---------- amount in words (Pakistani style: lakh / crore) ---------- */
  var ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
    'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function two(x) { return x < 20 ? ONES[x] : TENS[Math.floor(x / 10)] + (x % 10 ? ' ' + ONES[x % 10] : ''); }
  function three(x) { return x >= 100 ? ONES[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x); }
  function words(x) {
    if (!x) return 'Zero';
    var s = [], cr = Math.floor(x / 1e7); x %= 1e7;
    var lk = Math.floor(x / 1e5); x %= 1e5;
    var th = Math.floor(x / 1000); x %= 1000;
    if (cr) s.push(words(cr) + ' Crore');
    if (lk) s.push(two(lk) + ' Lakh');
    if (th) s.push(two(th) + ' Thousand');
    if (x) s.push(three(x));
    return s.join(' ');
  }
  window.amountInWords = function (n) {
    n = Math.round((+n || 0) * 100) / 100;
    var r = Math.floor(n), p = Math.round((n - r) * 100);
    return 'Rupees ' + words(r) + (p ? ' and ' + two(p) + ' Paisa' : '') + ' Only';
  };
  function money(n) { return (+n || 0).toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  /* ---------- print one voucher ----------
   * Call it from your voucher list, e.g.
   *   <button onclick="printVoucher(voucher)">Print</button>
   * where voucher looks like:
   *   { type:'JV', title:'Journal Voucher', no:12, date:'2026-12-21',
   *     client:'ABC Traders', ntn:'1234567-8', clientAddress:'Okara',
   *     narration:'Paid office rent',
   *     lines:[ {code:'5102', account:'Rent', memo:'', dr:45000, cr:0},
   *             {code:'1002', account:'Cash at Bank', memo:'', dr:0, cr:45000} ] }
   */
  var VTITLE = { JV: 'Journal Voucher', CPV: 'Cash Payment Voucher', CRV: 'Cash Receipt Voucher', BPV: 'Bank Payment Voucher', BRV: 'Bank Receipt Voucher' };
  window.printVoucher = function (v) {
    if (!v || !v.lines) { alert('No voucher to print.'); return; }
    var dr = 0, cr = 0;
    var rows = v.lines.map(function (l) {
      dr += +l.dr || 0; cr += +l.cr || 0;
      return '<tr><td>' + esc(l.code) + '</td><td>' + esc(l.account) + '</td><td>' + esc(l.memo) + '</td>' +
        '<td style="text-align:right">' + (l.dr ? money(l.dr) : '') + '</td><td style="text-align:right">' + (l.cr ? money(l.cr) : '') + '</td></tr>';
    }).join('');
    var box = document.getElementById('lh-voucher') || document.createElement('div');
    box.id = 'lh-voucher';
    box.innerHTML =
      '<h2 style="text-align:center;margin:0 0 10px;text-transform:uppercase;font-size:18px">' + esc(v.title || VTITLE[v.type] || 'Voucher') + '</h2>' +
      '<table style="width:100%;margin-bottom:8px;font-size:13px"><tr>' +
      '<td style="border:0"><b>Client:</b> ' + esc(v.client) + (v.ntn ? ' &nbsp; <b>NTN:</b> ' + esc(v.ntn) : '') +
      (v.clientAddress ? '<br>' + esc(v.clientAddress) : '') + '</td>' +
      '<td style="border:0;text-align:right"><b>Voucher No:</b> ' + esc((v.type ? v.type + '-' : '') + (v.no == null ? '' : v.no)) +
      '<br><b>Date:</b> ' + esc(v.date) + '</td></tr></table>' +
      '<p style="font-size:13px"><b>Narration:</b> ' + esc(v.narration || '-') + '</p>' +
      '<table><thead><tr><th>Code</th><th>Account</th><th>Memo</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th></tr></thead>' +
      '<tbody>' + rows + '</tbody>' +
      '<tfoot><tr style="font-weight:bold"><td colspan="3">Total</td><td style="text-align:right">' + money(dr) + '</td><td style="text-align:right">' + money(cr) + '</td></tr></tfoot></table>' +
      '<p style="font-size:13px;margin-top:10px"><b>Amount in words:</b> ' + esc(window.amountInWords(dr)) + '</p>' +
      '<div style="display:flex;justify-content:space-between;gap:20px;margin-top:60px;font-size:12px">' +
      ['Prepared by', 'Checked by', 'Approved by', 'Received by'].map(function (t) {
        return '<div style="flex:1;border-top:1px solid #000;padding-top:4px;text-align:center">' + t + '</div>';
      }).join('') + '</div>';
    document.body.appendChild(box);
    window.printReport('#lh-voucher');
  };

  var css2 = document.createElement('style');
  css2.textContent = '#lh-voucher{display:none}@media print{#lh-voucher{display:block!important}}';
  document.head.appendChild(css2);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', drawBar);
  else drawBar();
})();
