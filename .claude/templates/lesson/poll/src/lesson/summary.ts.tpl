// 모은 생각을 선생님 화면에 보여 줄 모양으로 정리합니다. 같은 학생이 다시 내면 마지막 것만 셉니다.
import { createHash } from "node:crypto";
import { poll } from "@/lesson/content";

type Opinion = { kind: "opinion"; sid: string; nickname: string; optionId: string; version: string; reason: string; at: number };

export type Reason = { sid: string; nickname: string; reason: string };
export type OptionSummary = { id: string; text: string; count: number; reasons: Reason[] };
/** older: 질문이나 보기를 고치기 전에 받아서 세지 않은 응답 수 */
export type Summary = { question: string; count: number; options: OptionSummary[]; older: number };

/** 질문과 보기가 바뀌면 달라지는 표시. 고치기 전에 받은 생각을 새 질문의 결과에 섞지 않으려고 씁니다. */
export function pollVersion(): string {
  const body = JSON.stringify([poll.question, poll.options.map((option) => [option.id, option.text])]);
  return createHash("sha256").update(body).digest("hex").slice(0, 12);
}

function isOpinion(value: unknown): value is Opinion {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return item.kind === "opinion" && typeof item.sid === "string" && typeof item.nickname === "string"
    && typeof item.optionId === "string" && typeof item.version === "string"
    && typeof item.reason === "string" && typeof item.at === "number";
}

export function summarize(records: unknown[]): Summary {
  const now = pollVersion();
  const all = records.filter(isOpinion);
  const current = all.filter((opinion) => opinion.version === now).toSorted((a, b) => a.at - b.at);
  const latest = new Map<string, Opinion>();
  for (const opinion of current) latest.set(opinion.sid, opinion);
  const opinions = [...latest.values()];
  const options = poll.options.map((option) => {
    const chosen = opinions.filter((opinion) => opinion.optionId === option.id);
    return {
      id: option.id,
      text: option.text,
      count: chosen.length,
      reasons: chosen.filter((opinion) => opinion.reason).map((opinion) => ({ sid: opinion.sid, nickname: opinion.nickname, reason: opinion.reason })),
    };
  });
  return { question: poll.question, count: opinions.length, options, older: all.length - current.length };
}
