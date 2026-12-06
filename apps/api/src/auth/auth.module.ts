import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { StaffGuard } from './staff.guard.js';

@Module({
  controllers: [AuthController],
  // The guard applies to every module's routes, and acts on those under /admin.
  providers: [AuthService, { provide: APP_GUARD, useClass: StaffGuard }],
})
export class AuthModule {}
