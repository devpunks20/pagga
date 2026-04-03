# 🚀 Deploy Pagga Dashboard to Netlify

Complete guide to deploy your Pagga Dashboard to Netlify in minutes!

---

## 📋 Prerequisites

- [x] Production build successful
- [x] `netlify.toml` configuration created
- [x] Next.js config updated for Netlify
- [x] Git repository (recommended)

---

## 🎯 Method 1: Deploy via Netlify Dashboard (Easiest)

### Step 1: Push to Git (if not already done)

```bash
# Initialize git repository
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit - Pagga Dashboard"

# Add your remote (GitHub, GitLab, or Bitbucket)
git remote add origin YOUR_GIT_REPOSITORY_URL
git push -u origin main
```

### Step 2: Connect to Netlify

1. Go to [https://app.netlify.com](https://app.netlify.com)
2. Click **"Add new site"** → **"Import an existing project"**
3. Choose your Git provider (GitHub/GitLab/Bitbucket)
4. Select your `stage.pagga.io` repository
5. Netlify will auto-detect Next.js settings:

```
Build command:    npm run build
Publish directory: .next
```

6. Click **"Deploy site"**

### Step 3: Wait for Deployment

- Build time: ~2-3 minutes
- You'll get a live URL: `https://random-name-123.netlify.app`
- All done! 🎉

### Step 4: Configure Custom Domain (Optional)

1. Go to **Site settings** → **Domain management**
2. Click **"Add custom domain"**
3. Enter your domain: `stage.pagga.io`
4. Follow DNS configuration instructions
5. SSL certificate is automatically provisioned

---

## 🎯 Method 2: Deploy via Netlify CLI (Advanced)

### Step 1: Install Netlify CLI

```bash
npm install -g netlify-cli
```

### Step 2: Login to Netlify

```bash
netlify login
```

This will open your browser to authenticate.

### Step 3: Initialize Netlify

```bash
# From your project directory
netlify init
```

Follow the prompts:
- **Create & configure a new site**
- **Team**: Select your team
- **Site name**: `pagga-dashboard` (or your preferred name)
- **Build command**: `npm run build`
- **Directory to deploy**: `.next`

### Step 4: Deploy

```bash
# Deploy to production
netlify deploy --prod
```

Or for a preview deployment:

```bash
netlify deploy
```

---

## 🎯 Method 3: Drag & Drop Deploy (No Git Required)

### Step 1: Build Locally

```bash
npm run build
```

### Step 2: Deploy via Web UI

1. Go to [https://app.netlify.com/drop](https://app.netlify.com/drop)
2. Drag and drop the `.next` folder
3. Your site is live instantly!

**Note**: This method doesn't support automatic rebuilds when you push changes.

---

## ⚙️ Environment Variables

If you need to add environment variables:

### Via Netlify Dashboard

1. Go to **Site settings** → **Environment variables**
2. Click **"Add a variable"**
3. Add your variables:

```
NEXT_PUBLIC_APP_URL=https://stage.pagga.io
NEXT_PUBLIC_API_URL=https://api.pagga.io
```

4. Redeploy the site

### Via Netlify CLI

```bash
netlify env:set NEXT_PUBLIC_APP_URL "https://stage.pagga.io"
netlify env:set NEXT_PUBLIC_API_URL "https://api.pagga.io"
```

---

## 🔧 Netlify Configuration

Your `netlify.toml` file includes:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[[plugins]]
  package = "@netlify/plugin-nextjs"

[build.environment]
  NODE_VERSION = "18"
```

This ensures:
- ✅ Correct build command
- ✅ Proper publish directory
- ✅ Next.js plugin for optimal performance
- ✅ Node 18 for compatibility

---

## 🚨 Troubleshooting

### Build Fails

**Issue**: Build fails on Netlify
**Solution**:
```bash
# Clear dependencies and rebuild locally
rm -rf node_modules package-lock.json
npm install
npm run build
```

If it works locally, check Netlify build logs for specific errors.

### 404 on Routes

**Issue**: Getting 404 on routes like `/dashboard/cards`
**Solution**:
- Verify `netlify.toml` exists
- Check redirects configuration
- Ensure `output: 'export'` is NOT in next.config.js (we want server-side rendering)

### Images Not Loading

**Issue**: Images showing broken
**Solution**:
- Images are set to `unoptimized: true` in next.config.js
- This is required for static export
- Make sure all image paths are correct

### Build Too Slow

**Issue**: Builds taking too long
**Solution**:
- Netlify builds in ~2-3 minutes normally
- Check build logs for hanging processes
- Consider using build plugins for caching

---

## 📊 After Deployment

### Check Deployment

Visit your site URL and verify:
- [x] Homepage redirects to /dashboard
- [x] All 11 pages load correctly
- [x] Dark/light theme toggle works
- [x] Mobile navigation functions
- [x] No console errors

### Monitor Performance

Use Netlify Analytics:
1. Go to **Analytics** tab
2. Monitor page views, load times
3. Check for 404s or errors

### Enable Continuous Deployment

Every push to your main branch will automatically:
1. Trigger a new build
2. Run tests (if configured)
3. Deploy to production
4. Update your live site

---

## 🎨 Custom Domain Setup

### Step 1: Add Domain in Netlify

1. **Site settings** → **Domain management**
2. **Add custom domain** → Enter `stage.pagga.io`
3. Netlify will check domain availability

### Step 2: Configure DNS

**Option A: Use Netlify DNS (Recommended)**
1. Update nameservers at your domain registrar to Netlify's
2. Netlify manages everything (SSL, DNS, etc.)

**Option B: Use External DNS**
Add these records at your DNS provider:

```
Type: A
Name: @
Value: 75.2.60.5

Type: CNAME
Name: www
Value: your-site.netlify.app
```

### Step 3: Enable HTTPS

- Netlify automatically provisions SSL certificate
- Usually takes 1-2 minutes
- Forces HTTPS redirect automatically

---

## 🔐 Security Headers

Already configured in `netlify.toml`:

```toml
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-XSS-Protection = "1; mode=block"
    X-Content-Type-Options = "nosniff"
```

These protect against:
- Clickjacking
- XSS attacks
- MIME type sniffing

---

## 🚀 Performance Optimizations

Already included:

- ✅ Static page generation
- ✅ Asset caching (1 year for static assets)
- ✅ Gzip/Brotli compression
- ✅ CDN distribution worldwide
- ✅ HTTP/2 support
- ✅ Automatic image optimization

### Expected Performance

- **Lighthouse Score**: 90+
- **First Contentful Paint**: < 1.5s
- **Time to Interactive**: < 3s
- **Total Load Time**: < 2s

---

## 📱 Preview Deployments

Every pull request gets a preview URL:

```
https://deploy-preview-123--your-site.netlify.app
```

Perfect for:
- Testing changes before merging
- Sharing work with team
- Client previews

---

## 🔄 Rollback Deployments

To rollback to a previous version:

1. Go to **Deploys** tab
2. Find previous successful deploy
3. Click **"..."** → **"Publish deploy"**
4. Site instantly reverts

Or via CLI:

```bash
netlify rollback
```

---

## 📈 Monitoring & Analytics

### Built-in Netlify Analytics

- Page views and unique visitors
- Top pages and sources
- Bandwidth usage
- 404 errors

### Add External Analytics (Optional)

Add to `.env`:

```bash
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

Then add to `app/layout.tsx`:

```tsx
import Script from 'next/script'

// In layout
<Script src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`} />
```

---

## ✅ Pre-Deploy Checklist

- [ ] Local build successful (`npm run build`)
- [ ] All pages tested locally
- [ ] Environment variables configured
- [ ] `netlify.toml` in place
- [ ] Git repository set up (for auto-deploys)
- [ ] Domain ready (optional)

---

## 🎉 You're Ready!

Your Pagga Dashboard is configured and ready to deploy to Netlify!

### Quick Start:

```bash
# Option 1: CLI Deploy
netlify init
netlify deploy --prod

# Option 2: Git Deploy
git push origin main
# Then connect via Netlify dashboard
```

### Expected Result:

```
✓ Build complete
✓ Deployed to: https://pagga-dashboard.netlify.app
✓ Live in 2-3 minutes
```

---

## 🆘 Need Help?

- **Netlify Docs**: https://docs.netlify.com
- **Next.js on Netlify**: https://docs.netlify.com/integrations/frameworks/next-js/
- **Support**: https://answers.netlify.com

---

## 🌟 Post-Deployment

After successful deployment:

1. ✅ Test all pages at your Netlify URL
2. ✅ Configure custom domain (if needed)
3. ✅ Set up environment variables
4. ✅ Enable analytics
5. ✅ Share your live dashboard! 🚀

**Your Pagga Dashboard will be live at: `https://[your-site].netlify.app`**
