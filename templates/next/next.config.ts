import type { NextConfig } from "next";
import { previewFrameHeaders } from "sitecms-next/preview";

const nextConfig: NextConfig = {
  // Låter panelen visa sajten i förhandsgranskningen.
  async headers() {
    return [{ source: "/:path*", headers: previewFrameHeaders() }];
  },
};

export default nextConfig;
