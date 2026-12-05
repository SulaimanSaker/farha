import type { NextConfig } from 'next';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));

const config: NextConfig = {
  // The container build asks for a self-contained server; local runs use "next start".
  ...(process.env['NEXT_OUTPUT'] === 'standalone' && { output: 'standalone' }),
  outputFileTracingRoot: projectRoot,
  turbopack: { root: projectRoot },
  poweredByHeader: false,
  // "next dev" would print what server actions are given, which holds what was typed:
  // card messages now, names and addresses at checkout.
  logging: { serverFunctions: false },
  // Stops "next dev" writing AI agent instructions into the repository. The project keeps
  // its own, reviewed ones in CLAUDE.md and .claude/.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
