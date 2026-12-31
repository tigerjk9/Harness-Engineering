"use client";

import { useState, type FormEvent } from "react";
import { NICKNAME_MAX } from "@/lesson/text";

type NicknameFormProps = { onReady: (nickname: string) => void; startLabel?: string };

export function NicknameForm({ onReady, startLabel = "시작하기" }: NicknameFormProps) {
  const [nickname, setNickname] = useState("");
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
