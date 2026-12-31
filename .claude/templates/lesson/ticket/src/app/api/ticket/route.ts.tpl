import { addRecord, explainStorageError } from "@/lesson/store";
import { cleanNickname, cleanText, readSent, refuseUnreadable } from "@/lesson/text";
import { isLevelId, LINE_MAX } from "@/lesson/ticket";

export async function POST(request: Request) {
  try {
    const body = await readSent(request);
    if (!body) return refuseUnreadable();
    const line = cleanText(body.line, LINE_MAX);
    if (!isLevelId(body.level) || !line) {
      return Response.json({ message: "새싹을 하나 고르고 한 줄을 써 주세요." }, { status: 400 });
    }
    await addRecord({ kind: "ticket", sid: cleanText(body.sid, 40), nickname: cleanNickname(body.nickname), level: body.level, line, at: Date.now() });
    return Response.json({ received: true });
  } catch (error) {
    return explainStorageError(error) ?? Response.json({ message: "보내지 못했어요. 다시 눌러 주세요." }, { status: 500 });
  }
}
