"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * 화면이 바뀐 뒤 처음 보여 주는 제목입니다.
 * 누른 단추가 사라지면 키보드와 화면 낭독기가 자리를 잃으므로, 새 제목으로 자리를 옮겨 줍니다.
 */
export function ArrivalTitle({ className, id, children }: { className: string; id?: string; children: ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return <h2 ref={title} id={id} tabIndex={-1} className={className}>{children}</h2>;
}
