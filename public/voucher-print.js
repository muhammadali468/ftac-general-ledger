/*
 * Voucher Print - FTA Consultancy General Ledger
 * ----------------------------------------------
 * Shows the voucher on a white page right inside the app, with a Print button
 * (goes straight to the printer) and a Close button.
 * Top of the page: the client's name and address (no NTN).
 *
 * HOW TO ADD IT
 * 1) Put this file in your "public" folder (next to index.html).
 * 2) In index.html, just before </body>, add:
 *        <script src="voucher-print.js"></script>
 * 3) Where your app draws each voucher row, add a button:
 *        <button onclick="printVoucher(voucher, client)">Print</button>
 *    - voucher : the voucher object your app already has
 *    - client  : the client object (name, address). Optional.
 *
 * Field names are read flexibly, so most apps work without changes:
 *   voucher type : type | voucherType | vType            (JV, CPV, CRV, BPV, BRV)
 *   number       : no | number | voucherNo | voucherNumber
 *   date         : date | voucherDate
 *   narration    : narration | description | remarks
 *   lines        : lines | entries | items | details
 *     each line  : code | accountCode | acc
 *                  account | accountName | name (or line.account.name)
 *                  memo | description | remarks
 *                  dr | debit       and   cr | credit
 *   client       : name | clientName  and  address
 *   (client can also be inside the voucher: voucher.client / voucher.clientName)
 *
 * If your voucher is already shown on screen as a table, you can instead print
 * that element directly:
 *        <button onclick="printElement('#voucher-123', 'Opwa', 'Okara')">Print</button>
 */
