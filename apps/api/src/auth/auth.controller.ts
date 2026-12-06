import { Body, Controller, Get, Headers, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { NoBodyGuard } from '../common/no-body.guard.js';
import { RateLimitGuard } from '../common/rate-limit.guard.js';
import { AuthService, notLoggedIn, type StartedSession, toStaff } from './auth.service.js';
import { LoginBody } from './dto/login.body.js';
import type { StaffResponse } from './dto/responses.js';
import { STAFF_TOKEN_HEADER } from './session-token.js';

// Few, because each is a guess at a password.
const LOGIN_LIMIT = { ttl: 60_000, limit: 5 };
// No guessing here, but each press stores a session.
const DEMO_LIMIT = { ttl: 60_000, limit: 10 };

interface HeaderResponse {
  setHeader(name: string, value: string): void;
}

/** The new session's token goes in a header, which the web server keeps in a cookie. */
function answer({ token, staff }: StartedSession, response: HeaderResponse): StaffResponse {
  response.setHeader(STAFF_TOKEN_HEADER, token);
  return staff;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @Throttle({ default: LOGIN_LIMIT })
  async login(
    @Body() { email, password }: LoginBody,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<StaffResponse> {
    return answer(await this.auth.login(email, password), response);
  }

  @Post('demo')
  @HttpCode(200)
  @UseGuards(RateLimitGuard, NoBodyGuard)
  @Throttle({ default: DEMO_LIMIT })
  async demo(@Res({ passthrough: true }) response: HeaderResponse): Promise<StaffResponse> {
    return answer(await this.auth.enterDemo(), response);
  }

  /** Answers the same whether or not there was a session. */
  @Post('logout')
  @HttpCode(200)
  @UseGuards(NoBodyGuard)
  async logout(
    @Headers(STAFF_TOKEN_HEADER) token: string | undefined,
  ): Promise<{ loggedOut: true }> {
    await this.auth.end(token);
    return { loggedOut: true };
  }

  @Get('me')
  async me(@Headers(STAFF_TOKEN_HEADER) token: string | undefined): Promise<StaffResponse> {
    const user = await this.auth.findUser(token);
    if (!user) throw notLoggedIn();
    return toStaff(user);
  }
}
