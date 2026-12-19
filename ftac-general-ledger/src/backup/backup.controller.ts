import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import { User } from '../entities';
import { BackupService } from './backup.service';

@Controller('api')
export class BackupController {
  constructor(private readonly backup: BackupService) {}
  @Roles('admin', 'accountant', 'client') @Get('backup') export(@CurrentUser() u: User) { return this.backup.export(u); }
  /** Body is the backup file itself, so it is checked by hand in the service. */
  @Roles('admin') @Post('restore') @HttpCode(200) restore(@Body() b: any) { return this.backup.restore(b); }
}
