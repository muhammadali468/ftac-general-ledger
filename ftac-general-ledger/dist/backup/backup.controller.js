"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BackupController = void 0;
const common_1 = require("@nestjs/common");
const auth_decorators_1 = require("../auth/auth.decorators");
const entities_1 = require("../entities");
const backup_service_1 = require("./backup.service");
let BackupController = class BackupController {
    backup;
    constructor(backup) {
        this.backup = backup;
    }
    export(u) { return this.backup.export(u); }
    restore(b) { return this.backup.restore(b); }
};
exports.BackupController = BackupController;
__decorate([
    (0, auth_decorators_1.Roles)('admin', 'accountant', 'client'),
    (0, common_1.Get)('backup'),
    __param(0, (0, auth_decorators_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [entities_1.User]),
    __metadata("design:returntype", void 0)
], BackupController.prototype, "export", null);
__decorate([
    (0, auth_decorators_1.Roles)('admin'),
    (0, common_1.Post)('restore'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], BackupController.prototype, "restore", null);
exports.BackupController = BackupController = __decorate([
    (0, common_1.Controller)('api'),
    __metadata("design:paramtypes", [backup_service_1.BackupService])
], BackupController);
