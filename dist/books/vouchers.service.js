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
exports.VouchersService = void 0;
exports.voucherOut = voucherOut;
exports.cleanLines = cleanLines;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const common_2 = require("./common");
function voucherOut(v) {
    return {
        id: v.id, type: v.type, no: v.no, date: v.date, narration: v.narration,
        lines: [...(v.lines || [])].sort((a, b) => a.lineNo - b.lineNo)
            .map((l) => ({ acc: l.accountCode, memo: l.memo, dr: (0, common_2.rupees)(l.debit), cr: (0, common_2.rupees)(l.credit) })),
        byName: v.postedBy, at: v.postedAt,
    };
}
function cleanLines(lines, known) {
    if (!Array.isArray(lines))
        throw new common_1.BadRequestException('A voucher needs at least two lines.');
    const out = [];
    for (const l of lines) {
        const acc = String(l?.acc ?? '').trim();
        const dr = (0, common_2.toPaisa)(l?.dr ?? 0), cr = (0, common_2.toPaisa)(l?.cr ?? 0);
        if (!acc && !dr && !cr)
            continue;
        if (dr === null || cr === null)
            throw new common_1.BadRequestException('Amounts must be positive numbers with at most 2 decimals.');
        if (!acc)
            throw new common_1.BadRequestException('Select an account on every line.');
        if ((dr > 0) === (cr > 0))
            throw new common_1.BadRequestException('Each line needs either a debit or a credit amount, not both.');
        if (known && !known.has(acc))
            throw new common_1.BadRequestException(`Account ${acc} is not in this client's chart of accounts.`);
        out.push({ accountCode: acc.slice(0, 30), memo: String(l?.memo ?? '').trim().slice(0, 300), debit: dr, credit: cr });
    }
    if (out.length < 2)
        throw new common_1.BadRequestException('A voucher needs at least two lines.');
    if (out.length > 500)
        throw new common_1.BadRequestException('A voucher can have at most 500 lines.');
    const d = out.reduce((s, l) => s + l.debit, 0), c = out.reduce((s, l) => s + l.credit, 0);
    if (d !== c)
        throw new common_1.BadRequestException(`Debits and credits must be equal (difference ${(0, common_2.rupees)(d - c).toFixed(2)}).`);
    return out;
}
let VouchersService = class VouchersService {
    ds;
    constructor(ds) {
        this.ds = ds;
    }
    async list(book, q) {
        const qb = this.ds.getRepository(entities_1.Voucher).createQueryBuilder('v').where('v.bookId = :b', { b: book.id });
        if ((0, common_2.isDate)(q.from))
            qb.andWhere('v.date >= :from', { from: q.from });
        if ((0, common_2.isDate)(q.to))
            qb.andWhere('v.date <= :to', { to: q.to });
        const term = String(q.q || '').trim().toLowerCase();
        if (term) {
            const like = '%' + term.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
            qb.andWhere(`(LOWER(v.narration) LIKE :like ESCAPE '\\' OR LOWER(v.type || '-' || v.no) LIKE :like ESCAPE '\\')`, { like });
        }
        const total = await qb.getCount();
        const limit = Math.min(Math.max(Number(q.limit) || 300, 1), 5000);
        const page = await qb.orderBy('v.date', 'DESC').addOrderBy('v.no', 'DESC').addOrderBy('v.type', 'ASC').take(limit).getMany();
        await this.attachLines(page);
        return { total, shown: page.length, vouchers: page.map(voucherOut) };
    }
    async attachLines(vs, m = this.ds.manager) {
        const ids = vs.map((v) => v.id);
        const lines = [];
        for (let i = 0; i < ids.length; i += 500) {
            lines.push(...(await m.getRepository(entities_1.VoucherLine).find({ where: { voucherId: (0, typeorm_2.In)(ids.slice(i, i + 500)) }, order: { lineNo: 'ASC' } })));
        }
        const by = new Map();
        lines.forEach((l) => { if (!by.has(l.voucherId))
            by.set(l.voucherId, []); by.get(l.voucherId).push(l); });
        vs.forEach((v) => (v.lines = by.get(v.id) || []));
    }
    async knownCodes(m, bookId) {
        return new Set((await m.getRepository(entities_1.Account).find({ select: { code: true }, where: { bookId } })).map((a) => a.code));
    }
    async writeLines(m, voucherId, lines) {
        await (0, common_2.insertInChunks)((rows) => m.getRepository(entities_1.VoucherLine).insert(rows), lines.map((l, i) => ({ ...l, voucherId, lineNo: i + 1 })));
    }
    async create(book, user, i) {
        if (!entities_1.VOUCHER_TYPES.includes(i.type))
            throw new common_1.BadRequestException('Pick the voucher type.');
        if (!(0, common_2.isDate)(i.date))
            throw new common_1.BadRequestException('Enter a date.');
        for (let attempt = 0;; attempt++) {
            try {
                const v = await this.ds.transaction(async (m) => {
                    const lines = cleanLines(i.lines, await this.knownCodes(m, book.id));
                    const max = await m.getRepository(entities_1.Voucher).createQueryBuilder('v').select('MAX(v.no)', 'n')
                        .where('v.bookId = :b AND v.type = :t', { b: book.id, t: i.type }).getRawOne();
                    const v = m.getRepository(entities_1.Voucher).create({
                        id: (0, common_2.newId)(), bookId: book.id, type: i.type, no: Number(max?.n || 0) + 1, date: i.date,
                        narration: String(i.narration || '').trim().slice(0, 500), postedBy: user.name, postedAt: new Date().toISOString(),
                    });
                    await m.getRepository(entities_1.Voucher).insert(v);
                    await this.writeLines(m, v.id, lines);
                    return v;
                });
                return this.get(book, v.id);
            }
            catch (e) {
                const clash = /unique|duplicate/i.test(String(e?.message || '')) && !(e instanceof common_1.BadRequestException);
                if (!clash || attempt >= 4)
                    throw e;
            }
        }
    }
    async get(book, id) {
        const v = await this.ds.getRepository(entities_1.Voucher).findOneBy({ id, bookId: book.id });
        if (!v)
            throw new common_1.NotFoundException('That voucher no longer exists.');
        await this.attachLines([v]);
        return voucherOut(v);
    }
    async update(book, user, id, i) {
        if (!(0, common_2.isDate)(i.date))
            throw new common_1.BadRequestException('Enter a date.');
        await this.ds.transaction(async (m) => {
            const v = await m.getRepository(entities_1.Voucher).findOneBy({ id, bookId: book.id });
            if (!v)
                throw new common_1.NotFoundException('That voucher no longer exists.');
            if (i.type && i.type !== v.type)
                throw new common_1.ConflictException('A voucher\'s type can\'t be changed. Delete it and post a new one.');
            const lines = cleanLines(i.lines, await this.knownCodes(m, book.id));
            await m.getRepository(entities_1.Voucher).update({ id }, {
                date: i.date, narration: String(i.narration || '').trim().slice(0, 500), postedBy: user.name, postedAt: new Date().toISOString(),
            });
            await m.getRepository(entities_1.VoucherLine).delete({ voucherId: id });
            await this.writeLines(m, id, lines);
        });
        return this.get(book, id);
    }
    async remove(book, id) {
        await this.ds.transaction(async (m) => {
            const v = await m.getRepository(entities_1.Voucher).findOneBy({ id, bookId: book.id });
            if (!v)
                throw new common_1.NotFoundException('That voucher no longer exists.');
            await m.getRepository(entities_1.VoucherLine).delete({ voucherId: id });
            await m.getRepository(entities_1.Voucher).delete({ id });
        });
        return { ok: true };
    }
};
exports.VouchersService = VouchersService;
exports.VouchersService = VouchersService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectDataSource)()),
    __metadata("design:paramtypes", [typeorm_2.DataSource])
], VouchersService);
