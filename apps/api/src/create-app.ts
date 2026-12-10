import 'reflect-metadata';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, type StandIns } from './app.module.js';
import type { Env } from './config/env.js';

/** Builds the application the same way for production and for tests. */
export async function createApp(
  env: Env,
  options: NestApplicationOptions = {},
  standIns?: StandIns,
): Promise<INestApplication> {
  // The raw body is kept for Stripe's signature, which covers its exact bytes.
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(env, standIns), {
    ...options,
    rawBody: true,
  });
  // Only these may say which visitor a request is from, in X-Forwarded-For.
  app.set('trust proxy', env.trustedProxies);
  app.enableShutdownHooks();
  return app;
}
