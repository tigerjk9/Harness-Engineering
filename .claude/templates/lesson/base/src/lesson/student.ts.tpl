// 학생 화면과 선생님 화면이 서버에 말을 걸 때 쓰는 도구입니다.
const STUDENT_KEY = "lesson-student";

let remembered = "";

// crypto.randomUUID() 는 http://192.168.x.x 같은 교실 주소에서는 쓸 수 없어서 getRandomValues 로 만듭니다.
function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readSaved(): string {
  try {
    return window.localStorage.getItem(STUDENT_KEY) ?? "";
  } catch {
    return ""; // 저장소를 막아 둔 브라우저: 이 화면을 닫기 전까지만 기억합니다.
  }
}

function save(id: string): void {
  try {
    window.localStorage.setItem(STUDENT_KEY, id);
  } catch {
    // 저장하지 못해도 remembered 에 남아 있어 이 화면에서는 같은 번호를 씁니다.
  }
}

/** 같은 기기에서 다시 내도 한 사람으로 세려고 만든 무작위 번호입니다. 이름 같은 개인정보가 아닙니다. */
export function studentId(): string {
  if (remembered) return remembered;
  remembered = readSaved();
  if (!remembered) {
    remembered = randomId();
    save(remembered);
  }
  return remembered;
}

/** 한 기기를 여럿이 돌려 쓸 때, 다음 친구를 다른 학생으로 세도록 번호를 새로 만듭니다. */
export function nextStudent(): void {
  remembered = randomId();
  save(remembered);
}

export type Reply<T> = { ok: true; data: T } | { ok: false; message: string };

export async function postJson<T>(url: string, body: object): Promise<Reply<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data: unknown = await res.json();
    if (res.ok) return { ok: true, data: data as T };
    const message = (data as { message?: unknown }).message;
    return { ok: false, message: typeof message === "string" ? message : "잠시 문제가 생겼어요. 다시 눌러 주세요." };
  } catch {
    return { ok: false, message: "인터넷 연결을 확인하고 다시 눌러 주세요." };
  }
}
