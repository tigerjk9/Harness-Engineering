import { clearRecords } from "@/lesson/store";
import { refuseUnlessTeacher } from "@/lesson/teacher-code";
import { readSent, refuseUnreadable } from "@/lesson/text";

export async function POST(request: Request) {
  try {
    const body = await readSent(request);
    if (!body) return refuseUnreadable();
    const refusal = await refuseUnlessTeacher(body.code);
    if (refusal) return refusal;
    await clearRecords();
    return Response.json({ cleared: true });
  } catch {
    return Response.json({ message: "지우지 못했어요. 잠시 뒤에 다시 눌러 주세요." }, { status: 500 });
  }
}
