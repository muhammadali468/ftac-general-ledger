import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';

export const newId = () => Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
/** Same id rule as the old single-file ledger, so its backups restore unchanged. */
export const okId = (k: unknown): k is string => typeof k === 'string' && /^[A-Za-z0-9_\-.~:@+]{1,190}$/.test(k) && k !== '.' && k !== '..';
export const MAX_AMOUNT = 1e13; // Rs 10 trillion on one line is plenty

/** Rupees (up to 2 decimals) to whole paisa; null when not a valid amount. */
export function toPaisa(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v ?? 0);
  if (!Number.isFinite(n) || n < 0 || n > MAX_AMOUNT) return null;
  const p = Math.round(n * 100);
  return Math.abs(n * 100 - p) < 1e-6 ? p : null;
}
export const rupees = (p: number) => Math.round(p) / 100;

export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export function needDate(s: unknown, what: string): string {
  if (!isDate(s)) throw new BadRequestException(`Enter a valid ${what} date.`);
  return s;
}
export function prevDay(d: string) {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() - 1);
  return x.toISOString().slice(0, 10);
}
export const cleanName = (s: unknown) => String(s ?? '').trim().replace(/\s+/g, ' ');
export const byCode = <T extends { code: string }>(a: T, b: T) => a.code.localeCompare(b.code);

export function defaultChart() {
  return [
    ['1001', 'Cash in Hand', 'Asset'], ['1002', 'Cash at Bank', 'Asset'], ['1101', 'Accounts Receivable (Debtors)', 'Asset'],
    ['1102', 'Advances & Prepayments', 'Asset'], ['1103', 'Advance Income Tax', 'Asset'], ['1104', 'Sales Tax Refundable / Input Tax', 'Asset'],
    ['1201', 'Stock in Trade', 'Asset'], ['1501', 'Furniture & Fixtures', 'Asset'], ['1502', 'Office Equipment', 'Asset'], ['1503', 'Vehicles', 'Asset'],
    ['1504', 'Plant & Machinery', 'Asset'], ['1599', 'Accumulated Depreciation', 'Asset'],
    ['2001', 'Accounts Payable (Creditors)', 'Liability'], ['2002', 'Accrued Expenses', 'Liability'], ['2003', 'Sales Tax Payable', 'Liability'],
    ['2004', 'Withholding Tax Payable', 'Liability'], ['2005', 'Income Tax Payable', 'Liability'], ['2101', 'Long Term Loan', 'Liability'],
    ['3001', 'Capital', 'Equity'], ['3002', 'Drawings', 'Equity'], ['3003', 'Retained Earnings / Accumulated Profit', 'Equity'],
    ['4001', 'Sales', 'Income'], ['4002', 'Service Revenue', 'Income'], ['4101', 'Other Income', 'Income'],
    ['5001', 'Purchases / Cost of Sales', 'Expense'], ['5101', 'Salaries & Wages', 'Expense'], ['5102', 'Rent', 'Expense'],
    ['5103', 'Electricity, Gas & Water', 'Expense'], ['5104', 'Telephone & Internet', 'Expense'], ['5105', 'Fuel & Vehicle Running', 'Expense'],
    ['5106', 'Repair & Maintenance', 'Expense'], ['5107', 'Printing & Stationery', 'Expense'], ['5108', 'Legal & Professional Fees', 'Expense'],
    ['5109', 'Depreciation', 'Expense'], ['5110', 'Bank Charges', 'Expense'], ['5111', 'Travelling & Conveyance', 'Expense'],
    ['5112', 'Entertainment', 'Expense'], ['5113', 'Taxes & Duties', 'Expense'], ['5199', 'Miscellaneous Expenses', 'Expense'],
  ].map(([code, name, type]) => ({ code, name, type, location: '' }));
}

/** Insert many rows in small batches (SQLite limits how many values one statement may carry). */
export async function insertInChunks<T>(insert: (rows: T[]) => Promise<unknown>, rows: T[], size = 100) {
  for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
}
