import type { NextConfig } from "next";

// Static export: `next build` writes plain files to out/, which the NestJS server serves together with the API,
// so the whole app runs as one Node.js process (simple on Plesk). Pages read their data from /api in the browser.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};
export default config;
