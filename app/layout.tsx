import type { Metadata } from "next";
import "@/app/globals.css";
import { AppBootstrap } from "@/components/app-bootstrap";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "Folio · 外刊学习助手",
  description:
    "把阅读、查词、复习和进度追踪连接成一个低干扰的英语学习闭环。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <AppBootstrap />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
