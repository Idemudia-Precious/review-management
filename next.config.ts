import type { NextConfig } from "next";

// Every page in this app is per-user and request-time (session, live capacity,
// deadline state), so Cache Components / partial prefetching are left off and
// routes render dynamically.
const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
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
