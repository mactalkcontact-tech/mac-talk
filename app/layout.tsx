import type { Metadata } from "next";
import "./globals.css";
import "./mactalk.css";


export const metadata: Metadata = {
  title: "Mac&Talk — Our Voices, Better Ideas!",
  description: "Discover student podcasts, join live conversations, and connect with the Mac&Talk student community.",
  icons: {
    icon: "/favicon.ico",
    apple: "/mac-talk-icon.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}