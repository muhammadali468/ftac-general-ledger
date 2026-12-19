import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { Account, ACCOUNT_TYPES, Book, User, Voucher, VOUCHER_TYPES, VoucherLine } from '../entities';
import { BooksService } from '../books/books.service';
import { byCode, cleanName, insertInChunks, isDate, newId, okId } from '../books/common';
import { cleanLines, VouchersService, voucherOut } from '../books/vouchers.service';

/** Backups use the same JSON layout as the old single-file ledger, so old backups restore here. */
@Injectable()
export class BackupService {
  constructor(@InjectDataSource() private readonly ds: DataSource, private readonly books: BooksService, private readonly vouchers: VouchersService) {}

  async export(user: User) {
    const ids = await this.books.visibleBookIds(user);
    const books = await this.ds.getRepository(Book).find({ where: ids ? { id: In(ids.length ? ids : ['\u0000']) } : {}, order: { name: 'ASC' } });
    const clients = [];
    for (const b of books) {
      const accounts = (await this.ds.getRepository(Account).findBy({ bookId: b.id })).sort(byCode).map(({ code, name, type, location }) => ({ code, name, type, location }));
      const vs = await this.ds.getRepository(Voucher).find({ where: { bookId: b.id }, order: { date: 'ASC', no: 'ASC' } });
      await this.vouchers.attachLines(vs);
      clients.push({ id: b.id, name: b.name, ntn: b.ntn, address: b.address, fyStart: b.fyStart, locations: b.locations, accounts, vouchers: vs.map(voucherOut) });
    }
    return { app: 'ftac-gl', version: 3, saved: new Date().toISOString().slice(0, 10), clients };
  }

  /** Each client in the file replaces the client with the same id here (accounts, locations and vouchers). Others are untouched. */
  async restore(data: any) {
    if (!data || !Array.isArray(data.clients)) throw new BadRequestException('That file is not a valid ledger backup.');
    const report = { clients: 0, vouchers: 0, skipped: [] as string[], renumbered: [] as string[] };
    for (const raw of data.clients) {
      if (!raw || !okId(String(raw.id ?? '')) || !cleanName(raw.name)) { report.skipped.push('A client with no id or name'); continue; }
      const id = String(raw.id), name = cleanName(raw.name).slice(0, 200);
      const accounts = new Map<string, { code: string; name: string; type: string; location: string }>();
      for (const a of Array.isArray(raw.accounts) ? raw.accounts : []) {
        const code = String(a?.code ?? '').trim().slice(0, 30);
        if (!code || accounts.has(code)) continue;
        const type = ACCOUNT_TYPES.includes(a?.type) ? a.type : 'Asset';
        accounts.set(code, { code, name: cleanName(a?.name).slice(0, 200) || code, type, location: cleanName(a?.location).slice(0, 120) });
      }
      const locations = new Set<string>((Array.isArray(raw.locations) ? raw.locations : []).map((l: unknown) => cleanName(l).slice(0, 120)).filter(Boolean));
      accounts.forEach((a) => { if (a.location) locations.add(a.location); });
      const fy = Number(raw.fyStart);

      await this.ds.transaction(async (m) => {
        const old = (await m.getRepository(Voucher).find({ select: { id: true }, where: { bookId: id } })).map((v) => v.id);
        for (let i = 0; i < old.length; i += 200) await m.getRepository(VoucherLine).delete({ voucherId: In(old.slice(i, i + 200)) });
        await m.getRepository(Voucher).delete({ bookId: id });
        await m.getRepository(Account).delete({ bookId: id });
        await m.getRepository(Book).save(m.getRepository(Book).create({
          id, name, ntn: cleanName(raw.ntn).slice(0, 60), address: String(raw.address ?? '').trim().slice(0, 400),
          fyStart: Number.isInteger(fy) && fy >= 1 && fy <= 12 ? fy : 7, locations: [...locations].sort((a, b) => a.localeCompare(b)),
        }));
        await insertInChunks((rows) => m.getRepository(Account).insert(rows), [...accounts.values()].map((a) => ({ ...a, bookId: id })));

        const taken = new Map<string, Set<number>>(VOUCHER_TYPES.map((t) => [t, new Set<number>()]));
        const list = (Array.isArray(raw.vouchers) ? raw.vouchers : []).filter((v: any) => v && typeof v === 'object');
        list.sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)) || (Number(a.no) || 0) - (Number(b.no) || 0));
        for (const v of list) {
          const label = `${name}: ${v.type || '?'}-${v.no ?? '?'} of ${v.date || 'no date'}`;
          if (!VOUCHER_TYPES.includes(v.type) || !isDate(v.date)) { report.skipped.push(label + ' (type or date not valid)'); continue; }
          let lines;
          try { lines = cleanLines(v.lines, null); } catch (e) { report.skipped.push(`${label} (${e.message})`); continue; }
          const used = taken.get(v.type)!;
          let no = Number(v.no);
          if (!Number.isInteger(no) || no < 1 || used.has(no)) {
            no = Math.max(0, ...used) + 1;
            report.renumbered.push(`${label} is now ${v.type}-${no}`);
          }
          used.add(no);
          let vid = okId(String(v.id ?? '')) ? String(v.id) : newId();
          if (await m.getRepository(Voucher).existsBy({ id: vid })) vid = newId();
          await m.getRepository(Voucher).insert({
            id: vid, bookId: id, type: v.type, no, date: v.date, narration: String(v.narration ?? '').trim().slice(0, 500),
            postedBy: String(v.byName ?? '').slice(0, 120), postedAt: String(v.at ?? '').slice(0, 40),
          });
          await insertInChunks((rows) => m.getRepository(VoucherLine).insert(rows), lines.map((l, i) => ({ ...l, voucherId: vid, lineNo: i + 1 })));
          report.vouchers++;
        }
      });
      report.clients++;
    }
    return report;
  }
}
