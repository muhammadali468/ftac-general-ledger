import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/auth.decorators';

@Controller('api/health')
export class HealthController {
  @Public() @Get() ok() { return { ok: true }; }
}
