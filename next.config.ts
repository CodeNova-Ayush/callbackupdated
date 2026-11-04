import type { NextConfig } from "next";

// React dev tooling needs eval; production bundles do not.
const script_src = process.env.NODE_ENV === 'production'
  ? "'self' 'unsafe-inline' https://*.clerk.accounts.dev https://*.clerk.com https://clerk.com https://challenges.cloudflare.com"
  : "'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev https://*.clerk.com https://clerk.com https://challenges.cloudflare.com";

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['@prisma/client', 'prisma'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()' },
          {
            key: 'Content-Security-Policy',
            value: `default-src 'self'; script-src ${script_src}; base-uri 'self'; form-action 'self'; object-src 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://upload.wikimedia.org https://img.clerk.com https://images.clerk.dev https://lh3.googleusercontent.com; connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://clerk.com https://api.clerk.com; frame-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://challenges.cloudflare.com; worker-src 'self' blob:; frame-ancestors 'none'`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
