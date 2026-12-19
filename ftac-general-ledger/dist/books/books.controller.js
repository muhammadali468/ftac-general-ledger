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
exports.BooksController = void 0;
const common_1 = require("@nestjs/common");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const auth_decorators_1 = require("../auth/auth.decorators");
const entities_1 = require("../entities");
const books_service_1 = require("./books.service");
const reports_service_1 = require("./reports.service");
const vouchers_service_1 = require("./vouchers.service");
class BookDto {
    name;
    ntn;
    address;
    fyStart;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], BookDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], BookDto.prototype, "ntn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(400),
    __metadata("design:type", String)
], BookDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(12),
    __metadata("design:type", Number)
], BookDto.prototype, "fyStart", void 0);
class AccountDto {
    code;
    name;
    type;
    location;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], AccountDto.prototype, "code", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], AccountDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(entities_1.ACCOUNT_TYPES),
    __metadata("design:type", String)
], AccountDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], AccountDto.prototype, "location", void 0);
class LocationDto {
    name;
    from;
    to;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], LocationDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], LocationDto.prototype, "from", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], LocationDto.prototype, "to", void 0);
class LineDto {
    acc;
    memo;
    dr;
    cr;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], LineDto.prototype, "acc", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], LineDto.prototype, "memo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], LineDto.prototype, "dr", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    __metadata("design:type", Object)
], LineDto.prototype, "cr", void 0);
class VoucherDto {
    type;
    date;
    narration;
    lines;
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(entities_1.VOUCHER_TYPES),
    __metadata("design:type", String)
], VoucherDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], VoucherDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], VoucherDto.prototype, "narration", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(500),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => LineDto),
    __metadata("design:type", Array)
], VoucherDto.prototype, "lines", void 0);
let BooksController = class BooksController {
    books;
    vouchers;
    reports;
    constructor(books, vouchers, reports) {
        this.books = books;
        this.vouchers = vouchers;
        this.reports = reports;
    }
    list(u) { return this.books.list(u); }
    create(b) { return this.books.create(b); }
    one(u, id) { return this.books.one(u, id); }
    update(u, id, b) { return this.books.update(u, id, b); }
    remove(id) { return this.books.remove(id); }
    addAccount(u, id, b) { return this.books.addAccount(u, id, b); }
    updAccount(u, id, code, b) { return this.books.updateAccount(u, id, code, b); }
    delAccount(u, id, code) { return this.books.removeAccount(u, id, code); }
    addLoc(u, id, b) { return this.books.addLocation(u, id, b.name); }
    renLoc(u, id, b) { return this.books.renameLocation(u, id, b.from, b.to); }
    delLoc(u, id, b) { return this.books.removeLocation(u, id, b.name); }
    async listV(u, id, q) { return this.vouchers.list(await this.books.bookFor(u, id), q); }
    async addV(u, id, b) { return this.vouchers.create(await this.books.bookFor(u, id, true), u, b); }
    async updV(u, id, vid, b) { return this.vouchers.update(await this.books.bookFor(u, id, true), u, vid, b); }
    async delV(u, id, vid) { return this.vouchers.remove(await this.books.bookFor(u, id, true), vid); }
    async dash(u, id, f, t) { return this.reports.dashboard(await this.books.bookFor(u, id), f, t); }
    async summary(u, id) { return this.reports.summary(await this.books.bookFor(u, id)); }
    async ledger(u, id, a, f, t) { return this.reports.ledger(await this.books.bookFor(u, id), String(a || ''), f, t); }
    async tb(u, id, d, l) { return this.reports.trialBalance(await this.books.bookFor(u, id), d, l); }
    async pl(u, id, f, t, l) { return this.reports.profitLoss(await this.books.bookFor(u, id), f, t, l); }
    async bs(u, id, d, l) { return this.reports.balanceSheet(await this.books.bookFor(u, id), d, l); }
    async dayBook(u, id) { return this.reports.dayBook(await this.books.bookFor(u, id)); }
};
exports.BooksController = BooksController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "list", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin'),
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [BookDto]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "one", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Patch)(':id'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, BookDto]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "update", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin'),
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "remove", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Post)(':id/accounts'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, AccountDto]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "addAccount", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Patch)(':id/accounts/:code'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('code')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String, AccountDto]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "updAccount", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Delete)(':id/accounts/:code'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "delAccount", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Post)(':id/locations'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, LocationDto]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "addLoc", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Patch)(':id/locations'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, LocationDto]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "renLoc", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Post)(':id/locations/remove'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, LocationDto]),
    __metadata("design:returntype", void 0)
], BooksController.prototype, "delLoc", null);
__decorate([
    (0, common_1.Get)(':id/vouchers'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, Object]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "listV", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Post)(':id/vouchers'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, VoucherDto]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "addV", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Put)(':id/vouchers/:vid'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('vid')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String, VoucherDto]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "updV", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Delete)(':id/vouchers/:vid'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Param)('vid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "delV", null);
__decorate([
    (0, common_1.Get)(':id/reports/dashboard'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('from')),
    __param(3, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "dash", null);
__decorate([
    (0, common_1.Get)(':id/reports/summary'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)(':id/reports/ledger'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('account')),
    __param(3, (0, common_1.Query)('from')),
    __param(4, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String, String, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "ledger", null);
__decorate([
    (0, common_1.Get)(':id/reports/trial-balance'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('asAt')),
    __param(3, (0, common_1.Query)('location')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "tb", null);
__decorate([
    (0, common_1.Get)(':id/reports/profit-loss'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('from')),
    __param(3, (0, common_1.Query)('to')),
    __param(4, (0, common_1.Query)('location')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String, String, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "pl", null);
__decorate([
    (0, common_1.Get)(':id/reports/balance-sheet'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('asAt')),
    __param(3, (0, common_1.Query)('location')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String, String, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "bs", null);
__decorate([
    (0, common_1.Get)(':id/reports/day-book'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User, String]),
    __metadata("design:returntype", Promise)
], BooksController.prototype, "dayBook", null);
exports.BooksController = BooksController = __decorate([
    (0, common_1.Controller)('api/books'),
    __metadata("design:paramtypes", [books_service_1.BooksService, vouchers_service_1.VouchersService, reports_service_1.ReportsService])
], BooksController);
