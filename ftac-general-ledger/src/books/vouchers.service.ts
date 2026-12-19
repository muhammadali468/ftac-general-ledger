import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { Account, Book, User, Voucher, VOUCHER_TYPES, VoucherLine } from '../entities';
import { insertInChunks, isDate, newId, rupees, toPaisa } from './common';

export interface LineInput { acc?: string; memo?: string; dr?: number | string; cr?: number | string }
export interface VoucherInput { type?: string; date?: string; narration?: string; lines?: LineInput[] }
export interface CleanLine { accountCode: string; memo: string; debit: number; credit: number }

/** Shape sent to the screen and written to backups (same keys as the old single-file ledger). */
export function voucherOut(v: Voucher) {
  return {
    id: v.id, type: v.type, no: v.no, date: v.date, narration: v.narration,
    lines: [...(v.lines || [])].sort((a, b) => a.lineNo - b.lineNo)
      .map((l) => ({ acc: l.accountCode, memo: l.memo, dr: rupees(l.debit), cr: rupees(l.credit) })),
    byName: v.postedBy, at: v.postedAt,
  };
}

/** Double-entry checks. Returns null-free clean lines in paisa or throws a plain-English error. */
export function cleanLines(lines: LineInput[] | undefined, known: Set<string> | null): CleanLine[] {
  if (!Array.isArray(lines)) throw new BadRequestException('A voucher needs at least two lines.');
  const out: CleanLine[] = [];
  for (const l of lines) {
    const acc = String(l?.acc ?? '').trim();
    const dr = toPaisa(l?.dr ?? 0), cr = toPaisa(l?.cr ?? 0);
    if (!acc && !dr && !cr) continue; // empty row
    if (dr === null || cr === null) throw new BadRequestException('Amounts must be positive numbers with at most 2 decimals.');
    if (!acc) throw new BadRequestException('Select an account on every line.');
    if ((dr > 0) === (cr > 0)) throw new BadRequestException('Each line needs either a debit or a credit amount, not both.');
    if (known && !known.has(acc)) throw new BadRequestException(`Account ${acc} is not in this client's chart of accounts.`);
    out.push({ accountCode: acc.slice(0, 30), memo: String(l?.memo ?? '').trim().slice(0, 300), debit: dr, credit: cr });
  }
  if (out.length < 2) throw new BadRequestException('A voucher needs at least two lines.');
  if (out.length > 500) throw new BadRequestException('A voucher can have at most 500 lines.');
  const d = out.reduce((s, l) => s + l.debit, 0), c = out.reduce((s, l) => s + l.credit, 0);
  if (d !== c) throw new BadRequestException(`Debits and credits must be equal (difference ${rupees(d - c).toFixed(2)}).`);
  return out;
}

