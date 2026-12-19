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
exports.BackupService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const books_service_1 = require("../books/books.service");
const common_2 = require("../books/common");
const vouchers_service_1 = require("../books/vouchers.service");
let BackupService = class BackupService {
    ds;
    books;
    vouchers;
    constructor(ds, books, vouchers) {
        this.ds = ds;
        this.books = books;
        this.vouchers = vouchers;
    }
    async export(user) {
        const ids = await this.books.visibleBookIds(user);
        const books = await this.ds.getRepository(entities_1.Book).find({ where: ids ? { id: (0, typeorm_2.In)(ids.length ? ids : ['\u0000']) } : {}, order: { name: 'ASC' } });
        const clients = [];
        for (const b of books) {
            const accounts = (await this.ds.getRepository(entities_1.Account).findBy({ bookId: b.id })).sort(common_2.byCode).map(({ code, name, type, location }) => ({ code, name, type, location }));
            const vs = await this.ds.getRepository(entities_1.Voucher).find({ where: { bookId: b.id }, order: { date: 'ASC', no: 'ASC' } });
            await this.vouchers.attachLines(vs);
            clients.push({ id: b.id, name: b.name, ntn: b.ntn, address: b.address, fyStart: b.fyStart, locations: b.locations, accounts, vouchers: vs.map(vouchers_service_1.voucherOut) });
        }
        return { app: 'ftac-gl', version: 3, saved: new Date().toISOString().slice(0, 10), clients };
    }
    async restore(data) {
        if (!data || !Array.isArray(data.clients))
            throw new common_1.BadRequestException('That file is not a valid ledger backup.');
        const report = { clients: 0, vouchers: 0, skipped: [], renumbered: [] };
        for (const raw of data.clients) {
            if (!raw || !(0, common_2.okId)(String(raw.id ?? '')) || !(0, common_2.cleanName)(raw.name)) {
                report.skipped.push('A client with no id or name');
                continue;
            }
            const id = String(raw.id), name = (0, common_2.cleanName)(raw.name).slice(0, 200);
            const accounts = new Map();
            for (const a of Array.isArray(raw.accounts) ? raw.accounts : []) {
                const code = String(a?.code ?? '').trim().slice(0, 30);
                if (!code || accounts.has(code))
                    continue;
                const type = entities_1.ACCOUNT_TYPES.includes(a?.type) ? a.type : 'Asset';
                accounts.set(code, { code, name: (0, common_2.cleanName)(a?.name).slice(0, 200) || code, type, location: (0, common_2.cleanName)(a?.location).slice(0, 120) });
            }
            const locations = new Set((Array.isArray(raw.locations) ? raw.locations : []).map((l) => (0, common_2.cleanName)(l).slice(0, 120)).filter(Boolean));
            accounts.forEach((a) => { if (a.location)
                locations.add(a.location); });
            const fy = Number(raw.fyStart);
            await this.ds.transaction(async (m) => {
                const old = (await m.getRepository(entities_1.Voucher).find({ select: { id: true }, where: { bookId: id } })).map((v) => v.id);
                for (let i = 0; i < old.length; i += 200)
                    await m.getRepository(entities_1.VoucherLine).delete({ voucherId: (0, typeorm_2.In)(old.slice(i, i + 200)) });
                await m.getRepository(entities_1.Voucher).delete({ bookId: id });
                await m.getRepository(entities_1.Account).delete({ bookId: id });
                await m.getRepository(entities_1.Book).save(m.getRepository(entities_1.Book).create({
                    id, name, ntn: (0, common_2.cleanName)(raw.ntn).slice(0, 60), address: String(raw.address ?? '').trim().slice(0, 400),
                    fyStart: Number.isInteger(fy) && fy >= 1 && fy <= 12 ? fy : 7, locations: [...locations].sort((a, b) => a.localeCompare(b)),
                }));
                await (0, common_2.insertInChunks)((rows) => m.getRepository(entities_1.Account).insert(rows), [...accounts.values()].map((a) => ({ ...a, bookId: id })));
                const taken = new Map(entities_1.VOUCHER_TYPES.map((t) => [t, new Set()]));
                const list = (Array.isArray(raw.vouchers) ? raw.vouchers : []).filter((v) => v && typeof v === 'object');
                list.sort((a, b) => String(a.date).localeCompare(String(b.date)) || (Number(a.no) || 0) - (Number(b.no) || 0));
                for (const v of list) {
                    const label = `${name}: ${v.type || '?'}-${v.no ?? '?'} of ${v.date || 'no date'}`;
                    if (!entities_1.VOUCHER_TYPES.includes(v.type) || !(0, common_2.isDate)(v.date)) {
                        report.skipped.push(label + ' (type or date not valid)');
                        continue;
                    }
                    let lines;
                    try {
                        lines = (0, vouchers_service_1.cleanLines)(v.lines, null);
                    }
                    catch (e) {
                        report.skipped.push(`${label} (${e.message})`);
                        continue;
                    }
                    const used = taken.get(v.type);
                    let no = Number(v.no);
                    if (!Number.isInteger(no) || no < 1 || used.has(no)) {
                        no = Math.max(0, ...used) + 1;
                        report.renumbered.push(`${label} is now ${v.type}-${no}`);
                    }
                    used.add(no);
                    let vid = (0, common_2.okId)(String(v.id ?? '')) ? String(v.id) : (0, common_2.newId)();
                    if (await m.getRepository(entities_1.Voucher).existsBy({ id: vid }))
                        vid = (0, common_2.newId)();
                    await m.getRepository(entities_1.Voucher).insert({
                        id: vid, bookId: id, type: v.type, no, date: v.date, narration: String(v.narration ?? '').trim().slice(0, 500),
                        postedBy: String(v.byName ?? '').slice(0, 120), postedAt: String(v.at ?? '').slice(0, 40),
                    });
                    await (0, common_2.insertInChunks)((rows) => m.getRepository(entities_1.VoucherLine).insert(rows), lines.map((l, i) => ({ ...l, voucherId: vid, lineNo: i + 1 })));
                    report.vouchers++;
                }
            });
            report.clients++;
        }
        return report;
    }
};
exports.BackupService = BackupService;
exports.BackupService = BackupService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectDataSource)()),
    __metadata("design:paramtypes", [typeorm_2.DataSource, books_service_1.BooksService, vouchers_service_1.VouchersService])
], BackupService);
