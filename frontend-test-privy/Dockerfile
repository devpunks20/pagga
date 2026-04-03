FROM node:20-alpine AS builder

WORKDIR /app

# Create .env for Vite from .envs/.env (PRIVY_APP_ID -> VITE_PRIVY_APP_ID)
COPY .envs/.env /tmp/source.env
RUN PRIVY_ID=$(grep '^PRIVY_APP_ID=' /tmp/source.env | cut -d= -f2-) && \
    echo "VITE_PRIVY_APP_ID=$PRIVY_ID" > .env && \
    echo "VITE_API_BASE_URL=/api/v1" >> .env

# Copy dependency files
COPY frontend-test-privy/package.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY frontend-test-privy/ .

# Build application
RUN npm run build

# Second stage - use nginx to serve built application
FROM nginx:alpine

# Copy built application from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx config for SPA routing
COPY frontend-test-privy/nginx.conf /etc/nginx/conf.d/default.conf

# Expose port
EXPOSE 80

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