@Injectable()
export class VouchersService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async list(book: Book, q: { from?: string; to?: string; q?: string; limit?: string }) {
    const qb = this.ds.getRepository(Voucher).createQueryBuilder('v').where('v.bookId = :b', { b: book.id });
    if (isDate(q.from)) qb.andWhere('v.date >= :from', { from: q.from });
    if (isDate(q.to)) qb.andWhere('v.date <= :to', { to: q.to });
    const term = String(q.q || '').trim().toLowerCase();
    if (term) {
      const like = '%' + term.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
      qb.andWhere(`(LOWER(v.narration) LIKE :like ESCAPE '\\' OR LOWER(v.type || '-' || v.no) LIKE :like ESCAPE '\\')`, { like });
    }
    const total = await qb.getCount();
    const limit = Math.min(Math.max(Number(q.limit) || 300, 1), 5000);
    const page = await qb.orderBy('v.date', 'DESC').addOrderBy('v.no', 'DESC').addOrderBy('v.type', 'ASC').take(limit).getMany();
    await this.attachLines(page);
    return { total, shown: page.length, vouchers: page.map(voucherOut) };
  }

  async attachLines(vs: Voucher[], m: EntityManager = this.ds.manager) {
    const ids = vs.map((v) => v.id);
    const lines: VoucherLine[] = [];
    for (let i = 0; i < ids.length; i += 500) {
      lines.push(...(await m.getRepository(VoucherLine).find({ where: { voucherId: In(ids.slice(i, i + 500)) }, order: { lineNo: 'ASC' } })));
    }
    const by = new Map<string, VoucherLine[]>();
    lines.forEach((l) => { if (!by.has(l.voucherId)) by.set(l.voucherId, []); by.get(l.voucherId)!.push(l); });
    vs.forEach((v) => (v.lines = by.get(v.id) || []));
  }

  private async knownCodes(m: EntityManager, bookId: string) {
    return new Set((await m.getRepository(Account).find({ select: { code: true }, where: { bookId } })).map((a) => a.code));
  }

  private async writeLines(m: EntityManager, voucherId: string, lines: CleanLine[]) {
    await insertInChunks((rows) => m.getRepository(VoucherLine).insert(rows), lines.map((l, i) => ({ ...l, voucherId, lineNo: i + 1 })));
  }

  async create(book: Book, user: User, i: VoucherInput) {
    if (!VOUCHER_TYPES.includes(i.type as any)) throw new BadRequestException('Pick the voucher type.');
    if (!isDate(i.date)) throw new BadRequestException('Enter a date.');
    for (let attempt = 0; ; attempt++) {
      try {
        const v = await this.ds.transaction(async (m) => {
          const lines = cleanLines(i.lines, await this.knownCodes(m, book.id));
          const max = await m.getRepository(Voucher).createQueryBuilder('v').select('MAX(v.no)', 'n')
            .where('v.bookId = :b AND v.type = :t', { b: book.id, t: i.type }).getRawOne();
          const v = m.getRepository(Voucher).create({
            id: newId(), bookId: book.id, type: i.type, no: Number(max?.n || 0) + 1, date: i.date,
            narration: String(i.narration || '').trim().slice(0, 500), postedBy: user.name, postedAt: new Date().toISOString(),
          });
          await m.getRepository(Voucher).insert(v);
          await this.writeLines(m, v.id, lines);
          return v;
        });
        return this.get(book, v.id);
      } catch (e) {
        // Two people posting the same type at the same moment: take the next number and try again.
        const clash = /unique|duplicate/i.test(String(e?.message || '')) && !(e instanceof BadRequestException);
        if (!clash || attempt >= 4) throw e;
      }
    }
  }

  async get(book: Book, id: string) {
    const v = await this.ds.getRepository(Voucher).findOneBy({ id, bookId: book.id });
    if (!v) throw new NotFoundException('That voucher no longer exists.');
    await this.attachLines([v]);
    return voucherOut(v);
  }

  async update(book: Book, user: User, id: string, i: VoucherInput) {
    if (!isDate(i.date)) throw new BadRequestException('Enter a date.');
    await this.ds.transaction(async (m) => {
      const v = await m.getRepository(Voucher).findOneBy({ id, bookId: book.id });
      if (!v) throw new NotFoundException('That voucher no longer exists.');
      if (i.type && i.type !== v.type) throw new ConflictException('A voucher\'s type can\'t be changed. Delete it and post a new one.');
      const lines = cleanLines(i.lines, await this.knownCodes(m, book.id));
      await m.getRepository(Voucher).update({ id }, {
        date: i.date, narration: String(i.narration || '').trim().slice(0, 500), postedBy: user.name, postedAt: new Date().toISOString(),
      });
      await m.getRepository(VoucherLine).delete({ voucherId: id });
      await this.writeLines(m, id, lines);
    });
    return this.get(book, id);
  }

  async remove(book: Book, id: string) {
    await this.ds.transaction(async (m) => {
      const v = await m.getRepository(Voucher).findOneBy({ id, bookId: book.id });
      if (!v) throw new NotFoundException('That voucher no longer exists.');
      await m.getRepository(VoucherLine).delete({ voucherId: id });
      await m.getRepository(Voucher).delete({ id });
    });
    return { ok: true };
  }
}
