/** 직접 그린 사장 캐릭터. AI 서비스의 로고는 쓰지 않고 스카프 색으로만 구분합니다. */
const SCARVES = ["#d23d22", "#2f8a80", "#d98a1f", "#3d6f9e", "#7a9a2e", "#a8475f"];

export default function Chef({ index }: { index: number }) {
  return (
    <svg className="chef" viewBox="0 0 120 130" aria-hidden="true">
      <path d="M14 130c0-28 18-42 46-42s46 14 46 42z" fill="#fff" />
      <circle cx="60" cy="66" r="29" fill="#f6cfa8" />
      <path d="M34 48V26a15 15 0 0 1 14-18 17 17 0 0 1 24 0 15 15 0 0 1 14 18v22z" fill="#fff" />
      <path d="M34 42h52v9H34z" fill="#bccaca" />
      <circle cx="50" cy="66" r="3.5" fill="#17322f" />
      <circle cx="70" cy="66" r="3.5" fill="#17322f" />
      <path d="M44 78q8-7 16 0 8-7 16 0-8 7-16 2-8 5-16-2z" fill="#4a2f25" />
      <path d="M40 92q20 14 40 0l-3 12-17 8-17-8z" fill={SCARVES[index % SCARVES.length]} />
      <circle cx="60" cy="119" r="2.5" fill="#17322f" />
    </svg>
  );
}
