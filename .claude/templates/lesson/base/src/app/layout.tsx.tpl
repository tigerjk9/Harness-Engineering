import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "@/lesson/lesson.css";

export const metadata: Metadata = {
  title: { default: "우리 반 수업", template: "%s · 우리 반 수업" },
  description: "수업 시간에 함께 쓰는 활동입니다.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0e4d3a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body className="lesson">{children}</body>
    </html>
  );
}
