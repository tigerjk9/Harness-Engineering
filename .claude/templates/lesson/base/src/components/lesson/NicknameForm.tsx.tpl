"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { NICKNAME_MAX } from "@/lesson/text";

/** arrive: 다른 화면에서 넘어왔을 때(다음 친구 차례) 별명 칸으로 키보드 자리를 옮깁니다. */
type NicknameFormProps = { onReady: (nickname: string) => void; startLabel?: string; arrive?: boolean };

export function NicknameForm({ onReady, startLabel = "시작하기", arrive = false }: NicknameFormProps) {
  const [nickname, setNickname] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (arrive) field.current?.focus();
  }, [arrive]);
  const [notice, setNotice] = useState("");

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = nickname.trim();
    if (!name) return setNotice("번호나 별명을 써 주세요.");
    onReady(name);
  }

  return (
    <form className="card card--hello" onSubmit={start}>
      <label className="field">
        <span className="field__label">번호나 별명을 써 주세요</span>
        <input
          ref={field}
          className="field__input"
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
          maxLength={NICKNAME_MAX}
          placeholder="예: 7번, 파란고래"
          autoComplete="off"
          required
        />
        <span className="field__help">진짜 이름은 쓰지 않아요.</span>
      </label>
      <button className="button" type="submit">
        {startLabel}
      </button>
      <p className="notice" role="status">{notice}</p>
    </form>
  );
}
