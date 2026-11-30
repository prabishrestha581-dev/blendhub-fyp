import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import type { Viewport } from "next";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "BlendHub",
  description: "Multi-vendor café management and ordering system.",
};

export const viewport: Viewport = {
  themeColor: "#faf6ee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="bg-[#faf6ee]">
      <body className={`${poppins.className} antialiased bg-[#faf6ee]`}>
        {children}
      </body>
    </html>
  );
}
