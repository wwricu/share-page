import type { NextConfig } from 'next'
import { API_URL } from './env'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/share/:path*',
        destination: `${API_URL}/share/:path*`,
      },
    ]
  },
}

export default nextConfig
