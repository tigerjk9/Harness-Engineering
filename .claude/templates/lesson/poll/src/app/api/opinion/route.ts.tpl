import { poll, REASON_MAX } from "@/lesson/content";
import { addRecord, explainStorageError } from "@/lesson/store";
import { pollVersion } from "@/lesson/summary";
import { cleanNickname, cleanText, readSent, refuseUnreadable } from "@/lesson/text";

export async function POST(request: Request) {
  try {
    const body = await readSent(request);
    if (!body) return refuseUnreadable();
    const option = poll.options.find((item) => item.id === body.optionId);
    if (!option) return Response.json({ message: "생각을 하나 골라 주세요." }, { status: 400 });
    await addRecord({
      kind: "opinion",
      sid: cleanText(body.sid, 40),
      nickname: cleanNickname(body.nickname),
      optionId: option.id,
      version: pollVersion(),
      reason: cleanText(body.reason, REASON_MAX),
      at: Date.now(),
    });
    return Response.json({ received: true });
  } catch (error) {
    return explainStorageError(error) ?? Response.json({ message: "보내지 못했어요. 다시 눌러 주세요." }, { status: 500 });
  }
}
