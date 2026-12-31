"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Results } from "@/components/lesson/Results";
import { SharePanel } from "@/components/lesson/SharePanel";
import { postJson } from "@/lesson/student";
import type { Summary } from "@/lesson/summary";

type Room = { summary: Summary; storage: "cloud" | "local" | "missing"; classUrl: string | null };

const REFRESH_MS = 5000;

function CodeForm({ notice, onOpen }: { notice: string; onOpen: (code: string) => void }) {
  const [draft, setDraft] = useState("");
  // TV 에 화면을 띄운 채 암호를 넣어도 보이지 않게, 처음에는 가려 둡니다.
  const [shown, setShown] = useState(false);

  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onOpen(draft);
  }

  return (
    <form className="card card--hello" onSubmit={open}>
      <label className="field">
        <span className="field__label">선생님 암호</span>
        <input className="field__input field__input--code" type={shown ? "text" : "password"} value={draft} onChange={(event) => setDraft(event.target.value)} autoComplete="off" autoCapitalize="characters" required />
        <span className="field__help">잊었다면 Claude에게 &ldquo;선생님 암호 알려 줘&rdquo;라고 말해 주세요.</span>
      </label>
      <button className="button button--quiet" type="button" aria-pressed={shown} onClick={() => setShown((now) => !now)}>
        {shown ? "암호 가리기" : "암호 보이게 하기"}
      </button>
      <button className="button" type="submit">응답 보기</button>
      <p className="notice" role="status">{notice}</p>
    </form>
  );
}

function ClearButton({ onClear }: { onClear: () => void }) {
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  // 묻는 상자가 열리면 "그대로 둘게요"로, 닫히면 처음 단추로 키보드 자리를 옮깁니다.
  useEffect(() => {
    if (moved.current) (asking ? keep : opener).current?.focus();
  }, [asking]);

  function ask(next: boolean) {
    moved.current = true;
    setAsking(next);
  }

  if (!asking) {
    return <button ref={opener} className="button button--quiet" type="button" onClick={() => ask(true)}>응답 모두 지우기</button>;
  }
  return (
    <div className="confirm" role="group" aria-label="응답을 모두 지울까요?">
      <p>모은 응답을 모두 지울까요? 되돌릴 수 없어요.</p>
      <button className="button button--danger" type="button" onClick={() => { ask(false); onClear(); }}>네, 지울게요</button>
      <button ref={keep} className="button button--quiet" type="button" onClick={() => ask(false)}>그대로 둘게요</button>
    </div>
  );
}

export function TeacherRoom() {
  const [code, setCode] = useState("");
  const [room, setRoom] = useState<Room | null>(null);
  const [notice, setNotice] = useState("");
  const [showingQr, setShowingQr] = useState(false);

  const load = useCallback(async (withCode: string) => {
    const reply = await postJson<Room>("/api/teacher/results", { code: withCode });
    if (!reply.ok) return setNotice(reply.message);
    setRoom(reply.data);
    setNotice("");
    setCode(withCode);
  }, []);

  useEffect(() => {
    if (!code) return undefined;
    const timer = window.setInterval(() => void load(code), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [code, load]);

  const clear = useCallback(async () => {
    const reply = await postJson<{ cleared: boolean }>("/api/teacher/clear", { code });
    if (!reply.ok) return setNotice(reply.message);
    await load(code);
  }, [code, load]);

  if (!room) return <CodeForm notice={notice} onOpen={(typed) => void load(typed)} />;
  // QR 을 크게 띄워도 공유 상자가 같은 자리에 남아야, 방금 누른 단추에 키보드 자리가 그대로 있습니다.
  return (
    <div className="room">
      {!showingQr && room.storage === "missing" && (
        <p className="warning" role="alert">응답을 담아 둘 곳이 아직 없어요. Claude에게 &ldquo;응답 저장소 연결해 줘&rdquo;라고 말해 주세요.</p>
      )}
      <SharePanel classUrl={room.classUrl} big={showingQr} onToggle={() => setShowingQr((now) => !now)} />
      {!showingQr && (
        <>
          {room.summary.older > 0 && (
            <p className="warning" role="status">
              내용을 고치기 전에 받은 응답 {room.summary.older}개는 세지 않았어요. 깨끗하게 시작하려면 아래의 &ldquo;응답 모두 지우기&rdquo;를 눌러 주세요.
            </p>
          )}
          <Results summary={room.summary} />
          <div className="room__foot">
            <p className="quiet">5초마다 새 응답을 불러와요.</p>
            <p className="notice" role="status">{notice}</p>
            <ClearButton onClear={() => void clear()} />
          </div>
        </>
      )}
    </div>
  );
}
