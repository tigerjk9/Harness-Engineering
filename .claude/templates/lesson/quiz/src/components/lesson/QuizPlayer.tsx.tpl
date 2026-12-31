"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrivalTitle } from "@/components/lesson/ArrivalTitle";
import { NicknameForm } from "@/components/lesson/NicknameForm";
import { Sprout } from "@/components/lesson/Sprout";
import { orderFor } from "@/lesson/order";
import type { PublicQuestion } from "@/lesson/quiz";
import { nextStudent, postJson, studentId } from "@/lesson/student";

// good: 맞힘 · again: 다시 풀기 · noted: 받기만 함(채점 결과를 바로 알려 주지 않는 평가) · trouble: 답을 보내지 못함
type Tone = "good" | "again" | "noted" | "trouble";
type Feedback = { tone: Tone; message: string };
type Checked = { isCorrect?: boolean; message?: string };

const HEADS: Record<Tone, string> = {
  good: "맞았어요!",
  again: "아직 아니에요. 힌트를 보고 다시 생각해 볼까요?",
  noted: "답을 받았어요. 결과는 선생님이 알려 주실 거예요.",
  trouble: "답을 보내지 못했어요.",
};

function toneOf(checked: Checked): Tone {
  if (typeof checked.isCorrect !== "boolean") return "noted";
  return checked.isCorrect ? "good" : "again";
}

const stageOf = (done: number, total: number) => Math.min(3, Math.round((done / Math.max(total, 1)) * 3)) as 0 | 1 | 2 | 3;

function Growth({ done, total }: { done: number; total: number }) {
  return (
    <div className="grow">
      <Sprout stage={stageOf(done, total)} size={64} />
      <div className="grow__bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="푼 문제">
        <div className="grow__fill" style={{ width: `${(done / Math.max(total, 1)) * 100}%` }} />
      </div>
      <p className="grow__text">{total}문제 중 {done}문제 완료</p>
    </div>
  );
}

function Finished({ nickname, total, onAgain, onNextStudent }: { nickname: string; total: number; onAgain: () => void; onNextStudent: () => void }) {
  return (
    <section className="card done">
      <Sprout stage={3} size={168} label="활짝 핀 새싹" />
      <ArrivalTitle className="done__title">{total}문제를 모두 풀었어요!</ArrivalTitle>
      <p>{nickname} 님, 끝까지 해냈어요. 새싹이 꽃을 피웠어요.</p>
      <button className="button button--quiet" type="button" onClick={onAgain}>처음부터 다시 풀기</button>
      <button className="button button--quiet" type="button" onClick={onNextStudent}>다음 친구가 풀게요</button>
    </section>
  );
}

type QuestionCardProps = {
  question: PublicQuestion;
  picked: string;
  feedback: Feedback | null;
  busy: boolean;
  isLast: boolean;
  onPick: (choiceId: string) => void;
  onCheck: () => void;
  onNext: () => void;
  onRetry: () => void;
};

function QuestionCard({ question, picked, feedback, busy, isLast, onPick, onCheck, onNext, onRetry }: QuestionCardProps) {
  const card = useRef<HTMLFormElement>(null);
  const prompt = useRef<HTMLLegendElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const canGoOn = feedback?.tone === "good" || feedback?.tone === "noted";
  // 새 문제가 나오면 문제 글로, 채점 결과가 나오면 다음에 누를 단추로 키보드 자리를 옮깁니다.
  // 작은 화면에서도 결과와 단추가 보이게 내려 줍니다.
  useEffect(() => {
    if (!feedback) return prompt.current?.focus();
    card.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    action.current?.focus();
  }, [feedback]);

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onCheck();
  }
  return (
    <form ref={card} className="card card--question" onSubmit={check}>
      <fieldset className="choices" disabled={busy || feedback !== null}>
        <legend ref={prompt} tabIndex={-1} className="choices__prompt">{question.prompt}</legend>
        {question.choices.map((choice, index) => (
          <label key={choice.id} className="choice">
            <input type="radio" name={question.id} value={choice.id} checked={picked === choice.id} onChange={() => onPick(choice.id)} />
            <span className="choice__mark" aria-hidden="true">{index + 1}</span>
            <span className="choice__text">{choice.text}</span>
          </label>
        ))}
      </fieldset>
      <div className={feedback ? `feedback feedback--${feedback.tone}` : "feedback"} aria-live="polite">
        {feedback && <p className="feedback__head">{HEADS[feedback.tone]}</p>}
        {feedback && <p>{feedback.message}</p>}
      </div>
      {!feedback && <button className="button" type="submit" disabled={!picked || busy}>{busy ? "확인하는 중…" : "확인하기"}</button>}
      {canGoOn && <button ref={action} className="button" type="button" onClick={onNext}>{isLast ? "마치기" : "다음 문제"}</button>}
      {feedback && !canGoOn && <button ref={action} className="button button--sun" type="button" onClick={onRetry}>다시 풀기</button>}
    </form>
  );
}

export function QuizPlayer({ questions: written, shuffle }: { questions: PublicQuestion[]; shuffle: boolean }) {
  const [student, setStudent] = useState("");
  const questions = shuffle && student ? orderFor(written, student) : written;
  const [nickname, setNickname] = useState("");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [handedOver, setHandedOver] = useState(false);

  // 학생 번호는 이 기기에만 있으므로, 별명을 받고 시작할 때 순서를 정합니다.
  function start(name: string) {
    setStudent(studentId());
    setNickname(name);
  }

  async function check() {
    setBusy(true);
    try {
      const reply = await postJson<Checked>("/api/quiz/check", { sid: studentId(), nickname, questionId: questions[index].id, choiceId: picked });
      if (!reply.ok) return setFeedback({ tone: "trouble", message: reply.message });
      setFeedback({ tone: toneOf(reply.data), message: reply.data.message ?? "" });
    } finally {
      setBusy(false);
    }
  }

  function move(next: number) {
    setIndex(next);
    setPicked("");
    setFeedback(null);
  }

  if (!nickname) return <NicknameForm onReady={start} startLabel="퀴즈 시작하기" arrive={handedOver} />;
  // 한 기기를 돌려 쓸 때: 다음 친구는 다른 학생으로 세고, 별명부터 다시 받습니다.
  function handOver() {
    nextStudent();
    move(0);
    setNickname("");
    setHandedOver(true);
  }

  if (index >= questions.length) return <Finished nickname={nickname} total={questions.length} onAgain={() => move(0)} onNextStudent={handOver} />;

  return (
    <>
      <Growth done={index} total={questions.length} />
      <QuestionCard
        key={questions[index].id}
        question={questions[index]}
        picked={picked}
        feedback={feedback}
        busy={busy}
        isLast={index === questions.length - 1}
        onPick={setPicked}
        onCheck={() => void check()}
        onNext={() => move(index + 1)}
        onRetry={() => move(index)}
      />
    </>
  );
}
