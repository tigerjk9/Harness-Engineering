// 학생 응답을 저장하는 곳입니다.
//  - 내 컴퓨터에서 열어 볼 때: 프로젝트의 .data/responses.json 파일
//  - 인터넷에 올렸을 때: Vercel에 연결한 Upstash Redis (KV_REST_API_URL, KV_REST_API_TOKEN)
import { promises as fs } from "node:fs";
import path from "node:path";
import { cloudIsConnected, redis } from "@/lesson/cloud";
import { admitNewStudent, forgetDoors, TooManyNewError } from "@/lesson/door";

export type StorageMode = "cloud" | "local" | "missing";

const ANSWERS_KEY = "lesson:answers";
const STUDENTS_KEY = "lesson:students";
// 예전 틀이 쓰던 곳. 새로 쓰지는 않고, 지울 때 함께 지웁니다.
const OLD_LIST_KEY = "lesson:responses";
/**
 * 응답 수가 아니라 학생 수로 정합니다. 한 학생이 남기는 응답 수는 정해져 있고, 이미 들어온 학생은 가득 차도 끝까지 낼 수 있습니다.
 * 한 인터넷 주소에서 새 학생을 계속 만들어 넣으면 다 채우는 데 30분 넘게 걸리는 수입니다.
 */
const MAX_STUDENTS = 1000;
const FILE = path.join(process.cwd(), ".data", "responses.json");

/**
 * 응답 한 건. slot 은 그 응답이 차지하는 자리입니다. 같은 자리에는 하나만 남기므로, 한 학생이 여러 번 보내도 자리가 늘지 않습니다.
 * keep: first 는 처음 것을, last 는 마지막 것을 남깁니다.
 * onlyIfTaken: 바로 앞의 자리가 이미 차 있었을 때만 저장합니다. 같은 응답을 두 자리에 남기지 않으려고 씁니다.
 */
export type Entry = { slot: string[]; keep: "first" | "last"; onlyIfTaken?: boolean; record: object };

export class StorageFullError extends Error {}
export class StorageMissingError extends Error {}

/** 저장하다 생긴 문제를 학생에게 보여 줄 말로 바꿉니다. 모르는 문제면 null. */
export function explainStorageError(error: unknown): Response | null {
  if (error instanceof StorageFullError) {
    return Response.json({ message: "참여한 친구가 너무 많아 더 들어올 수 없어요. 선생님께 알려 주세요." }, { status: 507 });
  }
  if (error instanceof StorageMissingError) {
    return Response.json({ message: "아직 응답을 받을 준비가 안 됐어요. 선생님께 알려 주세요." }, { status: 503 });
  }
  if (error instanceof TooManyNewError) {
    return Response.json({ message: "지금 들어오는 친구가 많아요. 잠시 뒤에 다시 눌러 주세요." }, { status: 429 });
  }
  return null;
}

/** cloud: 인터넷 저장소 연결됨 · local: 이 컴퓨터 파일 · missing: 인터넷에 올렸지만 저장소가 없음 */
export function storageMode(): StorageMode {
  if (cloudIsConnected()) return "cloud";
  return process.env.VERCEL ? "missing" : "local";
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

type Saved = Record<string, unknown>;

const slotName = (sid: string, entry: Entry) => JSON.stringify([sid, ...entry.slot]);

function put(records: unknown[], sid: string, entry: Entry): unknown[] {
  const slot = slotName(sid, entry);
  const at = records.findIndex((record) => (record as Saved | null)?.slot === slot);
  const saved = { ...entry.record, sid, slot };
  if (at < 0) return [...records, saved];
  return entry.keep === "first" ? records : records.map((record, index) => (index === at ? saved : record));
}

function putAll(records: unknown[], sid: string, entries: Entry[]): unknown[] {
  let next = records;
  let added = false;
  for (const entry of entries) {
    if (entry.onlyIfTaken && added) continue;
    const after = put(next, sid, entry);
    added = after.length > next.length;
    next = after;
  }
  return next;
}

async function saveLocal(request: Request, sid: string, entries: Entry[]): Promise<void> {
  const records = await readLocal();
  const next = putAll(records, sid, entries);
  if (next === records) return;
  const students = new Set(records.map((record) => (record as Saved | null)?.sid));
  if (!students.has(sid)) {
    if (students.size >= MAX_STUDENTS) throw new StorageFullError();
    await admitNewStudent(request);
  }
  await writeLocal(next);
}

async function saveCloud(request: Request, sid: string, entries: Entry[]): Promise<void> {
  if (!(await redis<number>(["SISMEMBER", STUDENTS_KEY, sid]))) {
    if ((await redis<number>(["SCARD", STUDENTS_KEY])) >= MAX_STUDENTS) throw new StorageFullError();
    await admitNewStudent(request);
    await redis<number>(["SADD", STUDENTS_KEY, sid]);
  }
  let added = false;
  for (const entry of entries) {
    if (entry.onlyIfTaken && added) continue;
    const command = entry.keep === "first" ? "HSETNX" : "HSET";
    added = (await redis<number>([command, ANSWERS_KEY, slotName(sid, entry), JSON.stringify({ ...entry.record, sid })])) === 1;
  }
}

/** 한 학생이 한 번에 낸 응답을 저장합니다. sid 는 학생 번호입니다. */
export async function saveAnswer(request: Request, sid: string, entries: Entry[]): Promise<void> {
  const mode = storageMode();
  if (mode === "missing") throw new StorageMissingError();
  if (mode === "cloud") return saveCloud(request, sid, entries);
  await oneAtATime(() => saveLocal(request, sid, entries));
}

function parseRow(row: string): unknown[] {
  try {
    return [JSON.parse(row)];
  } catch {
    return [];
  }
}

export async function listRecords(): Promise<unknown[]> {
  const mode = storageMode();
  if (mode === "missing") return [];
  if (mode === "local") return oneAtATime(readLocal);
  const rows = await redis<string[]>(["HVALS", ANSWERS_KEY]);
  return rows.flatMap(parseRow);
}

// 깨져서 치워 둔 파일과 쓰다 만 파일에도 학생이 쓴 글이 들어 있으므로 함께 지웁니다. 선생님이 따로 복사해 둔 파일은 건드리지 않습니다.
const LEFTOVER = /^responses\.json\.(broken-\d+|\d+\.tmp)$/;
async function clearLocal(): Promise<void> {
  await writeLocal([]);
  const folder = path.dirname(FILE);
  const leftovers = (await fs.readdir(folder)).filter((name) => LEFTOVER.test(name));
  await Promise.all(leftovers.map((name) => fs.rm(path.join(folder, name), { force: true })));
}

export async function clearRecords(): Promise<void> {
  const mode = storageMode();
  if (mode === "missing") return;
  await forgetDoors();
  if (mode === "cloud") {
    await redis<number>(["DEL", ANSWERS_KEY, STUDENTS_KEY, OLD_LIST_KEY]);
    return;
  }
  await oneAtATime(clearLocal);
}
