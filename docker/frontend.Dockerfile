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
ARG VITE_OAUTH_AUTH_URL=https://accounts.google.com/o/oauth2/v2/auth
ARG VITE_OAUTH_CLIENT_ID
ARG VITE_OAUTH_REDIRECT_URI=http://localhost:3001/api/oauth/callback
ARG VITE_OAUTH_SCOPE="openid email profile"

ENV VITE_API_URL=$VITE_API_URL \
    VITE_OAUTH_AUTH_URL=$VITE_OAUTH_AUTH_URL \
    VITE_OAUTH_CLIENT_ID=$VITE_OAUTH_CLIENT_ID \
    VITE_OAUTH_REDIRECT_URI=$VITE_OAUTH_REDIRECT_URI \
    VITE_OAUTH_SCOPE=$VITE_OAUTH_SCOPE

RUN npx nx build frontend

# Stage 2: Serve static bundle via lightweight Nginx
FROM nginx:1.27-alpine AS runner

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/apps/frontend /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
