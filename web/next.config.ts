import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Word templates read at runtime by the form downloads (they aren't imported, so list them for the server bundle).
  outputFileTracingIncludes: {
    "/trademarks/[id]/tm1/download": ["./templates/**/*"],
  },
};

export default nextConfig;
