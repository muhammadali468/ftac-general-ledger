import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Account, ACCOUNT_TYPES, Book, Voucher, VoucherLine } from '../entities';
import { byCode, isDate, needDate, prevDay, rupees } from './common';
import { VouchersService, voucherOut } from './vouchers.service';

type Acc = Pick<Account, 'code' | 'name' | 'type' | 'location'>;

/** All reports are worked out here on the server, straight from the database. */
@Injectable()
export class ReportsService {
  constructor(@InjectDataSource() private readonly ds: DataSource, private readonly vouchers: VouchersService) {}

  private async accounts(bookId: string): Promise<Acc[]> {
    return (await this.ds.getRepository(Account).find({ where: { bookId } })).sort(byCode);
  }

  /** Net balance (debit minus credit, in paisa) of every account between two dates (either may be open). */
  async balances(bookId: string, from?: string, to?: string): Promise<Map<string, number>> {
    const qb = this.ds.getRepository(VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
      .select('l.accountCode', 'code').addSelect('SUM(l.debit)', 'd').addSelect('SUM(l.credit)', 'c')
      .where('v.bookId = :b', { b: bookId });
    if (from) qb.andWhere('v.date >= :from', { from });
    if (to) qb.andWhere('v.date <= :to', { to });
    const rows: { code: string; d: string; c: string }[] = await qb.groupBy('l.accountCode').getRawMany();
    return new Map(rows.map((r) => [r.code, Number(r.d || 0) - Number(r.c || 0)]));
  }

  private locTest(book: Book, loc?: string) {
    const l = String(loc || '');
    if (!l) return () => true;
    if (l === '__none') return (a: Acc) => !a.location;
    if (!book.locations.includes(l)) throw new BadRequestException('That location is not in this client\'s list.');
    return (a: Acc) => a.location === l;
  }

  async dashboard(book: Book, from: string, to: string) {
    needDate(from, 'start'); needDate(to, 'end');
    const [b, bp, accs] = await Promise.all([this.balances(book.id, undefined, to), this.balances(book.id, from, to), this.accounts(book.id)]);
    let cash = 0, ar = 0, ap = 0, inc = 0, exp = 0;
    for (const a of accs) {
      const v = b.get(a.code) || 0, p = bp.get(a.code) || 0;
      if (a.code === '1001' || a.code === '1002') cash += v;
      if (a.code === '1101') ar += v;
      if (a.code === '2001') ap -= v;
      if (a.type === 'Income') inc -= p;
      if (a.type === 'Expense') exp += p;
    }
    const all = await this.balances(book.id);
    const difference = [...all.values()].reduce((s, x) => s + x, 0);
    const recent = await this.ds.getRepository(Voucher).find({ where: { bookId: book.id }, order: { date: 'DESC', no: 'DESC' }, take: 8 });
    await this.vouchers.attachLines(recent);
    return {
      from, to, netProfit: rupees(inc - exp), income: rupees(inc), expenses: rupees(exp), cash: rupees(cash),
      receivables: rupees(ar), payables: rupees(ap), difference: rupees(difference), recent: recent.map(voucherOut),
    };
  }

  /** Balance of every account plus which accounts are used, for the chart of accounts screen. */
  async summary(book: Book) {
    const b = await this.balances(book.id);
    const used: { code: string }[] = await this.ds.getRepository(VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
      .select('DISTINCT l.accountCode', 'code').where('v.bookId = :b', { b: book.id }).getRawMany();
    return { balances: Object.fromEntries([...b].map(([k, v]) => [k, rupees(v)])), used: used.map((u) => u.code) };
  }

  async ledger(book: Book, code: string, from: string, to: string) {
    needDate(from, 'start'); needDate(to, 'end');
    const accs = await this.accounts(book.id);
    const acc = accs.find((a) => a.code === code);
    if (!acc) throw new NotFoundException('That account is not in this client\'s chart of accounts.');
    const name = (c: string) => accs.find((a) => a.code === c)?.name || `(deleted ${c})`;
    const opening = (await this.balances(book.id, undefined, prevDay(from))).get(code) || 0;
    const hits: { voucherId: string }[] = await this.ds.getRepository(VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
      .select('DISTINCT l.voucherId', 'voucherId')
      .where('v.bookId = :b AND l.accountCode = :code AND v.date >= :from AND v.date <= :to', { b: book.id, code, from, to }).getRawMany();
    const vs: Voucher[] = [];
    const ids = hits.map((h) => h.voucherId);
    for (let i = 0; i < ids.length; i += 500) {
      vs.push(...(await this.ds.getRepository(Voucher).createQueryBuilder('v').where('v.id IN (:...ids)', { ids: ids.slice(i, i + 500) }).getMany()));
    }
    await this.vouchers.attachLines(vs);
    vs.sort((a, b) => a.date.localeCompare(b.date) || a.no - b.no || a.type.localeCompare(b.type));
    let bal = opening, td = 0, tc = 0;
    const rows: any[] = [];
    for (const v of vs) {
      const other = [...new Set(v.lines.filter((x) => x.accountCode !== code).map((x) => name(x.accountCode)))].join(', ');
      for (const l of v.lines) {
        if (l.accountCode !== code) continue;
        bal += l.debit - l.credit; td += l.debit; tc += l.credit;
        rows.push({ date: v.date, type: v.type, no: v.no, particulars: l.memo || v.narration, other, dr: rupees(l.debit), cr: rupees(l.credit), balance: rupees(bal) });
      }
    }
    return { account: acc, from, to, opening: rupees(opening), rows, totalDr: rupees(td), totalCr: rupees(tc), closing: rupees(bal) };
  }

  async trialBalance(book: Book, asAt: string, loc?: string) {
    needDate(asAt, 'report');
    const inLoc = this.locTest(book, loc);
    const [b, accs] = await Promise.all([this.balances(book.id, undefined, asAt), this.accounts(book.id)]);
    let td = 0, tc = 0;
    const groups: { type: string; rows: any[] }[] = [];
    const add = (rows: any[], a: Acc, v: number) => { if (v > 0) td += v; else tc -= v; rows.push({ ...a, debit: v > 0 ? rupees(v) : 0, credit: v < 0 ? rupees(-v) : 0 }); };
    for (const t of ACCOUNT_TYPES) {
      const rows: any[] = [];
      accs.filter((a) => a.type === t && inLoc(a) && (b.get(a.code) || 0) !== 0).forEach((a) => add(rows, a, b.get(a.code)!));
      if (rows.length) groups.push({ type: t, rows });
    }
    if (!loc) {
      const rows: any[] = [];
      [...b.keys()].filter((k) => !accs.some((a) => a.code === k) && b.get(k) !== 0).sort()
        .forEach((k) => add(rows, { code: k, name: `(deleted ${k})`, type: '?', location: '' }, b.get(k)!));
      if (rows.length) groups.push({ type: 'Accounts no longer in the chart', rows });
    }
    return { asAt, location: loc || '', groups, totalDr: rupees(td), totalCr: rupees(tc), difference: rupees(td - tc) };
  }

  async profitLoss(book: Book, from: string, to: string, loc?: string) {
    needDate(from, 'start'); needDate(to, 'end');
    const inLoc = this.locTest(book, loc);
    const [b, accs] = await Promise.all([this.balances(book.id, from, to), this.accounts(book.id)]);
    const pick = (t: string, s: number) => accs.filter((a) => a.type === t && inLoc(a) && (b.get(a.code) || 0) !== 0)
      .map((a) => ({ ...a, amount: rupees(s * b.get(a.code)!) , p: s * b.get(a.code)! }));
    const income = pick('Income', -1), expenses = pick('Expense', 1);
    const ti = income.reduce((s, x) => s + x.p, 0), te = expenses.reduce((s, x) => s + x.p, 0);
    const strip = (xs: any[]) => xs.map(({ p, ...r }) => r);
    return { from, to, location: loc || '', income: strip(income), expenses: strip(expenses), totalIncome: rupees(ti), totalExpenses: rupees(te), net: rupees(ti - te) };
  }

  async balanceSheet(book: Book, asAt: string, loc?: string) {
    needDate(asAt, 'report');
    const inLoc = this.locTest(book, loc);
    const [b, accs] = await Promise.all([this.balances(book.id, undefined, asAt), this.accounts(book.id)]);
    const pick = (t: string, s: number) => accs.filter((a) => a.type === t && inLoc(a) && (b.get(a.code) || 0) !== 0).map((a) => ({ ...a, p: s * b.get(a.code)! }));
    const as = pick('Asset', 1), li = pick('Liability', -1), eq = pick('Equity', -1);
    const profit = accs.filter((a) => (a.type === 'Income' || a.type === 'Expense') && inLoc(a)).reduce((s, a) => s - (b.get(a.code) || 0), 0);
    const sum = (xs: { p: number }[]) => xs.reduce((s, x) => s + x.p, 0);
    const ta = sum(as), tl = sum(li), te = sum(eq) + profit;
    const out = (xs: any[]) => xs.map(({ p, ...r }) => ({ ...r, amount: rupees(p) }));
    return {
      asAt, location: loc || '', assets: out(as), liabilities: out(li), equity: out(eq), profit: rupees(profit),
      totalAssets: rupees(ta), totalLiabilities: rupees(tl), totalEquity: rupees(te), difference: rupees(ta - tl - te),
    };
  }

  /** Day book rows for the CSV export (every line of every voucher, oldest first). */
  async dayBook(book: Book) {
    const vs = await this.ds.getRepository(Voucher).find({ where: { bookId: book.id }, order: { date: 'ASC', no: 'ASC' } });
    await this.vouchers.attachLines(vs);
    return vs.map(voucherOut);
  }
}
export { isDate };
