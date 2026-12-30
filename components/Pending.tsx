"use client";

import { useLinkStatus } from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * 검색은 브라우저의 기본 폼 전송으로 새 페이지를 엽니다.
 * 버튼을 잠그지 않으므로, 응답이 늦거나 끊겨도 언제든 다시 누를 수 있습니다.
 */
export function SearchButton() {
  const button = useRef<HTMLButtonElement>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const form = button.current?.form;
    const start = () => setSearching(true);
    // 뒤로 가기로 돌아오면 떠날 때 모습 그대로 나오므로 글자를 되돌립니다.
    const reset = () => setSearching(false);
    form?.addEventListener("submit", start);
    window.addEventListener("pageshow", reset);
    return () => {
      form?.removeEventListener("submit", start);
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  return (
    <button ref={button} className="primary" type="submit">
      {searching ? "찾는 중" : "뷔페 열기"}
    </button>
  );
}

/** 링크를 누른 뒤 응답이 늦을 때 보여 줍니다. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span role="status">{pending ? "차리는 중" : ""}</span>;
}
