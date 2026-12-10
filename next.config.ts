import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    '/**/*': ['./data/processed/**/*'],
  },
};

export default nextConfig;