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
exports.BooksService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const common_2 = require("./common");
let BooksService = class BooksService {
    ds;
    constructor(ds) {
        this.ds = ds;
    }
    async bookFor(user, bookId, write = false) {
        if (user.role !== 'admin') {
            const has = await this.ds.getRepository(entities_1.BookAccess).existsBy({ userId: user.id, bookId: String(bookId) });
            if (!has)
                throw new common_1.NotFoundException('This client was not found, or your login has no access to it.');
            if (write && user.role !== 'accountant')
                throw new common_1.ForbiddenException('Your login can only view these books.');
        }
        const book = await this.ds.getRepository(entities_1.Book).findOneBy({ id: String(bookId) });
        if (!book)
            throw new common_1.NotFoundException('This client was not found, or your login has no access to it.');
        return book;
    }
    async visibleBookIds(user) {
        if (user.role === 'admin')
            return null;
        return (await this.ds.getRepository(entities_1.BookAccess).findBy({ userId: user.id })).map((a) => a.bookId);
    }
    async shape(books) {
        if (!books.length)
            return [];
        const ids = books.map((b) => b.id);
        const accounts = await this.ds.getRepository(entities_1.Account).findBy({ bookId: (0, typeorm_2.In)(ids) });
        const counts = await this.ds.getRepository(entities_1.Voucher).createQueryBuilder('v')
            .select('v.bookId', 'bookId').addSelect('COUNT(*)', 'n').where('v.bookId IN (:...ids)', { ids }).groupBy('v.bookId').getRawMany();
        return books.map((b) => ({
            id: b.id, name: b.name, ntn: b.ntn, address: b.address, fyStart: b.fyStart, locations: b.locations,
            accounts: accounts.filter((a) => a.bookId === b.id).sort(common_2.byCode).map(({ code, name, type, location }) => ({ code, name, type, location })),
            voucherCount: Number(counts.find((c) => c.bookId === b.id)?.n || 0),
        }));
    }
    async list(user) {
        const ids = await this.visibleBookIds(user);
        if (ids && !ids.length)
            return [];
        const books = await this.ds.getRepository(entities_1.Book).find({ where: ids ? { id: (0, typeorm_2.In)(ids) } : {}, order: { name: 'ASC' } });
        return this.shape(books);
    }
    async one(user, id) {
        return (await this.shape([await this.bookFor(user, id)]))[0];
    }
    applyBook(b, i) {
        if (i.name !== undefined) {
            const n = (0, common_2.cleanName)(i.name);
            if (!n)
                throw new common_1.BadRequestException('Enter the client name.');
            b.name = n.slice(0, 200);
        }
        if (i.ntn !== undefined)
            b.ntn = (0, common_2.cleanName)(i.ntn).slice(0, 60);
        if (i.address !== undefined)
            b.address = String(i.address).trim().slice(0, 400);
        if (i.fyStart !== undefined) {
            const m = Number(i.fyStart);
            if (!Number.isInteger(m) || m < 1 || m > 12)
                throw new common_1.BadRequestException('Pick the month the financial year starts.');
            b.fyStart = m;
        }
    }
    async create(i) {
        const b = new entities_1.Book();
        b.id = (0, common_2.newId)();
        b.ntn = '';
        b.address = '';
        b.fyStart = 7;
        b.locations = [];
        if (i.name === undefined)
            throw new common_1.BadRequestException('Enter the client name.');
        this.applyBook(b, i);
        await this.ds.transaction(async (m) => {
            await m.getRepository(entities_1.Book).save(b);
            await (0, common_2.insertInChunks)((rows) => m.getRepository(entities_1.Account).insert(rows), (0, common_2.defaultChart)().map((a) => ({ ...a, bookId: b.id })));
        });
        return (await this.shape([b]))[0];
    }
    async update(user, id, i) {
        const b = await this.bookFor(user, id, true);
        this.applyBook(b, i);
        await this.ds.getRepository(entities_1.Book).save(b);
        return this.one(user, id);
    }
    async remove(id) {
        await this.ds.transaction(async (m) => {
            const vids = (await m.getRepository(entities_1.Voucher).find({ select: { id: true }, where: { bookId: id } })).map((v) => v.id);
            for (let i = 0; i < vids.length; i += 200)
                await m.getRepository(entities_1.VoucherLine).delete({ voucherId: (0, typeorm_2.In)(vids.slice(i, i + 200)) });
            await m.getRepository(entities_1.Voucher).delete({ bookId: id });
            await m.getRepository(entities_1.Account).delete({ bookId: id });
            await m.getRepository(entities_1.BookAccess).delete({ bookId: id });
            const r = await m.getRepository(entities_1.Book).delete({ id });
            if (!r.affected)
                throw new common_1.NotFoundException('This client was not found.');
        });
        return { ok: true };
    }
    checkLocation(b, loc) {
        const l = (0, common_2.cleanName)(loc);
        if (l && !b.locations.includes(l))
            throw new common_1.BadRequestException('That location is not in this client\'s list of locations.');
        return l;
    }
    async addAccount(user, id, i) {
        const b = await this.bookFor(user, id, true);
        const code = String(i.code || '').trim();
        const name = (0, common_2.cleanName)(i.name);
        if (!/^[A-Za-z0-9][A-Za-z0-9.\-_/]{0,29}$/.test(code) || !name)
            throw new common_1.BadRequestException('Enter a code (letters or numbers, no spaces) and a name.');
        if (!entities_1.ACCOUNT_TYPES.includes(i.type))
            throw new common_1.BadRequestException('Pick the account type.');
        const location = this.checkLocation(b, i.location);
        const repo = this.ds.getRepository(entities_1.Account);
        if (await repo.existsBy({ bookId: id, code }))
            throw new common_1.ConflictException('That code already exists.');
        await repo.insert({ bookId: id, code, name: name.slice(0, 200), type: i.type, location });
        return this.one(user, id);
    }
    async updateAccount(user, id, code, i) {
        const b = await this.bookFor(user, id, true);
        const repo = this.ds.getRepository(entities_1.Account);
        const a = await repo.findOneBy({ bookId: id, code });
        if (!a)
            throw new common_1.NotFoundException('That account no longer exists.');
        if (i.name !== undefined) {
            const n = (0, common_2.cleanName)(i.name);
            if (!n)
                throw new common_1.BadRequestException('Enter the account name.');
            a.name = n.slice(0, 200);
        }
        if (i.location !== undefined)
            a.location = this.checkLocation(b, i.location);
        await repo.save(a);
        return this.one(user, id);
    }
    async removeAccount(user, id, code) {
        await this.bookFor(user, id, true);
        const used = await this.ds.getRepository(entities_1.VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
            .where('v.bookId = :id AND l.accountCode = :code', { id, code }).getCount();
        if (used)
            throw new common_1.BadRequestException('This account is used in vouchers, so it can\'t be deleted.');
        const r = await this.ds.getRepository(entities_1.Account).delete({ bookId: id, code });
        if (!r.affected)
            throw new common_1.NotFoundException('That account no longer exists.');
        return this.one(user, id);
    }
    async addLocation(user, id, name) {
        const b = await this.bookFor(user, id, true);
        const n = (0, common_2.cleanName)(name).slice(0, 120);
        if (!n)
            throw new common_1.BadRequestException('Enter the location name.');
        if (b.locations.some((l) => l.toLowerCase() === n.toLowerCase()))
            throw new common_1.ConflictException('That location already exists.');
        b.locations = [...b.locations, n].sort((x, y) => x.localeCompare(y));
        await this.ds.getRepository(entities_1.Book).save(b);
        return this.one(user, id);
    }
    async renameLocation(user, id, from, to) {
        const b = await this.bookFor(user, id, true);
        const old = (0, common_2.cleanName)(from), n = (0, common_2.cleanName)(to).slice(0, 120);
        if (!b.locations.includes(old))
            throw new common_1.NotFoundException('That location no longer exists.');
        if (!n)
            throw new common_1.BadRequestException('Enter the new name.');
        if (n === old)
            return this.one(user, id);
        if (b.locations.some((l) => l !== old && l.toLowerCase() === n.toLowerCase()))
            throw new common_1.ConflictException('That location already exists.');
        await this.ds.transaction(async (m) => {
            b.locations = b.locations.map((l) => (l === old ? n : l)).sort((x, y) => x.localeCompare(y));
            await m.getRepository(entities_1.Book).save(b);
            await m.getRepository(entities_1.Account).update({ bookId: id, location: old }, { location: n });
        });
        return this.one(user, id);
    }
    async removeLocation(user, id, name) {
        const b = await this.bookFor(user, id, true);
        const l = (0, common_2.cleanName)(name);
        if (!b.locations.includes(l))
            throw new common_1.NotFoundException('That location no longer exists.');
        await this.ds.transaction(async (m) => {
            b.locations = b.locations.filter((x) => x !== l);
            await m.getRepository(entities_1.Book).save(b);
            await m.getRepository(entities_1.Account).update({ bookId: id, location: l }, { location: '' });
        });
        return this.one(user, id);
    }
};
exports.BooksService = BooksService;
exports.BooksService = BooksService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectDataSource)()),
    __metadata("design:paramtypes", [typeorm_2.DataSource])
], BooksService);
