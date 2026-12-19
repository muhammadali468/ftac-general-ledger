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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const serve_static_1 = require("@nestjs/serve-static");
const throttler_1 = require("@nestjs/throttler");
const typeorm_1 = require("@nestjs/typeorm");
const path = __importStar(require("path"));
const auth_controller_1 = require("./auth/auth.controller");
const auth_guard_1 = require("./auth/auth.guard");
const auth_service_1 = require("./auth/auth.service");
const backup_controller_1 = require("./backup/backup.controller");
const backup_service_1 = require("./backup/backup.service");
const books_controller_1 = require("./books/books.controller");
const books_service_1 = require("./books/books.service");
const reports_service_1 = require("./books/reports.service");
const vouchers_service_1 = require("./books/vouchers.service");
const config_1 = require("./config");
const entities_1 = require("./entities");
const health_controller_1 = require("./health.controller");
const users_controller_1 = require("./users/users.controller");
const users_service_1 = require("./users/users.service");
const database = config_1.DATABASE_URL
    ? {
        type: 'postgres',
        url: config_1.DATABASE_URL,
        ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
    }
    : {
        type: 'sqljs',
        location: config_1.SQLITE_FILE,
        autoSave: true,
        autoSaveCallback: config_1.saveSqlite,
    };
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forRoot({ ...database, entities: entities_1.ENTITIES, synchronize: true }),
            typeorm_1.TypeOrmModule.forFeature([entities_1.User]),
            jwt_1.JwtModule.register({ global: true, secret: (0, config_1.jwtSecret)(), signOptions: { expiresIn: `${config_1.TOKEN_HOURS}h` } }),
            throttler_1.ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
            serve_static_1.ServeStaticModule.forRoot({ rootPath: path.join(config_1.ROOT, 'public'), exclude: ['/api/{*path}'] }),
        ],
        controllers: [auth_controller_1.AuthController, users_controller_1.UsersController, books_controller_1.BooksController, backup_controller_1.BackupController, health_controller_1.HealthController],
        providers: [
            auth_service_1.AuthService, users_service_1.UsersService, books_service_1.BooksService, vouchers_service_1.VouchersService, reports_service_1.ReportsService, backup_service_1.BackupService,
            { provide: core_1.APP_GUARD, useClass: auth_guard_1.AuthGuard },
        ],
    })
], AppModule);
