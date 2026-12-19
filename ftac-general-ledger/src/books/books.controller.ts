import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import { ACCOUNT_TYPES, User, VOUCHER_TYPES } from '../entities';
import { BooksService } from './books.service';
import { ReportsService } from './reports.service';
import { VouchersService } from './vouchers.service';

class BookDto {
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  @IsOptional() @IsString() @MaxLength(60) ntn?: string;
  @IsOptional() @IsString() @MaxLength(400) address?: string;
  @IsOptional() @IsInt() @Min(1) @Max(12) fyStart?: number;
}
class AccountDto {
  @IsOptional() @IsString() @MaxLength(30) code?: string;
  @IsOptional() @IsString() @MaxLength(200) name?: string;
  @IsOptional() @IsIn(ACCOUNT_TYPES as unknown as string[]) type?: string;
  @IsOptional() @IsString() @MaxLength(120) location?: string;
}
class LocationDto {
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(120) from?: string;
  @IsOptional() @IsString() @MaxLength(120) to?: string;
}
class LineDto {
  @IsOptional() @IsString() @MaxLength(30) acc?: string;
  @IsOptional() @IsString() @MaxLength(300) memo?: string;
  @IsOptional() dr?: number | string;
  @IsOptional() cr?: number | string;
}
class VoucherDto {
  @IsOptional() @IsIn(VOUCHER_TYPES as unknown as string[]) type?: string;
  @IsString() date: string;
  @IsOptional() @IsString() @MaxLength(500) narration?: string;
  @IsArray() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => LineDto) lines: LineDto[];
}

@Controller('api/books')
export class BooksController {
  constructor(private readonly books: BooksService, private readonly vouchers: VouchersService, private readonly reports: ReportsService) {}

  /* clients' books */
  @Get() list(@CurrentUser() u: User) { return this.books.list(u); }
  @Roles('admin') @Post() create(@Body() b: BookDto) { return this.books.create(b); }
  @Get(':id') one(@CurrentUser() u: User, @Param('id') id: string) { return this.books.one(u, id); }
  @Roles('admin', 'accountant', 'client') @Patch(':id') update(@CurrentUser() u: User, @Param('id') id: string, @Body() b: BookDto) { return this.books.update(u, id, b); }
  @Roles('admin') @Delete(':id') remove(@Param('id') id: string) { return this.books.remove(id); }

  /* chart of accounts and locations */
  @Roles('admin', 'accountant', 'client') @Post(':id/accounts') addAccount(@CurrentUser() u: User, @Param('id') id: string, @Body() b: AccountDto) { return this.books.addAccount(u, id, b); }
  @Roles('admin', 'accountant', 'client') @Patch(':id/accounts/:code') updAccount(@CurrentUser() u: User, @Param('id') id: string, @Param('code') code: string, @Body() b: AccountDto) { return this.books.updateAccount(u, id, code, b); }
  @Roles('admin', 'accountant', 'client') @Delete(':id/accounts/:code') delAccount(@CurrentUser() u: User, @Param('id') id: string, @Param('code') code: string) { return this.books.removeAccount(u, id, code); }
  @Roles('admin', 'accountant', 'client') @Post(':id/locations') addLoc(@CurrentUser() u: User, @Param('id') id: string, @Body() b: LocationDto) { return this.books.addLocation(u, id, b.name); }
  @Roles('admin', 'accountant', 'client') @Patch(':id/locations') renLoc(@CurrentUser() u: User, @Param('id') id: string, @Body() b: LocationDto) { return this.books.renameLocation(u, id, b.from, b.to); }
  @Roles('admin', 'accountant', 'client') @Post(':id/locations/remove') delLoc(@CurrentUser() u: User, @Param('id') id: string, @Body() b: LocationDto) { return this.books.removeLocation(u, id, b.name); }

  /* vouchers */
  @Get(':id/vouchers') async listV(@CurrentUser() u: User, @Param('id') id: string, @Query() q: any) { return this.vouchers.list(await this.books.bookFor(u, id), q); }
  @Roles('admin', 'accountant', 'client') @Post(':id/vouchers') async addV(@CurrentUser() u: User, @Param('id') id: string, @Body() b: VoucherDto) { return this.vouchers.create(await this.books.bookFor(u, id, true), u, b); }
  @Roles('admin', 'accountant', 'client') @Put(':id/vouchers/:vid') async updV(@CurrentUser() u: User, @Param('id') id: string, @Param('vid') vid: string, @Body() b: VoucherDto) { return this.vouchers.update(await this.books.bookFor(u, id, true), u, vid, b); }
  @Roles('admin', 'accountant', 'client') @Delete(':id/vouchers/:vid') async delV(@CurrentUser() u: User, @Param('id') id: string, @Param('vid') vid: string) { return this.vouchers.remove(await this.books.bookFor(u, id, true), vid); }

  /* reports (worked out on the server) */
  @Get(':id/reports/dashboard') async dash(@CurrentUser() u: User, @Param('id') id: string, @Query('from') f: string, @Query('to') t: string) { return this.reports.dashboard(await this.books.bookFor(u, id), f, t); }
  @Get(':id/reports/summary') async summary(@CurrentUser() u: User, @Param('id') id: string) { return this.reports.summary(await this.books.bookFor(u, id)); }
  @Get(':id/reports/ledger') async ledger(@CurrentUser() u: User, @Param('id') id: string, @Query('account') a: string, @Query('from') f: string, @Query('to') t: string) { return this.reports.ledger(await this.books.bookFor(u, id), String(a || ''), f, t); }
  @Get(':id/reports/trial-balance') async tb(@CurrentUser() u: User, @Param('id') id: string, @Query('asAt') d: string, @Query('location') l: string) { return this.reports.trialBalance(await this.books.bookFor(u, id), d, l); }
  @Get(':id/reports/profit-loss') async pl(@CurrentUser() u: User, @Param('id') id: string, @Query('from') f: string, @Query('to') t: string, @Query('location') l: string) { return this.reports.profitLoss(await this.books.bookFor(u, id), f, t, l); }
  @Get(':id/reports/balance-sheet') async bs(@CurrentUser() u: User, @Param('id') id: string, @Query('asAt') d: string, @Query('location') l: string) { return this.reports.balanceSheet(await this.books.bookFor(u, id), d, l); }
  @Get(':id/reports/day-book') async dayBook(@CurrentUser() u: User, @Param('id') id: string) { return this.reports.dayBook(await this.books.bookFor(u, id)); }
}
