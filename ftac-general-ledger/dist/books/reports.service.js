"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDate = exports.ReportsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const common_2 = require("./common");
Object.defineProperty(exports, "isDate", { enumerable: true, get: function () { return common_2.isDate; } });
const vouchers_service_1 = require("./vouchers.service");
let ReportsService = class ReportsService {
    ds;
    vouchers;
    constructor(ds, vouchers) {
        this.ds = ds;
        this.vouchers = vouchers;
    }
    async accounts(bookId) {
        return (await this.ds.getRepository(entities_1.Account).find({ where: { bookId } })).sort(common_2.byCode);
    }
    async balances(bookId, from, to) {
        const qb = this.ds.getRepository(entities_1.VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
            .select('l.accountCode', 'code').addSelect('SUM(l.debit)', 'd').addSelect('SUM(l.credit)', 'c')
            .where('v.bookId = :b', { b: bookId });
        if (from)
            qb.andWhere('v.date >= :from', { from });
        if (to)
            qb.andWhere('v.date <= :to', { to });
        const rows = await qb.groupBy('l.accountCode').getRawMany();
        return new Map(rows.map((r) => [r.code, Number(r.d || 0) - Number(r.c || 0)]));
    }
    locTest(book, loc) {
        const l = String(loc || '');
        if (!l)
            return () => true;
        if (l === '__none')
            return (a) => !a.location;
        if (!book.locations.includes(l))
            throw new common_1.BadRequestException('That location is not in this client\'s list.');
        return (a) => a.location === l;
    }
    async dashboard(book, from, to) {
        (0, common_2.needDate)(from, 'start');
        (0, common_2.needDate)(to, 'end');
        const [b, bp, accs] = await Promise.all([this.balances(book.id, undefined, to), this.balances(book.id, from, to), this.accounts(book.id)]);
        let cash = 0, ar = 0, ap = 0, inc = 0, exp = 0;
        for (const a of accs) {
            const v = b.get(a.code) || 0, p = bp.get(a.code) || 0;
            if (a.code === '1001' || a.code === '1002')
                cash += v;
            if (a.code === '1101')
                ar += v;
            if (a.code === '2001')
                ap -= v;
            if (a.type === 'Income')
                inc -= p;
            if (a.type === 'Expense')
                exp += p;
        }
        const all = await this.balances(book.id);
        const difference = [...all.values()].reduce((s, x) => s + x, 0);
        const recent = await this.ds.getRepository(entities_1.Voucher).find({ where: { bookId: book.id }, order: { date: 'DESC', no: 'DESC' }, take: 8 });
        await this.vouchers.attachLines(recent);
        return {
            from, to, netProfit: (0, common_2.rupees)(inc - exp), income: (0, common_2.rupees)(inc), expenses: (0, common_2.rupees)(exp), cash: (0, common_2.rupees)(cash),
            receivables: (0, common_2.rupees)(ar), payables: (0, common_2.rupees)(ap), difference: (0, common_2.rupees)(difference), recent: recent.map(vouchers_service_1.voucherOut),
        };
    }
    async summary(book) {
        const b = await this.balances(book.id);
        const used = await this.ds.getRepository(entities_1.VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
            .select('DISTINCT l.accountCode', 'code').where('v.bookId = :b', { b: book.id }).getRawMany();
        return { balances: Object.fromEntries([...b].map(([k, v]) => [k, (0, common_2.rupees)(v)])), used: used.map((u) => u.code) };
    }
    async ledger(book, code, from, to) {
        (0, common_2.needDate)(from, 'start');
        (0, common_2.needDate)(to, 'end');
        const accs = await this.accounts(book.id);
        const acc = accs.find((a) => a.code === code);
        if (!acc)
            throw new common_1.NotFoundException('That account is not in this client\'s chart of accounts.');
        const name = (c) => accs.find((a) => a.code === c)?.name || `(deleted ${c})`;
        const opening = (await this.balances(book.id, undefined, (0, common_2.prevDay)(from))).get(code) || 0;
        const hits = await this.ds.getRepository(entities_1.VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
            .select('DISTINCT l.voucherId', 'voucherId')
            .where('v.bookId = :b AND l.accountCode = :code AND v.date >= :from AND v.date <= :to', { b: book.id, code, from, to }).getRawMany();
        const vs = [];
        const ids = hits.map((h) => h.voucherId);
        for (let i = 0; i < ids.length; i += 500) {
            vs.push(...(await this.ds.getRepository(entities_1.Voucher).createQueryBuilder('v').where('v.id IN (:...ids)', { ids: ids.slice(i, i + 500) }).getMany()));
        }
        await this.vouchers.attachLines(vs);
        vs.sort((a, b) => a.date.localeCompare(b.date) || a.no - b.no || a.type.localeCompare(b.type));
        let bal = opening, td = 0, tc = 0;
        const rows = [];
        for (const v of vs) {
            const other = [...new Set(v.lines.filter((x) => x.accountCode !== code).map((x) => name(x.accountCode)))].join(', ');
            for (const l of v.lines) {
                if (l.accountCode !== code)
                    continue;
                bal += l.debit - l.credit;
                td += l.debit;
                tc += l.credit;
                rows.push({ date: v.date, type: v.type, no: v.no, particulars: l.memo || v.narration, other, dr: (0, common_2.rupees)(l.debit), cr: (0, common_2.rupees)(l.credit), balance: (0, common_2.rupees)(bal) });
            }
        }
        return { account: acc, from, to, opening: (0, common_2.rupees)(opening), rows, totalDr: (0, common_2.rupees)(td), totalCr: (0, common_2.rupees)(tc), closing: (0, common_2.rupees)(bal) };
    }
    async trialBalance(book, asAt, loc) {
        (0, common_2.needDate)(asAt, 'report');
        const inLoc = this.locTest(book, loc);
        const [b, accs] = await Promise.all([this.balances(book.id, undefined, asAt), this.accounts(book.id)]);
        let td = 0, tc = 0;
        const groups = [];
        const add = (rows, a, v) => { if (v > 0)
            td += v;
        else
            tc -= v; rows.push({ ...a, debit: v > 0 ? (0, common_2.rupees)(v) : 0, credit: v < 0 ? (0, common_2.rupees)(-v) : 0 }); };
        for (const t of entities_1.ACCOUNT_TYPES) {
            const rows = [];
            accs.filter((a) => a.type === t && inLoc(a) && (b.get(a.code) || 0) !== 0).forEach((a) => add(rows, a, b.get(a.code)));
            if (rows.length)
                groups.push({ type: t, rows });
        }
        if (!loc) {
            const rows = [];
            [...b.keys()].filter((k) => !accs.some((a) => a.code === k) && b.get(k) !== 0).sort()
                .forEach((k) => add(rows, { code: k, name: `(deleted ${k})`, type: '?', location: '' }, b.get(k)));
            if (rows.length)
                groups.push({ type: 'Accounts no longer in the chart', rows });
        }
        return { asAt, location: loc || '', groups, totalDr: (0, common_2.rupees)(td), totalCr: (0, common_2.rupees)(tc), difference: (0, common_2.rupees)(td - tc) };
    }
    async profitLoss(book, from, to, loc) {
        (0, common_2.needDate)(from, 'start');
        (0, common_2.needDate)(to, 'end');
        const inLoc = this.locTest(book, loc);
        const [b, accs] = await Promise.all([this.balances(book.id, from, to), this.accounts(book.id)]);
        const pick = (t, s) => accs.filter((a) => a.type === t && inLoc(a) && (b.get(a.code) || 0) !== 0)
            .map((a) => ({ ...a, amount: (0, common_2.rupees)(s * b.get(a.code)), p: s * b.get(a.code) }));
        const income = pick('Income', -1), expenses = pick('Expense', 1);
        const ti = income.reduce((s, x) => s + x.p, 0), te = expenses.reduce((s, x) => s + x.p, 0);
        const strip = (xs) => xs.map(({ p, ...r }) => r);
        return { from, to, location: loc || '', income: strip(income), expenses: strip(expenses), totalIncome: (0, common_2.rupees)(ti), totalExpenses: (0, common_2.rupees)(te), net: (0, common_2.rupees)(ti - te) };
    }
    async balanceSheet(book, asAt, loc) {
        (0, common_2.needDate)(asAt, 'report');
        const inLoc = this.locTest(book, loc);
        const [b, accs] = await Promise.all([this.balances(book.id, undefined, asAt), this.accounts(book.id)]);
        const pick = (t, s) => accs.filter((a) => a.type === t && inLoc(a) && (b.get(a.code) || 0) !== 0).map((a) => ({ ...a, p: s * b.get(a.code) }));
        const as = pick('Asset', 1), li = pick('Liability', -1), eq = pick('Equity', -1);
        const profit = accs.filter((a) => (a.type === 'Income' || a.type === 'Expense') && inLoc(a)).reduce((s, a) => s - (b.get(a.code) || 0), 0);
        const sum = (xs) => xs.reduce((s, x) => s + x.p, 0);
        const ta = sum(as), tl = sum(li), te = sum(eq) + profit;
        const out = (xs) => xs.map(({ p, ...r }) => ({ ...r, amount: (0, common_2.rupees)(p) }));
        return {
            asAt, location: loc || '', assets: out(as), liabilities: out(li), equity: out(eq), profit: (0, common_2.rupees)(profit),
            totalAssets: (0, common_2.rupees)(ta), totalLiabilities: (0, common_2.rupees)(tl), totalEquity: (0, common_2.rupees)(te), difference: (0, common_2.rupees)(ta - tl - te),
        };
    }
    async dayBook(book) {
        const vs = await this.ds.getRepository(entities_1.Voucher).find({ where: { bookId: book.id }, order: { date: 'ASC', no: 'ASC' } });
        await this.vouchers.attachLines(vs);
        return vs.map(vouchers_service_1.voucherOut);
    }
};
exports.ReportsService = ReportsService;
exports.ReportsService = ReportsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectDataSource)()),
    __metadata("design:paramtypes", [typeorm_2.DataSource, vouchers_service_1.VouchersService])
], ReportsService);
