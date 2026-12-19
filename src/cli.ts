/**
  * Stop the server first. Set a new password for a login from the command line (for example if the admin forgets theirs):
 *   npm run set-password -- <username> <new password>
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { hashPassword } from './auth/auth.service';
import { DATABASE_URL, saveSqlite, SQLITE_FILE } from './config';
import { ENTITIES, User } from './entities';

async function main() {
  const [cmd, username, password] = process.argv.slice(2);
  if (cmd !== 'set-password' || !username || !password) {
    console.log('Stop the server first, then use: npm run set-password -- <username> <new password>');
    process.exit(1);
  }
  if (password.length < 8) { console.log('The password needs at least 8 characters.'); process.exit(1); }
  const ds = new DataSource(DATABASE_URL
    ? { type: 'postgres', url: DATABASE_URL, ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false }, entities: ENTITIES }
    : { type: 'sqljs', location: SQLITE_FILE, autoSave: true, autoSaveCallback: saveSqlite, entities: ENTITIES });
  await ds.initialize();
  const repo = ds.getRepository(User);
  const u = await repo.findOneBy({ username: username.toLowerCase() });
  if (!u) { console.log(`No login called "${username}".`); process.exit(1); }
  u.passwordHash = await hashPassword(password);
  u.active = true;
  u.mustChangePassword = false;
  u.tokenVersion += 1;
  await repo.save(u);
  await ds.destroy();
  console.log(`Password changed for "${u.username}". You can start the server again now.`);
}
main();
