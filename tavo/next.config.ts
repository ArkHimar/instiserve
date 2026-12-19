import type { NextConfig } from "next";

// Subpath the app is mounted under — "" locally, "/tavo" behind instiserve.org.
const rawBase = process.env.BASE_PATH ?? "";
const basePath = rawBase === "/" ? "" : rawBase.replace(/\/$/, "");

// Dev-server origins allowed to reach the sandboxed preview (set by the host).
const devOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  ...(basePath ? { basePath } : {}),
  ...(process.env.NODE_ENV !== "production" && devOrigins.length
    ? { allowedDevOrigins: devOrigins }
    : {}),
  env: {
    // Inlined so client code can build absolute paths under the subpath.
    BASE_PATH: basePath,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
