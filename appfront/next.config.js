/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disabled static export to enable API integration with backend
  // output: 'export',
  reactStrictMode: false,
  images: {
    // Keep unoptimized for now, can enable optimization later
    unoptimized: true,
  },
  // Environment variables that should be available to the browser
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_PRIVY_APP_ID: process.env.NEXT_PUBLIC_PRIVY_APP_ID,
  },
  // Exclude packages from server bundle (Next.js 15+)
  serverExternalPackages: ['jspdf'],
  // Ignore ESLint errors during production build
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Security headers configuration
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
        ],
      },
    ];
  },
  webpack: (config, { isServer, dev, webpack }) => {
    // Disable filesystem cache in dev to prevent PackFileCacheStrategy corruption
    // (Next.js 15 race condition writing .next/cache/webpack/*.pack.gz files)
    if (dev) {
      config.cache = false;
    }

    // Ignore test files and problematic packages
    config.plugins.push(
      new webpack.IgnorePlugin({
        resourceRegExp: /^\.\/test$/,
        contextRegExp: /thread-stream$/,
      })
    );

    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        worker_threads: false,
      };
    }

    // Externalize worker_threads for server builds
    config.externals = config.externals || [];
    if (isServer) {
      config.externals.push('worker_threads');
    }

    return config;
  },
}

module.exports = nextConfig
