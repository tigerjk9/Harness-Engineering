"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrivalTitle } from "@/components/lesson/ArrivalTitle";
import { Sprout } from "@/components/lesson/Sprout";
import { nextStudent, postJson, studentId } from "@/lesson/student";
import { NICKNAME_MAX } from "@/lesson/text";

type Poll = { question: string; options: { id: string; text: string }[]; reasonPrompt: string };

function Thanks({ onEdit, onNextStudent }: { onEdit: () => void; onNextStudent: () => void }) {
  return (
    <section className="card done">
      <Sprout stage={3} size={168} label="활짝 핀 새싹" />
      <ArrivalTitle className="done__title">생각을 들려줘서 고마워요!</ArrivalTitle>
      <p>친구들의 생각은 선생님 화면에서 함께 볼 거예요.</p>
      <button className="button button--quiet" type="button" onClick={onEdit}>생각 바꾸기</button>
      <button className="button button--quiet" type="button" onClick={onNextStudent}>다음 친구 차례예요</button>
    </section>
  );
}

export function OpinionForm({ poll, reasonMax }: { poll: Poll; reasonMax: number }) {
  const [nickname, setNickname] = useState("");
  const [optionId, setOptionId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nickname.trim()) return setNotice("번호나 별명을 써 주세요.");
    setBusy(true);
    try {
      const reply = await postJson<{ received: boolean }>("/api/opinion", { sid: studentId(), nickname, optionId, reason });
      setNotice(reply.ok ? "" : reply.message);
      setSent(reply.ok);
    } finally {
      setBusy(false);
    }
  }

  // 고마워요 화면에서 돌아오면 첫 칸으로 키보드 자리를 옮깁니다.
  const firstField = useRef<HTMLInputElement>(null);
  const cameBack = useRef(false);
  useEffect(() => {
    if (!sent && cameBack.current) firstField.current?.focus();
  }, [sent]);

  function back() {
    cameBack.current = true;
    setSent(false);
  }

  // 한 기기를 돌려 쓸 때: 다음 친구는 다른 학생으로 세고, 칸을 비웁니다.
  function handOver() {
    nextStudent();
    setNickname("");
    setOptionId("");
    setReason("");
    back();
  }

  if (sent) return <Thanks onEdit={back} onNextStudent={handOver} />;

  return (
    <form className="card" onSubmit={(event) => void send(event)}>
      <label className="field">
        <span className="field__label">번호나 별명</span>
        <input ref={firstField} className="field__input" value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={NICKNAME_MAX} placeholder="예: 7번, 파란고래" autoComplete="off" required />
        <span className="field__help">진짜 이름은 쓰지 않아요.</span>
      </label>
      <fieldset className="choices">
        <legend className="choices__prompt">{poll.question}</legend>
        {poll.options.map((option, index) => (
          <label key={option.id} className="choice">
            <input type="radio" name="option" value={option.id} checked={optionId === option.id} onChange={() => setOptionId(option.id)} required />
            <span className="choice__mark" aria-hidden="true">{index + 1}</span>
            <span className="choice__text">{option.text}</span>
          </label>
        ))}
      </fieldset>
      <label className="field">
        <span className="field__label">{poll.reasonPrompt}</span>
        <textarea className="field__input field__input--area" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={reasonMax} rows={3} />
        <span className="field__help">{reason.length}/{reasonMax}자</span>
      </label>
      <button className="button" type="submit" disabled={busy}>{busy ? "보내는 중…" : "내 생각 보내기"}</button>
      <p className="notice" role="status">{notice}</p>
    </form>
  );
}
