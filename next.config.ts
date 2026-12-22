import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Unten links stehen Name und Abmelden.
  devIndicators: { position: "bottom-right" },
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
