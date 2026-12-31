// 모은 응답을 선생님 화면에 보여 줄 모양으로 정리합니다. 같은 학생이 다시 내면 마지막 것만 셉니다.
import { isLevelId, LEVELS, type LevelId } from "@/lesson/ticket";

type Ticket = { kind: "ticket"; sid: string; nickname: string; level: LevelId; line: string; at: number };

export type TicketLine = { sid: string; nickname: string; line: string };
export type LevelSummary = { id: LevelId; label: string; stage: 0 | 1 | 3; lines: TicketLine[] };
/** older: 다른 틀과 모양을 맞추려고 둡니다. 한 줄 정리는 내용을 고쳐도 받은 글을 그대로 보여 주므로 늘 0 입니다. */
export type Summary = { count: number; levels: LevelSummary[]; older: number };

function isTicket(value: unknown): value is Ticket {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return item.kind === "ticket" && typeof item.sid === "string" && typeof item.nickname === "string"
    && isLevelId(item.level) && typeof item.line === "string" && typeof item.at === "number";
}

export function summarize(records: unknown[]): Summary {
  const latest = new Map<string, Ticket>();
  for (const ticket of records.filter(isTicket).toSorted((a, b) => a.at - b.at)) latest.set(ticket.sid, ticket);
  const tickets = [...latest.values()];
  const levels = LEVELS.map((level) => ({
    id: level.id,
    label: level.label,
    stage: level.stage,
    lines: tickets.filter((ticket) => ticket.level === level.id).map((ticket) => ({ sid: ticket.sid, nickname: ticket.nickname, line: ticket.line })),
  }));
  return { count: tickets.length, levels, older: 0 };
}
