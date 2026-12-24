import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE_NAME, SITE_TAGLINE, siteUrl } from "@/lib/site";
import "./globals.css";

// Fuentes servidas desde el repo (app/fonts, licencia OFL): el build no depende de Google Fonts,
// que en GitHub Actions a veces responde distinto y rompe Turbopack.
const atkinson = localFont({
  src: [
    { path: "./fonts/atkinson-hyperlegible-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/atkinson-hyperlegible-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/atkinson-hyperlegible-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/atkinson-hyperlegible-latin-700-italic.woff2", weight: "700", style: "italic" },
  ],
  variable: "--font-atkinson",
  display: "swap",
});
const atkinsonMono = localFont({
  src: [
    { path: "./fonts/atkinson-hyperlegible-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/atkinson-hyperlegible-mono-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-atkinson-mono",
  display: "swap",
  adjustFontFallback: false,
});
const overpass = localFont({
  src: [
    { path: "./fonts/overpass-latin-800-normal.woff2", weight: "800", style: "normal" },
    { path: "./fonts/overpass-latin-900-normal.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-overpass",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME} · Pedidos por WhatsApp`, template: `%s · ${SITE_NAME}` },
  description: `${SITE_TAGLINE}. Catálogo con link propio, sin pasarela de pagos y con estadísticas simples.`,
  applicationName: SITE_NAME,
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: SITE_NAME,
    // La imagen que muestra WhatsApp al compartir el link. Cada tienda pone la suya.
    images: [
      {
        url: "/compartir.jpg",
        width: 1200,
        height: 630,
        alt: "Una cuadra de barrio ilustrada y el texto: Crea tu catálogo y recibe pedidos por WhatsApp",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#121417" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${atkinson.variable} ${atkinsonMono.variable} ${overpass.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#contenido" className="sr-only-focusable ja-btn ja-btn--primary fixed left-2 top-2 z-50">
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  );
}
