# Stage 1: Build React (Vite) từ root của Nx monorepo
FROM node:22-alpine AS builder
WORKDIR /app

ENV NX_DAEMON=false

# Copy package*.json trước để tận dụng Docker layer cache
COPY package*.json ./
RUN npm ci

COPY nx.json tsconfig.base.json ./
COPY apps/frontend ./apps/frontend
COPY libs ./libs

# Vite nhúng biến VITE_* vào mã JS tĩnh ngay tại thời điểm build
ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=$VITE_API_URL

RUN npx nx build frontend

# Stage 2: Chạy bằng Nginx nhẹ (không chứa mã nguồn TS hay node_modules)
FROM nginx:1.27-alpine AS runner

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
# Kiểm tra lại nếu máy anh xuất ra apps/frontend/dist thì sửa đường dẫn tương ứng
COPY --from=builder /app/dist/apps/frontend /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]