/** @type {import('next').NextConfig} */
// Next.js's /public folder serves files at their exact path only — it does not
// do directory-index resolution the way GitHub Pages does. Every static page in
// this site is a directory-style URL (trailing slash), so each one needs an
// explicit rewrite to its index.html. trailingSlash keeps `/professional`
// canonicalizing to `/professional/` instead of the other way around, matching
// every existing GitHub Pages URL.
const staticPages = [
  '/',
  '/professional/cv/',
  '/sampleprototypes/',
  '/complexity-sovereignty-assessment/',
  '/blackseamonitor/',
  '/prodmanfinance/',
  '/marketmodel/',
  '/prioritization/',
  '/userstories/',
  '/duckblind/',
];

const nextConfig = {
  trailingSlash: true,
  // WP-D6-06 (OKF-TOGAF#160): lint reports and refuses nothing. The code gate
  // in prebuild prints its counts; Next would otherwise lint again and refuse
  // the build on an error.
  eslint: { ignoreDuringBuilds: true },
  async rewrites() {
    return staticPages.map((path) => ({
      source: path,
      destination: `${path}index.html`,
    }));
  },
  // WP2b moved the SDLC Maturity Assessment to aisdlc.davidfacer.com. This
  // path is now orphaned on the main site — redirect rather than leave it
  // as dead weight (WP2 remainder item #3).
  //
  // 2026-07-29 (briefs/2026-07-29-davidfacer-retire/, OKF TOGAF): the
  // Enterprise Architecture & Product Methodology Career panel destination
  // retired -- superseded by aimaturitymodels.com. The sdlc-maturity
  // redirect below is repointed straight at the final destination rather
  // than left chaining through aisdlc.davidfacer.com's own new redirect
  // (which now points to the same place) -- one hop, not two.
  //
  // 2026-10-18 (OKF-TOGAF#211): the /professional/ overview, a copy of the old
  // home page's career column, is taken down on the owner's word and its
  // address forwards to the home page, which now carries what it linked to.
  // The two forwards below stay; their pages' leftover files are removed.
  async redirects() {
    return [
      {
        source: '/professional/',
        destination: '/',
        permanent: true,
      },
      {
        source: '/professional/enterprise-architecture/sdlc-maturity/',
        destination: 'https://aimaturitymodels.com/models/sdlc/assessment',
        permanent: true,
      },
      {
        source: '/professional/enterprise-architecture/',
        destination: 'https://aimaturitymodels.com',
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
