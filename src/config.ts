import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

/** Folder that holds package.json, .env, public/ and data/ */
export const ROOT = path.resolve(__dirname, '..');

const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  // Built into Node 22+. Values already set in the real environment win.
  process.loadEnvFile(envFile);
}

export const PORT = Number(process.env.PORT) || 3000;
export const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || 'data');
export const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
export const SQLITE_FILE = path.join(DATA_DIR, 'ledger.sqlite');
export const TOKEN_HOURS = Number(process.env.TOKEN_HOURS) || 12;

if (!DATABASE_URL) fs.mkdirSync(DATA_DIR, { recursive: true });

/** JWT signing secret: from JWT_SECRET, or a random one kept in data/.jwt-secret so logins survive restarts. */
export function jwtSecret(): string {
  const env = (process.env.JWT_SECRET || '').trim();
  if (env) {
    if (env.length < 32) throw new Error('JWT_SECRET must be at least 32 characters long.');
    return env;
  }
  if (DATABASE_URL) {
    throw new Error('Set JWT_SECRET (a long random text) when using DATABASE_URL, so every server instance shares it.');
  }
  const file = path.join(DATA_DIR, '.jwt-secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const s = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, s, { mode: 0o600 });
  return s;
}

/** Writes the in-memory SQLite database to disk safely (temp file, then rename). */
export function saveSqlite(data: Uint8Array) {
  const tmp = SQLITE_FILE + '.tmp';
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, SQLITE_FILE);
}

/** Keeps a dated copy of the database file each day the server starts (last 14 kept). */
export function dailyCopy() {
  if (DATABASE_URL || !fs.existsSync(SQLITE_FILE)) return;
  const dir = path.join(DATA_DIR, 'daily-copies');
  fs.mkdirSync(dir, { recursive: true });
  const day = new Date().toISOString().slice(0, 10);
  const target = path.join(dir, `ledger-${day}.sqlite`);
  if (!fs.existsSync(target)) fs.copyFileSync(SQLITE_FILE, target);
  const old = fs.readdirSync(dir).filter((f) => /^ledger-\d{4}-\d{2}-\d{2}\.sqlite$/.test(f)).sort();
  while (old.length > 14) fs.unlinkSync(path.join(dir, old.shift()!));
}

/**
 * SSL for PostgreSQL. DATABASE_SSL=true/false forces it. Otherwise: a database on the same
 * private network (a host name with no dots, like Render's internal address) or this computer
 * gets no SSL; anything else uses SSL.
 */
export function databaseSsl(): false | { rejectUnauthorized: boolean } {
  const f = (process.env.DATABASE_SSL || '').trim().toLowerCase();
  if (f === 'false') return false;
  if (f === 'true') return { rejectUnauthorized: false };
  let host = '';
  try { host = new URL(DATABASE_URL).hostname; } catch { /* bad address: pg will say so */ }
  if (!host || host === 'localhost' || host === '127.0.0.1' || !host.includes('.')) return false;
  return { rejectUnauthorized: false };
}
