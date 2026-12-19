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
exports.byCode = exports.cleanName = exports.rupees = exports.MAX_AMOUNT = exports.okId = exports.newId = void 0;
exports.toPaisa = toPaisa;
exports.isDate = isDate;
exports.needDate = needDate;
exports.prevDay = prevDay;
exports.defaultChart = defaultChart;
exports.insertInChunks = insertInChunks;
const common_1 = require("@nestjs/common");
const crypto = __importStar(require("crypto"));
const newId = () => Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
exports.newId = newId;
const okId = (k) => typeof k === 'string' && /^[A-Za-z0-9_\-.~:@+]{1,190}$/.test(k) && k !== '.' && k !== '..';
exports.okId = okId;
exports.MAX_AMOUNT = 1e13;
function toPaisa(v) {
    const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v ?? 0);
    if (!Number.isFinite(n) || n < 0 || n > exports.MAX_AMOUNT)
        return null;
    const p = Math.round(n * 100);
    return Math.abs(n * 100 - p) < 1e-6 ? p : null;
}
const rupees = (p) => Math.round(p) / 100;
exports.rupees = rupees;
function isDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s))
        return false;
    const d = new Date(s + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function needDate(s, what) {
    if (!isDate(s))
        throw new common_1.BadRequestException(`Enter a valid ${what} date.`);
    return s;
}
function prevDay(d) {
    const x = new Date(d + 'T00:00:00Z');
    x.setUTCDate(x.getUTCDate() - 1);
    return x.toISOString().slice(0, 10);
}
const cleanName = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');
exports.cleanName = cleanName;
const byCode = (a, b) => a.code.localeCompare(b.code);
exports.byCode = byCode;
function defaultChart() {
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
async function insertInChunks(insert, rows, size = 100) {
    for (let i = 0; i < rows.length; i += size)
        await insert(rows.slice(i, i + size));
}
