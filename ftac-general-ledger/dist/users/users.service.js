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
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const auth_service_1 = require("../auth/auth.service");
const entities_1 = require("../entities");
const USERNAME = /^[a-z0-9._-]{3,60}$/;
let UsersService = class UsersService {
    ds;
    log = new common_1.Logger('Users');
    constructor(ds) {
        this.ds = ds;
    }
    async onApplicationBootstrap() {
        const repo = this.ds.getRepository(entities_1.User);
        if (await repo.countBy({ role: 'admin' }))
            return;
        const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD || '';
        if (!username || !password) {
            this.log.warn('No admin login exists yet. Put ADMIN_USERNAME and ADMIN_PASSWORD in the .env file and restart.');
            return;
        }
        if (!USERNAME.test(username) || password.length < 8) {
            this.log.error('ADMIN_USERNAME must be 3+ letters/numbers and ADMIN_PASSWORD at least 8 characters. Admin not created.');
            return;
        }
        const existing = await repo.findOneBy({ username });
        if (existing) {
            existing.role = 'admin';
            existing.active = true;
            await repo.save(existing);
        }
        else {
            await repo.save(repo.create({ username, name: process.env.ADMIN_NAME || 'Administrator', role: 'admin', passwordHash: await (0, auth_service_1.hashPassword)(password), active: true }));
        }
        console.log(`Admin login "${username}" is ready. You can now remove ADMIN_PASSWORD from .env.`);
    }
    async list() {
        const users = await this.ds.getRepository(entities_1.User).find({ order: { role: 'ASC', name: 'ASC' } });
        const access = await this.ds.getRepository(entities_1.BookAccess).find();
        return users.map((u) => ({ ...(0, auth_service_1.publicUser)(u), bookIds: access.filter((a) => a.userId === u.id).map((a) => a.bookId) }));
    }
    async setBooks(userId, bookIds) {
        await this.ds.transaction(async (m) => {
            const ids = [...new Set(bookIds.map(String))];
            if (ids.length) {
                const found = await m.getRepository(entities_1.Book).countBy({ id: (0, typeorm_2.In)(ids) });
                if (found !== ids.length)
                    throw new common_1.BadRequestException('One of the ticked clients no longer exists. Reload and try again.');
            }
            await m.getRepository(entities_1.BookAccess).delete({ userId });
            if (ids.length)
                await m.getRepository(entities_1.BookAccess).insert(ids.map((bookId) => ({ userId, bookId })));
        });
    }
    async create(b) {
        const repo = this.ds.getRepository(entities_1.User);
        const username = String(b.username || '').trim().toLowerCase();
        if (!USERNAME.test(username))
            throw new common_1.BadRequestException('Usernames use 3 to 60 small letters, numbers, dots, dashes or underscores, with no spaces.');
        if (!b.role || !entities_1.ROLES.includes(b.role))
            throw new common_1.BadRequestException('Pick a role.');
        const name = String(b.name || '').trim();
        if (!name)
            throw new common_1.BadRequestException('Enter the person\'s name.');
        (0, auth_service_1.checkPasswordRules)(b.password || '');
        if (await repo.findOneBy({ username }))
            throw new common_1.ConflictException('That username is already taken.');
        const u = await repo.save(repo.create({ username, name, role: b.role, passwordHash: await (0, auth_service_1.hashPassword)(b.password), active: true, mustChangePassword: true }));
        if (b.role !== 'admin')
            await this.setBooks(u.id, b.bookIds || []);
        return { ...(0, auth_service_1.publicUser)(u), bookIds: b.role !== 'admin' ? b.bookIds || [] : [] };
    }
    async update(me, id, b) {
        const repo = this.ds.getRepository(entities_1.User);
        const u = await repo.findOneBy({ id });
        if (!u)
            throw new common_1.NotFoundException('That user no longer exists.');
        const wasAdmin = u.role === 'admin' && u.active;
        if (b.name !== undefined) {
            const n = String(b.name).trim();
            if (!n)
                throw new common_1.BadRequestException('Enter the person\'s name.');
            u.name = n;
        }
        if (b.role !== undefined) {
            if (!entities_1.ROLES.includes(b.role))
                throw new common_1.BadRequestException('Pick a role.');
            u.role = b.role;
        }
        if (b.active !== undefined)
            u.active = !!b.active;
        if (u.id === me.id && (u.role !== 'admin' || !u.active))
            throw new common_1.BadRequestException('You can\'t remove your own admin access.');
        if (wasAdmin && (u.role !== 'admin' || !u.active) && (await repo.countBy({ role: 'admin', active: true })) <= 1) {
            throw new common_1.BadRequestException('Keep at least one active admin.');
        }
        let bump = b.active === false || b.role !== undefined;
        if (b.password) {
            (0, auth_service_1.checkPasswordRules)(b.password);
            u.passwordHash = await (0, auth_service_1.hashPassword)(b.password);
            u.mustChangePassword = u.id !== me.id;
            bump = true;
        }
        if (bump && u.id !== me.id)
            u.tokenVersion += 1;
        await repo.save(u);
        if (b.bookIds !== undefined || u.role === 'admin')
            await this.setBooks(u.id, u.role === 'admin' ? [] : b.bookIds || []);
        return (await this.list()).find((x) => x.id === u.id);
    }
    async remove(me, id) {
        if (id === me.id)
            throw new common_1.BadRequestException('You can\'t delete your own login.');
        const repo = this.ds.getRepository(entities_1.User);
        const u = await repo.findOneBy({ id });
        if (!u)
            throw new common_1.NotFoundException('That user no longer exists.');
        if (u.role === 'admin' && u.active && (await repo.countBy({ role: 'admin', active: true })) <= 1)
            throw new common_1.BadRequestException('Keep at least one active admin.');
        await this.ds.transaction(async (m) => {
            await m.getRepository(entities_1.BookAccess).delete({ userId: id });
            await m.getRepository(entities_1.User).delete({ id });
        });
        return { ok: true };
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectDataSource)()),
    __metadata("design:paramtypes", [typeorm_2.DataSource])
], UsersService);
