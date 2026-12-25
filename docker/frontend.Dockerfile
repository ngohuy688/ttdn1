# Stage 1: Build React (Vite) frontend from Nx workspace root
FROM node:24-alpine AS builder
WORKDIR /app

ENV NX_DAEMON=false

COPY package*.json ./
RUN npm ci

COPY nx.json tsconfig.base.json ./
COPY apps/frontend ./apps/frontend
COPY libs/shared-types ./libs/shared-types
COPY libs/shared-utils ./libs/shared-utils

ARG VITE_API_URL=http://localhost:3001/api
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_APP_ID

ENV VITE_API_URL=$VITE_API_URL \
    VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY \
    VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN \
    VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID \
    VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID

RUN npx nx build frontend

# Stage 2: Serve static bundle via lightweight Nginx
FROM nginx:1.27-alpine AS runner

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/apps/frontend /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
