import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Unten links stehen Name und Abmelden.
  devIndicators: { position: "bottom-right" },
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:pfad*",
      headers: [
        // Nicht in fremde Seiten einbetten, nicht in Suchmaschinen aufnehmen.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    },
  ],
  redirects: async () => [
    { source: "/", destination: "/plan", permanent: false },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
