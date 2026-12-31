import { connection } from "next/server";
import { storageMode } from "@/lesson/store";
import { teacherCodeIsSet } from "@/lesson/teacher-code";

// 학생에게 나눠 주기 전에 준비가 됐는지 확인합니다. 비밀값은 내보내지 않습니다.
export async function GET() {
  try {
    await connection(); // 만들 때가 아니라 열 때마다 확인합니다
    return Response.json({ storage: storageMode(), teacherCode: teacherCodeIsSet() });
  } catch {
    return Response.json({ message: "준비 상태를 확인하지 못했어요." }, { status: 500 });
  }
}
