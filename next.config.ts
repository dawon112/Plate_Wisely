import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 같은 와이파이의 휴대폰에서 개발 서버(npm run dev)에 접속할 수 있게 합니다.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  // 개발용 N 버튼이 휴대폰 안내 글을 가려서 끕니다.
  devIndicators: false,
};

export default nextConfig;
