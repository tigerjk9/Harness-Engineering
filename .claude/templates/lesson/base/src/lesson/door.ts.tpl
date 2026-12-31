// 학생 번호를 계속 바꿔 가며 응답을 쏟아붓지 못하게, 새 학생이 들어오는 속도를 정해 둡니다.
// 이미 들어온 학생은 세지 않으므로 문제를 몇 번을 다시 풀어도 막히지 않습니다.
import { createHash } from "node:crypto";
import { cloudIsConnected, redis } from "@/lesson/cloud";

/** 학교는 여러 기기가 인터넷 주소 하나를 같이 쓰는 일이 많아, 여러 반이 함께 들어와도 되게 넉넉히 잡았습니다. */
const NEW_STUDENTS_MAX = 200;
const WINDOW_SECONDS = 600;

export class TooManyNewError extends Error {}

// 주소는 알아볼 수 없게 바꿔서 세는 데만 쓰고, 응답과 함께 남기지 않습니다.
function doorOf(request: Request): string {
  const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  return createHash("sha256").update(`${process.env.TEACHER_CODE ?? ""}:${address}`).digest("hex").slice(0, 24);
}

let counted = { period: 0, doors: new Map<string, number>() };

function countLocal(door: string, period: number): number {
  if (counted.period !== period) counted = { period, doors: new Map() };
  const count = (counted.doors.get(door) ?? 0) + 1;
  counted.doors.set(door, count);
  return count;
}

const periodNow = () => Math.floor(Date.now() / (WINDOW_SECONDS * 1000));
const doorsKey = (period: number) => `lesson:doors:${period}`;

async function countCloud(door: string, period: number): Promise<number> {
  const count = await redis<number>(["HINCRBY", doorsKey(period), door, "1"]);
  if (count === 1) await redis<number>(["EXPIRE", doorsKey(period), String(WINDOW_SECONDS)]);
  return count;
}

/** 응답을 모두 지울 때 부릅니다. 세던 숫자를 남겨 두면, 이미 들어와 있던 반이 새 학생으로 다시 세어져 막힐 수 있습니다. */
export async function forgetDoors(): Promise<void> {
  counted = { period: 0, doors: new Map() };
  if (cloudIsConnected()) await redis<number>(["DEL", doorsKey(periodNow()), doorsKey(periodNow() - 1)]);
}

/** 새 학생 한 명을 들입니다. 같은 주소에서 10분에 정해진 수를 넘게 들어오면 TooManyNewError. */
export async function admitNewStudent(request: Request): Promise<void> {
  const door = doorOf(request);
  const period = periodNow();
  const count = cloudIsConnected() ? await countCloud(door, period) : countLocal(door, period);
  if (count > NEW_STUDENTS_MAX) throw new TooManyNewError();
}
