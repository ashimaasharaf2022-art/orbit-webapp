import type {NextConfig} from "next";
const nextConfig:NextConfig={
 // Shared files are uploaded through server actions (10 MB per file, sent as base64).
 experimental:{serverActions:{bodySizeLimit:"15mb"}},
};
export default nextConfig;
