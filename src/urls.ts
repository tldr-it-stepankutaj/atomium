// @ts-nocheck
// Single place for the project's public base URL. Replace the default once the
// project has its own domain, or override it at runtime/build time with
// ATOMIUM_BASE_URL (or ATOMIUM_UPDATE_URL_PREFIX for the update feed only).
const baseUrl = (
  process.env.ATOMIUM_BASE_URL || 'https://atomium.app'
).replace(/\/+$/, '');

module.exports = {
  baseUrl,
  updateUrlPrefix: process.env.ATOMIUM_UPDATE_URL_PREFIX || baseUrl,
  docsUrl: `${baseUrl}/docs`,
  releasesUrl: `${baseUrl}/releases`,
  // Where the editor looks for new versions (the GitHub Releases API); override with ATOMIUM_RELEASES_API_URL.
  releasesApiUrl:
    process.env.ATOMIUM_RELEASES_API_URL ||
    'https://api.github.com/repos/tldr-it-stepankutaj/atomium/releases/latest',
  termsUrl: `${baseUrl}/terms`,
  faqUrl: `${baseUrl}/faq`
};
