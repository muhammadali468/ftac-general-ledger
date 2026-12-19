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
exports.AuthGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const auth_decorators_1 = require("./auth.decorators");
let AuthGuard = class AuthGuard {
    reflector;
    jwt;
    users;
    constructor(reflector, jwt, users) {
        this.reflector = reflector;
        this.jwt = jwt;
        this.users = users;
    }
    async canActivate(ctx) {
        const targets = [ctx.getHandler(), ctx.getClass()];
        if (this.reflector.getAllAndOverride(auth_decorators_1.IS_PUBLIC, targets))
            return true;
        const req = ctx.switchToHttp().getRequest();
        const header = req.headers['authorization'] || '';
        const token = header.startsWith('Bearer ') ? header.slice(7) : '';
        if (!token)
            throw new common_1.UnauthorizedException('Please sign in.');
        let payload;
        try {
            payload = await this.jwt.verifyAsync(token);
        }
        catch {
            throw new common_1.UnauthorizedException('Your sign-in has expired. Please sign in again.');
        }
        const user = await this.users.findOneBy({ id: payload.sub });
        if (!user || !user.active || user.tokenVersion !== payload.tv) {
            throw new common_1.UnauthorizedException('Your sign-in is no longer valid. Please sign in again.');
        }
        req.user = user;
        const path = req.route?.path || '';
        if (user.mustChangePassword && !/\/auth\/(me|change-password)$/.test(path)) {
            throw new common_1.ForbiddenException('Please set a new password first.');
        }
        const roles = this.reflector.getAllAndOverride(auth_decorators_1.ROLES_KEY, targets);
        if (roles && !roles.includes(user.role))
            throw new common_1.ForbiddenException('Your login is not allowed to do this.');
        return true;
    }
};
exports.AuthGuard = AuthGuard;
exports.AuthGuard = AuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.User)),
    __metadata("design:paramtypes", [core_1.Reflector,
        jwt_1.JwtService,
        typeorm_2.Repository])
], AuthGuard);
