import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import type { StaffRole } from '../../auth/auth-limits.js';
import { CurrentStaff } from '../../auth/current-staff.js';
import { LangQuery } from '../../catalog/dto/lang.query.js';
import { NoBodyGuard } from '../../common/no-body.guard.js';
import { AdminOrdersService } from './admin-orders.service.js';
import { AdvanceBody } from './dto/advance.body.js';
import { ListOrdersQuery } from './dto/list-orders.query.js';
import type { AdminOrderListResponse, AdminOrderResponse } from './dto/responses.js';

/** Under /admin, so that the guard of ADR 0015 acts on every address here. */
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly orders: AdminOrdersService) {}

  @Get()
  list(
    @Query() query: ListOrdersQuery,
    @CurrentStaff() role: StaffRole,
  ): Promise<AdminOrderListResponse> {
    return this.orders.list(query, role);
  }

  @Get(':number')
  find(
    @Param('number') number: string,
    @Query() { lang }: LangQuery,
    @CurrentStaff() role: StaffRole,
  ): Promise<AdminOrderResponse> {
    return this.orders.find(number, lang, role);
  }

  @Post(':number/advance')
  @HttpCode(200)
  advance(
    @Param('number') number: string,
    @Query() { lang }: LangQuery,
    @Body() { from }: AdvanceBody,
    @CurrentStaff() role: StaffRole,
  ): Promise<AdminOrderResponse> {
    return this.orders.advance(number, from, lang, role);
  }

  @Post(':number/cancel')
  @HttpCode(200)
  @UseGuards(NoBodyGuard)
  cancel(
    @Param('number') number: string,
    @Query() { lang }: LangQuery,
    @CurrentStaff() role: StaffRole,
  ): Promise<AdminOrderResponse> {
    return this.orders.cancel(number, lang, role);
  }
}
