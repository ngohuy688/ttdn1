# Stage 1: Build NestJS từ root của Nx monorepo
FROM node:22-alpine AS builder
WORKDIR /app

ENV NX_DAEMON=false

# Cài sẵn OpenSSL/libc6-compat để tương thích tốt khi tích hợp Prisma ở Task 03
RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
RUN npm ci

COPY nx.json tsconfig.base.json ./
COPY apps/backend ./apps/backend
COPY libs ./libs

# [Task 03] Khi tạo xong thư mục prisma/, bỏ comment 2 dòng dưới:
# COPY prisma ./prisma
# RUN npx prisma generate

RUN npx nx build backend

# Stage 2: Môi trường chạy production gọn nhẹ
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Kiểm tra lại nếu máy anh xuất ra apps/backend/dist thì sửa đường dẫn tương ứng
COPY --from=builder /app/dist/apps/backend ./dist/apps/backend

# [Task 03] Bỏ comment khi tích hợp Prisma:
# COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
# COPY --from=builder /app/prisma ./prisma

EXPOSE 3001

# Ở Task 03 sẽ thêm bước chạy `npx prisma migrate deploy` trước khi khởi động server
# (lưu ý khi đó cần chuyển gói `prisma` sang dependencies hoặc cài CLI trong runner)
CMD ["node", "dist/apps/backend/main.js"]