/** @type {import('next').NextConfig} */
const nextConfig = {
  // output: 'export',       // 本地开发关闭静态导出以支持动态路由
  trailingSlash: false,
  images: { unoptimized: true },
  async rewrites() {
    // 将 /api/* 请求代理到 Express 后端，避免端口和 CORS 问题
    const backendUrl = process.env.API_BACKEND_URL || 'http://localhost:3000';
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};
module.exports = nextConfig;