(function () {
  var FIRM = { name: 'FTAConsultancy', phone: '0321-4359990' };   // small footer line

  var TITLES = { JV: 'Journal Voucher', CPV: 'Cash Payment Voucher', CRV: 'Cash Receipt Voucher',
    BPV: 'Bank Payment Voucher', BRV: 'Bank Receipt Voucher' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pick(o) {
    if (!o) return undefined;
    for (var i = 1; i < arguments.length; i++) {
      var v = o[arguments[i]];
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return undefined;
  }
  function num(v) { v = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(v) ? 0 : v; }
  function money(n) { return n ? n.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''; }
  function fmtDate(d) {
    if (!d) return '';
    var s = String(d);
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '-' + m[2] + '-' + m[1] : s;
  }

  /* amount in words, Pakistani style (lakh / crore) */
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
  function inWords(n) {
    n = Math.round(n * 100) / 100;
    var r = Math.floor(n), p = Math.round((n - r) * 100);
    return 'Rupees ' + words(r) + (p ? ' and ' + two(p) + ' Paisa' : '') + ' Only';
  }

  /* ---------- styles ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#vp-overlay{position:fixed;inset:0;background:rgba(20,15,25,.85);z-index:99999;display:none;overflow:auto;padding:12px}' +
    '#vp-overlay.on{display:block}' +
    '#vp-bar{position:sticky;top:0;display:flex;gap:8px;max-width:210mm;margin:0 auto 10px;padding:8px 0}' +
    '#vp-bar button{border:0;border-radius:8px;padding:10px 18px;min-height:44px;font:600 15px Arial,sans-serif;cursor:pointer}' +
    '#vp-print{background:#ff8fa3;color:#1a0f1f}#vp-close{background:#fff;color:#1a0f1f}' +
    '#vp-paper{background:#fff;color:#000;max-width:210mm;margin:0 auto;padding:12mm;font:13px/1.45 Arial,sans-serif;border-radius:4px}' +
    '#vp-paper table{width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0}' +
    '#vp-paper th,#vp-paper td{border:1px solid #bbb;padding:5px 6px;text-align:left;color:#000;background:#fff}' +
    '#vp-paper th{background:#eee;font-weight:bold}' +
    '#vp-paper .n{text-align:right;white-space:nowrap}' +
    '#vp-paper .tot td{font-weight:bold;border-top:2px solid #000}' +
    '#vp-paper hr{border:0;border-top:2px solid #444;margin:6px 0}' +
    '#vp-paper .sig{display:flex;gap:20px;margin-top:56px}' +
    '#vp-paper .sig span{flex:1;border-top:1px solid #000;text-align:center;padding-top:4px;font-size:12px}' +
    '#vp-paper .foot{display:flex;justify-content:space-between;margin-top:24px;font-size:11px;color:#555}' +
    '@media print{' +
    '  @page{size:A4;margin:12mm}' +
    '  body>*:not(#vp-overlay){display:none!important}' +
    '  #vp-overlay{position:static;display:block;background:#fff;padding:0;overflow:visible}' +
    '  #vp-bar{display:none!important}' +
    '  #vp-paper{max-width:none;padding:0;border-radius:0}' +
    '}';
  document.head.appendChild(css);

  function overlay() {
    var o = document.getElementById('vp-overlay');
    if (!o) {
      o = document.createElement('div');
      o.id = 'vp-overlay';
      o.setAttribute('role', 'dialog');
      o.setAttribute('aria-modal', 'true');
      document.body.appendChild(o);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    }
    return o;
  }
  function close() {
    var o = document.getElementById('vp-overlay');
    if (o) { o.classList.remove('on'); o.innerHTML = ''; document.body.style.overflow = ''; }
  }
  function show(paperHtml) {
    var o = overlay();
    o.innerHTML = '<div id="vp-bar"><button id="vp-print" type="button">Print</button>' +
      '<button id="vp-close" type="button">Close</button></div><div id="vp-paper">' + paperHtml + '</div>';
    o.classList.add('on');
    document.body.style.overflow = 'hidden';
    o.scrollTop = 0;
    document.getElementById('vp-print').onclick = function () { window.print(); };
    document.getElementById('vp-close').onclick = close;
  }

  function header(clientName, clientAddress, title) {
    return '<div style="text-align:center"><div style="font-size:24px;font-weight:bold">' + esc(clientName || '') + '</div>' +
      (clientAddress ? '<div>' + esc(clientAddress) + '</div>' : '') + '</div><hr>' +
      (title ? '<div style="text-align:center;font-size:17px;font-weight:bold;text-transform:uppercase;margin:10px 0">' + esc(title) + '</div>' : '');
  }
  function footer(signs) {
    var d = new Date();
    return '<div class="sig">' + signs.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</div>' +
      '<div class="foot"><span>' + esc(FIRM.name) + (FIRM.phone ? ' · ' + esc(FIRM.phone) : '') + '</span>' +
      '<span>Printed ' + d.getDate() + '-' + (d.getMonth() + 1) + '-' + d.getFullYear() + '</span></div>';
  }

  /* ---------- print a voucher from data ---------- */
  window.printVoucher = function (v, client) {
    if (!v) { alert('No voucher to print.'); return; }
    var c = client || pick(v, 'client') || {};
    if (typeof c === 'string') c = { name: c };
    var cName = pick(c, 'name', 'clientName', 'businessName') || pick(v, 'clientName') || '';
    var cAddr = pick(c, 'address', 'clientAddress') || pick(v, 'clientAddress') || '';

    var type = String(pick(v, 'type', 'voucherType', 'vType') || '').toUpperCase();
    var no = pick(v, 'no', 'number', 'voucherNo', 'voucherNumber');
    var title = TITLES[type] || (type ? type + ' Voucher' : 'Voucher');
    var lines = pick(v, 'lines', 'entries', 'items', 'details') || [];

    var dr = 0, cr = 0;
    var rows = lines.map(function (l) {
      var acc = l.account && typeof l.account === 'object' ? l.account : null;
      var code = pick(l, 'code', 'accountCode', 'acc') || (acc && pick(acc, 'code')) || '';
      var name = (acc && pick(acc, 'name')) || pick(l, 'accountName', 'name') ||
        (typeof l.account === 'string' ? l.account : '') || '';
      var d = num(pick(l, 'dr', 'debit')), k = num(pick(l, 'cr', 'credit'));
      dr += d; cr += k;
      return '<tr><td>' + esc(code) + '</td><td>' + esc(name) + '</td><td>' + esc(pick(l, 'memo', 'description', 'remarks') || '') + '</td>' +
        '<td class="n">' + money(d) + '</td><td class="n">' + money(k) + '</td></tr>';
    }).join('');

    show(header(cName, cAddr, title) +
      '<div style="display:flex;justify-content:space-between;font-weight:bold"><span>Voucher No: ' +
      esc((type && no != null ? type + '-' : '') + (no == null ? '' : no)) + '</span><span>Date: ' +
      esc(fmtDate(pick(v, 'date', 'voucherDate'))) + '</span></div>' +
      '<p><b>Narration:</b> ' + esc(pick(v, 'narration', 'description', 'remarks') || '-') + '</p>' +
      '<table><tr><th>Code</th><th>Account</th><th>Memo</th><th class="n">Debit</th><th class="n">Credit</th></tr>' + rows +
      '<tr class="tot"><td colspan="3">Total</td><td class="n">' + money(dr) + '</td><td class="n">' + money(cr) + '</td></tr></table>' +
      '<p><b>Amount in words:</b> ' + esc(inWords(dr)) + '</p>' +
      footer(['Prepared by', 'Checked by', 'Approved by', 'Received by']));
  };

  /* ---------- print anything already on screen (a voucher card, a ledger table...) ---------- */
  window.printElement = function (selector, clientName, clientAddress, title) {
    var el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el) { alert('Nothing to print.'); return; }
    var copy = el.cloneNode(true);
    Array.prototype.forEach.call(copy.querySelectorAll('button,input,select,textarea'), function (b) { b.remove(); });
    show(header(clientName, clientAddress, title) + copy.innerHTML + footer(['Prepared by', 'Checked by', 'Approved by']));
  };

  window.closeVoucherPrint = close;
})();
