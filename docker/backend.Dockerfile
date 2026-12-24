# Stage 1: Build NestJS backend from Nx workspace root
FROM node:24-alpine AS builder
WORKDIR /app

ENV NX_DAEMON=false

RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
RUN npm ci

COPY nx.json tsconfig.base.json eslint.config.mjs ./
COPY apps/backend ./apps/backend
COPY libs ./libs

RUN npx prisma generate --schema=libs/database/prisma/schema.prisma
RUN npx nx build backend

# Stage 2: Minimal production runtime (migrations handled by standalone Prisma image)
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
COPY --from=builder /app/dist/apps/backend ./dist/apps/backend

EXPOSE 3001
CMD ["node", "dist/apps/backend/main.js"]
