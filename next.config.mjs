export default {
  output: 'standalone',
  serverExternalPackages: ['pdfkit'],
  experimental: { serverActions: { bodySizeLimit: '9mb' } },
  async headers() {
    return process.env.SLUTUPP_STAGING === '1' ? [{
      source: '/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }] : [];
  },
};
