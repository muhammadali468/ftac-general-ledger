import {
  Column, CreateDateColumn, Entity, Index, ManyToOne, OneToMany, PrimaryColumn,
  PrimaryGeneratedColumn, Unique, UpdateDateColumn, ValueTransformer, JoinColumn,
} from 'typeorm';

export type Role = 'admin' | 'accountant' | 'client';
export const ROLES: Role[] = ['admin', 'accountant', 'client'];
export const ACCOUNT_TYPES = ['Asset', 'Liability', 'Equity', 'Income', 'Expense'] as const;
export const VOUCHER_TYPES = ['JV', 'CPV', 'CRV', 'BPV', 'BRV'] as const;

/** bigint columns come back as strings from PostgreSQL; keep them as numbers (paisa). */
const money: ValueTransformer = { to: (v: number) => v, from: (v: string | number | null) => (v == null ? 0 : Number(v)) };
const jsonList: ValueTransformer = {
  to: (v: string[]) => JSON.stringify(v || []),
  from: (v: string | null) => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } },
};

@Entity('users')
export class User {
  @PrimaryGeneratedColumn() id: number;
  @Column({ type: 'varchar', length: 60, unique: true }) username: string;
  @Column({ type: 'varchar', length: 120 }) name: string;
  @Column({ type: 'varchar', length: 100 }) passwordHash: string;
  @Column({ type: 'varchar', length: 20 }) role: Role;
  @Column({ type: 'boolean', default: true }) active: boolean;
  @Column({ type: 'boolean', default: false }) mustChangePassword: boolean;
  /** Raised when the password changes or the user is switched off, so old logins stop working. */
  @Column({ type: 'int', default: 0 }) tokenVersion: number;
  @CreateDateColumn() createdAt: Date;
}

/** A client's set of books (shown as "client" on screen). */
@Entity('books')
export class Book {
  @PrimaryColumn({ type: 'varchar', length: 190 }) id: string;
  @Column({ type: 'varchar', length: 200 }) name: string;
  @Column({ type: 'varchar', length: 60, default: '' }) ntn: string;
  @Column({ type: 'varchar', length: 400, default: '' }) address: string;
  @Column({ type: 'int', default: 7 }) fyStart: number;
  @Column({ type: 'text', transformer: jsonList }) locations: string[];
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity('accounts')
@Unique(['bookId', 'code'])
export class Account {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column({ type: 'varchar', length: 190 }) bookId: string;
  @Column({ type: 'varchar', length: 30 }) code: string;
  @Column({ type: 'varchar', length: 200 }) name: string;
  @Column({ type: 'varchar', length: 20 }) type: string;
  @Column({ type: 'varchar', length: 120, default: '' }) location: string;
}

@Entity('book_access')
export class BookAccess {
  @PrimaryColumn({ type: 'int' }) userId: number;
  @PrimaryColumn({ type: 'varchar', length: 190 }) bookId: string;
}

@Entity('vouchers')
@Unique(['bookId', 'type', 'no'])
@Index(['bookId', 'date'])
export class Voucher {
  @PrimaryColumn({ type: 'varchar', length: 190 }) id: string;
  @Column({ type: 'varchar', length: 190 }) bookId: string;
  @Column({ type: 'varchar', length: 5 }) type: string;
  @Column({ type: 'int' }) no: number;
  @Column({ type: 'varchar', length: 10 }) date: string;
  @Column({ type: 'varchar', length: 500, default: '' }) narration: string;
  @Column({ type: 'varchar', length: 120, default: '' }) postedBy: string;
  @Column({ type: 'varchar', length: 40, default: '' }) postedAt: string;
  @OneToMany(() => VoucherLine, (l) => l.voucher, { cascade: true }) lines: VoucherLine[];
}

@Entity('voucher_lines')
export class VoucherLine {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column({ type: 'varchar', length: 190 }) voucherId: string;
  @ManyToOne(() => Voucher, (v) => v.lines, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'voucherId' }) voucher: Voucher;
  @Column({ type: 'int' }) lineNo: number;
  @Column({ type: 'varchar', length: 30 }) accountCode: string;
  @Column({ type: 'varchar', length: 300, default: '' }) memo: string;
  /** Amounts are kept in paisa (rupees x 100) so totals never drift. */
  @Column({ type: 'bigint', default: 0, transformer: money }) debit: number;
  @Column({ type: 'bigint', default: 0, transformer: money }) credit: number;
}

export const ENTITIES = [User, Book, Account, BookAccess, Voucher, VoucherLine];
