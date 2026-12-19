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
exports.TOKEN_HOURS = exports.SQLITE_FILE = exports.DATABASE_URL = exports.DATA_DIR = exports.PORT = exports.ROOT = void 0;
exports.jwtSecret = jwtSecret;
exports.saveSqlite = saveSqlite;
exports.dailyCopy = dailyCopy;
exports.databaseSsl = databaseSsl;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const crypto = __importStar(require("crypto"));
exports.ROOT = path.resolve(__dirname, '..');
const envFile = path.join(exports.ROOT, '.env');
if (fs.existsSync(envFile)) {
    process.loadEnvFile(envFile);
}
exports.PORT = Number(process.env.PORT) || 3000;
exports.DATA_DIR = path.resolve(exports.ROOT, process.env.DATA_DIR || 'data');
exports.DATABASE_URL = (process.env.DATABASE_URL || '').trim();
exports.SQLITE_FILE = path.join(exports.DATA_DIR, 'ledger.sqlite');
exports.TOKEN_HOURS = Number(process.env.TOKEN_HOURS) || 12;
if (!exports.DATABASE_URL)
    fs.mkdirSync(exports.DATA_DIR, { recursive: true });
function jwtSecret() {
    const env = (process.env.JWT_SECRET || '').trim();
    if (env) {
        if (env.length < 32)
            throw new Error('JWT_SECRET must be at least 32 characters long.');
        return env;
    }
    if (exports.DATABASE_URL) {
        throw new Error('Set JWT_SECRET (a long random text) when using DATABASE_URL, so every server instance shares it.');
    }
    const file = path.join(exports.DATA_DIR, '.jwt-secret');
    if (fs.existsSync(file))
        return fs.readFileSync(file, 'utf8').trim();
    const s = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, s, { mode: 0o600 });
    return s;
}
function saveSqlite(data) {
    const tmp = exports.SQLITE_FILE + '.tmp';
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, exports.SQLITE_FILE);
}
function dailyCopy() {
    if (exports.DATABASE_URL || !fs.existsSync(exports.SQLITE_FILE))
        return;
    const dir = path.join(exports.DATA_DIR, 'daily-copies');
    fs.mkdirSync(dir, { recursive: true });
    const day = new Date().toISOString().slice(0, 10);
    const target = path.join(dir, `ledger-${day}.sqlite`);
    if (!fs.existsSync(target))
        fs.copyFileSync(exports.SQLITE_FILE, target);
    const old = fs.readdirSync(dir).filter((f) => /^ledger-\d{4}-\d{2}-\d{2}\.sqlite$/.test(f)).sort();
    while (old.length > 14)
        fs.unlinkSync(path.join(dir, old.shift()));
}
function databaseSsl() {
    const f = (process.env.DATABASE_SSL || '').trim().toLowerCase();
    if (f === 'false')
        return false;
    if (f === 'true')
        return { rejectUnauthorized: false };
    let host = '';
    try {
        host = new URL(exports.DATABASE_URL).hostname;
    }
    catch { }
    if (!host || host === 'localhost' || host === '127.0.0.1' || !host.includes('.'))
        return false;
    return { rejectUnauthorized: false };
}
