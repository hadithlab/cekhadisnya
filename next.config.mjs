/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['postgres'],
  // berkas data hadis bawaan ikut dikemas ke fungsi impor (Vercel)
  outputFileTracingIncludes: { '/api/admin/import': ['./data/hadith/**/*', './data/sections-id.json'] },
};
export default nextConfig;
