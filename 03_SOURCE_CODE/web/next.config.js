/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    // Proxy /api/* to the NestJS backend so the web console calls the same origin
    // (avoids CORS during dev). Backend must be running on :3000.
    const backend = process.env.BACKEND_URL || 'http://localhost:3000';
    return [{ source: '/api/:path*', destination: `${backend}/api/:path*` }];
  },
};

module.exports = nextConfig;
