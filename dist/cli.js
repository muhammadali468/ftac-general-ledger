"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const typeorm_1 = require("typeorm");
const auth_service_1 = require("./auth/auth.service");
const config_1 = require("./config");
const entities_1 = require("./entities");
async function main() {
    const [cmd, username, password] = process.argv.slice(2);
    if (cmd !== 'set-password' || !username || !password) {
        console.log('Stop the server first, then use: npm run set-password -- <username> <new password>');
        process.exit(1);
    }
    if (password.length < 8) {
        console.log('The password needs at least 8 characters.');
        process.exit(1);
    }
    const ds = new typeorm_1.DataSource(config_1.DATABASE_URL
        ? { type: 'postgres', url: config_1.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false }, entities: entities_1.ENTITIES }
        : { type: 'sqljs', location: config_1.SQLITE_FILE, autoSave: true, autoSaveCallback: config_1.saveSqlite, entities: entities_1.ENTITIES });
    await ds.initialize();
    const repo = ds.getRepository(entities_1.User);
    const u = await repo.findOneBy({ username: username.toLowerCase() });
    if (!u) {
        console.log(`No login called "${username}".`);
        process.exit(1);
    }
    u.passwordHash = await (0, auth_service_1.hashPassword)(password);
    u.active = true;
    u.mustChangePassword = false;
    u.tokenVersion += 1;
    await repo.save(u);
    await ds.destroy();
    console.log(`Password changed for "${u.username}". You can start the server again now.`);
}
main();
