import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 추천 뷔페",
  description:
    "키워드를 넣으면 AI가 추천한 브랜드로 뷔페가 열리는 게임. 사장이 자주 말한 음식을 흘리지 않고 접시에 쌓으세요. 출처: GenRank.com",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1b1816",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
