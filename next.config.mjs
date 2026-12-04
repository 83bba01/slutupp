export default {
  output: 'standalone',
  async headers() {
    return process.env.SLUTUPP_STAGING === '1' ? [{
      source: '/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    }] : [];
  },
};
