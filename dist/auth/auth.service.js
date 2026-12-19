"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = exports.publicUser = exports.hashPassword = void 0;
exports.checkPasswordRules = checkPasswordRules;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const typeorm_1 = require("@nestjs/typeorm");
const bcrypt = __importStar(require("bcryptjs"));
const typeorm_2 = require("typeorm");
const entities_1 = require("../entities");
const hashPassword = (p) => bcrypt.hash(p, 10);
exports.hashPassword = hashPassword;
function checkPasswordRules(p) {
    if (typeof p !== 'string' || p.length < 8)
        throw new common_1.BadRequestException('A password needs at least 8 characters.');
    if (p.length > 72)
        throw new common_1.BadRequestException('A password can have at most 72 characters.');
}
const publicUser = (u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, active: u.active, mustChangePassword: u.mustChangePassword });
exports.publicUser = publicUser;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);
let AuthService = class AuthService {
    jwt;
    users;
    constructor(jwt, users) {
        this.jwt = jwt;
        this.users = users;
    }
    async login(username, password) {
        const u = await this.users.findOneBy({ username: String(username || '').trim().toLowerCase() });
        const ok = await bcrypt.compare(String(password || ''), u ? u.passwordHash : DUMMY_HASH);
        if (!u || !ok || !u.active)
            throw new common_1.UnauthorizedException('Wrong username or password.');
        return { token: await this.jwt.signAsync({ sub: u.id, tv: u.tokenVersion }), user: (0, exports.publicUser)(u) };
    }
    async changePassword(user, current, next) {
        if (!(await bcrypt.compare(String(current || ''), user.passwordHash)))
            throw new common_1.BadRequestException('Your current password is not right.');
        checkPasswordRules(next);
        if (next === current)
            throw new common_1.BadRequestException('Choose a password different from the current one.');
        user.passwordHash = await (0, exports.hashPassword)(next);
        user.mustChangePassword = false;
        user.tokenVersion += 1;
        await this.users.save(user);
        return { token: await this.jwt.signAsync({ sub: user.id, tv: user.tokenVersion }), user: (0, exports.publicUser)(user) };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.User)),
    __metadata("design:paramtypes", [jwt_1.JwtService, typeorm_2.Repository])
], AuthService);
