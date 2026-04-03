# Pagga Dashboard - Deployment Guide

## 🚀 Production Build

### Prerequisites
- Node.js 18.17 or later
- npm or yarn package manager

### Build Process

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Run Production Build**
   ```bash
   npm run build
   ```

3. **Start Production Server**
   ```bash
   npm start
   ```

The production build will:
- ✅ Optimize all assets
- ✅ Pre-render all 15 static routes
- ✅ Minimize JavaScript bundles
- ✅ Optimize images and fonts
- ✅ Generate static HTML files

---

## 📦 Deployment Options

### Option 1: Vercel (Recommended)

**Easiest deployment for Next.js applications**

1. Install Vercel CLI:
   ```bash
   npm i -g vercel
   ```

2. Deploy:
   ```bash
   vercel
   ```

3. Follow the prompts to connect your project

**Or use Vercel Dashboard:**
1. Go to [vercel.com](https://vercel.com)
2. Import your Git repository
3. Vercel auto-detects Next.js and configures everything
4. Click "Deploy"

**Environment Variables on Vercel:**
- Go to Project Settings → Environment Variables
- Add your production environment variables
- Redeploy to apply changes

---

### Option 2: Docker

**Dockerfile:**
```dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Set production environment
ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]
```

**Build and Run:**
```bash
# Build
docker build -t pagga-dashboard .

# Run
docker run -p 3000:3000 pagga-dashboard
```

---

### Option 3: Traditional Server (VPS/Cloud)

**1. Setup Server (Ubuntu/Debian)**
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 (Process Manager)
sudo npm install -g pm2
```

**2. Deploy Application**
```bash
# Clone/upload your code to server
cd /var/www/pagga-dashboard

# Install dependencies
npm ci --production

# Build
npm run build

# Start with PM2
pm2 start npm --name "pagga-dashboard" -- start

# Save PM2 config
pm2 save

# Auto-start on boot
pm2 startup
```

**3. Setup Nginx (Reverse Proxy)**
```nginx
server {
    listen 80;
    server_name stage.pagga.io;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

**4. SSL with Let's Encrypt**
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d stage.pagga.io
```

---

### Option 4: Netlify

1. Connect your Git repository
2. Build command: `npm run build`
3. Publish directory: `.next`
4. Deploy

---

### Option 5: AWS (Amplify/EC2/ECS)

**AWS Amplify:**
- Connect Git repository
- Auto-detects Next.js
- Handles builds and deployments automatically

**AWS EC2:**
- Launch Ubuntu instance
- Follow "Traditional Server" steps above
- Configure security groups (port 80, 443)

---

## 🔧 Environment Variables

Copy `.env.example` to `.env.local` and configure:

```bash
cp .env.example .env.local
```

**Required for Production:**
- `NEXT_PUBLIC_APP_URL` - Your production URL
- `NEXT_PUBLIC_API_URL` - Backend API URL (when ready)

**Optional:**
- Authentication keys (NextAuth, Auth0, etc.)
- Database connection strings
- Third-party API keys (Stripe, etc.)
- Analytics IDs

---

## 📊 Build Output

After running `npm run build`, you'll see:

```
Route (app)                               Size     First Load JS
┌ ○ /                                     0 B            XXX kB
├ ○ /dashboard                           XX kB           XXX kB
├ ○ /dashboard/accounts                  XX kB           XXX kB
├ ○ /dashboard/billing                   XX kB           XXX kB
├ ○ /dashboard/cards                     XX kB           XXX kB
├ ○ /dashboard/company                   XX kB           XXX kB
├ ○ /dashboard/compliance                XX kB           XXX kB
├ ○ /dashboard/invoices                  XX kB           XXX kB
├ ○ /dashboard/legal                     XX kB           XXX kB
├ ○ /dashboard/payroll                   XX kB           XXX kB
├ ○ /dashboard/settings                  XX kB           XXX kB
├ ○ /dashboard/subscriptions             XX kB           XXX kB
└ ○ /dashboard/transactions              XX kB           XXX kB

○  (Static)  prerendered as static content
```

All routes are **statically generated** for maximum performance.

---

## ✅ Pre-Deployment Checklist

### Code Quality
- [ ] Run `npm run build` successfully
- [ ] Test all pages locally
- [ ] Check console for errors
- [ ] Test responsive design (mobile, tablet, desktop)
- [ ] Test dark/light theme toggle

### Configuration
- [ ] Set production environment variables
- [ ] Update `NEXT_PUBLIC_APP_URL` to production domain
- [ ] Configure API endpoints
- [ ] Set up error tracking (Sentry, LogRocket, etc.)

### Performance
- [ ] Images optimized
- [ ] Fonts loaded efficiently
- [ ] No console errors or warnings
- [ ] Lighthouse score > 90

### Security
- [ ] Environment variables not committed to Git
- [ ] HTTPS enabled (SSL certificate)
- [ ] Security headers configured
- [ ] CORS policies set

### Monitoring
- [ ] Analytics configured (Google Analytics, etc.)
- [ ] Error monitoring setup
- [ ] Uptime monitoring configured

---

## 🔍 Troubleshooting

### Build Fails
```bash
# Clear cache and rebuild
rm -rf .next node_modules
npm install
npm run build
```

### Port Already in Use
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Environment Variables Not Loading
- Make sure `.env.local` exists (not tracked by Git)
- Restart dev/build process after changes
- Prefix public variables with `NEXT_PUBLIC_`

---

## 📈 Performance Optimization

### Already Implemented
✅ Static generation for all pages
✅ Image optimization with Next.js Image
✅ CSS minification
✅ JavaScript code splitting
✅ Tree shaking unused code

### Additional Optimizations (Optional)
- Enable compression (gzip/brotli)
- Add CDN for static assets
- Implement caching headers
- Use ISR (Incremental Static Regeneration) for dynamic data
- Add service worker for offline support

---

## 🆘 Support & Resources

- **Next.js Docs**: https://nextjs.org/docs
- **Vercel Deployment**: https://vercel.com/docs
- **GitHub Issues**: (Your repository URL)

---

## 🎉 Post-Deployment

After successful deployment:

1. ✅ Test production URL
2. ✅ Verify all pages load correctly
3. ✅ Test theme toggle
4. ✅ Check mobile responsiveness
5. ✅ Monitor error logs
6. ✅ Set up automated backups

---

**Your Pagga Dashboard is ready for production! 🚀**
