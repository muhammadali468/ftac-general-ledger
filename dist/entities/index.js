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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ENTITIES = exports.VoucherLine = exports.Voucher = exports.BookAccess = exports.Account = exports.Book = exports.User = exports.VOUCHER_TYPES = exports.ACCOUNT_TYPES = exports.ROLES = void 0;
const typeorm_1 = require("typeorm");
exports.ROLES = ['admin', 'accountant', 'client'];
exports.ACCOUNT_TYPES = ['Asset', 'Liability', 'Equity', 'Income', 'Expense'];
exports.VOUCHER_TYPES = ['JV', 'CPV', 'CRV', 'BPV', 'BRV'];
const money = { to: (v) => v, from: (v) => (v == null ? 0 : Number(v)) };
const jsonList = {
    to: (v) => JSON.stringify(v || []),
    from: (v) => { try {
        const a = JSON.parse(v || '[]');
        return Array.isArray(a) ? a : [];
    }
    catch {
        return [];
    } },
};
let User = class User {
    id;
    username;
    name;
    passwordHash;
    role;
    active;
    mustChangePassword;
    tokenVersion;
    createdAt;
};
exports.User = User;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], User.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 60, unique: true }),
    __metadata("design:type", String)
], User.prototype, "username", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120 }),
    __metadata("design:type", String)
], User.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 100 }),
    __metadata("design:type", String)
], User.prototype, "passwordHash", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 20 }),
    __metadata("design:type", String)
], User.prototype, "role", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: true }),
    __metadata("design:type", Boolean)
], User.prototype, "active", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], User.prototype, "mustChangePassword", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int', default: 0 }),
    __metadata("design:type", Number)
], User.prototype, "tokenVersion", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], User.prototype, "createdAt", void 0);
exports.User = User = __decorate([
    (0, typeorm_1.Entity)('users')
], User);
let Book = class Book {
    id;
    name;
    ntn;
    address;
    fyStart;
    locations;
    createdAt;
    updatedAt;
};
exports.Book = Book;
__decorate([
    (0, typeorm_1.PrimaryColumn)({ type: 'varchar', length: 190 }),
    __metadata("design:type", String)
], Book.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200 }),
    __metadata("design:type", String)
], Book.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 60, default: '' }),
    __metadata("design:type", String)
], Book.prototype, "ntn", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 400, default: '' }),
    __metadata("design:type", String)
], Book.prototype, "address", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int', default: 7 }),
    __metadata("design:type", Number)
], Book.prototype, "fyStart", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', transformer: jsonList }),
    __metadata("design:type", Array)
], Book.prototype, "locations", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], Book.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)(),
    __metadata("design:type", Date)
], Book.prototype, "updatedAt", void 0);
exports.Book = Book = __decorate([
    (0, typeorm_1.Entity)('books')
], Book);
let Account = class Account {
    id;
    bookId;
    code;
    name;
    type;
    location;
};
exports.Account = Account;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], Account.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'varchar', length: 190 }),
    __metadata("design:type", String)
], Account.prototype, "bookId", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 30 }),
    __metadata("design:type", String)
], Account.prototype, "code", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 200 }),
    __metadata("design:type", String)
], Account.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 20 }),
    __metadata("design:type", String)
], Account.prototype, "type", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120, default: '' }),
    __metadata("design:type", String)
], Account.prototype, "location", void 0);
exports.Account = Account = __decorate([
    (0, typeorm_1.Entity)('accounts'),
    (0, typeorm_1.Unique)(['bookId', 'code'])
], Account);
let BookAccess = class BookAccess {
    userId;
    bookId;
};
exports.BookAccess = BookAccess;
__decorate([
    (0, typeorm_1.PrimaryColumn)({ type: 'int' }),
    __metadata("design:type", Number)
], BookAccess.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.PrimaryColumn)({ type: 'varchar', length: 190 }),
    __metadata("design:type", String)
], BookAccess.prototype, "bookId", void 0);
exports.BookAccess = BookAccess = __decorate([
    (0, typeorm_1.Entity)('book_access')
], BookAccess);
let Voucher = class Voucher {
    id;
    bookId;
    type;
    no;
    date;
    narration;
    postedBy;
    postedAt;
    lines;
};
exports.Voucher = Voucher;
__decorate([
    (0, typeorm_1.PrimaryColumn)({ type: 'varchar', length: 190 }),
    __metadata("design:type", String)
], Voucher.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 190 }),
    __metadata("design:type", String)
], Voucher.prototype, "bookId", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 5 }),
    __metadata("design:type", String)
], Voucher.prototype, "type", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], Voucher.prototype, "no", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 10 }),
    __metadata("design:type", String)
], Voucher.prototype, "date", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 500, default: '' }),
    __metadata("design:type", String)
], Voucher.prototype, "narration", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 120, default: '' }),
    __metadata("design:type", String)
], Voucher.prototype, "postedBy", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 40, default: '' }),
    __metadata("design:type", String)
], Voucher.prototype, "postedAt", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => VoucherLine, (l) => l.voucher, { cascade: true }),
    __metadata("design:type", Array)
], Voucher.prototype, "lines", void 0);
exports.Voucher = Voucher = __decorate([
    (0, typeorm_1.Entity)('vouchers'),
    (0, typeorm_1.Unique)(['bookId', 'type', 'no']),
    (0, typeorm_1.Index)(['bookId', 'date'])
], Voucher);
let VoucherLine = class VoucherLine {
    id;
    voucherId;
    voucher;
    lineNo;
    accountCode;
    memo;
    debit;
    credit;
};
exports.VoucherLine = VoucherLine;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)(),
    __metadata("design:type", Number)
], VoucherLine.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Index)(),
    (0, typeorm_1.Column)({ type: 'varchar', length: 190 }),
    __metadata("design:type", String)
], VoucherLine.prototype, "voucherId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => Voucher, (v) => v.lines, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'voucherId' }),
    __metadata("design:type", Voucher)
], VoucherLine.prototype, "voucher", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'int' }),
    __metadata("design:type", Number)
], VoucherLine.prototype, "lineNo", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 30 }),
    __metadata("design:type", String)
], VoucherLine.prototype, "accountCode", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 300, default: '' }),
    __metadata("design:type", String)
], VoucherLine.prototype, "memo", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'bigint', default: 0, transformer: money }),
    __metadata("design:type", Number)
], VoucherLine.prototype, "debit", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'bigint', default: 0, transformer: money }),
    __metadata("design:type", Number)
], VoucherLine.prototype, "credit", void 0);
exports.VoucherLine = VoucherLine = __decorate([
    (0, typeorm_1.Entity)('voucher_lines')
], VoucherLine);
exports.ENTITIES = [User, Book, Account, BookAccess, Voucher, VoucherLine];
