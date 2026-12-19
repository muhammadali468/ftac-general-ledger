import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { Account, ACCOUNT_TYPES, Book, BookAccess, User, Voucher, VoucherLine } from '../entities';
import { byCode, cleanName, defaultChart, insertInChunks, newId } from './common';

export interface BookInput { name?: string; ntn?: string; address?: string; fyStart?: number }
export interface AccountInput { code?: string; name?: string; type?: string; location?: string }

@Injectable()
export class BooksService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** The one place that decides who may open or change a client's books. */
  async bookFor(user: User, bookId: string, write = false): Promise<Book> {
    if (user.role !== 'admin') {
      const has = await this.ds.getRepository(BookAccess).existsBy({ userId: user.id, bookId: String(bookId) });
      if (!has) throw new NotFoundException('This client was not found, or your login has no access to it.');
      if (write && user.role !== 'accountant') throw new ForbiddenException('Your login can only view these books.');
    }
    const book = await this.ds.getRepository(Book).findOneBy({ id: String(bookId) });
    if (!book) throw new NotFoundException('This client was not found, or your login has no access to it.');
    return book;
  }

  async visibleBookIds(user: User): Promise<string[] | null> {
    if (user.role === 'admin') return null; // all
    return (await this.ds.getRepository(BookAccess).findBy({ userId: user.id })).map((a) => a.bookId);
  }

  private async shape(books: Book[]) {
    if (!books.length) return [];
    const ids = books.map((b) => b.id);
    const accounts = await this.ds.getRepository(Account).findBy({ bookId: In(ids) });
    const counts: { bookId: string; n: string }[] = await this.ds.getRepository(Voucher).createQueryBuilder('v')
      .select('v.bookId', 'bookId').addSelect('COUNT(*)', 'n').where('v.bookId IN (:...ids)', { ids }).groupBy('v.bookId').getRawMany();
    return books.map((b) => ({
      id: b.id, name: b.name, ntn: b.ntn, address: b.address, fyStart: b.fyStart, locations: b.locations,
      accounts: accounts.filter((a) => a.bookId === b.id).sort(byCode).map(({ code, name, type, location }) => ({ code, name, type, location })),
      voucherCount: Number(counts.find((c) => c.bookId === b.id)?.n || 0),
    }));
  }

  async list(user: User) {
    const ids = await this.visibleBookIds(user);
    if (ids && !ids.length) return [];
    const books = await this.ds.getRepository(Book).find({ where: ids ? { id: In(ids) } : {}, order: { name: 'ASC' } });
    return this.shape(books);
  }

  async one(user: User, id: string) {
    return (await this.shape([await this.bookFor(user, id)]))[0];
  }

  private applyBook(b: Book, i: BookInput) {
    if (i.name !== undefined) { const n = cleanName(i.name); if (!n) throw new BadRequestException('Enter the client name.'); b.name = n.slice(0, 200); }
    if (i.ntn !== undefined) b.ntn = cleanName(i.ntn).slice(0, 60);
    if (i.address !== undefined) b.address = String(i.address).trim().slice(0, 400);
    if (i.fyStart !== undefined) {
      const m = Number(i.fyStart);
      if (!Number.isInteger(m) || m < 1 || m > 12) throw new BadRequestException('Pick the month the financial year starts.');
      b.fyStart = m;
    }
  }

  async create(i: BookInput) {
    const b = new Book();
    b.id = newId(); b.ntn = ''; b.address = ''; b.fyStart = 7; b.locations = [];
    if (i.name === undefined) throw new BadRequestException('Enter the client name.');
    this.applyBook(b, i);
    await this.ds.transaction(async (m) => {
      await m.getRepository(Book).save(b);
      await insertInChunks((rows) => m.getRepository(Account).insert(rows), defaultChart().map((a) => ({ ...a, bookId: b.id })));
    });
    return (await this.shape([b]))[0];
  }

  async update(user: User, id: string, i: BookInput) {
    const b = await this.bookFor(user, id, true);
    this.applyBook(b, i);
    await this.ds.getRepository(Book).save(b);
    return this.one(user, id);
  }

  async remove(id: string) {
    await this.ds.transaction(async (m) => {
      const vids = (await m.getRepository(Voucher).find({ select: { id: true }, where: { bookId: id } })).map((v) => v.id);
      for (let i = 0; i < vids.length; i += 200) await m.getRepository(VoucherLine).delete({ voucherId: In(vids.slice(i, i + 200)) });
      await m.getRepository(Voucher).delete({ bookId: id });
      await m.getRepository(Account).delete({ bookId: id });
      await m.getRepository(BookAccess).delete({ bookId: id });
      const r = await m.getRepository(Book).delete({ id });
      if (!r.affected) throw new NotFoundException('This client was not found.');
    });
    return { ok: true };
  }

  /* ---------- chart of accounts ---------- */
  private checkLocation(b: Book, loc: unknown) {
    const l = cleanName(loc);
    if (l && !b.locations.includes(l)) throw new BadRequestException('That location is not in this client\'s list of locations.');
    return l;
  }

  async addAccount(user: User, id: string, i: AccountInput) {
    const b = await this.bookFor(user, id, true);
    const code = String(i.code || '').trim();
    const name = cleanName(i.name);
    if (!/^[A-Za-z0-9][A-Za-z0-9.\-_/]{0,29}$/.test(code) || !name) throw new BadRequestException('Enter a code (letters or numbers, no spaces) and a name.');
    if (!ACCOUNT_TYPES.includes(i.type as any)) throw new BadRequestException('Pick the account type.');
    const location = this.checkLocation(b, i.location);
    const repo = this.ds.getRepository(Account);
    if (await repo.existsBy({ bookId: id, code })) throw new ConflictException('That code already exists.');
    await repo.insert({ bookId: id, code, name: name.slice(0, 200), type: i.type!, location });
    return this.one(user, id);
  }

  async updateAccount(user: User, id: string, code: string, i: AccountInput) {
    const b = await this.bookFor(user, id, true);
    const repo = this.ds.getRepository(Account);
    const a = await repo.findOneBy({ bookId: id, code });
    if (!a) throw new NotFoundException('That account no longer exists.');
    if (i.name !== undefined) { const n = cleanName(i.name); if (!n) throw new BadRequestException('Enter the account name.'); a.name = n.slice(0, 200); }
    if (i.location !== undefined) a.location = this.checkLocation(b, i.location);
    await repo.save(a);
    return this.one(user, id);
  }

  async removeAccount(user: User, id: string, code: string) {
    await this.bookFor(user, id, true);
    const used = await this.ds.getRepository(VoucherLine).createQueryBuilder('l').innerJoin('l.voucher', 'v')
      .where('v.bookId = :id AND l.accountCode = :code', { id, code }).getCount();
    if (used) throw new BadRequestException('This account is used in vouchers, so it can\'t be deleted.');
    const r = await this.ds.getRepository(Account).delete({ bookId: id, code });
    if (!r.affected) throw new NotFoundException('That account no longer exists.');
    return this.one(user, id);
  }

  /* ---------- locations ---------- */
  async addLocation(user: User, id: string, name: unknown) {
    const b = await this.bookFor(user, id, true);
    const n = cleanName(name).slice(0, 120);
    if (!n) throw new BadRequestException('Enter the location name.');
    if (b.locations.some((l) => l.toLowerCase() === n.toLowerCase())) throw new ConflictException('That location already exists.');
    b.locations = [...b.locations, n].sort((x, y) => x.localeCompare(y));
    await this.ds.getRepository(Book).save(b);
    return this.one(user, id);
  }

  async renameLocation(user: User, id: string, from: unknown, to: unknown) {
    const b = await this.bookFor(user, id, true);
    const old = cleanName(from), n = cleanName(to).slice(0, 120);
    if (!b.locations.includes(old)) throw new NotFoundException('That location no longer exists.');
    if (!n) throw new BadRequestException('Enter the new name.');
    if (n === old) return this.one(user, id);
    if (b.locations.some((l) => l !== old && l.toLowerCase() === n.toLowerCase())) throw new ConflictException('That location already exists.');
    await this.ds.transaction(async (m) => {
      b.locations = b.locations.map((l) => (l === old ? n : l)).sort((x, y) => x.localeCompare(y));
      await m.getRepository(Book).save(b);
      await m.getRepository(Account).update({ bookId: id, location: old }, { location: n });
    });
    return this.one(user, id);
  }

  async removeLocation(user: User, id: string, name: unknown) {
    const b = await this.bookFor(user, id, true);
    const l = cleanName(name);
    if (!b.locations.includes(l)) throw new NotFoundException('That location no longer exists.');
    await this.ds.transaction(async (m) => {
      b.locations = b.locations.filter((x) => x !== l);
      await m.getRepository(Book).save(b);
      await m.getRepository(Account).update({ bookId: id, location: l }, { location: '' });
    });
    return this.one(user, id);
  }
}
