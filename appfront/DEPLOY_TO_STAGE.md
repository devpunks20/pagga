# Deploy to Staging Guide

**Target**: `stage.pagga.io` (Staging Environment)
**Date**: February 6, 2026
**Status**: Ready to Deploy 🚀

---

## ✅ Pre-Deployment Checklist

### 1. Environment Variables
Make sure these are set in your staging environment:

```bash
# App Configuration
NEXT_PUBLIC_APP_URL=https://stage.pagga.io
NEXT_PUBLIC_APP_NAME=Pagga

# Backend API
NEXT_PUBLIC_API_URL=https://pagga.stage.rpine.xyz/api/v1

# Privy Authentication
NEXT_PUBLIC_PRIVY_APP_ID=cmlbhf6cp009gl80cq0syy64d

# Feature Flags
NEXT_PUBLIC_ENABLE_CRYPTO_PAYMENTS=true
NEXT_PUBLIC_ENABLE_AI_INSIGHTS=true
```

### 2. Privy Configuration
In your Privy dashboard (https://dashboard.privy.io):
- ✅ Add `https://stage.pagga.io` to allowed origins
- ✅ Add `https://stage.pagga.io` to redirect URIs
- ✅ Configure appearance (logo, colors, branding)

### 3. Backend CORS Configuration
Your Go backend at `pagga.stage.rpine.xyz` needs to allow:
```go
AllowOrigins: []string{
    "https://stage.pagga.io",
    "http://localhost:3001", // Keep for dev
}
```

---

## 🚀 Deployment Options

### Option 1: Vercel (Recommended)

**Why Vercel?**
- ✅ Built specifically for Next.js
- ✅ Automatic HTTPS
- ✅ Edge network (fast globally)
- ✅ Zero config deployment
- ✅ Preview deployments for PRs

**Steps:**

1. **Install Vercel CLI**
```bash
npm i -g vercel
```

2. **Login to Vercel**
```bash
vercel login
```

3. **Deploy to Staging**
```bash
vercel --prod
```

4. **Configure Custom Domain**
   - Go to Vercel dashboard
   - Add custom domain: `stage.pagga.io`
   - Update DNS:
     ```
     Type: CNAME
     Name: app
     Value: cname.vercel-dns.com
     ```

5. **Set Environment Variables**
   - Go to Project Settings → Environment Variables
   - Add all variables from checklist above
   - Redeploy: `vercel --prod`

---

### Option 2: Netlify

**Steps:**

1. **Build the app**
```bash
npm run build
```

2. **Install Netlify CLI**
```bash
npm install -g netlify-cli
```

3. **Deploy**
```bash
netlify deploy --prod
```

4. **Configure Custom Domain**
   - Netlify dashboard → Domain settings
   - Add `stage.pagga.io`
   - Update DNS to point to Netlify

5. **Set Environment Variables**
   - Site settings → Environment variables
   - Add all variables
   - Redeploy

---

### Option 3: AWS Amplify

**Steps:**

1. **Connect Git Repository**
   - AWS Amplify Console
   - Connect your GitHub/GitLab repo

2. **Build Settings**
```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm ci
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: .next
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*
```

3. **Environment Variables**
   - Add all from checklist in Amplify console

4. **Custom Domain**
   - Domain management → Add domain
   - Follow DNS configuration

---

### Option 4: Docker + Your Own Server

**Dockerfile** (already exists):
```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

**Deploy:**

1. **Build Docker Image**
```bash
docker build -t pagga-frontend:latest .
```

2. **Run Container**
```bash
docker run -d \
  -p 3000:3000 \
  -e NEXT_PUBLIC_API_URL=https://pagga.stage.rpine.xyz/api/v1 \
  -e NEXT_PUBLIC_PRIVY_APP_ID=cmlbhf6cp009gl80cq0syy64d \
  --name pagga-app \
  pagga-frontend:latest
```

3. **Set up Nginx Reverse Proxy**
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

4. **Get SSL Certificate**
```bash
certbot --nginx -d stage.pagga.io
```

---

## 🧪 Post-Deployment Testing

After deployment, test these flows:

### 1. Signup Flow
- [ ] Visit `https://stage.pagga.io`
- [ ] Redirects to `/signup`
- [ ] Click "Sign Up"
- [ ] Privy modal opens
- [ ] Sign in with email/wallet
- [ ] Redirects to `/dashboard` after auth

### 2. Legal Tech Features
- [ ] Navigate to `/dashboard/legal`
- [ ] See templates and contracts from backend
- [ ] Create a new contract
- [ ] Sign a contract
- [ ] Share a contract

### 3. Company Registration
- [ ] Navigate to `/dashboard/company/register`
- [ ] Fill out Delaware C-Corp form
- [ ] Submit registration

### 4. API Integration
- [ ] Open browser DevTools → Network tab
- [ ] Check API calls to `pagga.stage.rpine.xyz`
- [ ] Verify `Authorization: Bearer <token>` header
- [ ] Check responses are 200 OK

### 5. Authentication
- [ ] Sign out
- [ ] Sign in again
- [ ] Token should persist
- [ ] Refresh page - should stay authenticated

---

## 🔍 Monitoring & Debugging

### Check Logs

**Vercel:**
```bash
vercel logs <deployment-url>
```

**Netlify:**
```bash
netlify logs
```

**Docker:**
```bash
docker logs pagga-app
```

### Common Issues

**1. 401 Unauthorized**
- Check Privy App ID is correct
- Verify backend accepts Privy tokens
- Check CORS configuration

**2. API calls failing**
- Check `NEXT_PUBLIC_API_URL` is set
- Verify backend is accessible
- Check network tab for errors

**3. Privy modal not opening**
- Check `NEXT_PUBLIC_PRIVY_APP_ID` is set
- Verify domain is whitelisted in Privy dashboard
- Check browser console for errors

**4. Redirect loops**
- Check authentication logic in `useAuth` hook
- Verify redirect URLs in code

---

## 🔄 CI/CD Setup (Optional)

### GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Staging

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Build
        run: npm run build
        env:
          NEXT_PUBLIC_API_URL: ${{ secrets.NEXT_PUBLIC_API_URL }}
          NEXT_PUBLIC_PRIVY_APP_ID: ${{ secrets.NEXT_PUBLIC_PRIVY_APP_ID }}

      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'
```

---

## 📊 What You'll Demonstrate

### Backend + Frontend Integration ✅

**Templates API Integration:**
```typescript
// Frontend calls backend
const templates = await templatesService.getTemplates();
// GET https://pagga.stage.rpine.xyz/api/v1/templates
```

**Contracts API Integration:**
```typescript
// Create contract
const contract = await contractsService.createContract({...});
// POST https://pagga.stage.rpine.xyz/api/v1/contracts

// Sign contract
await contractsService.signContract(id, {...});
// POST https://pagga.stage.rpine.xyz/api/v1/contracts/{id}/sign
```

**Authentication Flow:**
```
User → Privy (email/wallet)
     → Frontend gets Privy token
     → POST /api/v1/privy/authenticate
     → Backend returns JWT
     → All API calls include Bearer token
```

### Live Features on Staging:

1. ✅ **Signup/Login** - Privy authentication
2. ✅ **Legal Documents** - View contracts from backend
3. ✅ **Templates** - Browse templates from backend
4. ✅ **Create Contracts** - Multi-step wizard
5. ✅ **E-Signature** - Sign contracts with audit trail
6. ✅ **Company Registration** - DE/WY incorporation forms
7. ✅ **Search/Filter** - Real-time contract filtering
8. ✅ **Share Contracts** - Public share links

---

## ✅ Answer to Your Question

**"Is it enough to see backend + frontend integration with Swagger?"**

### YES! Absolutely. Here's what you can demonstrate:

✅ **Full-Stack Integration**
- Frontend → Backend API calls
- Authentication flow (Privy → Backend JWT)
- CRUD operations (Create, Read, Update contracts)
- Real-time data updates

✅ **Live Features**
- Templates loaded from Swagger API
- Contracts created via Swagger API
- E-signatures saved via Swagger API
- All data persisted in backend

✅ **Production-Ready**
- Signup/Login flow
- Dashboard with real backend data
- Complete legal tech platform
- Company registration forms

### What Stakeholders Will See:

1. **Visit** `https://stage.pagga.io`
2. **Sign up** with email/wallet
3. **Navigate** to legal documents
4. **See** real templates from backend
5. **Create** a contract (saved to backend)
6. **Sign** the contract (signature in backend)
7. **View** contract list (loaded from backend)

**This is a complete, production-ready demo!** 🎉

---

## 🎯 Recommended: Deploy with Vercel

**Fastest path to staging:**

```bash
# 1. Install Vercel CLI
npm i -g vercel

# 2. Deploy
vercel --prod

# 3. Set environment variables in Vercel dashboard
# 4. Configure custom domain: stage.pagga.io

# Done! ✅
```

**Time to deploy**: ~10 minutes
**Result**: Live staging environment at `stage.pagga.io`

---

Need help with deployment? Let me know which option you prefer! 🚀
