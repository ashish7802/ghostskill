import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ghostskill/core", "@ghostskill/installer", "@ghostskill/runtime"],
};

export default nextConfig;
