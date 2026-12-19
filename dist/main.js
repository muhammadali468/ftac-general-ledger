"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const config_1 = require("./config");
async function bootstrap() {
    (0, config_1.dailyCopy)();
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { bodyParser: false, logger: ['error', 'warn'] });
    app.useBodyParser('json', { limit: '50mb' });
    app.disable('x-powered-by');
    app.set('trust proxy', 1);
    app.use((_req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Referrer-Policy', 'no-referrer');
        next();
    });
    app.useGlobalPipes(new common_1.ValidationPipe({ whitelist: true, transform: true }));
    app.enableShutdownHooks();
    await app.listen(config_1.PORT, process.env.HOST || '0.0.0.0');
    console.log(`General Ledger is running. Open http://localhost:${config_1.PORT} in your browser.`);
    console.log(config_1.DATABASE_URL ? 'Saving books in the PostgreSQL database.' : `Saving books in ${config_1.SQLITE_FILE}`);
    console.log('Keep this window open while people use the ledger. Press Ctrl+C to stop it.');
}
bootstrap();
