import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Increase body size limit to 250MB for file uploads
  api: {
    bodyParser: {
      sizeLimit: '250mb',
    },
    responseLimit: false,
  },
};

export default nextConfig;
