// 선생님 화면을 여는 암호를 확인합니다. 암호는 TEACHER_CODE 환경 변수에만 둡니다.
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

export function teacherCodeIsSet(): boolean {
  return Boolean(process.env.TEACHER_CODE?.trim());
}

export async function isTeacher(code: unknown): Promise<boolean> {
  const expected = process.env.TEACHER_CODE?.trim();
  if (!expected || typeof code !== "string") return false;
  const matches = timingSafeEqual(digest(code.trim().toUpperCase()), digest(expected.toUpperCase()));
  // 틀린 암호를 빠르게 여러 번 넣어 보지 못하게 잠깐 기다립니다.
  if (!matches) await new Promise((resolve) => setTimeout(resolve, 400));
  return matches;
}

/** 선생님이 아니면 돌려줄 응답을, 맞으면 null을 줍니다. */
export async function refuseUnlessTeacher(code: unknown): Promise<Response | null> {
  if (!teacherCodeIsSet()) {
    return Response.json({ message: "선생님 암호가 아직 정해지지 않았어요. Claude에게 \"선생님 암호 알려 줘\"라고 말해 주세요." }, { status: 503 });
  }
  if (await isTeacher(code)) return null;
  return Response.json({ message: "암호가 맞지 않아요. 다시 확인해 주세요." }, { status: 401 });
}
