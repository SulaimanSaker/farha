import { readEnv } from './config/env.js';
import { createApp } from './create-app.js';

const env = readEnv(process.env);
const app = await createApp(env);
await app.listen(env.port, env.host);
