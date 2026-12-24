# Standalone, reusable Prisma image for migrations, seeding, and Prisma Studio
FROM node:24-alpine
WORKDIR /app

RUN apk add --no-cache openssl libc6-compat

COPY docker/prisma.package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund --fetch-retries=5 --fetch-retry-mintimeout=2000 && npm cache clean --force

COPY libs/database/prisma ./prisma
RUN npx prisma generate --schema=prisma/schema.prisma

COPY docker/prisma-entrypoint.sh /app/prisma-entrypoint.sh
RUN sed -i 's/\r$//' /app/prisma-entrypoint.sh && chmod +x /app/prisma-entrypoint.sh

EXPOSE 5555
ENTRYPOINT ["/app/prisma-entrypoint.sh"]
CMD ["migrate"]
