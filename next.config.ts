import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // I browser chiedono /favicon.ico: senza questo finisce nella route [uid] e fa una query inutile a Prismic
  async redirects() {
    return [{ source: "/favicon.ico", destination: "/icon.png", permanent: true }];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.prismic.io',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;


