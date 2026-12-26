import type { NextConfig } from "next";

const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://example.supabase.co");
const bucket = process.env.NEXT_PUBLIC_SUPABASE_BUCKET?.trim() || "mitiendaw";
const isLocalSupabase = ["127.0.0.1", "localhost"].includes(supabaseUrl.hostname);

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Solo la imagen de Docker pide la salida autónoma; Vercel y "next start" usan la normal.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Solo se usa en el navegador, que trae su propia versión. Empaquetarlo en el servidor falla:
  // unzipper pide @aws-sdk/client-s3, que es opcional y no está instalado.
  serverExternalPackages: ["exceljs"],
  images: {
    // Solo las fotos del bucket público de la app ("mitiendaw") en este proyecto de Supabase.
    remotePatterns: [
      {
        protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
        hostname: supabaseUrl.hostname,
        port: supabaseUrl.port,
        pathname: `/storage/v1/object/public/${bucket}/**`,
      },
    ],
    // Solo para el Supabase local de desarrollo (127.0.0.1); en producción queda apagado.
    dangerouslyAllowLocalIP: isLocalSupabase,
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
