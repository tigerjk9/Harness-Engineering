// 학생이 보낸 글을 저장하기 전에 다듬습니다.
export const NICKNAME_MAX = 12;
const BODY_MAX = 10_000;

export type Sent = Record<string, unknown>;

// 정해진 크기까지만 읽습니다. 크기를 미리 알려 주지 않는 요청도 읽다가 넘으면 그만둡니다.
async function readText(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!Number.isFinite(declared) || declared > BODY_MAX || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  const parts: string[] = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return parts.join("") + decoder.decode();
    size += value.byteLength;
    if (size > BODY_MAX) {
      await reader.cancel();
      return null;
    }
    parts.push(decoder.decode(value, { stream: true }));
  }
}

/** 요청에 담긴 내용을 읽습니다. 지나치게 크거나 읽을 수 없으면 null 입니다. (이 앱이 보내는 요청은 1,000자를 넘지 않습니다) */
export async function readSent(request: Request): Promise<Sent | null> {
  try {
    const text = await readText(request);
    const body: unknown = text === null ? null : JSON.parse(text);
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
