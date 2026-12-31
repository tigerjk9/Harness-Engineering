import { listRecords, storageMode } from "@/lesson/store";
import { summarize } from "@/lesson/summary";
import { refuseUnlessTeacher } from "@/lesson/teacher-code";
import { readSent, refuseUnreadable } from "@/lesson/text";

/**
 * 같은 와이파이의 학생 기기가 이 컴퓨터를 열 때 쓰는 주소. npm run class 가 정해서 넘겨 줍니다.
 * 인터넷에 올렸으면 필요 없고, npm run dev 로 연 화면은 다른 기기에서 눌리지 않아 알려 주지 않습니다.
 */
function classUrl(): string | null {
  const url = process.env.LESSON_CLASS_URL ?? "";
  return /^http:\/\/\d{1,3}(\.\d{1,3}){3}:\d{2,5}$/.test(url) ? url : null;
}

export async function POST(request: Request) {
  try {
    const body = await readSent(request);
    if (!body) return refuseUnreadable();
    const refusal = await refuseUnlessTeacher(body.code);
    if (refusal) return refusal;
    const records = await listRecords();
    return Response.json({ summary: summarize(records), storage: storageMode(), classUrl: classUrl() });
  } catch {
    return Response.json({ message: "응답을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요." }, { status: 500 });
  }
}
