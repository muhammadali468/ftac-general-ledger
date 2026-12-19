import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { checkPasswordRules, hashPassword, publicUser } from '../auth/auth.service';
import { Book, BookAccess, Role, ROLES, User } from '../entities';

export interface UserInput {
  username?: string; name?: string; role?: Role; password?: string; active?: boolean; bookIds?: string[];
}
const USERNAME = /^[a-z0-9._-]{3,60}$/;

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly log = new Logger('Users');
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** First start: make the admin login from ADMIN_USERNAME / ADMIN_PASSWORD. Never a built-in password. */
  async onApplicationBootstrap() {
    const repo = this.ds.getRepository(User);
    if (await repo.countBy({ role: 'admin' })) return;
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
      existing.role = 'admin'; existing.active = true;
      await repo.save(existing);
    } else {
      await repo.save(repo.create({ username, name: process.env.ADMIN_NAME || 'Administrator', role: 'admin', passwordHash: await hashPassword(password), active: true }));
    }
    console.log(`Admin login "${username}" is ready. You can now remove ADMIN_PASSWORD from .env.`);
  }

  async list() {
    const users = await this.ds.getRepository(User).find({ order: { role: 'ASC', name: 'ASC' } });
    const access = await this.ds.getRepository(BookAccess).find();
    return users.map((u) => ({ ...publicUser(u), bookIds: access.filter((a) => a.userId === u.id).map((a) => a.bookId) }));
  }

  private async setBooks(userId: number, bookIds: string[]) {
    await this.ds.transaction(async (m) => {
      const ids = [...new Set(bookIds.map(String))];
      if (ids.length) {
        const found = await m.getRepository(Book).countBy({ id: In(ids) });
        if (found !== ids.length) throw new BadRequestException('One of the ticked clients no longer exists. Reload and try again.');
      }
      await m.getRepository(BookAccess).delete({ userId });
      if (ids.length) await m.getRepository(BookAccess).insert(ids.map((bookId) => ({ userId, bookId })));
    });
  }

  async create(b: UserInput) {
    const repo = this.ds.getRepository(User);
    const username = String(b.username || '').trim().toLowerCase();
    if (!USERNAME.test(username)) throw new BadRequestException('Usernames use 3 to 60 small letters, numbers, dots, dashes or underscores, with no spaces.');
    if (!b.role || !ROLES.includes(b.role)) throw new BadRequestException('Pick a role.');
    const name = String(b.name || '').trim();
    if (!name) throw new BadRequestException('Enter the person\'s name.');
    checkPasswordRules(b.password || '');
    if (await repo.findOneBy({ username })) throw new ConflictException('That username is already taken.');
    const u = await repo.save(repo.create({ username, name, role: b.role, passwordHash: await hashPassword(b.password!), active: true, mustChangePassword: true }));
    if (b.role !== 'admin') await this.setBooks(u.id, b.bookIds || []);
    return { ...publicUser(u), bookIds: b.role !== 'admin' ? b.bookIds || [] : [] };
  }

  async update(me: User, id: number, b: UserInput) {
    const repo = this.ds.getRepository(User);
    const u = await repo.findOneBy({ id });
    if (!u) throw new NotFoundException('That user no longer exists.');
    const wasAdmin = u.role === 'admin' && u.active;
    if (b.name !== undefined) { const n = String(b.name).trim(); if (!n) throw new BadRequestException('Enter the person\'s name.'); u.name = n; }
    if (b.role !== undefined) { if (!ROLES.includes(b.role)) throw new BadRequestException('Pick a role.'); u.role = b.role; }
    if (b.active !== undefined) u.active = !!b.active;
    if (u.id === me.id && (u.role !== 'admin' || !u.active)) throw new BadRequestException('You can\'t remove your own admin access.');
    if (wasAdmin && (u.role !== 'admin' || !u.active) && (await repo.countBy({ role: 'admin', active: true })) <= 1) {
      throw new BadRequestException('Keep at least one active admin.');
    }
    let bump = b.active === false || b.role !== undefined;
    if (b.password) {
      checkPasswordRules(b.password);
      u.passwordHash = await hashPassword(b.password);
      u.mustChangePassword = u.id !== me.id;
      bump = true;
    }
    if (bump && u.id !== me.id) u.tokenVersion += 1;
    await repo.save(u);
    if (b.bookIds !== undefined || u.role === 'admin') await this.setBooks(u.id, u.role === 'admin' ? [] : b.bookIds || []);
    return (await this.list()).find((x) => x.id === u.id);
  }

  async remove(me: User, id: number) {
    if (id === me.id) throw new BadRequestException('You can\'t delete your own login.');
    const repo = this.ds.getRepository(User);
    const u = await repo.findOneBy({ id });
    if (!u) throw new NotFoundException('That user no longer exists.');
    if (u.role === 'admin' && u.active && (await repo.countBy({ role: 'admin', active: true })) <= 1) throw new BadRequestException('Keep at least one active admin.');
    await this.ds.transaction(async (m) => {
      await m.getRepository(BookAccess).delete({ userId: id });
      await m.getRepository(User).delete({ id });
    });
    return { ok: true };
  }
}
