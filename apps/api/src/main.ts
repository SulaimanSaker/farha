import { Logger } from '@nestjs/common';
import { readEnv } from './config/env.js';
import { createApp } from './create-app.js';

const env = readEnv(process.env);
const app = await createApp(env);
if (!env.stripe) new Logger('Payments').warn('Payments are off: there are no Stripe keys');
if (!env.farfoor) new Logger('Farfoor').warn('Farfoor is off: there is no OpenAI key');
await app.listen(env.port, env.host);
