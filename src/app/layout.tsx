import type { Metadata } from "next";
import { Hanken_Grotesk, Libre_Caslon_Text } from "next/font/google";
import "./globals.css";

const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const caslon = Libre_Caslon_Text({ variable: "--font-caslon", subsets: ["latin"], weight: ["700"] });

export const metadata: Metadata = {
  title: { default: "Alba", template: "%s | Alba" },
  description: "Indumentaria Alba — venta mayorista y minorista",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${hanken.variable} ${caslon.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-white text-tinta">{children}</body>
    </html>
  );
}
