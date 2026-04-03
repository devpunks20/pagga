FROM node:20-alpine AS builder

WORKDIR /app

# Create .env for Vite from .envs/.env (PRIVY_APP_ID -> VITE_PRIVY_APP_ID)
COPY .envs/.env /tmp/source.env
RUN PRIVY_ID=$(grep '^PRIVY_APP_ID=' /tmp/source.env | cut -d= -f2-) && \
    echo "VITE_PRIVY_APP_ID=$PRIVY_ID" > .env && \
    echo "VITE_API_BASE_URL=/api/v1" >> .env

# Copy dependency files
COPY frontend-test/package.json frontend-test/package-lock.json* ./
RUN npm ci || npm install

# Copy source code
COPY frontend-test/ .

# Build application
RUN npm run build

# Second stage - use nginx to serve built application
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY frontend-test/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
