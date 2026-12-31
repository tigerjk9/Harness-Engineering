"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrivalTitle } from "@/components/lesson/ArrivalTitle";
import { Sprout } from "@/components/lesson/Sprout";
import { nextStudent, postJson, studentId } from "@/lesson/student";
import { NICKNAME_MAX } from "@/lesson/text";
import { LEVELS, LINE_MAX, type LevelId } from "@/lesson/ticket";

type Prompts = { levelPrompt: string; linePrompt: string; linePlaceholder: string };

function Thanks({ onEdit, onNextStudent }: { onEdit: () => void; onNextStudent: () => void }) {
  return (
    <section className="card done">
      <Sprout stage={3} size={168} label="활짝 핀 새싹" />
      <ArrivalTitle className="done__title">잘 받았어요!</ArrivalTitle>
      <p>오늘도 한 뼘 자랐어요. 선생님이 읽어 볼 거예요.</p>
      <button className="button button--quiet" type="button" onClick={onEdit}>고쳐서 다시 내기</button>
      <button className="button button--quiet" type="button" onClick={onNextStudent}>다음 친구 차례예요</button>
    </section>
  );
}

function LevelPicker({ prompt, level, onPick }: { prompt: string; level: LevelId | ""; onPick: (id: LevelId) => void }) {
  return (
    <fieldset className="levels">
      <legend className="choices__prompt">{prompt}</legend>
      {LEVELS.map((item) => (
        <label key={item.id} className="level-pick">
          <input type="radio" name="level" value={item.id} checked={level === item.id} onChange={() => onPick(item.id)} required />
          <Sprout stage={item.stage} size={84} />
          <span className="level-pick__text">{item.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function TicketForm({ prompts }: { prompts: Prompts }) {
  const [nickname, setNickname] = useState("");
  const [level, setLevel] = useState<LevelId | "">("");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nickname.trim()) return setNotice("번호나 별명을 써 주세요.");
    setBusy(true);
    try {
      const reply = await postJson<{ received: boolean }>("/api/ticket", { sid: studentId(), nickname, level, line });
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
    setLevel("");
    setLine("");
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
      <LevelPicker prompt={prompts.levelPrompt} level={level} onPick={setLevel} />
      <label className="field">
        <span className="field__label">{prompts.linePrompt}</span>
        <textarea className="field__input field__input--area" value={line} onChange={(event) => setLine(event.target.value)} maxLength={LINE_MAX} placeholder={prompts.linePlaceholder} rows={3} required />
        <span className="field__help">{line.length}/{LINE_MAX}자</span>
      </label>
      <button className="button" type="submit" disabled={busy}>{busy ? "보내는 중…" : "선생님께 보내기"}</button>
      <p className="notice" role="status">{notice}</p>
    </form>
  );
}
