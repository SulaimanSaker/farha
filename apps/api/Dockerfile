# Build from the project root: docker build -f apps/api/Dockerfile .
FROM node:24-alpine AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @farha/api

COPY apps/api apps/api
RUN pnpm --filter @farha/api build
RUN pnpm --filter @farha/api --prod deploy --legacy /out

FROM node:24-alpine
ENV NODE_ENV=production
# A container must accept connections from outside itself.
ENV API_HOST=0.0.0.0
WORKDIR /app
COPY --from=build /out .
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
