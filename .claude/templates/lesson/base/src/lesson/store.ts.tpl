// 학생 응답을 저장하는 곳입니다.
//  - 내 컴퓨터에서 열어 볼 때: 프로젝트의 .data/responses.json 파일
//  - 인터넷에 올렸을 때: Vercel에 연결한 Upstash Redis (KV_REST_API_URL, KV_REST_API_TOKEN)
import { promises as fs } from "node:fs";
import path from "node:path";

export type StorageMode = "cloud" | "local" | "missing";

const LIST_KEY = "lesson:responses";
const MAX_RECORDS = 3000;
const FILE = path.join(process.cwd(), ".data", "responses.json");

export class StorageFullError extends Error {}
export class StorageMissingError extends Error {}

/** 저장하다 생긴 문제를 학생에게 보여 줄 말로 바꿉니다. 모르는 문제면 null. */
export function explainStorageError(error: unknown): Response | null {
  if (error instanceof StorageFullError) {
    return Response.json({ message: "응답이 가득 찼어요. 선생님께 알려 주세요." }, { status: 507 });
  }
  if (error instanceof StorageMissingError) {
    return Response.json({ message: "아직 응답을 받을 준비가 안 됐어요. 선생님께 알려 주세요." }, { status: 503 });
  }
  return null;
}

function cloudConfig() {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/** cloud: 인터넷 저장소 연결됨 · local: 이 컴퓨터 파일 · missing: 인터넷에 올렸지만 저장소가 없음 */
export function storageMode(): StorageMode {
  if (cloudConfig()) return "cloud";
  return process.env.VERCEL ? "missing" : "local";
}

async function redis<T>(command: string[]): Promise<T> {
  const config = cloudConfig();
  if (!config) throw new Error("저장소가 연결되지 않았습니다.");
  const res = await fetch(config.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`저장소가 ${res.status} 로 응답했습니다.`);
  const data = (await res.json()) as { result: T };
  return data.result;
}

const errorCode = (error: unknown) => (error as NodeJS.ErrnoException).code ?? "";
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function parseRecords(text: string): unknown[] | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * 파일이 없을 때만 "응답 없음"으로 봅니다. 잠깐 읽지 못한 것(백신, 동기화 프로그램)을 빈 것으로 보면
 * 다음 저장이 모은 응답을 덮어써 버립니다. 내용이 깨진 파일은 지우지 않고 이름을 바꿔 남겨 둡니다.
 */
async function readLocal(): Promise<unknown[]> {
  let text: string;
  try {
    text = await fs.readFile(FILE, "utf8");
  } catch (error) {
    if (errorCode(error) === "ENOENT") return [];
    throw error;
  }
  const records = parseRecords(text);
  if (records) return records;
  await fs.rename(FILE, `${FILE}.broken-${Date.now()}`);
  return [];
}

// 윈도우에서는 다른 프로그램이 파일을 읽는 동안 바꿔치기가 잠깐 막힐 수 있어 몇 번 다시 해 봅니다.
async function replaceFile(draft: string): Promise<void> {
  for (let tries = 0; ; tries += 1) {
    try {
      return await fs.rename(draft, FILE);
    } catch (error) {
      if (tries >= 5 || !["EPERM", "EACCES", "EBUSY"].includes(errorCode(error))) throw error;
      await pause(30 * (tries + 1));
    }
  }
}

async function writeLocal(records: unknown[]): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const draft = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(draft, JSON.stringify(records));
  await replaceFile(draft);
}

// 파일은 한 번에 하나씩만 읽고 고칩니다.
let lastWrite: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const next = lastWrite.then(task, task);
  lastWrite = next.catch(() => undefined);
  return next;
}

function parseRow(row: string): unknown[] {
  try {
    return [JSON.parse(row)];
  } catch {
    return [];
  }
}

export async function addRecord(record: object): Promise<void> {
  const mode = storageMode();
  if (mode === "missing") throw new StorageMissingError();
  if (mode === "cloud") {
    const count = await redis<number>(["LLEN", LIST_KEY]);
    if (count >= MAX_RECORDS) throw new StorageFullError();
    await redis<number>(["RPUSH", LIST_KEY, JSON.stringify(record)]);
    return;
  }
  await oneAtATime(async () => {
    const records = await readLocal();
    if (records.length >= MAX_RECORDS) throw new StorageFullError();
    await writeLocal([...records, record]);
  });
}

export async function listRecords(): Promise<unknown[]> {
  const mode = storageMode();
  if (mode === "missing") return [];
  if (mode === "local") return oneAtATime(readLocal);
  const rows = await redis<string[]>(["LRANGE", LIST_KEY, "0", "-1"]);
  return rows.flatMap(parseRow);
}

export async function clearRecords(): Promise<void> {
  const mode = storageMode();
  if (mode === "missing") return;
  if (mode === "cloud") {
    await redis<number>(["DEL", LIST_KEY]);
    return;
  }
  await oneAtATime(() => writeLocal([]));
}
