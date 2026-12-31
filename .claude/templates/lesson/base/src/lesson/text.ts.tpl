// 학생이 보낸 글을 저장하기 전에 다듬습니다.
export const NICKNAME_MAX = 12;
const BODY_MAX = 10_000;

export type Sent = Record<string, unknown>;

/** 요청에 담긴 내용을 읽습니다. 지나치게 크거나 읽을 수 없으면 null 입니다. (이 앱이 보내는 요청은 1,000자를 넘지 않습니다) */
export async function readSent(request: Request): Promise<Sent | null> {
  const size = Number(request.headers.get("content-length") ?? "none");
  if (!Number.isFinite(size) || size > BODY_MAX) return null;
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Sent) : null;
  } catch {
    return null;
  }
}

export function refuseUnreadable(): Response {
  return Response.json({ message: "보낸 내용을 읽지 못했어요. 화면을 새로 열고 다시 해 주세요." }, { status: 400 });
}

export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}

export function cleanNickname(value: unknown): string {
  return cleanText(value, NICKNAME_MAX) || "이름 없는 친구";
}
