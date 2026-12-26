import type { NextConfig } from "next";

// « connect-src 'self' » : la page ne peut envoyer les données importées vers aucun autre site.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  headers: async () =>
    process.env.NODE_ENV === "production"
      ? [{
          source: "/:path*",
          headers: [
            { key: "Content-Security-Policy", value: csp },
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "Referrer-Policy", value: "no-referrer" },
          ],
        }]
      : [],
};

export default config;
