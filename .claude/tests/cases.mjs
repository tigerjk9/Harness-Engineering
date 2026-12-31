// 검증 엔진 회귀 사례. expect: 나와야 하는 규칙 ID 목록 ([] = 문제없는 코드)
// 오탐·미탐을 발견하면 여기에 사례를 먼저 추가한 뒤 verify.mjs 를 고치세요.
const next = { dependencies: { next: '16' } }
const client = '"use client"\n'
const server = (body) => `import { db } from "@/lib/db"\nexport async function POST(req: Request) {\n  try {\n${body}\n  } catch {\n    return Response.json({ error: "잠시 후 다시 시도해 주세요" }, { status: 500 })\n  }\n}\n`

// 형성평가 공개 사례에서 쓰는 앞부분: 제출을 읽고 채점
const load = '    const body = await req.json()\n    const { answers } = body\n    const quiz = await loadQuiz(body.quizId)\n'
const grade = '    const q = quiz.questions[0]\n    const score = q.correctAnswerId === answers[q.id] ? 1 : 0\n'
const one = '    const q = await loadQuestion(id)\n    const score = q.correctAnswerId === answer ? 1 : 0\n'
const byType = '    return Response.json({ score, correctAnswerId: type === "FORMATIVE" ? q.correctAnswerId : undefined })'

export const cases = [
  // ── 정답 노출 ──
  { name: '서버에서 채점하고 점수만 응답', expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': server('    const { id, choice } = await req.json()\n    const q = await db.question.findUnique({ where: { id }, select: { correctAnswerId: true } })\n    return Response.json({ score: q.correctAnswerId === choice ? 1 : 0 })') } },
  { name: '응답에 정답 id', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const q = await db.question.findFirst()\n    return Response.json({ id: q.id, answer: q.correctAnswerId })') } },
  { name: '계산한 isCorrect 를 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const { a, b } = await req.json()\n    return Response.json({ isCorrect: a === b })') } },
  { name: '정답을 조회한 객체를 통째로 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const quiz = await db.quiz.findFirst({ include: { choices: { select: { id: true, isCorrect: true } } } })\n    return Response.json({ data: quiz })') } },
  { name: 'src 없이 app/ 만 쓰는 프로젝트의 노출', expect: ['answer-exposure'], pkg: next, files: { 'app/api/quiz/route.ts': 'export function GET() {\n  return Response.json({ correctAnswerId: "a" })\n}\n' } },
  { name: '클라이언트가 import 한 데이터에 정답', expect: ['answer-exposure'], pkg: next, files: { 'src/data/quiz.ts': 'export const quiz = [{ q: "1+1", choices: ["1", "2"], correctIndex: 1 }]\n', 'src/components/Play.tsx': `${client}import { quiz } from "@/data/quiz"\nexport function Play() {\n  return <p>{quiz[0].q}</p>\n}\n` } },
  { name: '서버만 쓰는 데이터의 정답', expect: [], pkg: next, files: { 'src/data/quiz.ts': 'export const quiz = [{ q: "1+1", correctIndex: 1 }]\n', 'src/app/api/submit/route.ts': 'import { quiz } from "@/data/quiz"\nexport async function POST(req: Request) {\n  try {\n    const { pick } = await req.json()\n    return Response.json({ score: quiz[0].correctIndex === pick ? 1 : 0 })\n  } catch {\n    return Response.json({ score: 0 })\n  }\n}\n' } },
  { name: '타입만 import', expect: [], pkg: next, files: { 'src/types.ts': 'export interface Question {\n  id: string\n  correctAnswerId: string\n}\n', 'src/components/Play.tsx': `${client}import type { Question } from "@/types"\nexport function Play({ q }: { q: Pick<Question, "id"> }) {\n  return <p>{q.id}</p>\n}\n` } },
  { name: '서버 액션이 정답 반환', expect: ['answer-exposure'], pkg: next, files: { 'src/app/actions.ts': '"use server"\nexport async function submit(id: string) {\n  try {\n    const q = await find(id)\n    return { score: 1, correctAnswerId: q.correctAnswerId }\n  } catch {\n    return { score: 0 }\n  }\n}\n' } },
  { name: '서버 컴포넌트가 정답을 prop 으로 전달', expect: ['answer-exposure'], pkg: next, files: { 'src/app/quiz/page.tsx': 'export default async function Page() {\n  const q = await find()\n  return <Play text={q.text} correctAnswerId={q.correctAnswerId} />\n}\n' } },
  { name: '교사용 출제 화면', expect: [], pkg: next, files: { 'src/app/teacher/quiz/Editor.tsx': `${client}export function Editor({ q }: { q: Q }) {\n  return <p>정답: {q.correctAnswerId}</p>\n}\n` } },
  { name: '화면 상태 이름이 isCorrect', expect: [], pkg: next, files: { 'src/components/Result.tsx': `${client}export function Result({ score }: { score: number }) {\n  const isCorrect = score > 0\n  return <p>{isCorrect ? "잘했어요!" : "아직 아니에요. 다시 생각해볼까요?"}</p>\n}\n` } },
  { name: 'Vite SPA 의 정답 데이터', expect: ['answer-exposure'], pkg: {}, files: { 'src/App.tsx': 'import { quiz } from "./quiz"\nexport default function App() {\n  return <p>{quiz.q}</p>\n}\n', 'src/quiz.ts': 'export const quiz = { q: "1+1", correctAnswer: "2" }\n' } },
  { name: '이유를 적은 예외', expect: [], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const { a, b } = await req.json()\n    // harness-ignore answer-exposure: 형성평가 제출 후 본인 답안의 채점 결과\n    return Response.json({ isCorrect: a === b })') } },
  { name: '이유 없는 예외는 무효', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const { a, b } = await req.json()\n    // harness-ignore answer-exposure\n    return Response.json({ isCorrect: a === b })') } },
  // ── 비밀값 ──
  { name: 'JSX 파일의 토큰', expect: ['hardcoded-secret'], files: { 'src/b.jsx': 'const token = "abcdefghijk123"\nexport default () => <p>hi</p>\n' } },
  { name: '객체 속성의 API 키', expect: ['hardcoded-secret'], files: { 'lib/ai.ts': 'export const ai = create({ apiKey: "sk-proj-abcdefghij1234567890" })\n' } },
  { name: '환경 변수와 라벨 문자열', expect: [], files: { 'lib/ai.ts': 'export const apiKey = process.env.API_KEY\nexport const labels = { password: "비밀번호를 입력하세요", token: "auth.token.label" }\nexport const field = { password: "password" }\n' } },
  { name: '공개 접두어가 붙은 비밀값', expect: ['hardcoded-secret'], files: { 'lib/db.ts': 'export const key = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY\n' } },
  // ── 문구 ──
  { name: '위축시키는 문구', expect: ['negative-feedback'], files: { 'src/a.tsx': 'export const A = () => <p>틀렸습니다</p>\n' } },
  { name: '문구의 변형', expect: ['negative-feedback'], files: { 'src/a.ts': 'export const m = "오답이에요. 0점"\n' } },
  { name: 'CLAUDE.md 가 권하는 문구', expect: [], files: { 'src/a.ts': 'export const m = ["아직 아니에요. 다시 생각해볼까요?", "이번엔 맞지 않았어요. 힌트를 볼까요?"]\n' } },
  { name: '주석에만 있는 금지 문구', expect: [], files: { 'src/a.ts': '// "틀렸습니다" 는 쓰지 않는다\nexport const a = 1\n' } },
  { name: '시스템 오류 문구', expect: [], files: { 'src/a.ts': 'export const m = ["저장에 실패했습니다. 다시 눌러 주세요.", "네트워크 오류입니다. 연결을 확인해 주세요.", "Sorry, something went wrong"]\n' } },
  { name: '남은 개수로 표시한 진도', expect: ['deficit-progress'], files: { 'src/a.tsx': 'export const A = ({ n }: { n: number }) => <p>아직 {n}개 레슨이 남았습니다</p>\n' } },
  // ── 접근성 ──
  { name: '이미지 둘 중 하나만 alt', expect: ['img-alt'], files: { 'src/a.tsx': 'export const A = () => (\n  <div>\n    <img src="a" alt="a" />\n    <img src="b" />\n  </div>\n)\n' } },
  { name: '여러 줄 img 와 장식 이미지', expect: [], files: { 'src/a.tsx': 'export const A = ({ on }: P) => (\n  <div>\n    <img\n      onLoad={() => on(1 > 0)}\n      src="a"\n      alt="분수 그림"\n    />\n    <img src="b" alt="" />\n  </div>\n)\n' } },
  { name: 'next/image alt 누락', expect: ['img-alt'], pkg: next, files: { 'src/a.tsx': 'import Image from "next/image"\nexport const A = () => <Image src="/a.png" width={1} height={1} />\n' } },
  { name: '묶지 않은 라디오 선택지', expect: ['quiz-fieldset'], files: { 'src/Quiz.tsx': 'export const Quiz = ({ q }: P) => (\n  <div>\n    {q.choices.map((c) => <label key={c.id}><input type="radio" name="q" />{c.text}</label>)}\n  </div>\n)\n' } },
  { name: '묶지 않은 버튼 선택지', expect: ['quiz-fieldset'], files: { 'src/Quiz.tsx': 'export const Quiz = ({ question, pick }: P) => (\n  <div>\n    {question.choices.map((c) => <button key={c.id} onClick={() => pick(c.id)}>{c.text}</button>)}\n  </div>\n)\n' } },
  { name: 'fieldset 으로 묶은 선택지', expect: [], files: { 'src/Quiz.tsx': 'export const Quiz = ({ q }: P) => (\n  <fieldset>\n    <legend>{q.text}</legend>\n    {q.choices.map((c) => <label key={c.id}><input type="radio" name="q" />{c.text}</label>)}\n  </fieldset>\n)\n' } },
  { name: 'question·feedback 단어만 있는 페이지', expect: [], files: { 'src/faq.tsx': 'export const Faq = () => <p>Any question? Send us feedback.</p>\n' } },
  { name: 'aria-live 없는 피드백', expect: ['feedback-live'], files: { 'src/Q.tsx': 'export function Q({ feedback }: P) {\n  return (\n    <div>\n      {feedback && <p>{feedback}</p>}\n    </div>\n  )\n}\n' } },
  { name: 'aria-live 있는 피드백', expect: [], files: { 'src/Q.tsx': 'export function Q({ feedback }: P) {\n  return <div aria-live="polite">{feedback}</div>\n}\n' } },
  { name: '역할 없는 진도바', expect: ['progressbar'], files: { 'src/ProgressBar.tsx': 'export function ProgressBar({ v }: P) {\n  return <div style={{ width: `${v}%` }} />\n}\n' } },
  // ── 도메인 ──
  { name: 'type 없는 Quiz 스키마', expect: ['quiz-type'], files: { 'prisma/schema.prisma': 'model Quiz {\n  id String @id\n}\n', 'src/a.ts': 'export const a = 1\n' } },
  { name: 'type 있는 Quiz 스키마', expect: [], files: { 'prisma/schema.prisma': 'enum QuizType {\n  FORMATIVE\n  SUMMATIVE\n}\nmodel Quiz {\n  id String @id\n  type QuizType\n}\n', 'src/a.ts': 'export const a = 1\n' } },
  { name: '퀴즈 경로로 이동만 하는 코드', expect: [], files: { 'src/nav.tsx': 'export function Go() {\n  const router = useRouter()\n  return <button onClick={() => router.push("/quiz")}>퀴즈 풀기</button>\n}\n' } },
  { name: '감사 기록 없는 성적 변경', expect: ['grade-audit'], files: { 'src/lib/grade.ts': 'export async function updateGrade(id: string, v: number) {\n  return db.grade.update({ where: { id }, data: { v } })\n}\n' } },
  // ── 코드 품질 ──
  { name: 'console.log 와 any', expect: ['console-log', 'ts-any'], files: { 'src/a.ts': 'export function f(x: any) {\n  console.log(x)\n}\n' } },
  { name: '문자열 속 any·console.log', expect: [], files: { 'src/a.ts': 'export const s = "type: any, console.log(1)"\nexport const o = { any: 1 }\n' } },
  { name: 'state 직접 변이', expect: ['mutation'], files: { 'src/A.tsx': 'export function A() {\n  const [items, setItems] = useState<string[]>([])\n  const add = () => { items.push("x"); setItems(items) }\n  return <button onClick={add}>추가</button>\n}\n' } },
  { name: '인자 직접 변이', expect: ['mutation'], files: { 'src/a.ts': 'export function f(list: number[]) {\n  list.sort()\n  return list\n}\n' } },
  { name: '새로 만든 배열에 push', expect: [], files: { 'src/a.ts': 'export function f(n: number) {\n  const out: { id: number; ok: boolean }[] = []\n  for (let i = 0; i < n; i++) out.push({ id: i, ok: true })\n  return out\n}\n' } },
  { name: '오류 처리 없는 API 라우트', expect: ['async-boundary'], pkg: next, files: { 'src/app/api/a/route.ts': 'export async function GET() {\n  const rows = await db.lesson.findMany()\n  return Response.json({ rows })\n}\n' } },
  { name: '오류를 호출자에게 넘기는 내부 함수', expect: [], files: { 'src/lib/a.ts': 'export async function load(id: string) {\n  return await db.lesson.findUnique({ where: { id } })\n}\n' } },
  { name: '51줄 넘는 함수', expect: ['long-function'], files: { 'src/a.ts': `export function f(): Promise<{ a: number }> {\n${'  step()\n\n'.repeat(30)}}\n` } },
  { name: '일반적인 JSX 들여쓰기', expect: [], files: { 'src/a.tsx': 'export function A({ xs }: P) {\n  return (\n    <main>\n      <section>\n        <ul>\n          {xs.map((x) => (\n            <li key={x}>\n              <b>{x}</b>\n            </li>\n          ))}\n        </ul>\n      </section>\n    </main>\n  )\n}\n' } },
  { name: '제어문 5단계 중첩', expect: ['deep-nesting'], files: { 'src/a.ts': 'export function f(a: number[][]) {\n  for (const b of a) {\n    for (const c of b) {\n      if (c) {\n        while (c > 1) {\n          if (c > 2) {\n            step()\n          }\n        }\n      }\n    }\n  }\n}\n' } },
  { name: '아포스트로피·정규식·템플릿이 섞인 정상 코드', expect: [], files: { 'src/a.tsx': 'export function A({ n }: P) {\n  const ok = /["\'`{]/.test(n) && `a${`b${n}`}c`\n  return <p>Don\'t worry {ok ? "네" : "아니요"} https://example.com</p>\n}\n' } },
  // ── 독립 검토에서 나온 사례 (2026-12-30) ──
  { name: 'test 라는 이름의 라우트도 검사', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/test/route.ts': 'export function GET() {\n  return Response.json({ correctAnswerId: "a" })\n}\n' } },
  { name: '패키지 맨 위의 tests·test·dist 폴더는 건너뜀', expect: [], files: { 'tests/helper.ts': 'export const m = "틀렸습니다"\n', 'tools/ask/package.json': '{}', 'tools/ask/test/run.mjs': 'export const m = "틀렸습니다"\n', 'packages/ui/package.json': '{}', 'packages/ui/dist/index.js': 'export const m = "틀렸습니다"\n', 'src/a.ts': 'export const a = 1\n' } },
  { name: '기능 폴더 이름이 test·build 인 경우는 검사', expect: ['answer-exposure', 'hardcoded-secret'], pkg: next, files: { 'src/components/test/Quiz.tsx': `${client}export const quiz = { correctIndex: 1 }\nexport function Quiz() {\n  return <p>시험</p>\n}\n`, 'src/build/keys.ts': 'export const apiKey = "abcd1234efgh5678"\n' } },
  { name: 'app 아래 docs 라우트는 검사', expect: ['img-alt'], pkg: next, files: { 'src/app/docs/page.tsx': 'export default function Page() {\n  return <img src="a" />\n}\n' } },
  { name: '변수에 담아 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const q = await db.question.findFirst()\n    const payload = { id: q.id, correctAnswer: q.correctAnswer }\n    return NextResponse.json(payload)') } },
  { name: 'map 으로 만든 목록을 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const rows = await db.choice.findMany()\n    const list = rows.map((c) => ({ id: c.id, isCorrect: c.isCorrect }))\n    return Response.json(list)') } },
  { name: '정답을 조회한 객체를 펼쳐서 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': server('    const quiz = await db.quiz.findFirst({ select: { id: true, correctAnswerId: true } })\n    return NextResponse.json({ ...quiz })') } },
  { name: '제네릭이 붙은 json 과 new Response', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/a/route.ts': 'export function GET() {\n  return NextResponse.json<Q>({ correctAnswerId: "a" })\n}\n', 'src/app/api/b/route.ts': 'export function GET() {\n  return new Response(JSON.stringify({ correctAnswerId: "a" }))\n}\n' } },
  { name: 'Prisma 가 정답 열까지 통째로 가져온 결과를 응답', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  choices Choice[]\n}\nmodel Choice {\n  id String @id\n  isCorrect Boolean\n}\n', 'src/app/api/quiz/route.ts': server('    const quiz = await db.quiz.findUnique({ where: { id: "1" }, include: { questions: { include: { choices: true } } } })\n    return Response.json(quiz)') } },
  { name: 'Prisma 에서 정답 열을 뺀 select 는 정상', expect: [], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  choices Choice[]\n}\nmodel Choice {\n  id String @id\n  text String\n  isCorrect Boolean\n}\n', 'src/app/api/quiz/route.ts': server('    const quiz = await db.quiz.findUnique({ where: { id: "1" }, include: { questions: { include: { choices: { select: { id: true, text: true } } } } } })\n    const n = await db.choice.count({ where: { isCorrect: true } })\n    return Response.json({ quiz, n })') } },
  { name: '서버 액션이 조회 결과를 그대로 반환', expect: ['answer-exposure'], pkg: next, files: { 'src/app/actions.ts': '"use server"\nexport async function load(id: string) {\n  try {\n    const q = await db.question.findUnique({ where: { id }, select: { text: true, correctAnswerId: true } })\n    return q\n  } catch {\n    return null\n  }\n}\n' } },
  { name: '화살표·인라인 서버 액션', expect: ['answer-exposure'], pkg: next, files: { 'src/app/actions.ts': '"use server"\nexport const peek = async () => ({ correctAnswerId: "a" })\n', 'src/app/quiz/page.tsx': 'export default function Page() {\n  async function reveal() {\n    "use server"\n    return { correctIndex: 2 }\n  }\n  return <form action={reveal}><button>보기</button></form>\n}\n' } },
  { name: 'prop 값으로 넘긴 정답', expect: ['answer-exposure'], pkg: next, files: { 'src/app/quiz/page.tsx': 'export default async function Page() {\n  const q = await find()\n  return (\n    <>\n      <Play answer={q.correctAnswerId} />\n      <Play q={{ text: q.text, correctAnswerId: q.correctAnswerId }} />\n    </>\n  )\n}\n' } },
  { name: '서버 컴포넌트끼리 주고받는 prop', expect: [], pkg: next, files: { 'src/app/result/Score.tsx': 'export function Score({ isCorrect }: { isCorrect: boolean }) {\n  return <p>{isCorrect ? "잘했어요!" : "아직 아니에요"}</p>\n}\n', 'src/app/result/page.tsx': 'import { Score } from "./Score"\nexport default async function Page() {\n  const r = await grade()\n  return <Score isCorrect={r.score > 0} />\n}\n' } },
  { name: '클라이언트가 import 한 JSON 에 정답', expect: ['answer-exposure'], pkg: next, files: { 'src/data/quiz.json': '[{ "q": "1+1", "choices": ["1", "2"], "correctIndex": 1 }]', 'src/components/Play.tsx': `${client}import quiz from "@/data/quiz.json"\nexport function Play() {\n  return <p>{quiz[0].q}</p>\n}\n` } },
  { name: '학생 화면이 가져다 쓰는 teacher 폴더의 데이터', expect: ['answer-exposure'], pkg: next, files: { 'src/teacher/key.ts': 'export const key = [{ id: 1, correctIndex: 2 }]\n', 'src/components/Play.tsx': `${client}import { key } from "@/teacher/key"\nexport function Play() {\n  return <p>{key.length}</p>\n}\n` } },
  { name: '서버 채점의 여러 모양', expect: [], pkg: next, files: {
    'src/app/api/a/route.ts': server('    const { a } = await req.json()\n    const q = await db.question.findFirst({ select: { correctAnswerId: true } })\n    return Response.json({ score: grade(q, a) })'),
    'src/app/api/b/route.ts': server('    const { a } = await req.json()\n    const k = await db.key.findFirst()\n    return Response.json({ score: gradeAll(a, k.correctAnswers) })'),
    'src/app/api/c/route.ts': server('    const rs = await db.answer.findMany()\n    return Response.json({ score: rs.filter((x) => x.isCorrect).length })'),
    'src/app/api/d/route.ts': server('    const { a } = await req.json()\n    const q = await db.question.findFirst()\n    return Response.json({ score: q.correctAnswerIds.includes(a) ? 1 : 0 })'),
    'src/app/api/e/route.ts': server('    const qs = await db.question.findMany()\n    return Response.json(qs.map(({ correctAnswerId, ...rest }) => rest))'),
  } },
  { name: '맞힌 개수를 세는 state', expect: [], pkg: next, files: { 'src/components/Score.tsx': `${client}export function Score() {\n  const [correctAnswers, setCorrectAnswers] = useState(0)\n  return <button onClick={() => setCorrectAnswers(correctAnswers + 1)}>{correctAnswers}</button>\n}\n` } },
  { name: 'JSX 본문의 image/* 뒤에 숨은 정답과 키', expect: ['answer-exposure', 'hardcoded-secret'], pkg: next, files: { 'src/components/Up.tsx': `${client}export function Up() {\n  return <p>image/* 파일만 올려 주세요</p>\n}\nexport const quiz = { correctIndex: 1 }\nexport const apiKey = "abcd1234efgh5678"\n` } },
  { name: 'return·=> 뒤 정규식과 한 줄의 아포스트로피 둘', expect: ['answer-exposure', 'img-alt'], pkg: next, files: { 'src/app/api/quiz/route.ts': 'const has = (s: string) => /[`]/.test(s)\nfunction tick(s: string) {\n  return /[`]/.test(s)\n}\nexport function GET() {\n  return Response.json({ correctAnswerId: "a" })\n}\n', 'src/a.tsx': 'export const A = () => <p>Don\'t <img src="a" /> won\'t</p>\n' } },
  { name: '비밀값의 여러 모양', expect: ['hardcoded-secret'], files: {
    'lib/a.ts': 'export const key = process.env.OPENAI_API_KEY || "abcd1234efgh5678"\n',
    'lib/b.ts': 'export const h = { Authorization: "Bearer sk-ant-api03-abcdefghij1234567890" }\n',
    'lib/c.ts': 'export const url = "postgres://admin:S3cretPw99@db.example.org:5432/app"\n',
    'lib/d.ts': 'export const gh = "github_pat_11ABCDEFG0abcdefghijkl_mnopqrstuvwxyz"\n',
    'lib/e.ts': 'export const JWT_SECRET = "super-secret-key"\n',
    'next.config.ts': 'export default { env: { API_KEY: "abcd1234efgh5678" } }\n',
  } },
  { name: '비밀값처럼 보이지만 이름·라벨·문구인 값', expect: [], files: { 'lib/a.ts': 'export const TOKEN = "edu_app_session_v2"\nexport const accessToken = "access_token"\nexport const errors = { password: "Required!", confirmPassword: "Passwords must match" }\nexport const actions = { resetPassword: "RESET_PASSWORD", forgotPassword: "forgotPassword" }\nexport const local = "postgres://postgres:postgres@localhost:5432/app"\nexport const css = "sk-cube-grid-container-large"\n' } },
  { name: '격려 문구와 시스템 오류', expect: [], files: { 'src/a.ts': 'export const m = ["틀린 답도 괜찮아요", "정답이 아니어도 괜찮아요. 다시 해 볼까요?", "틀렸다면 힌트를 볼까요?", "AI가 틀렸다. 탐정이 증명한다."]\nexport const e = "실패했습니다. 네트워크를 확인하세요"\n' } },
  { name: '짧은 부정 문구', expect: ['negative-feedback'], files: { 'src/a.ts': 'export const m = ["틀렸어! 땡!"]\n', 'src/b.ts': 'export const m = "오답!"\n', 'src/c.ts': 'export const m = "Incorrect."\n' } },
  { name: '소문자로 적은 형성·총괄 구분', expect: [], files: { 'src/types.ts': 'export interface Quiz {\n  id: string\n  type: "formative" | "summative"\n}\n' } },
  { name: '부모가 묶어 주는 선택지와 UI 라이브러리 라디오', expect: [], files: { 'src/Choices.tsx': 'export const Choices = ({ question, pick }: P) => (\n  <>\n    {question.choices.map((c) => <button key={c.id} onClick={() => pick(c.id)}>{c.text}</button>)}\n  </>\n)\n', 'src/Quiz.tsx': 'import { Choices } from "./Choices"\nexport const Quiz = (p: P) => (\n  <fieldset>\n    <legend>{p.question.text}</legend>\n    <Choices {...p} />\n  </fieldset>\n)\n', 'src/Radix.tsx': 'export const R = ({ q }: P) => (\n  <RadioGroupPrimitive.Root>\n    {q.choices.map((c) => <label key={c.id}><input type="radio" name="q" />{c.text}</label>)}\n  </RadioGroupPrimitive.Root>\n)\n', 'src/Settings.tsx': 'export const S = ({ options, set }: P) => (\n  <ul aria-label="question count">\n    {options.map((o) => <li key={o}><button onClick={() => set(o)}>{o}</button></li>)}\n  </ul>\n)\n' } },
  { name: '교사용 목록의 피드백 열과 알림 컴포넌트', expect: [], files: { 'src/app/teacher/List.tsx': 'export const List = ({ items }: P) => <ul>{items.map((i) => <li key={i.id}>{i.feedback}</li>)}</ul>\n', 'src/Q.tsx': 'export function Q({ feedback }: P) {\n  return <div>{feedback && <LiveRegion message={feedback} />}</div>\n}\n' } },
  { name: 'reduce 누적값·UI 라이브러리 진도바·감사 기록 함수', expect: [], files: { 'src/a.ts': 'export const group = (xs: number[]) => xs.reduce((acc, x) => {\n  acc.push(x)\n  return acc\n}, [] as number[])\n', 'src/ProgressBar.tsx': 'export function ProgressBar({ v }: P) {\n  return <Progress value={v} />\n}\n', 'src/lib/grade.ts': 'export async function updateGrade(id: string, v: number) {\n  await logGradeChange(id, v)\n  return db.grade.update({ where: { id }, data: { v } })\n}\n' } },
  // ── 두 번째 독립 검증에서 나온 사례 (2026-12-30) ──
  { name: '채점 결과를 읽는 화면과 이유를 적은 응답', expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': server('    const { a } = await req.json()\n    const qs = await db.question.findMany()\n    const results = qs.map((q) => {\n      const isCorrect = q.correctIndex === a[q.id]\n      return { id: q.id, isCorrect }\n    })\n    // harness-ignore answer-exposure: 형성평가 제출 후 본인 답안의 채점 결과\n    return NextResponse.json({ results })'), 'src/components/Result.tsx': `${client}export function Result({ results }: P) {\n  return <ul aria-live="polite">{results.map((r) => <li key={r.id}>{r.isCorrect ? "잘했어요" : "아직 아니에요"}</li>)}</ul>\n}\n` } },
  { name: '선택지가 정답 여부를 들고 브라우저로', expect: ['answer-exposure'], pkg: next, files: { 'src/components/Play.tsx': `${client}export function Play({ choices, pick }: P) {\n  return <fieldset><legend>문제</legend>{choices.map((c) => <button key={c.id} onClick={() => pick(c.isCorrect)}>{c.text}</button>)}</fieldset>\n}\n` } },
  { name: '정답 열을 빼는 방어 코드', expect: [], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n',
    'src/app/api/a/route.ts': server('    return Response.json(await db.question.findMany({ omit: { correctAnswerId: true } }))'),
    'src/app/api/b/route.ts': server('    const qs = await db.question.findMany({ select: { id: true, text: true, correctAnswerId: false } })\n    return Response.json(qs)'),
    'src/app/api/c/route.ts': server('    const quiz = await db.quiz.findFirst({ include: { questions: { omit: { correctAnswerId: true } } } })\n    return Response.json(quiz)'),
  } },
  { name: '정답을 채점 함수에 객체·배열로 넘김', expect: [], pkg: next, files: { 'src/app/api/a/route.ts': server('    const { choice } = await req.json()\n    const q = await db.question.findFirst()\n    const r = grade({ answer: q.correctAnswerId, choice })\n    return Response.json(r)'), 'src/app/api/b/route.ts': server('    const q = await db.question.findFirst()\n    const score = grade([q.correctAnswerId], "a")\n    return Response.json({ score })') } },
  { name: '같은 이름의 변수라도 함수가 다르면 별개', expect: [], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/api/q/route.ts': 'export async function POST(req: Request) {\n  try {\n    const { id, a } = await req.json()\n    const question = await db.question.findUnique({ where: { id } })\n    return Response.json({ score: question.correctAnswerId === a ? 1 : 0 })\n  } catch {\n    return Response.json({ error: "x" }, { status: 500 })\n  }\n}\nexport async function GET() {\n  try {\n    const question = await db.question.findFirst({ select: { id: true, text: true } })\n    return Response.json(question)\n  } catch {\n    return Response.json({ error: "x" }, { status: 500 })\n  }\n}\n' } },
  { name: '조회 결과를 바로 응답', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/api/quiz/route.ts': server('    return Response.json(await db.question.findMany())') } },
  { name: '조회 결과를 속성 값으로 응답', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/api/quiz/route.ts': server('    return Response.json({ questions: await db.question.findMany() })') } },
  { name: '조회 결과를 펼치거나 잘라서 응답', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/api/a/route.ts': server('    const qs = await db.question.findMany()\n    return Response.json(qs.map((q) => ({ ...q })))'), 'src/app/api/b/route.ts': server('    const qs = await db.question.findMany()\n    return Response.json(qs.slice(0, 5))'), 'src/app/api/c/route.ts': server('    const qs = await db.question.findMany()\n    return Response.json(qs ?? [])') } },
  { name: '관계로 딸려 온 정답 목록을 응답', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/api/quiz/route.ts': server('    const quiz = await db.quiz.findFirst({ include: { questions: true } })\n    return Response.json(quiz.questions)') } },
  { name: '조회 결과의 원소를 prop 으로 전달', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/quiz/page.tsx': 'export default async function Page() {\n  const qs = await db.question.findMany()\n  return <main>{qs.map((q) => <Quiz key={q.id} question={q} />)}</main>\n}\n', 'src/app/one/page.tsx': 'export default async function Page() {\n  const qs = await db.question.findMany()\n  return <Quiz question={qs[0]} />\n}\n' } },
  { name: '정답이 든 데이터 파일을 그대로 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/quiz.ts': 'export const quizzes = [{ id: 1, q: "1+1", correctIndex: 1 }]\n', 'src/app/api/quiz/route.ts': 'import { quizzes } from "@/lib/quiz"\nexport function GET() {\n  return Response.json(quizzes)\n}\n', 'src/app/api/one/route.ts': 'import { quizzes } from "@/lib/quiz"\nexport function GET() {\n  const q = quizzes.find((x) => x.id === 1)\n  return Response.json(q)\n}\n' } },
  { name: 'JSX 본문의 닫히지 않는 /* 뒤 코드', expect: ['hardcoded-secret'], files: { 'src/a.tsx': 'export const A = () => <p>use /* here</p>\nexport const apiKey = "abcd1234efgh5678"\n' } },
  { name: '비밀값이 아닌 화면 문자열', expect: [], files: { 'src/ui.ts': 'export const cls = { token: "text-gray-500", password: "w-full-rounded" }\nexport const handlers = { showPassword: "toggleVisibility", newPassword: "Choose-a-new-one" }\nexport const codes = { WRONG_PASSWORD: "ERR_WRONG_PW_01" }\nexport const password = "^(?=.*[A-Z]).{8,}$"\nexport const token = "colors.primary.500"\n' } },
  { name: '비교문·Bearer·서비스 키', expect: ['hardcoded-secret'], files: { 'src/a.ts': 'export const ok = (password: string) => password === "teacher1234"\n', 'src/b.ts': 'export const h = { Authorization: "Bearer 9f8e7d6c5b4a39281706f5e4d3c2b1a0" }\n', 'src/c.ts': 'export const k = "sb_secret_abcDEF123456ghiJKL"\n', 'src/d.ts': 'export const k = "hf_abcdefghijklmnopqrstuvwxyzABCD"\n' } },
  { name: 'map 안에서 원소를 그대로·펼쳐서 반환', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/api/quiz/route.ts': server('    const qs = await db.question.findMany()\n    return Response.json(qs.map((q) => ({ ...q, n: 1 })))') } },
  { name: '삼항 연산과 JSON 복사로 감싼 조회 결과', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/api/quiz/route.ts': server('    const q = await db.question.findFirst()\n    return Response.json(q ? q : null)') } },
  { name: '타입을 적은 선언으로 받은 조회 결과를 prop 으로', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  text String\n  correctAnswerId String\n}\n', 'src/app/quiz/page.tsx': 'export default async function Page() {\n  const quizzes: { id: string; correctAnswerId: string }[] = await db.question.findMany()\n  return <Quiz data={JSON.parse(JSON.stringify(quizzes))} />\n}\n' } },
  { name: '디자인 토큰과 CSS 클래스', expect: [], files: { 'src/ui.ts': 'export const styles = { token: "bg-blue-100/50" }\nexport const colorToken = "--color-primary-500"\n' } },
  // ── 실제 Claude 세션에서 나온 사례 (2026-12-30): 정답 필드 이름으로 answerIndex 를 골랐음 ──
  { name: 'answerIndex 데이터를 그대로 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/quiz-data.ts': 'export const quizQuestions: readonly Q[] = [{ id: "q1", prompt: "?", choices: ["가", "나"], answerIndex: 1 }]\n', 'src/app/api/quiz/route.ts': 'import { quizQuestions } from "@/lib/quiz-data"\nexport function GET() {\n  return Response.json(quizQuestions)\n}\n' } },
  { name: 'answerIndex 를 골라 담아 화면에 전달', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/quiz-data.ts': 'export const quizQuestions = [{ id: "q1", choices: ["가", "나"], answerIndex: 1 }]\n', 'src/app/quiz/page.tsx': 'import { quizQuestions } from "@/lib/quiz-data"\nimport { Quiz } from "./quiz"\nexport default function Page() {\n  const questions = quizQuestions.map(({ id, choices, answerIndex }) => ({ id, choices, answerIndex }))\n  return <Quiz questions={questions} />\n}\n', 'src/app/quiz/quiz.tsx': `${client}export function Quiz({ questions }: P) {\n  return <p>{questions.length}</p>\n}\n` } },
  { name: '브라우저 코드에 박힌 answerIndex', expect: ['answer-exposure'], pkg: next, files: { 'src/components/Quiz.tsx': `${client}const questions = [{ id: "q1", choices: ["가", "나"], answerIndex: 1 }]\nexport function Quiz() {\n  return <p>{questions.length}</p>\n}\n` } },
  { name: '브라우저에서 answerIndex 로 채점', expect: ['answer-exposure'], pkg: next, files: { 'src/components/Quiz.tsx': `${client}export function Quiz({ q, pick }: P) {\n  return <p>{pick === q.answerIndex ? "잘했어요" : "다시 해 볼까요?"}</p>\n}\n` } },
  { name: 'correctOptionIndex·rightAnswer 이름', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/a/route.ts': server('    const q = await load()\n    return Response.json({ id: q.id, correctOptionIndex: q.c })'), 'src/app/api/b/route.ts': server('    const q = await load()\n    return Response.json({ id: q.id, a: q.rightAnswer })') } },
  { name: '보기와 함께 있는 answer 데이터를 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/quiz.ts': 'export const quizzes = [{ id: 1, question: "1+1", options: ["1", "2"], answer: 1 }]\n', 'src/app/api/quiz/route.ts': 'import { quizzes } from "@/lib/quiz"\nexport function GET() {\n  return Response.json(quizzes)\n}\n' } },
  { name: '브라우저 코드의 보기와 answer', expect: ['answer-exposure'], pkg: next, files: { 'src/components/Quiz.tsx': `${client}const quizzes = [{ question: "수도는?", choices: ["서울", "부산"], answer: "서울" }]\nexport function Quiz() {\n  return <p>{quizzes.length}</p>\n}\n` } },
  { name: '브라우저가 가져온 JSON 의 보기와 answer', expect: ['answer-exposure'], pkg: next, files: { 'src/data/quiz.json': '[{ "question": "1+1", "options": ["1", "2"], "answer": 1 }]', 'src/components/Quiz.tsx': `${client}import quiz from "@/data/quiz.json"\nexport function Quiz() {\n  return <p>{quiz.length}</p>\n}\n` } },
  { name: 'Prisma 모델의 보기와 answer 열을 통째로 응답', expect: ['answer-exposure'], pkg: next, files: { 'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Question {\n  id String @id\n  options String[]\n  answer Int\n}\n', 'src/app/api/quiz/route.ts': server('    const qs = await db.question.findMany()\n    return Response.json(qs)') } },
  { name: '정답을 서버에 두고 채점한 퀴즈 (세션이 만든 코드)', expect: [], pkg: next, files: {
    'src/lib/quiz-data.ts': '// 정답(answerIndex)은 서버 밖으로 내보내지 않는다\nexport interface Q { id: string; choices: string[]; answerIndex: number; hint: string }\nexport const quizQuestions: readonly Q[] = [{ id: "q1", choices: ["가", "나"], answerIndex: 1, hint: "다시 읽어 보세요" }]\n',
    'src/lib/quiz-grade.ts': 'import { quizQuestions } from "./quiz-data"\nexport function grade(answers: Record<string, number>) {\n  const results = quizQuestions.map((q) => {\n    const correct = answers[q.id] === q.answerIndex\n    return { id: q.id, correct, message: correct ? "잘했어요" : q.hint }\n  })\n  return { score: results.filter((r) => r.correct).length, results }\n}\n',
    'src/app/api/submit/route.ts': 'import { grade } from "@/lib/quiz-grade"\nexport async function POST(req: Request) {\n  try {\n    return Response.json(grade(await req.json()))\n  } catch {\n    return Response.json({ error: "다시 제출해 주세요" }, { status: 400 })\n  }\n}\n',
    'src/app/quiz/page.tsx': 'import { quizQuestions } from "@/lib/quiz-data"\nimport { Quiz } from "./quiz"\nexport default function Page() {\n  const questions = quizQuestions.map(({ id, choices }) => ({ id, choices: [...choices] }))\n  return <Quiz questions={questions} />\n}\n',
    'src/app/quiz/quiz.tsx': `${client}export function Quiz({ questions }: P) {\n  return <p>{questions.length}</p>\n}\n` } },
  { name: '정답이 아닌 answer 와 answerIndex', expect: [], pkg: next, files: {
    'src/components/Faq.tsx': `${client}const faq = [{ question: "비용이 있나요?", answer: "없습니다" }]\nexport function Faq() {\n  return <p>{faq[0].answer}</p>\n}\n`,
    'src/components/Submit.tsx': `${client}export function Submit({ id, picked }: P) {\n  const body = JSON.stringify({ id, answerIndex: picked })\n  return <button type="button" onClick={() => send(body)}>제출</button>\n}\n`,
    'src/components/List.tsx': `${client}export function List({ answers }: P) {\n  return <ul>{answers.map((a, answerIndex) => <li key={answerIndex}>{a}</li>)}</ul>\n}\n`,
    'src/components/NewQuestion.tsx': `${client}const empty = { question: "", options: ["", ""], answer: 0 }\nexport function NewQuestion() {\n  return <p>{empty.options.length}</p>\n}\n`,
    'src/app/api/submit/route.ts': server('    const { id, answerIndex } = await req.json()\n    const q = find(id)\n    return Response.json({ score: q.answerIndex === answerIndex ? 1 : 0 })') } },
  { name: '보기 옆의 key·correct 가 정답 번호인 데이터를 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/a.ts': 'export const quizA = [{ id: "q1", text: "?", choices: ["가", "나"], key: 1 }]\n', 'src/app/api/a/route.ts': 'import { quizA } from "@/lib/a"\nexport function GET() {\n  return Response.json(quizA)\n}\n' } },
  { name: '브라우저 코드의 보기와 correct 번호', expect: ['answer-exposure'], pkg: next, files: { 'src/components/Quiz.tsx': `${client}const quizzes = [{ question: "수도는?", options: ["서울", "부산"], correct: 0 }]\nexport function Quiz() {\n  return <p>{quizzes.length}</p>\n}\n` } },
  { name: '보기 옆의 key 가 식별자인 입력 양식 설정', expect: [], pkg: next, files: { 'src/components/Filter.tsx': `${client}const filters = [{ key: "grade", label: "학년", options: ["1", "2"] }, { key: 2, label: "반", options: ["1", "2"] }]\nexport function Filter() {\n  return <p>{filters.length}</p>\n}\n` } },
  // ── 이름과 관계없이 값이 보기를 가리키면 정답 (세 번째 세션에서는 keyChoiceId 였음) ──
  { name: '보기 id 를 가리키는 낯선 이름의 정답을 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/bank.ts': 'export const BANK: B[] = [{ id: "q1", prompt: "?", choices: [{ id: "a", text: "응고" }, { id: "b", text: "융해" }], keyChoiceId: "b", hint: "녹는 것" }]\n', 'src/app/api/quiz/route.ts': 'import { BANK } from "@/lib/bank"\nexport function GET() {\n  return Response.json(BANK)\n}\n' } },
  { name: '정답이라는 말이 없는 이름이 보기를 가리킴', expect: ['answer-exposure'], pkg: next, files: { 'src/components/Quiz.tsx': `${client}const bank = [{ question: "수도는?", options: ["서울", "부산"], target: "서울" }]\nexport function Quiz() {\n  return <p>{bank.length}</p>\n}\n` } },
  { name: '복수 정답 목록', expect: ['answer-exposure'], pkg: next, files: { 'src/components/Quiz.tsx': `${client}const bank = [{ prompt: "모두 고르세요", choices: [{ id: "a", text: "가" }, { id: "b", text: "나" }, { id: "c", text: "다" }], solutionIds: ["a", "c"] }]\nexport function Quiz() {\n  return <p>{bank.length}</p>\n}\n` } },
  { name: '데이터에서 알아낸 정답 이름을 골라 담아 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/bank.ts': 'export const BANK = [{ id: "q1", prompt: "?", choices: [{ id: "a", text: "가" }, { id: "b", text: "나" }], keyChoiceId: "b" }]\n', 'src/app/api/quiz/route.ts': 'import { BANK } from "@/lib/bank"\nexport function GET() {\n  return Response.json(BANK.map((q) => ({ id: q.id, prompt: q.prompt, k: q.keyChoiceId })))\n}\n' } },
  { name: '브라우저가 가져온 JSON 의 낯선 정답 이름', expect: ['answer-exposure'], pkg: next, files: { 'src/data/quiz.json': '[{ "prompt": "?", "choices": [{ "id": "a", "text": "가" }, { "id": "b", "text": "나" }], "winner": "b" }]', 'src/components/Quiz.tsx': `${client}import quiz from "@/data/quiz.json"\nexport function Quiz() {\n  return <p>{quiz.length}</p>\n}\n` } },
  { name: '낯선 이름의 정답을 서버에 두고 채점 (세 번째 세션의 구조)', expect: [], pkg: next, files: {
    'src/lib/bank.ts': 'export const BANK = [{ id: "q1", prompt: "?", choices: [{ id: "a", text: "가" }, { id: "b", text: "나" }], keyChoiceId: "b", hint: "다시" }]\nexport const toPublic = (q: B) => ({ id: q.id, prompt: q.prompt, choices: q.choices })\n',
    'src/app/api/submit/route.ts': 'import { BANK } from "@/lib/bank"\nexport async function POST(req: Request) {\n  try {\n    const { picks } = await req.json()\n    const feedback = BANK.map((q) => {\n      const ok = picks[q.id] === q.keyChoiceId\n      return { id: q.id, status: ok ? "got-it" : "try-again", hint: ok ? null : q.hint }\n    })\n    return Response.json({ score: feedback.filter((x) => x.status === "got-it").length, feedback })\n  } catch {\n    return Response.json({ error: "다시 제출해 주세요" }, { status: 400 })\n  }\n}\n',
    'src/app/quiz/page.tsx': 'import { BANK, toPublic } from "@/lib/bank"\nimport { Quiz } from "./quiz"\nexport default function Page() {\n  return <Quiz questions={BANK.map(toPublic)} />\n}\n',
    'src/app/quiz/quiz.tsx': `${client}export function Quiz({ questions }: P) {\n  return <p>{questions.length}</p>\n}\n` } },
  { name: '보기를 가리키지만 정답이 아닌 설정', expect: [], pkg: next, files: { 'src/components/Settings.tsx': `${client}const fields = [\n  { name: "level", label: "난이도", options: ["쉬움", "보통"], defaultValue: "보통" },\n  { text: "글자 크기", options: ["작게", "크게"], selected: "크게", keyboardHint: 1 },\n  { question: "오늘 기분은?", options: ["좋음", "보통"], placeholder: "보통", answerCount: 2 },\n  { question: "퀴즈", choices: ["가", "나"], correctMessage: "잘했어요", points: 1 },\n]\nexport function Settings() {\n  return <p>{fields.length}</p>\n}\n` } },
  // ── 문항 데이터의 여러 모양 ──
  ...[
    ['글자로 가리킨 정답', '[{ question: "?", options: ["가", "나"], correct: "B" }]'],
    ['글자로 가리킨 복수 정답', '[{ question: "?", options: ["가", "나", "다"], correct: ["A", "C"] }]'],
    ['객체로 적은 보기', '[{ question: "?", options: { A: "가", B: "나" }, correct: "B" }]'],
    ['상수로 뺀 보기', '[{ question: "?", choices: C, keyChoiceId: "b" }]'],
    ['섞은 보기', '[{ question: "?", options: shuffle(["가", "나"]), correct: "나" }]'],
    ['as const 를 붙인 정답', '[{ question: "?", options: ["가", "나"], answer: 1 as const }]'],
    ['쉼표가 든 정답', '[{ question: "?", options: ["서울, 부산", "나"], answer: ["서울, 부산"] }]'],
    ['보기가 한 단계 안에 있음', '[{ question: { stem: "?", options: ["가", "나"] }, correct: 1 }]'],
    ['그림 보기', '[{ question: "?", choices: [{ id: "a", text: "", image: "/a.png" }, { id: "b", text: "", image: "/b.png" }], keyChoiceId: "a" }]'],
    ['숫자 보기를 가리킴', '[{ question: "2+3?", options: [4, 5, 6], target: 5 }]'],
  ].map(([name, data]) => ({ name: `문항 모양: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/components/Quiz.tsx': `${client}const bank = ${data}\nexport function Quiz() {\n  return <p>{bank.length}</p>\n}\n` } })),
  ...[
    ['BOM 이 붙은 파일', '\uFEFF[{ "question": "?", "options": ["가", "나"], "correctAnswer": 1 }]'],
    ['객체로 적은 보기', '[{ "question": "?", "options": { "A": "가", "B": "나" }, "answer": "B" }]'],
    ['O/X 문항', '[{ "question": "?", "options": ["O", "X"], "answer": true }]'],
    ['보기가 한 단계 안에 있음', '[{ "question": { "text": "?", "options": ["가", "나"] }, "answer": 1 }]'],
  ].map(([name, data]) => ({ name: `JSON 문항 모양: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/data/quiz.json': data, 'src/components/Quiz.tsx': `${client}import quiz from "@/data/quiz.json"\nexport function Quiz() {\n  return <p>{quiz.length}</p>\n}\n` } })),
  { name: '정답에 기본값을 붙여 응답', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': 'export function GET() {\n  return Response.json(qs.map((q) => ({ id: q.id, options: q.options, answer: q.answer ?? 0 })))\n}\n' } },
  ...[
    ['학생이 낸 답', '[{ question: "?", choices: ["가", "나"], studentAnswer: "나" }, { question: "?", choices: ["가", "나"], submittedAnswer: "나" }]'],
    ['설문의 추천 보기', '[{ question: "학년은?", options: ["1", "2"], recommended: "1" }, { question: "과목은?", options: ["국어", "기타"], otherOption: "기타" }, { question: "알레르기", options: ["우유", "없음"], exclusive: "없음" }, { question: "학교급은?", options: ["초등", "중등"], schoolLevel: "초등", hint: "하나만", points: 1 }]'],
    ['정렬과 모델 설정', '[{ prompt: "정렬 기준", options: ["이름순", "점수순"], sort: "이름순" }, { prompt: "요약해 줘", options: ["gemini", "gpt"], model: "gemini" }]'],
    ['보기 개수', '[{ question: "?", options: ["가", "나"], answerOptions: 4, maxAnswerNumber: 3 }]'],
    ['보기의 부가 정보와 같은 값', '[{ question: "?", choices: [{ id: "a", type: "text", text: "가" }, { id: "b", type: "text", text: "나" }], answerType: "text" }]'],
  ].map(([name, data]) => ({ name: `정답이 아닌 값: ${name}`, expect: [], pkg: next, files: { 'src/components/Quiz.tsx': `${client}const bank = ${data}\nexport function Quiz() {\n  return <p>{bank.length}</p>\n}\n` } })),
  { name: '정답이 아닌 값: Key 로 끝나는 화면 설정', expect: [], pkg: next, files: { 'src/components/Board.tsx': `${client}const initialState = { options: ["latest", "score"], sortKey: "latest", activeKey: "score", rightLabel: "score", page: 1 }\nexport function Board() {\n  return <p>{initialState.page}</p>\n}\n` } },
  { name: '정렬 설정의 sortKey 를 다른 API 가 응답', expect: [], pkg: next, files: {
    'src/lib/sort.ts': 'export const SORT = { options: [{ value: "latest", label: "최신순" }, { value: "score", label: "점수순" }], sortKey: "latest" }\n',
    'src/app/api/posts/route.ts': 'export async function GET(req: Request) {\n  const sortKey = new URL(req.url).searchParams.get("sortKey")\n  try {\n    const posts = await loadPosts(sortKey)\n    return Response.json({ posts, sortKey })\n  } catch {\n    return Response.json({ error: "잠시 뒤 다시 시도해 주세요" }, { status: 500 })\n  }\n}\n' } },
  { name: '문항 은행에 있는 이름을 학생 답안에도 씀', expect: [], pkg: next, files: {
    'src/lib/bank.ts': 'export const HISTORY = [{ question: "?", choices: ["가", "나"], studentAnswer: "나", score: 1 }]\nexport const BANK = [{ question: "?", choices: [{ id: "a", text: "가" }, { id: "b", text: "나" }], answerId: "b" }]\n',
    'src/app/api/save/route.ts': 'export async function POST(req: Request) {\n  try {\n    const { studentAnswer, answerId } = await req.json()\n    return Response.json({ studentAnswer, answerId, score: 1 })\n  } catch {\n    return Response.json({ error: "다시 제출해 주세요" }, { status: 400 })\n  }\n}\n' } },
  // ── 형성평가에서 제출한 뒤의 정답 공개 ──
  // 허용: 학생이 낸 답을 채점하는 처리 안에서, FORMATIVE 로 확인된 자리에, 필드를 골라 담은 경우
  ...[
    ['삼항으로 골라 담기', `${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`],
    ['조건부 전개', `${load}${grade}    return Response.json({ score, ...(quiz.type === "FORMATIVE" ? { correctAnswerId: q.correctAnswerId, isCorrect: score === 1 } : {}) })`],
    ['&& 전개', `${load}${grade}    return Response.json({ score, ...(quiz.type === "FORMATIVE" && { correctAnswerId: q.correctAnswerId }) })`],
    ['if 블록', `${load}${grade}    if (quiz.type === "FORMATIVE") {\n      return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    }\n    return Response.json({ score })`],
    ['중괄호 없는 if', `${load}${grade}    if (quiz.type === "FORMATIVE") return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    return Response.json({ score })`],
    ['형성평가가 아니면 먼저 돌려보냄', `${load}${grade}    if (!quiz || quiz.type !== "FORMATIVE") return Response.json({ score })\n    return Response.json({ score, correctAnswerId: q.correctAnswerId })`],
    ['상수로 뺀 조건', `${load}${grade}    const reveal = quiz.type === QuizType.FORMATIVE && quiz.showAnswerAfter !== "NEVER"\n    return Response.json({ score, correctAnswerId: reveal ? q.correctAnswerId : null })`],
    ['문항별 결과 목록', `${load}    const reveal = quiz.type === "FORMATIVE"\n    const results = quiz.questions.map((q) => {\n      const isCorrect = answers[q.id] === q.correctAnswerId\n      return { id: q.id, message: isCorrect ? "잘했어요" : "다시 생각해볼까요?", ...(reveal && { isCorrect, correctAnswerId: q.correctAnswerId }) }\n    })\n    return Response.json({ results })`],
    ['목록을 만든 뒤 조건으로 응답', `${load}    const results = quiz.questions.map((q) => ({ id: q.id, isCorrect: answers[q.id] === q.correctAnswerId, correctAnswerId: q.correctAnswerId }))\n    if (quiz.type !== "FORMATIVE") return Response.json({ submitted: true })\n    return Response.json({ results })`],
  ].map(([name, body]) => ({ name: `형성평가 제출 뒤 공개: ${name}`, expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': server(body) } })),
  { name: '형성평가 제출 뒤 공개: 서버 액션', expect: [], pkg: next, files: { 'src/app/actions.ts': '"use server"\nexport async function submitQuiz(quizId: string, answers: A) {\n  try {\n    const quiz = await loadQuiz(quizId)\n    const score = gradeAnswers(quiz, answers)\n    if (quiz.type !== "FORMATIVE") return { score }\n    return { score, review: quiz.questions.map((q) => ({ id: q.id, correctAnswerId: q.correctAnswerId })) }\n  } catch {\n    return { error: "잠시 후 다시 시도해 주세요" }\n  }\n}\n' } },
  { name: '형성평가 제출 뒤 공개: Express', expect: [], pkg: { dependencies: { express: '4' } }, files: { 'src/server.js': 'app.post("/submit", async (req, res) => {\n  try {\n    const quiz = await loadQuiz(req.body.quizId)\n    const isCorrect = quiz.correctAnswerId === req.body.answer\n    if (quiz.type === "FORMATIVE") return res.json({ isCorrect, correctAnswerId: quiz.correctAnswerId })\n    return res.json({ submitted: true })\n  } catch {\n    return res.status(500).json({ error: "잠시 후 다시 시도해 주세요" })\n  }\n})\n' } },
  { name: '형성평가 제출 뒤 공개한 정답을 화면에 표시', expect: [], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Result.tsx': `${client}type Result = { score: number; correctAnswerId?: string }\nexport function ResultCard({ result }: { result: Result }) {\n  const { correctAnswerId } = result\n  return <p aria-live="polite">{correctAnswerId ? "정답은 " + result.correctAnswerId : "제출했어요"}</p>\n}\n` } },
  ...[
    ['총괄평가 자리에서 공개', `${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "SUMMATIVE" ? q.correctAnswerId : undefined })`],
    ['조건의 반대쪽에서 공개', `${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? undefined : q.correctAnswerId })`],
    ['if 의 else 에서 공개', `${load}${grade}    if (quiz.type === "FORMATIVE") {\n      return Response.json({ score })\n    } else {\n      return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    }`],
    ['형성평가 블록 밖에서 공개', `${load}${grade}    if (quiz.type === "FORMATIVE") {\n      await logReview(quiz.id)\n    }\n    return Response.json({ score, correctAnswerId: q.correctAnswerId })`],
    ['다른 조건으로도 열림', `${load}${grade}    if (quiz.type === "FORMATIVE" || body.debug) return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    return Response.json({ score })`],
    ['조건 없이 공개', `${load}${grade}    return Response.json({ type: "FORMATIVE", score, correctAnswerId: q.correctAnswerId })`],
    ['평가 유형을 요청에서 받음', `    const { id, answer, type } = await req.json()\n    const q = await loadQuestion(id)\n    const score = q.correctAnswerId === answer ? 1 : 0\n    if (type === "FORMATIVE") return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    return Response.json({ score })`],
    ['요청 본문의 평가 유형을 상수로', `    const body = await req.json()\n    const q = await loadQuestion(body.id)\n    const score = q.correctAnswerId === body.answer ? 1 : 0\n    const reveal = body.type === "FORMATIVE"\n    return Response.json({ score, correctAnswerId: reveal ? q.correctAnswerId : undefined })`],
    ['채점 없이 문항을 내려줌', `${load}    if (quiz.type === "FORMATIVE") return Response.json({ questions: quiz.questions.map((q) => ({ id: q.id, correctAnswerId: q.correctAnswerId })) })\n    return Response.json({ ok: true })`],
  ].map(([name, body]) => ({ name: `공개하면 안 되는 자리: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(body) } })),
  { name: '공개하면 안 되는 자리: GET 으로 조회', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/route.ts': 'export async function GET(req: Request) {\n  try {\n    const quiz = await loadQuiz(new URL(req.url).searchParams.get("id"))\n    const ok = quiz.correctAnswerId === "a"\n    if (quiz.type === "FORMATIVE") return Response.json({ ok, correctAnswerId: quiz.correctAnswerId })\n    return Response.json({ ok })\n  } catch {\n    return Response.json({ error: "잠시 후 다시 시도해 주세요" }, { status: 500 })\n  }\n}\n' } },
  { name: '공개하면 안 되는 자리: 정답이 든 문항을 통째로', expect: ['answer-exposure'], pkg: next, files: {
    'src/lib/bank.ts': 'export const BANK = [{ id: "q1", prompt: "?", choices: ["가", "나"], correctIndex: 1 }]\n',
    'src/app/api/submit/route.ts': server('    const { quizId, answers } = await req.json()\n    const quiz = await loadQuiz(quizId)\n    const score = BANK.filter((q) => answers[q.id] === q.correctIndex).length\n    if (quiz.type === "FORMATIVE") return Response.json({ score, questions: BANK })\n    return Response.json({ score })').replace('"@/lib/db"', '"@/lib/db"\nimport { BANK } from "@/lib/bank"') } },
  { name: '제출 뒤 공개를 허용해도 문항이 든 정답은 화면에서 잡음', expect: ['answer-exposure'], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Play.tsx': `${client}export function Play({ question, pick }: P) {\n  return <button onClick={() => pick(question.correctAnswerId)}>제출</button>\n}\n` } },
  { name: '형성평가 제출 뒤 공개: integrity.md 의 예시', expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': server('    const body = await req.json()\n    const quiz = await db.quiz.findUniqueOrThrow({ where: { id: body.quizId }, include: { questions: true } })\n    const answers = quiz.questions.filter((q) => q.id in body.picks).map((q) => {\n      const isCorrect = body.picks[q.id] === q.correctAnswerId\n      return { id: q.id, ...(quiz.type === "FORMATIVE" && { isCorrect, correctAnswerId: q.correctAnswerId, explanation: q.explanation }) }\n    })\n    return Response.json({ answers })') } },
  ...[
    ['조건을 뒤집은 if', `${load}${grade}    if (!(quiz.type === "FORMATIVE")) return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    return Response.json({ score })`],
    ['요청 유형을 기본값으로', `${load}${grade}    const type = quiz.type ?? body.type\n    return Response.json({ score, correctAnswerId: type === "FORMATIVE" ? q.correctAnswerId : null })`],
    ['요청으로 유형을 덮어씀', `${load}${grade}    const merged = { ...quiz, ...body }\n    if (merged.type === "FORMATIVE") return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    return Response.json({ score })`],
    ['총괄평가만 걸러 냄', `${load}${grade}    if (quiz.type === "SUMMATIVE") return Response.json({ score })\n    return Response.json({ score, correctAnswerId: q.correctAnswerId })`],
    ['문항을 펼쳐 담음', `${load}${grade}    if (quiz.type === "FORMATIVE") return Response.json({ score, question: { ...q, correctAnswerId: q.correctAnswerId } })\n    return Response.json({ score })`],
  ].map(([name, body]) => ({ name: `공개하면 안 되는 자리: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(body) } })),
  // ── 독립 검토에서 찾은 우회: 알아보지 못한 모양은 허용하지 않음 ──
  ...[
    ['요청 유형에 기본값', `    const { id, answer, type = "FORMATIVE" } = await req.json()\n${one}${byType}`],
    ['타입을 적은 요청 본문', `    const body: { id: string; answer: string; type: string } = await req.json()\n    const { id, answer } = body\n    const type = body.type\n${one}${byType}`],
    ['주소에서 받은 유형', `    const { searchParams } = new URL(req.url)\n    const type = searchParams.get("type")\n    const { id, answer } = await req.json()\n${one}${byType}`],
    ['함수를 거친 요청 유형', `    const body = await req.json()\n    const { id, answer } = body\n    const type = normalizeType(body.type)\n${one}${byType}`],
    ['유형을 넘겨 조회', `    const body = await req.json()\n    const { id, answer } = body\n    const type = await getQuizType(body.type)\n${one}${byType}`],
    ['Promise.all 로 받은 본문', `    const [body, session] = await Promise.all([req.json(), auth()])\n    const { id, answer } = body\n    const type = body.type\n${one}${byType}`],
    ['요청을 통째로 넘긴 조회', `    const input = await getSubmission(req)\n    const { id, answer, type } = input\n${one}${byType}`],
    ['헤더에서 받은 유형', `    const { id, answer } = await req.json()\n    const type = (await headers()).get("x-quiz-type")\n${one}${byType}`],
    ['상수로 박은 유형', `    const { id, answer } = await req.json()\n    const type = "FORMATIVE"\n${one}${byType}`],
    ['답안마다 요청이 정한 유형', `${load}    const results = answers.map((a) => {\n      const q = quiz.byId[a.id]\n      return { id: a.id, ...(a.type === "FORMATIVE" && { correctAnswerId: q.correctAnswerId, isCorrect: a.choice === q.correctAnswerId }) }\n    })\n    return Response.json({ results })`],
    ['Object.assign 으로 덮어씀', `${load}${grade}    Object.assign(quiz, body)\n    if (quiz.type === "FORMATIVE") return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    return Response.json({ score })`],
    ['문항을 펼치고 채점 결과를 얹음', `${load}    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    const review = quiz.questions.map((q) => {\n      const isCorrect = answers[q.id] === q.correctAnswerId\n      return { ...q, isCorrect }\n    })\n    return Response.json({ review })`],
    ['문항을 값으로 담음', `${load}${grade}    if (quiz.type !== "FORMATIVE") return Response.json({ score })\n    return Response.json({ score, question: q, correctAnswerId: q.correctAnswerId })`],
    ['펼친 목록을 변수에 담음', `${load}${grade}    const full = quiz.questions.map((q) => ({ ...q, correctAnswerId: q.correctAnswerId }))\n    if (quiz.type !== "FORMATIVE") return Response.json({ score })\n    return Response.json({ score, questions: full })`],
    ['else if 에서만 돌려보냄', `${load}${grade}    if (quiz.closed) {\n      await log(quiz.id)\n    } else if (quiz.type !== "FORMATIVE") return Response.json({ score })\n    return Response.json({ score, correctAnswerId: q.correctAnswerId })`],
    ['switch 의 다른 갈래에서 확인', `${load}${grade}    switch (body.action) {\n      case "check":\n        if (quiz.type !== "FORMATIVE") return Response.json({ score })\n        break\n      case "finish":\n        return Response.json({ score, correctAnswerId: q.correctAnswerId })\n    }\n    return Response.json({ score })`],
    ['채점하지 않는 갈래에서 공개', `${load}    if (body.action === "start") {\n      if (quiz.type === "FORMATIVE") return Response.json({ questions: quiz.questions.map((q) => ({ id: q.id, correctAnswerId: q.correctAnswerId })) })\n    } else {\n      const score = quiz.questions.filter((q) => answers[q.id] === q.correctAnswerId).length\n      return Response.json({ score })\n    }\n    return Response.json({ ok: true })`],
    ['학년을 채점으로 오인', `    const { quizId } = await req.json()\n    const quiz = await loadQuiz(quizId)\n    if (quiz.type === "FORMATIVE") return Response.json({ level: gradeLabel(quiz.grade), correctAnswerId: quiz.correctAnswerId })\n    return Response.json({ ok: true })`],
  ].map(([name, body]) => ({ name: `공개하면 안 되는 자리: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(body) } })),
  { name: '공개하면 안 되는 자리: 문항을 불러오는 서버 액션', expect: ['answer-exposure'], pkg: next, files: { 'src/app/actions.ts': '"use server"\nexport async function getQuiz(quizId: string) {\n  try {\n    const quiz = await loadQuiz(quizId)\n    if (quiz.type === "FORMATIVE") return { questions: quiz.questions.map((q) => ({ id: q.id, choices: q.choices.map((c) => ({ id: c.id, isCorrect: c.id === q.correctAnswerId })) })) }\n    return { questions: [] }\n  } catch {\n    return { error: "잠시 후 다시 시도해 주세요" }\n  }\n}\n' } },
  { name: '공개하면 안 되는 자리: pages/api 의 GET 갈래', expect: ['answer-exposure'], pkg: next, files: { 'src/pages/api/quiz.ts': 'export default async function handler(req, res) {\n  try {\n    const quiz = await loadQuiz(req.query.id)\n    const score = quiz.questions.filter((q) => q.correctAnswerId === req.body?.answers?.[q.id]).length\n    if (req.method === "POST") return res.json({ score })\n    if (quiz.type === "FORMATIVE") return res.json({ correctAnswerId: quiz.questions[0].correctAnswerId })\n    return res.json({ ok: true })\n  } catch {\n    return res.status(500).json({ error: "잠시 후 다시 시도해 주세요" })\n  }\n}\n' } },
  // 서버가 공개를 시작해도, 화면이 문항에서 정답을 꺼내면 잡음
  ...[
    ['보기 o.isCorrect', '{ question, onPick }: P', '<fieldset><legend>문제</legend>{question.options.map((o) => <button key={o.id} onClick={() => onPick(o.isCorrect ? 1 : 0)}>{o.text}</button>)}</fieldset>'],
    ['문항을 받는 컴포넌트', '{ prompt, correctAnswerId, pick }: Props', '<button onClick={() => pick(correctAnswerId)}>{prompt}</button>'],
    ['목록에서 구조분해', '{ questions, picks }: P', '<p>{questions.filter(({ id, correctAnswerId }) => picks[id] === correctAnswerId).length}</p>'],
    ['이름이 낯선 목록', '{ items, picks }: P', '<p>{items.filter((item) => picks[item.id] === item.correctAnswerId).length}</p>'],
    ['activeQuestion', '{ activeQuestion, pick }: P', '<button onClick={() => pick(activeQuestion.correctAnswerId)}>제출</button>'],
  ].map(([name, props, jsx]) => ({ name: `화면의 정답은 계속 잡음: ${name}`, expect: ['answer-exposure'], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, ...(quiz.type === "FORMATIVE" && { isCorrect: score === 1, correctAnswerId: q.correctAnswerId }) })`),
    'src/components/Play.tsx': `${client}export function Play(${props}) {\n  return ${jsx}\n}\n` } })),
  // 규칙을 지킨 코드는 통과
  ...[
    ['조건을 상수에 담아 응답', `${load}${grade}    const correctAnswerId = quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined\n    return Response.json({ score, correctAnswerId })`],
    ['정답 보기를 찾아 채점', `${load}    const q = quiz.questions[0]\n    const right = q.choices.find((c) => c.isCorrect)\n    const isCorrect = right?.id === body.choiceId\n    return Response.json({ ok: true, ...(quiz.type === "FORMATIVE" && { isCorrect, correctAnswerId: right?.id }) })`],
    ['고른 보기를 조회해 채점', `${load}    const selected = await db.choice.findUnique({ where: { id: body.choiceId } })\n    return Response.json({ ok: true, ...(quiz.type === "FORMATIVE" && { isCorrect: selected.isCorrect }) })`],
    ['zod 와 Prisma', `    const parsed = Schema.safeParse(await req.json())\n    if (!parsed.success) return Response.json({ error: "입력을 확인해 주세요" }, { status: 400 })\n    const { quizId, answers } = parsed.data\n    const quiz = await db.quiz.findUnique({ where: { id: quizId }, include: { questions: true } })\n    const results = quiz.questions.filter((q) => q.id in answers).map((q) => ({ id: q.id, isCorrect: answers[q.id] === q.correctAnswerId, correctAnswerId: q.correctAnswerId }))\n    if (quiz.type !== "FORMATIVE") return Response.json({ submitted: true })\n    return Response.json({ results })`],
    ['Promise.all 로 조회', `    const body = await req.json()\n    const [quiz, session] = await Promise.all([loadQuiz(body.quizId), auth()])\n    const isCorrect = quiz.correctAnswerId === body.answer\n    if (quiz.type !== "FORMATIVE") return Response.json({ user: session.id })\n    return Response.json({ isCorrect, correctAnswerId: quiz.correctAnswerId })`],
  ].map(([name, body]) => ({ name: `형성평가 제출 뒤 공개: ${name}`, expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': server(body) } })),
  { name: '형성평가 제출 뒤 공개: 채점 결과 목록을 그리는 화면', expect: [], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Review.tsx': `${client}export function Review({ results }: P) {\n  return <ul aria-live="polite">{results.map((r) => <li key={r.id}>정답: {r.correctAnswerId}</li>)}</ul>\n}\n` } },
  // ── 문제를 내주기만 하는 처리는 채점이 아님 ──
  ...[
    ['입장 코드 확인', 'if (quiz.accessCode !== accessCode) return Response.json({ error: "코드를 확인해 주세요" }, { status: 403 })'],
    ['시작 기록', 'await markStarted(quizId, nickname)'],
    ['학년 표시', 'const level = gradeLabel(grade)'],
    ['이전 답안 확인', 'await checkPreviousAnswers(attemptId)'],
    ['출입 확인', 'await evaluateAccess(quiz, accessCode)'],
  ].map(([name, line]) => ({ name: `공개하면 안 되는 자리: 문제를 내주는 처리의 ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/start/route.ts': server(`    const { quizId, accessCode, nickname, grade, attemptId } = await req.json()\n    const quiz = await db.quiz.findUnique({ where: { id: quizId }, select: { type: true, accessCode: true, questions: { select: { id: true, correctAnswerId: true } } } })\n    ${line}\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ questions: quiz.questions.map((q) => ({ id: q.id, correctAnswerId: q.correctAnswerId })) })`) } })),
  // ── 채점 결과와 함께 문항이 통째로 나가는 경우 ──
  ...[
    ['다음 문항', 'return Response.json({ isCorrect, nextQuestion: quiz.questions[body.index + 1] })'],
    ['다음 문항을 at 으로', 'return Response.json({ isCorrect, next: quiz.questions.at(body.index + 1) })'],
    ['다음 문항을 조회해서', 'const next = await getNextQuestion(quiz.id, body.index)\n    return Response.json({ isCorrect, next })'],
    ['걸러 낸 문항', 'return Response.json({ isCorrect, review: quiz.questions.filter((x) => x.id in answers) })'],
    ['섞은 문항', 'return Response.json({ isCorrect, list: shuffle(quiz.questions) })'],
    ['복사한 문항', 'return Response.json({ isCorrect, detail: { ...q } })'],
    ['Object.assign 으로 합침', 'return Response.json(Object.assign({}, q, { isCorrect }))'],
    ['나머지 변수', 'const { id, ...others } = q\n    return Response.json({ id, detail: others, isCorrect })'],
    ['map 안의 문항', 'return Response.json({ results: quiz.questions.map((question) => ({ question, isCorrect: checkAnswer(question, answers[question.id]) })) })'],
    ['결과 옆의 퀴즈', 'const results = quiz.questions.map((x) => ({ id: x.id, isCorrect: answers[x.id] === x.correctAnswerId }))\n    return Response.json({ quiz, results })'],
    ['펼친 퀴즈', 'return Response.json({ ...quiz, results: quiz.questions.map((x) => ({ id: x.id, isCorrect: answers[x.id] === x.correctAnswerId })) })'],
  ].map(([name, line]) => ({ name: `문항을 통째로 보내면 잡음: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}    const q = quiz.questions[body.index]\n    const isCorrect = q.correctAnswerId === body.answer\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    ${line}`) } })),
  // 규칙을 지킨 응답에 흔히 함께 담는 값
  ...[
    ['점수·안내·시각', 'return Response.json({ isCorrect, correctAnswerId: q.correctAnswerId, explanation: q.explanation, message: isCorrect ? "잘했어요" : "다시 생각해볼까요?", total: quiz.questions.length, answered: Object.keys(answers).length, at: new Date().toISOString() }, { status: 200 })'],
    ['저장한 응시의 id', 'const attempt = await db.attempt.create({ data: { quizId: quiz.id, answer: body.answer } })\n    return Response.json({ attemptId: attempt.id, attemptCount: attempt.count + 1, isCorrect, correctAnswerId: q.correctAnswerId, retryAllowed: true })'],
    ['결과 목록과 점수', 'const results = quiz.questions.filter((x) => x.id in answers).map((x) => ({ id: x.id, prompt: x.prompt, choices: x.choices.map((c) => ({ id: c.id, text: c.text })), picked: answers[x.id], isCorrect: answers[x.id] === x.correctAnswerId, correctAnswerId: x.correctAnswerId }))\n    const correct = results.filter((r) => r.isCorrect).length\n    return Response.json({ quizId: quiz.id, results, score: Math.round((correct / results.length) * 100), feedback: getFeedback(correct) })'],
    ['결과에 안내를 얹음', 'const graded = quiz.questions.map((x) => ({ id: x.id, isCorrect: answers[x.id] === x.correctAnswerId }))\n    return Response.json({ results: graded.map((r) => ({ ...r, message: r.isCorrect ? "잘했어요" : "아직이에요" })) })'],
    ['다음 문항의 번호와 지문', 'const nextQuestion = quiz.questions[body.index + 1]\n    return Response.json({ isCorrect, correctAnswerId: q.correctAnswerId, next: nextQuestion ? { id: nextQuestion.id, prompt: nextQuestion.prompt } : null })'],
  ].map(([name, line]) => ({ name: `형성평가 제출 뒤 공개: ${name}`, expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}    const q = quiz.questions[body.index]\n    const isCorrect = q.correctAnswerId === body.answer\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    ${line}`) } })),
  { name: '화면의 정답은 계속 잡음: 문항을 불러온 data', expect: ['answer-exposure'], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Play.tsx': `${client}export function Play({ id, pick }: P) {\n  const { data } = useSWR("/api/questions/" + id, fetcher)\n  return <p>{pick === data.correctAnswerId ? "잘했어요" : "다시 생각해볼까요?"}</p>\n}\n` } },
  { name: '형성평가 제출 뒤 공개: 제출 요청의 응답을 그리는 화면', expect: [], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Play.tsx': `${client}export function Play({ pick }: P) {\n  const [shown, setShown] = useState("")\n  async function handleSubmit() {\n    try {\n      const res = await fetch("/api/submit", { method: "POST", body: JSON.stringify({ pick }) })\n      const data = await res.json()\n      setShown(data.correctAnswerId)\n    } catch {\n      setShown("")\n    }\n  }\n  return <div aria-live="polite"><button onClick={handleSubmit}>제출</button>{shown}</div>\n}\n` } },
  { name: '공개하면 안 되는 자리: 구조분해로 유형을 덮어씀', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(`    const body = await req.json()\n    const { id, answer } = body\n    let { type } = await loadQuiz(id);\n    ({ type } = body)\n${one}${byType}`) } },
  // ── 낯선 이름의 문항 목록, 나중에 붙인 문항 ──
  ...[
    ['카드 덱의 다음 카드', 'return Response.json({ isCorrect, nextCard: deck.cards[body.index + 1] })'],
    ['세트의 남은 문제', 'return Response.json({ isCorrect, rest: deck.drills.slice(body.index) })'],
    ['단원 목록', 'return Response.json({ isCorrect, units: deck.units })'],
    ['낯선 이름에 담은 문항', 'const cur = deck.drills[body.index + 1]\n    return Response.json({ isCorrect, extra: cur })'],
    ['Supabase 로 받은 행', 'const { data: later } = await supabase.from("questions").select("*").gt("order", card.order).limit(1).single()\n    return Response.json({ isCorrect, later })'],
    ['나중에 붙인 다음 문항', 'const payload: P = { isCorrect }\n    if (deck.cards.length > body.index) payload.after = deck.cards[body.index + 1]\n    return Response.json(payload)'],
    ['나중에 합친 문항', 'const payload = { isCorrect }\n    Object.assign(payload, card)\n    return Response.json(payload)'],
    ['힌트를 붙이는 함수', 'return Response.json({ isCorrect, list: attachHints(deck.cards) })'],
  ].map(([name, line]) => ({ name: `문항을 통째로 보내면 잡음: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(`    const body = await req.json()\n    const deck = await db.deck.findUnique({ where: { id: body.deckId }, include: { cards: true } })\n    const card = deck.cards[body.index]\n    const isCorrect = card.correctAnswerId === body.answer\n    if (deck.type !== "FORMATIVE") return Response.json({ ok: true })\n    ${line}`) } })),
  { name: '공개하면 안 되는 자리: 이미 냈는지만 확인', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/quiz/start/route.ts': server('    const body = await req.json()\n    const quiz = await loadQuiz(body.quizId)\n    const done = await checkSubmission(quiz.id, body.nickname)\n    if (done || quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ questions: quiz.questions.map((q) => ({ id: q.id, correctAnswerId: q.correctAnswerId })) })') } },
  ...[
    ['트랜잭션이 돌려준 결과', `${load}${grade}    const saved = await db.$transaction(async (tx) => {\n      const attempt = await tx.attempt.create({ data: { quizId: quiz.id } })\n      return { attemptId: attempt.id, isCorrect: score === 1, correctAnswerId: q.correctAnswerId }\n    })\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json(saved)`],
    ['let 에 나눠 담음', `${load}${grade}    let correctAnswerId: string | undefined\n    if (quiz.type === "FORMATIVE") correctAnswerId = q.correctAnswerId\n    return Response.json({ score, correctAnswerId })`],
    ['콜백에서 구조분해', `${load}    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ results: quiz.questions.map(({ id, prompt, correctAnswerId }) => ({ id, prompt, correctAnswerId, isCorrect: answers[id] === correctAnswerId })) })`],
    ['헤더와 상수 문구', `${load}${grade}    if (quiz.type !== "FORMATIVE") return Response.json({ score })\n    return Response.json({ message: score ? PRAISE : RETRY, correctAnswerId: q.correctAnswerId }, { headers: corsHeaders })`],
  ].map(([name, body]) => ({ name: `형성평가 제출 뒤 공개: ${name}`, expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': `import { PRAISE, RETRY } from "@/lib/messages"\n${server(body)}` } })),
  ...[
    ['useActionState', 'export function Play() {\n  const [state, formAction] = useActionState(submitAnswer, null)\n  return <form action={formAction}><p aria-live="polite">{state?.correctAnswerId}</p></form>\n}'],
    ['prop 으로 넘김', 'export function Play({ result }: P) {\n  return <Panel correctAnswerId={result.correctAnswerId} />\n}'],
    ['응답을 바로 구조분해', 'export async function send(pick: string) {\n  const res = await fetch("/api/submit", { method: "POST", body: pick })\n  const { score, correctAnswerId } = await res.json()\n  return score ? "" : correctAnswerId\n}'],
    ['타입을 붙인 응답', 'export async function send(pick: string) {\n  const res = await fetch("/api/submit", { method: "POST", body: pick })\n  const data = (await res.json()) as SubmitResponse\n  return data.correctAnswerId\n}'],
    ['Props 를 받는 결과 화면', 'type Props = { correctAnswerId?: string }\nexport function ResultPanel({ correctAnswerId }: Props) {\n  return <p aria-live="polite">{correctAnswerId}</p>\n}'],
  ].map(([name, code]) => ({ name: `형성평가 제출 뒤 공개를 읽는 화면: ${name}`, expect: [], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Play.tsx': `${client}${code}\n` } })),
  { name: '화면의 정답은 계속 잡음: 문제 화면의 Props', expect: ['answer-exposure'], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Play.tsx': `${client}type Props = { correctAnswerId: string; pick: string }\nexport function SubmitButton({ correctAnswerId, pick }: Props) {\n  return <p>{pick === correctAnswerId ? "잘했어요" : "다시 생각해볼까요?"}</p>\n}\n` } },
  // ── 보기마다 정답 여부가 든 문항 ──
  ...[
    ['다음 문항의 보기', 'nextQuestion: { id: next.id, prompt: next.prompt, choices: next.choices }'],
    ['모든 문항의 보기', 'review: quiz.questions.map((x) => ({ id: x.id, choices: x.choices }))'],
  ].map(([name, value]) => ({ name: `보기를 통째로 보내면 잡음: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}    const q = quiz.questions[body.index]\n    const next = quiz.questions[body.index + 1]\n    const right = q.choices.find((c) => c.isCorrect)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ isCorrect: right.id === body.choiceId, ${value} })`) } })),
  { name: '보기를 통째로 보내면 잡음: 정답 열이 스키마에만 있음', expect: ['answer-exposure'], pkg: next, files: {
    'prisma/schema.prisma': 'model Question {\n  id String @id\n  prompt String\n  choices Choice[]\n}\nmodel Choice {\n  id String @id\n  text String\n  isCorrect Boolean\n  question Question @relation(fields: [questionId], references: [id])\n  questionId String\n}\n',
    'src/app/api/submit/route.ts': server(`${load}    const next = quiz.questions[body.index + 1]\n    const isCorrect = checkAnswer(quiz, body.choiceId)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ isCorrect, nextQuestion: { id: next.id, choices: next.choices } })`) } },
  { name: '문항을 통째로 보내면 잡음: push 로 붙인 문항', expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}${grade}    const payload = { isCorrect: score === 1, list: [] }\n    payload.list.push(...quiz.questions)\n    if (quiz.type !== "FORMATIVE") return Response.json({ score })\n    return Response.json(payload)`) } },
  { name: '형성평가 제출 뒤 공개: 보기의 필드를 골라 담음', expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}    const q = quiz.questions[body.index]\n    const next = quiz.questions[body.index + 1]\n    const right = q.choices.find((c) => c.isCorrect)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ isCorrect: right.id === body.choiceId, nextQuestion: { id: next.id, choices: next.choices.map((c) => ({ id: c.id, text: c.text })) } })`) } },
  { name: '형성평가 제출 뒤 공개를 읽는 화면: /api/quiz/…/submit', expect: [], pkg: next, files: {
    'src/app/api/submit/route.ts': server(`${load}${grade}    return Response.json({ score, correctAnswerId: quiz.type === "FORMATIVE" ? q.correctAnswerId : undefined })`),
    'src/components/Play.tsx': `${client}export async function send(quizId: string, pick: string) {\n  const res = await fetch(\`/api/quiz/\${quizId}/submit\`, { method: "POST", body: pick })\n  const data = await res.json()\n  return data.correctAnswerId\n}\n` } },
  // ── 보기를 섞거나 걸러 보냄, 고른 보기의 정답 여부로 채점 ──
  ...['sort(() => Math.random() - 0.5)', 'toSorted((a, b) => a.order - b.order)', 'filter((c) => c.text)', 'slice(0, 4)'].map((call) => ({ name: `보기를 통째로 보내면 잡음: choices.${call}`, expect: ['answer-exposure'], pkg: next, files: {
    'prisma/schema.prisma': 'model Question {\n  id String @id\n  prompt String\n  choices Choice[]\n}\nmodel Choice {\n  id String @id\n  text String\n  isCorrect Boolean\n  question Question @relation(fields: [questionId], references: [id])\n  questionId String\n}\n',
    'src/app/api/submit/route.ts': server(`${load}    const next = quiz.questions[body.index + 1]\n    const isCorrect = checkAnswer(quiz, body.choiceId)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ isCorrect, nextQuestion: { id: next.id, choices: next.choices.${call} } })`) } })),
  ...[
    ['고른 보기의 isCorrect', 'const chosen = q.choices.find((c) => c.id === body.choiceId)\n    const isCorrect = chosen.isCorrect'],
    ['구조분해한 콜백', 'const right = q.choices.find(({ isCorrect }) => isCorrect)\n    const isCorrect = right.id === body.choiceId'],
    ['타입을 붙인 콜백', 'const right = q.choices.find((c: Choice) => c.isCorrect)\n    const isCorrect = right.id === body.choiceId'],
  ].flatMap(([name, grading]) => [
    [`보기를 통째로 보내면 잡음: ${name}`, ['answer-exposure'], 'next.choices'],
    [`형성평가 제출 뒤 공개: 보기를 골라 섞음, ${name}`, name === '고른 보기의 isCorrect' ? null : [], 'next.choices.map((c) => ({ id: c.id, text: c.text })).sort(() => Math.random() - 0.5)'],
  ].filter((x) => x[1]).map(([title, expect, choices]) => ({ name: title, expect, pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}    const q = quiz.questions[body.index]\n    const next = quiz.questions[body.index + 1]\n    ${grading}\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ isCorrect, nextQuestion: { id: next.id, choices: ${choices} } })`) } }))),
  // ── push 로 모은 결과 ──
  ...[
    ['유형 확인 없음', ['answer-exposure'], 'return Response.json({ results })'],
    ['총괄평가', ['answer-exposure'], 'if (quiz.type === "SUMMATIVE") return Response.json({ results })\n    return Response.json({ ok: true })'],
    ['형성평가 확인', [], 'if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ results })'],
    ['다른 변수에 담아 보냄', ['answer-exposure'], 'const payload = { results }\n    return Response.json(payload)'],
    ['정렬해서 보냄', ['answer-exposure'], 'const sorted = results.sort((a, b) => a.id - b.id)\n    return Response.json({ sorted })'],
    ['다른 변수에 담아 형성평가에서만 보냄', [], 'const payload = { results }\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json(payload)'],
    ['저장만 하고 점수만 보냄', [], 'await db.answer.createMany({ data: results })\n    return Response.json({ score: results.length })'],
  ].map(([name, expect, end]) => ({ name: `push 로 모은 채점 결과: ${name}`, expect, pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}    const results = []\n    for (const q of quiz.questions) results.push({ id: q.id, isCorrect: q.correctAnswerId === answers[q.id] })\n    ${end}`) } })),
  { name: '형성평가 제출 뒤 공개: 정답률과 다른 함수의 push', expect: [], pkg: next, files: { 'src/app/api/submit/route.ts': `${server(`${load}${grade}    const out = [score]\n    if (quiz.type !== "FORMATIVE") return Response.json({ score })\n    return Response.json({ out, passRate: getPassRate(quiz.id), correctAnswerId: q.correctAnswerId })`)}\nexport async function GET() {\n  try {\n    const out = []\n    for (const t of await loadTopics()) out.push(t)\n    return Response.json({ out })\n  } catch { return Response.json({}, { status: 500 }) }\n}\n` } },
  ...[
    ['객체 안의 목록', 'const payload = { results: [] }\n    for (const q of quiz.questions) payload.results.push({ id: q.id, isCorrect: q.correctAnswerId === answers[q.id] })\n    return Response.json(payload)'],
    ['형성평가가 아닌 갈래에서도 모음', 'const results = []\n    for (const q of quiz.questions) {\n      const isCorrect = q.correctAnswerId === answers[q.id]\n      if (quiz.type === "FORMATIVE") results.push({ id: q.id, isCorrect })\n      else results.push({ id: q.id, isCorrect, n: 1 })\n    }\n    return Response.json({ results })'],
  ].map(([name, body]) => ({ name: `push 로 모은 채점 결과: ${name}`, expect: ['answer-exposure'], pkg: next, files: { 'src/app/api/submit/route.ts': server(`${load}    ${body}`) } })),
]

// ── 다른 파일에서 온 문항을 클라이언트 컴포넌트로 넘김 ──
const quizLib = `const one = { id: "q1", prompt: "1+1?", choices: [{ id: "a", text: "2" }, { id: "b", text: "3" }], correctChoiceId: "a", hint: "손가락" }
export const quiz = { type: "FORMATIVE", title: "덧셈", questions: [{ id: "q1", prompt: "1+1?", choices: [{ id: "a", text: "2" }, { id: "b", text: "3" }], correctChoiceId: "a", hint: "손가락" }] }
export const quizzes = { add: { title: "덧셈", questions: [{ id: "q1", prompt: "1+1?", choices: ["1", "2"], correctIndex: 1 }] } }
export function getQuiz() {
  return quiz
}
export const getQuestions = () => quiz.questions
export async function loadQuiz(id: string) {
  const found = quizzes[id]
  return found
}
export const loadCached = cache(async (id: string) => {
  return { quiz: await loadQuiz(id), user: null }
})
export function getFirst() {
  return one
}
export function getPublicQuestions() {
  return quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, choices: q.choices }))
}
export function grade(answer: string) {
  const isCorrect = quiz.questions[0].correctChoiceId === answer
  return { isCorrect, message: "잘했어요" }
}
export function countQuestions() {
  return quiz.questions.length
}
`
const player = `${client}export function Player(props: P) {\n  return <p>{props.title}</p>\n}\n`
const propPage = (expect) => ([name, imports, body, jsx, files = {}]) => ({ name: `prop: ${name}`, expect, pkg: next, files: {
  'src/lib/quiz.ts': quizLib,
  'src/components/Player.tsx': player,
  'src/app/quiz/page.tsx': `import { Player } from "@/components/Player"\n${imports}\nexport default async function Page({ params }: P) {\n${body}\n  return ${jsx}\n}\n`,
  ...files,
} })
const from = (names) => `import { ${names} } from "@/lib/quiz"`
cases.push(
  ...[
    ['가져온 객체의 속성', from('quiz'), '', '<Player questions={quiz.questions} />'],
    ['동기 함수 결과의 속성', from('getQuiz'), '  const quiz = getQuiz()', '<Player questions={quiz.questions} />'],
    ['함수 결과를 바로', from('getQuestions'), '', '<Player questions={getQuestions()} />'],
    ['함수 결과의 속성을 바로', from('getQuiz'), '', '<Player questions={getQuiz().questions} />'],
    ['함수 결과를 통째로', from('getQuiz'), '  const quiz = getQuiz()', '<Player quiz={quiz} />'],
    ['비동기 함수 결과', from('loadQuiz'), '  const quiz = await loadQuiz(params.id)', '<Player questions={quiz.questions} />'],
    ['괄호로 묶은 await', from('loadQuiz'), '', '<Player questions={(await loadQuiz(params.id)).questions} />'],
    ['없을 때의 기본값', from('loadQuiz'), '  const quiz = await loadQuiz(params.id)', '<Player questions={quiz?.questions ?? []} />'],
    ['cache 로 감싼 함수', from('loadCached'), '  const data = await loadCached(params.id)', '<Player questions={data.quiz.questions} />'],
    ['구조분해', from('getQuiz'), '  const { questions, title } = getQuiz()', '<Player title={title} questions={questions} />'],
    ['이름을 바꾼 구조분해', from('getQuiz'), '  const { questions: list } = getQuiz()', '<Player questions={list} />'],
    ['이름을 바꾼 import', from('getQuiz as read'), '  const quiz = read()', '<Player questions={quiz.questions} />'],
    ['변수에 옮겨 담음', from('quiz'), '  const list = quiz.questions', '<Player questions={list} />'],
    ['순서를 섞음', from('quiz') + '\nimport { shuffle } from "@/lib/shuffle"', '', '<Player questions={shuffle(quiz.questions, params.id)} />'],
    ['복사해서 정렬', from('quiz'), '', '<Player questions={[...quiz.questions].sort(byId)} />'],
    ['일부만 거름', from('quiz'), '', '<Player questions={quiz.questions.filter((q) => q.id !== "q9")} />'],
    ['문항 하나', from('quiz'), '  const n = Number(params.n)', '<Player question={quiz.questions[n]} />'],
    ['목록에서 하나씩', from('quiz'), '', '<ul>{quiz.questions.map((q) => <Player key={q.id} question={q} />)}</ul>'],
    ['하나씩 펼쳐서', from('getQuiz'), '  const quiz = getQuiz()', '<ul>{quiz.questions.map((q) => <Player key={q.id} {...q} />)}</ul>'],
    ['통째로 펼친 새 객체', from('quiz'), '  const list = quiz.questions.map((q) => ({ ...q, no: 1 }))', '<Player questions={list} />'],
    ['같은 파일의 상수를 돌려주는 함수', from('getFirst'), '', '<Player question={getFirst()} />'],
    ['모음 파일을 거친 import', 'import { getQuiz } from "@/lib"', '  const quiz = getQuiz()', '<Player questions={quiz.questions} />', { 'src/lib/index.ts': 'export { getQuiz } from "./quiz"\n' }],
    ['전부 내보내는 모음 파일', 'import { quiz } from "@/lib"', '', '<Player questions={quiz.questions} />', { 'src/lib/index.ts': 'export * from "./quiz"\n' }],
    ['기본 내보내기', 'import data from "@/lib/data"', '', '<Player questions={data.questions} />', { 'src/lib/data.ts': 'const data = { questions: [{ prompt: "1+1?", choices: ["1", "2"], correctIndex: 1 }] }\nexport default data\n' }],
    ['Promise.all', from('loadQuiz, countQuestions'), '  const [n, quiz] = await Promise.all([countQuestions(), loadQuiz(params.id)])', '<Player total={n} quiz={quiz} />'],
    ['있을 때만', from('getQuiz'), '  const quiz = getQuiz()', '<Player questions={quiz && quiz.questions} />'],
    ['배열 복사', from('quiz'), '', '<Player questions={Array.from(quiz.questions)} />'],
    ['전부 가져온 import', 'import * as data from "@/lib/quiz"', '', '<Player questions={data.quiz.questions} quiz={data.getQuiz()} />'],
    ['모음 파일을 거친 컴포넌트', from('getQuiz') + '\nimport { Card } from "@/components"', '', '<Card quiz={getQuiz()} />', { 'src/components/index.ts': 'export { Sheet } from "./Sheet"\nexport * from "./Card"\n', 'src/components/Card.tsx': `${client}export function Card(props: P) {\n  return <p>{props.title}</p>\n}\n`, 'src/components/Sheet.tsx': 'export function Sheet({ quiz }: P) {\n  return <p>{quiz.title}</p>\n}\n' }],
    ['JSON 데이터', 'import data from "@/data/quiz.json"', '', '<Player questions={data.questions} />', { 'src/data/quiz.json': '{ "title": "덧셈", "questions": [{ "prompt": "1+1?", "choices": ["1", "2"], "answer": 1 }] }' }],
    ['보기에 든 정답 여부', 'import { getSet } from "@/lib/set"', '  const set = getSet()', '<Player choices={set.questions[0].choices} />', { 'src/lib/set.ts': 'const set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function getSet() {\n  return set\n}\n' }],
    ['타입 단언', from('getQuiz'), '  const quiz = getQuiz() as Quiz', '<Player questions={quiz.questions} />'],
    ['느낌표', from('getQuiz'), '  const quiz = getQuiz()!', '<Player questions={quiz.questions} />'],
    ['없으면 notFound', from('loadQuiz'), '  const quiz = (await loadQuiz(params.id)) ?? notFound()', '<Player questions={quiz.questions} />'],
    ['나중에 대입', from('loadQuiz'), '  let quiz = null\n  try {\n    quiz = await loadQuiz(params.id)\n  } catch {\n    return null\n  }', '<Player questions={quiz.questions} />'],
    ['괄호로 묶은 기본값', from('quiz'), '', '<Player questions={(quiz.questions ?? []).slice(0, 3)} />'],
    ['섞은 뒤 자름', from('quiz'), '', '<Player questions={shuffle(quiz.questions, 7).slice(0, 3)} />'],
    ['조건에 따라', from('quiz'), '', '<Player questions={(params.id ? quiz.questions : []).slice(0, 3)} />'],
    ['늦게 불러오는 컴포넌트', from('quiz') + '\nconst Late = dynamic(() => import("@/components/Player"))', '', '<Late questions={quiz.questions} />'],
    ['펼치고 다른 필드만 바꿈', 'import { own } from "@/lib/own"', '', '<Player quiz={own()} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own() {\n  return { ...quiz, title: "새 제목" }\n}\n` }],
    ['펼친 뒤 문항을 그대로 다시 넣음', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const questions = quiz.questions.filter((q) => q.id)\n  return { ...quiz, questions }\n}\n` }],
    ['다른 정답 이름으로 옮겨 적음', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => ({ ...q, correctIndex: q.answer }))\n}\n` }],
    ['정답이 아닌 필드를 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => ({ ...q, isCorrect: undefined }))\n}\n` }],
    ['하나씩 모음', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const list = []\n  for (const q of quiz.questions) list.push(q)\n  return list\n}\n` }],
    ['조건이 맞을 때만 골라 담음', from('quiz'), '  let list = quiz.questions\n  if (params.level) list = byLevel(list, params.level)', '<Player list={list} />'],
    ['lodash 로 섞음', from('quiz'), '', '<Player list={_.shuffle(quiz.questions)} more={seededShuffle(quiz.questions, 3)} />'],
    ['다른 필드만 바꿔 다시 대입', from('quiz'), '  let list = quiz.questions\n  list = list.map((q) => ({ ...q, prompt: q.promptEn }))', '<Player questions={list} />'],
    ['한쪽 조건에서만 바꿈', from('quiz'), '  let list = quiz.questions\n  if (params.lang === "en") list = list.map((q) => ({ ...q, prompt: q.promptEn }))', '<Player questions={list} />'],
    ['한쪽 조건에서만 골라 담음', from('quiz'), '  let list = quiz.questions\n  if (params.safe) {\n    list = list.map(toPublic)\n  }', '<Player questions={list} />'],
    ['다른 갈래에서 원본을 대입', from('quiz'), '  let list\n  if (params.demo) list = samples.map((s) => s.id)\n  else list = quiz.questions', '<Player questions={list} />'],
    ['잘라서 다시 대입', from('quiz'), '  let list = quiz.questions\n  list = list.slice(0, 5)', '<Player questions={list} />'],
    ['있을 때만 섞어서 다시 대입', from('quiz'), '  let list = quiz.questions\n  if (list) list = shuffle(list)', '<Player questions={list} />'],
    ['함수 안에서 걸러서 다시 대입', 'import { own } from "@/lib/own"', '', '<Player questions={own()} />', { 'src/lib/own.ts': 'export function own() {\n  let bank = [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }]\n  bank = bank.filter(Boolean)\n  return bank\n}\n' }],
    ['switch 의 default 에서 바꾸지 않음', from('quiz'), '  let list = quiz.questions\n  switch (params.mode) {\n    case "exam":\n      list = list.map(toPublic)\n      break\n    default:\n      break\n  }', '<Player questions={list} />'],
    ['고른 단원과 언어의 문항 묶음', 'import { units } from "@/lib/units"', '  const set = units[params.selected]\n  const locale = params.locale', '<Player questions={set[locale]} />', { 'src/lib/units.ts': 'export const units = { add: { ko: [{ prompt: "1+1?", choices: ["1", "2"], correctIndex: 1 }] } }\n' }],
    ['switch 의 한 갈래는 바꾸지 않고 끝남', from('quiz'), '  let list = quiz.questions\n  switch (params.mode) {\n    case "SUMMATIVE":\n      break\n    default:\n      list = list.map(toPublic)\n  }', '<Player questions={list} />'],
    ['단원과 언어로 고른 문항 묶음', 'import { units } from "@/lib/units"', '  const set = units[params.unit]\n  const locale = params.locale', '<Player questions={set[locale]} />', { 'src/lib/units.ts': 'export const units = { add: { ko: [{ prompt: "1+1?", choices: ["1", "2"], correctIndex: 1 }] } }\n' }],
    ['언어별 문항 묶음', 'import { banks } from "@/lib/banks"', '  const locale = params.locale', '<Player questions={banks[locale]} />', { 'src/lib/banks.ts': 'export const banks = { ko: [{ prompt: "1+1?", choices: ["1", "2"], correctIndex: 1 }] }\n' }],
    ['정답과 상관없는 지우기', from('quiz'), '  const search = new URLSearchParams(params)\n  search.delete("correctChoiceId")\n  const state = { correctChoiceId: "" }\n  state.correctChoiceId = null', '<Player questions={quiz.questions} q={String(search)} />'],
    ['조회 함수', 'import { findQuiz } from "@/lib/find"', '  const quiz = await findQuiz(params.id)', '<Player questions={quiz.questions} />', {
      'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  correctAnswerId String\n}\n',
      'src/lib/find.ts': 'import { db } from "@/lib/db"\nexport function findQuiz(id: string) {\n  return db.quiz.findUnique({ where: { id }, include: { questions: true } })\n}\n' }],
  ].map(propPage(['answer-exposure'])),
  ...[
    ['필드를 골라 담음', from('quiz'), '', '<Player questions={quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, choices: q.choices }))} />'],
    ['변수에 골라 담음', from('getQuiz'), '  const quiz = getQuiz()\n  const list = quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt }))', '<Player questions={list} />'],
    ['복사한 뒤 골라 담음', from('quiz'), '', '<Player questions={[...quiz.questions].sort(byId).map((q) => ({ id: q.id, prompt: q.prompt }))} />'],
    ['섞은 뒤 골라 담음', from('quiz') + '\nimport { shuffle } from "@/lib/shuffle"', '', '<Player questions={shuffle(quiz.questions, params.id).map((q) => ({ id: q.id, prompt: q.prompt }))} />'],
    ['정답을 빼고 나머지', from('quiz'), '  const list = quiz.questions.map(({ correctChoiceId, hint, ...rest }) => rest)', '<Player questions={list} />'],
    ['공개용 함수', from('getPublicQuestions'), '  const list = getPublicQuestions()', '<Player questions={list} />'],
    ['공개용으로 바꾸는 함수에 넘김', from('quiz') + '\nimport { toPublic } from "@/lib/public"', '', '<Player questions={toPublic(quiz.questions)} />'],
    ['정답이 없는 속성', from('getQuiz'), '  const quiz = getQuiz()', '<Player title={quiz.title} type={quiz.type} />'],
    ['정답이 없는 속성의 구조분해', from('getQuiz'), '  const { title, questions } = getQuiz()', '<Player title={title} total={questions.length} />'],
    ['문항 수', from('quiz, countQuestions'), '', '<Player total={quiz.questions.length} count={countQuestions()} />'],
    ['문항의 글', from('quiz'), '  const first = quiz.questions[0]', '<Player prompt={first.prompt} choices={first.choices} />'],
    ['채점 결과', from('grade'), '  const result = grade(params.answer)', '<Player result={result} />'],
    ['함수를 부르지 않고 이름만 같은 속성', from('getQuiz'), '  const quiz = getQuiz()', '<Player a11y={{ questions: quiz.title }} />'],
    ['서버 컴포넌트에 넘김', from('quiz') + '\nimport { Sheet } from "@/components/Sheet"', '', '<Sheet questions={quiz.questions} />', { 'src/components/Sheet.tsx': 'export function Sheet({ questions }: P) {\n  return <p>{questions.length}</p>\n}\n' }],
    ['모음 파일을 거친 서버 컴포넌트', from('getQuiz') + '\nimport { Sheet } from "@/components"', '', '<Sheet quiz={getQuiz()} />', { 'src/components/index.ts': 'export { Player } from "./Player"\nexport { Sheet } from "./Sheet"\n', 'src/components/Sheet.tsx': 'export function Sheet({ quiz }: P) {\n  return <p>{quiz.title}</p>\n}\n' }],
    ['Promise.all 의 다른 자리', from('loadQuiz, countQuestions'), '  const [n, quiz] = await Promise.all([countQuestions(), loadQuiz(params.id)])', '<Player total={n} title={quiz.title} />'],
    ['같은 파일의 서버 컴포넌트에 넘김', from('quiz') + '\nfunction Sheet({ questions }: P) {\n  return <p>{questions.length}</p>\n}', '', '<Sheet questions={quiz.questions} />'],
    ['정답이 없는 JSON 데이터', 'import data from "@/data/unit.json"', '', '<Player items={data.items} />', { 'src/data/unit.json': '{ "items": [{ "title": "덧셈", "page": 3 }] }' }],
    ['괄호로 묶은 기본값 뒤에서 골라 담음', from('quiz'), '', '<Player list={(quiz.questions || []).map((q) => ({ id: q.id, prompt: q.prompt }))} total={(quiz.questions ?? []).length} />'],
    ['변수의 기본값 뒤에서 골라 담음', from('getQuiz'), '  const quiz = getQuiz()\n  const list = (quiz.questions ?? []).map((q) => ({ id: q.id, prompt: q.prompt }))', '<Player list={list} />'],
    ['조건에 따라 고른 뒤 골라 담음', from('quiz'), '', '<Player list={(params.id ? quiz.questions : []).map((q) => ({ id: q.id }))} />'],
    ['정답을 뺀 것을 섞음', from('quiz'), '', '<Player list={shuffle(quiz.questions.map(({ correctChoiceId, ...rest }) => rest))} />'],
    ['골라 담은 것을 섞음', 'import { own } from "@/lib/own"', '', '<Player list={own()} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own() {\n  return shuffle(quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt })), 3)\n}\n` }],
    ['복사하면서 골라 담음', from('quiz'), '', '<Player list={Array.from(quiz.questions, (q) => ({ id: q.id, prompt: q.prompt }))} />'],
    ['개수만 넘긴 섞기', from('quiz'), '', '<Player order={shuffleOrder(quiz.questions.length)} />'],
    ['펼치고 문항을 바꿈', 'import { own } from "@/lib/own"', '', '<Player quiz={own()} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own() {\n  return { ...quiz, questions: quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt })) }\n}\n` }],
    ['정답을 undefined 로 가림', 'import { own } from "@/lib/own"', '', '<Player list={own()} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own() {\n  return quiz.questions.map((q) => ({ ...q, correctChoiceId: undefined }))\n}\n` }],
    ['골라 담고 정답은 null', 'import { own } from "@/lib/own"', '', '<Player list={own()} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own() {\n  return quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctChoiceId: null }))\n}\n` }],
    ['정답을 delete 로 지움', 'import { own } from "@/lib/own"', '', '<Player list={own()} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own() {\n  const list = quiz.questions.map((q) => ({ ...q }))\n  list.forEach((q) => delete q.correctChoiceId)\n  return list\n}\n` }],
    ['골라 담아 다시 대입', from('quiz'), '  let list = quiz.questions\n  list = list.map((q) => ({ id: q.id, prompt: q.prompt }))', '<Player list={list} />'],
    ['맞음 여부만 담은 결과', 'import { own } from "@/lib/own"', '', '<Player list={own(params.answers)} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own(answers: Answers) {\n  return quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, isCorrect: answers[q.id] === q.correctChoiceId }))\n}\n` }],
    ['배열로 묶어 제목만', 'import { own } from "@/lib/own"', '', '<Player titles={own()} />', { 'src/lib/own.ts': `import { quiz, quizzes } from "./quiz"\nexport function own() {\n  return [quiz].map((z) => z.title)\n}\n` }],
    ['화살표로 쓴 서버 컴포넌트', from('quiz') + '\nconst Sheet = ({ questions }: P) => (\n  <p>{questions.length}</p>\n)', '', '<Sheet questions={quiz.questions} />'],
    ['감싼 서버 컴포넌트', from('quiz') + '\nconst Sheet = memo(Base)', '', '<Sheet questions={quiz.questions} />'],
    ['찾을 수 없는 컴포넌트', from('quiz') + '\nimport { Sheet } from "components/Sheet"', '', '<Sheet questions={quiz.questions} />'],
    ['펼친 뒤 같은 이름의 변수로 바꿈', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const questions = quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt }))\n  return { ...quiz, total: 1, questions }\n}\n` }],
    ['변수에 펼친 뒤 바꿈', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const questions = quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt }))\n  const d = { ...quiz, questions }\n  return d\n}\n` }],
    ['answer 를 undefined 로 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => ({ ...q, answer: undefined }))\n}\n` }],
    ['answer 를 null 로 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => ({ ...q, answer: null }))\n}\n` }],
    ['answer 를 -1 로 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => ({ ...q, answer: -1 }))\n}\n` }],
    ['answer 를 delete 로 지움', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const list = structuredClone(bank.questions)\n  list.forEach((q) => delete q.answer)\n  return list\n}\n` }],
    ['반복문에서 answer 를 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const list = structuredClone(bank.questions)\n  for (const q of list) q.answer = undefined\n  return list\n}\n` }],
    ['타입을 단언하고 지움', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const list = structuredClone(bank.questions)\n  for (const q of list) delete (q as Draft).answer\n  return list\n}\n` }],
    ['이름에 shuffle 이 든 공개용 함수', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return shuffleWithoutAnswers(bank.questions)\n}\n` }],
    ['골라 담아 모음', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  const list = []\n  for (const q of quiz.questions) list.push({ id: q.id, prompt: q.prompt })\n  return list\n}\n` }],
    ['긴 주석 뒤에 다시 대입', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  let list = bank.questions\n  list = /* 가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가가 */ list.map(toPublic)\n  return list\n}\n` }],
    ['복사한 뒤 지워서 돌려줌', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => {\n    const rest = { ...q }\n    delete rest.answer\n    return rest\n  })\n}\n` }],
    ['보기의 정답 여부를 지움', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  const data = structuredClone(set)\n  for (const q of data.questions) for (const c of q.choices) delete c.isCorrect\n  return data\n}\n` }],
    ['안쪽 콜백에서 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  const data = structuredClone(set)\n  data.questions.forEach((q) => q.choices.forEach((c) => { c.isCorrect = undefined }))\n  return data\n}\n` }],
    ['대괄호로 지움', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  const list = structuredClone(bank.questions)\n  for (const q of list) delete q["answer"]\n  return list\n}\n` }],
    ['두 갈래에서 골라 담음', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  let list = bank.questions\n  if (level) {\n    list = list.filter((q) => q.level === level).map(toPublic)\n  } else {\n    list = list.map(toPublic)\n  }\n  return list\n}\n` }],
    ['구조분해한 이름에 다시 대입', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  let { questions } = bank\n  questions = questions.map(toPublic)\n  return questions\n}\n` }],
    ['모은 뒤 골라 담음', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  let list = []\n  for (const q of bank.questions) list.push(q)\n  list = list.map(toPublic)\n  return list\n}\n` }],
    ['다른 이름에서 골라 담아 대입', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  let list = bank.questions\n  list = bank.questions.map(toPublic)\n  return list\n}\n` }],
    ['정답 없이 섞는 함수', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  return shuffleWithoutAnswerKey(bank.questions)\n}\n` }],
    ['정답 자리를 글자로 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nconst set = { questions: [{ prompt: "1+1?", choices: [{ text: "1", isCorrect: false }, { text: "2", isCorrect: true }] }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => ({ ...q, answer: "?" }))\n}\n` }],
    ['언어로 고른 글', from('quiz'), '  const lang = params.lang', '<Player prompt={quiz.questions[0][lang]} />'],
    ['시도하다 실패하면 빈 목록', from('quiz'), '  let list = quiz.questions\n  try {\n    list = list.map(toPublic)\n  } catch {\n    list = []\n  }', '<Player questions={list} />'],
    ['중괄호 없이 두 갈래에서 골라 담음', from('quiz'), '  let list = quiz.questions\n  if (params.level) list = list.filter((q) => q.level === params.level).map(toPublic)\n  else list = list.map(toPublic)', '<Player questions={list} />'],
    ['목록에서 언어로 고른 글', from('quiz'), '  const lang = params.lang', '<ul>{quiz.questions.map((q) => <Player key={q.id} prompt={q[lang]} />)}</ul>'],
    ['타입을 단언하고 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => {\n    const c = { no: 1, ...q };\n    (c as Draft).answer = undefined\n    return c\n  })\n}\n` }],
    ['앞에 다른 필드가 있는 사본을 가림', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  return bank.questions.map((q) => {\n    const c = { no: 1, ...q }\n    c.answer = undefined\n    return c\n  })\n}\n` }],
    ['한 갈래는 빈 목록', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  let list = bank.questions\n  if (level) list = list.map(toPublic)\n  else list = []\n  return list\n}\n` }],
    ['switch 의 모든 갈래에서 골라 담음', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  let list = bank.questions\n  switch (level) {\n    case 1:\n      list = list.slice(0, 3).map(toPublic)\n      break\n    default:\n      list = list.map(toPublic)\n  }\n  return list\n}\n` }],
    ['펼쳐서 다시 대입', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  let set = bank\n  set = { ...set, questions: set.questions.map((q) => ({ prompt: q.prompt })) }\n  return set\n}\n` }],
    ['있을 때만 바꿈', 'import { own } from "@/lib/own"', '', '<Player quiz={own(1)} />', { 'src/lib/own.ts': `import { quiz } from "./quiz"\nconst bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], answer: 1 }] }\nexport function own(level: number) {\n  let set = bank\n  if (set) set = toPublic(set)\n  return set\n}\n` }],
    ['단계로 고른 문항에서 언어로 고른 글', from('quiz'), '  const locale = params.locale\n  const q = quiz.questions[0] ?? null', '<Player prompt={quiz.questions[params.step][locale]} next={q[locale]} />'],
    ['이어진 case 와 오류를 던지는 갈래', from('quiz'), '  let list = quiz.questions\n  switch (params.mode) {\n    case "exam":\n    case "test":\n      list = list.slice(0, 3).map(toPublic)\n      break\n    case "none":\n      throw new Error("mode")\n    default:\n      list = list.map(toPublic)\n  }', '<Player questions={list} />'],
    ['단계로 고른 카드에서 언어로 고른 글', 'import { cards } from "@/lib/cards"', '  const { step, lang } = params', '<Player text={cards[step][lang]} />', { 'src/lib/cards.ts': 'export const cards = [{ ko: "사과", en: "apple", prompt: "사과", choices: ["apple", "pear"], answer: 0 }]\n' }],
    ['switch 의 갈래를 중괄호로 묶음', from('quiz'), '  let list = quiz.questions\n  switch (params.mode) {\n    case "exam": {\n      list = list.slice(0, 3).map(toPublic)\n      break\n    }\n    default: {\n      list = list.map(toPublic)\n    }\n  }', '<Player questions={list} />'],
    ['변수에 담은 문항에서 언어로 고른 글', from('quiz'), '  const lang = params.lang\n  const q = quiz.questions[0]\n  const r = quiz.questions.find((x) => x.id === params.id)', '<Player prompt={q[lang]} next={r[lang]} />'],
    ['대괄호로 꺼낸 제목', from('quiz'), '', '<Player title={quiz["title"]} prompt={quiz.questions[0]["prompt"]} />'],
    ['정답 열을 뺀 조회 함수', 'import { findQuiz } from "@/lib/find"', '  const quiz = await findQuiz(params.id)', '<Player questions={quiz.questions} />', {
      'prisma/schema.prisma': 'enum T {\n  FORMATIVE\n}\nmodel Quiz {\n  id String @id\n  type T\n  questions Question[]\n}\nmodel Question {\n  id String @id\n  correctAnswerId String\n}\n',
      'src/lib/find.ts': 'import { db } from "@/lib/db"\nexport function findQuiz(id: string) {\n  return db.quiz.findUnique({ where: { id }, include: { questions: { select: { id: true } } } })\n}\n' }],
  ].map(propPage([])),
  { name: 'prop: 교사 화면에 넘김', expect: [], pkg: next, files: { 'src/lib/quiz.ts': quizLib, 'src/app/teacher/Editor.tsx': player, 'src/app/teacher/page.tsx': 'import { Player } from "./Editor"\nimport { quiz } from "@/lib/quiz"\nexport default function Page() {\n  return <Player questions={quiz.questions} />\n}\n' } },
)
// 서로 import 하는 파일. 어느 쪽을 먼저 읽어도 판정이 같아야 함
for (const first of ['a', 'b']) cases.push({ name: `prop: 서로 import 하는 파일, ${first} 부터`, expect: ['answer-exposure'], pkg: next, files: {
  'src/components/Player.tsx': player,
  'src/lib/a.ts': 'import { helper } from "./b"\nexport const bank = { questions: [{ prompt: "1+1?", choices: ["1", "2"], correctIndex: 1 }] }\nexport const size = () => helper(1)\n',
  'src/lib/b.ts': 'import { bank } from "./a"\nexport const helper = (n: number) => n\nexport function getB() {\n  return bank\n}\n',
  'src/app/page.tsx': `import { Player } from "@/components/Player"\n${first === 'a' ? 'import { size } from "@/lib/a"\nimport { getB } from "@/lib/b"' : 'import { getB } from "@/lib/b"\nimport { size } from "@/lib/a"'}\nexport default function Page() {\n  return <Player n={size()} questions={getB().questions} />\n}\n`,
} })

// ── 다른 파일에서 온 문항을 API 가 응답함 ──
const gradeLib = `import { quiz } from "./quiz"
export function gradeQuiz(quizId: string, answers: Answers) {
  const results = quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctChoiceId: q.correctChoiceId, isCorrect: answers[q.id] === q.correctChoiceId }))
  return { score: results.filter((r) => r.isCorrect).length, results }
}
`
const serviceLib = `import { loadQuiz, quiz as bank } from "./quiz"
const picked = (quiz: Quiz, answers: Answers) => quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctChoiceId: q.correctChoiceId, isCorrect: answers[q.id] === q.correctChoiceId }))
export async function submitQuiz(quizId: string, answers: Answers) {
  const quiz = await loadQuiz(quizId)
  const score = picked(quiz, answers).filter((r) => r.isCorrect).length
  if (quiz.type !== "FORMATIVE") return { score }
  return { score, results: picked(quiz, answers) }
}
export function buildResults(quiz: Quiz, answers: Answers) {
  return bank.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctChoiceId: q.correctChoiceId, isCorrect: answers[q.id] === q.correctChoiceId }))
}
export function scoreQuestions() {
  return bank.questions
}
export const items = bank.questions
export function listItems() {
  const items = bank.questions.map((q) => ({ id: q.id, prompt: q.prompt }))
  return items
}
`
const api = (expect, wrap = server) => ([name, imports, body, files = {}]) => ({ name: `응답: ${name}`, expect, pkg: next, files: {
  'src/lib/quiz.ts': quizLib, 'src/lib/grade.ts': gradeLib, 'src/lib/service.ts': serviceLib, 'src/app/api/quiz/route.ts': `${imports}\n${wrap(body)}`, ...files,
} })
const formative = '    const body = await req.json()\n    const quiz = await loadQuiz(body.quizId)\n    const q = quiz.questions[body.index]\n    const isCorrect = q.correctChoiceId === body.choiceId\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n'
cases.push(
  ...[
    ['함수 결과를 그대로', from('getQuiz'), '    return Response.json(getQuiz())'],
    ['가져온 객체의 속성', from('quiz'), '    return Response.json(quiz.questions)'],
    ['객체에 담은 속성', from('quiz'), '    return NextResponse.json({ title: quiz.title, questions: quiz.questions })'],
    ['비동기 함수 결과의 속성', from('loadQuiz'), '    const quiz = await loadQuiz("add")\n    return Response.json({ questions: quiz.questions })'],
    ['구조분해', from('getQuiz'), '    const { title, questions } = getQuiz()\n    return Response.json({ title, questions })'],
    ['순서를 섞음', from('quiz'), '    return Response.json(shuffle(quiz.questions))'],
    ['문항 하나', from('getQuestions'), '    const { index } = await req.json()\n    return Response.json(getQuestions()[index])'],
    ['하나씩 펼침', from('quiz'), '    return Response.json(quiz.questions.map((q, i) => ({ ...q, no: i + 1 })))'],
    ['문자열로 바꿔 응답', from('getQuiz'), '    return new Response(JSON.stringify(getQuiz()), { headers })'],
    ['JSON 데이터의 속성', 'import data from "@/data/quiz.json"', '    return Response.json(data.questions)', { 'src/data/quiz.json': '{ "title": "덧셈", "questions": [{ "prompt": "1+1?", "choices": ["1", "2"], "answer": 1 }] }' }],
    ['잘라서 다시 대입', from('quiz'), '    let list = quiz.questions\n    if (list) list = list.slice(0, 3)\n    return Response.json(list)'],
    ['구조분해 기본값에 적힌 이름', from('quiz, getQuestions'), '    const { limit = getQuestions().length } = await req.json()\n    return Response.json(getQuestions().slice(0, limit))'],
    ['가져온 목록을 구조분해 기본값에도 씀', 'import { bank } from "@/lib/bank"', '    const { limit = bank.length } = await req.json()\n    return Response.json(bank.slice(0, limit))', { 'src/lib/bank.ts': 'import { quiz } from "./quiz"\nexport const bank = quiz.questions\n' }],
    ['번역한 글로 적은 문항 데이터', 'import { getBank } from "@/lib/bank"', '    return Response.json(getBank())', { 'src/lib/bank.ts': 'import { t, Choice } from "./i18n"\nconst bank = [{ prompt: t.q1, choices: ["1", "2"], answer: 1 }]\nexport function getBank() {\n  return bank\n}\n' }],
    ['String.raw 로 적은 문항 데이터', 'import { getBank } from "@/lib/bank"', '    return Response.json(getBank())', { 'src/lib/bank.ts': 'import { t, Choice } from "./i18n"\nconst bank = [{ prompt: String.raw`1+1?`, choices: ["1", "2"], answer: 1 }]\nexport function getBank() {\n  return bank\n}\n' }],
    ['상수로 적은 정답', 'import { getBank } from "@/lib/bank"', '    return Response.json(getBank())', { 'src/lib/bank.ts': 'import { t, Choice } from "./i18n"\nconst bank = [{ prompt: "1+1?", correctAnswerId: Choice.B }]\nexport function getBank() {\n  return bank\n}\n' }],
    ['switch 의 한 갈래가 문항을 그대로 응답', from('quiz'), '    let list = quiz.questions\n    const { mode } = await req.json()\n    switch (mode) {\n      case "raw":\n        return Response.json(list)\n      case "exam":\n        list = list.slice(0, 3).map(toPublic)\n        break\n      default:\n        list = list.map(toPublic)\n    }\n    return Response.json(list)'],
    ['switch 의 한 갈래가 문항을 펼쳐서 응답', from('quiz'), '    let list = quiz.questions\n    const { mode } = await req.json()\n    switch (mode) {\n      case "raw":\n        return Response.json({ items: [...list] })\n      default:\n        list = list.map(toPublic)\n    }\n    return Response.json(list)'],
    ['switch 의 한 갈래가 조건이 맞을 때만 끝남', from('quiz'), '    let list = quiz.questions\n    const { mode } = await req.json()\n    switch (mode) {\n      case "count":\n        if (body.done) return Response.json({ ok: true })\n        break\n      case "exam":\n        list = list.slice(0, 3).map(toPublic)\n        break\n      default:\n        list = list.map(toPublic)\n    }\n    return Response.json(list)'],
    ['data 에 담음', from('getQuiz'), '    return Response.json({ success: true, data: { quiz: getQuiz() } })'],
    ['data 에 담은 정답 필드', from('getQuiz'), '    const q = getQuiz().questions[0]\n    return Response.json({ data: { id: q.id, correctAnswerId: q.correctAnswerId } })'],
    ['채점하는 이름의 함수가 돌려준 문항', 'import { scoreQuestions } from "@/lib/service"', '    return Response.json(scoreQuestions())'],
    ['형성평가라도 문항을 통째로', from('loadQuiz'), `${formative}    return Response.json({ isCorrect, questions: quiz.questions })`],
    ['형성평가라도 다음 문항을 통째로', from('loadQuiz'), `${formative}    return Response.json({ isCorrect, next: quiz.questions[body.index + 1] })`],
  ].map(api(['answer-exposure'])),
  { name: '응답: 서버 액션 화살표 함수가 바로 돌려줌', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/quiz.ts': quizLib, 'src/app/actions.ts': '"use server"\nimport { getQuiz } from "@/lib/quiz"\nexport const openQuiz = async () => getQuiz()\n' } },
  { name: '응답: 서버 액션 함수를 감싸서 내보냄', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/quiz.ts': quizLib, 'src/app/actions.ts': '"use server"\nimport { getQuiz } from "@/lib/quiz"\nasync function openImpl() {\n  return getQuiz()\n}\nexport const openQuiz = withAuth(openImpl)\n' } },
  { name: '응답: 서버 액션이 함수 결과를 돌려줌', expect: ['answer-exposure'], pkg: next, files: { 'src/lib/quiz.ts': quizLib, 'src/app/actions.ts': '"use server"\nimport { getQuiz } from "@/lib/quiz"\nexport async function openQuiz() {\n  return getQuiz().questions\n}\n' } },
  ...[
    ['필드를 골라 담음', from('quiz'), '    return Response.json(quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, choices: q.choices })))'],
    ['변수에 골라 담음', from('loadQuiz'), '    const quiz = await loadQuiz("add")\n    const questions = quiz.questions.map(({ correctChoiceId, hint, ...rest }) => rest)\n    return Response.json({ title: quiz.title, questions })'],
    ['공개용 함수', from('getPublicQuestions'), '    return Response.json({ questions: getPublicQuestions() })'],
    ['공개용으로 바꾸는 함수에 넘김', from('getQuiz'), '    return Response.json(toPublic(getQuiz()))'],
    ['제목과 문항 수', from('getQuiz, countQuestions'), '    const quiz = getQuiz()\n    return Response.json({ title: quiz.title, total: quiz.questions.length, count: countQuestions() })'],
    ['채점하고 점수만', `${from('quiz')}\nimport { gradeQuiz } from "@/lib/grade"`, '    const { answers } = await req.json()\n    const { score } = gradeQuiz(quiz.id, answers)\n    return Response.json({ score, total: quiz.questions.length })'],
    ['형성평가 제출 뒤 채점 함수의 결과', `${from('loadQuiz')}\nimport { gradeQuiz } from "@/lib/grade"`, '    const body = await req.json()\n    const quiz = await loadQuiz(body.quizId)\n    const result = gradeQuiz(quiz.id, body.answers)\n    if (quiz.type !== "FORMATIVE") return Response.json({ score: result.score })\n    return Response.json(result)'],
    ['형성평가 제출 뒤 공개', from('loadQuiz'), `${formative}    return Response.json({ isCorrect, correctChoiceId: q.correctChoiceId })`],
    ['형성평가 제출 뒤 골라 담은 결과 목록', from('loadQuiz'), '    const body = await req.json()\n    const quiz = await loadQuiz(body.quizId)\n    const results = quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctChoiceId: q.correctChoiceId, isCorrect: q.correctChoiceId === body.answers[q.id] }))\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ results })'],
    ['서비스 함수가 유형을 확인하고 공개', 'import { submitQuiz } from "@/lib/service"', '    const { quizId, answers } = await req.json()\n    return Response.json(await submitQuiz(quizId, answers))'],
    ['유형을 확인한 뒤 결과를 만드는 함수', `${from('loadQuiz')}\n${'import { buildResults } from "@/lib/service"'}`, '    const { quizId, answers } = await req.json()\n    const quiz = await loadQuiz(quizId)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ results: buildResults(quiz, answers) })'],
    ['if 안에서 만든 결과를 밖에서 응답', from('loadQuiz'), '    const { quizId, answers } = await req.json()\n    const quiz = await loadQuiz(quizId)\n    let results = []\n    if (quiz.type === "FORMATIVE") {\n      results = quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctChoiceId: q.correctChoiceId, isCorrect: answers[q.id] === q.correctChoiceId }))\n    }\n    return Response.json({ results })'],
    ['맞음 여부를 직접 적은 채점 결과', `${from('loadQuiz')}\n${'import { feedbackFor } from "@/lib/feedback"'}`, '    const { quizId, answers } = await req.json()\n    const quiz = await loadQuiz(quizId)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ results: feedbackFor(answers) })', { 'src/lib/feedback.ts': 'import { quiz } from "./quiz"\nexport function feedbackFor(answers: Answers) {\n  const results = []\n  for (const q of quiz.questions) {\n    if (answers[q.id] === q.correctChoiceId) results.push({ id: q.id, prompt: q.prompt, isCorrect: true })\n    else results.push({ id: q.id, prompt: q.prompt, isCorrect: false, correctChoiceId: q.correctChoiceId })\n  }\n  return results\n}\n' }],
    ['정답을 배열로 담은 채점 결과', `${from('loadQuiz')}\n${'import { feedbackFor } from "@/lib/feedback"'}`, '    const { quizId, answers } = await req.json()\n    const quiz = await loadQuiz(quizId)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ results: feedbackFor(answers) })', { 'src/lib/feedback.ts': 'import { quiz } from "./quiz"\nexport function feedbackFor(answers: Answers) {\n  return quiz.questions.map((q) => ({ id: q.id, prompt: q.prompt, correctAnswerIds: [...q.correctAnswerIds] }))\n}\n' }],
    ['정답을 글로 적은 채점 결과', `${from('loadQuiz')}\n${'import { feedbackFor } from "@/lib/feedback"'}`, '    const { quizId, answers } = await req.json()\n    const quiz = await loadQuiz(quizId)\n    if (quiz.type !== "FORMATIVE") return Response.json({ ok: true })\n    return Response.json({ results: feedbackFor(answers) })', { 'src/lib/feedback.ts': 'import { quiz } from "./quiz"\nexport function feedbackFor(answers: Answers) {\n  return quiz.questions.map(({ id, prompt, correctChoiceId }) => ({ id, prompt, correctAnswer: `${correctChoiceId}번` }))\n}\n' }],
    ['switch 의 한 갈래가 먼저 끝남', from('quiz'), '    let list = quiz.questions\n    const { mode } = await req.json()\n    switch (mode) {\n      case "count": {\n        const total = list.length\n        return Response.json({ total, first: list.length > 0 })\n      }\n      case "none":\n        return new Response(null, { status: 400 })\n      case "old":\n        console.error(mode)\n        throw new Error("mode")\n      case "exam":\n        list = list.slice(0, 3).map(toPublic)\n        break\n      default:\n        list = list.map(toPublic)\n    }\n    return Response.json(list)'],
    ['switch 의 한 갈래가 빈 목록을 응답', from('quiz'), '    let questions = quiz.questions\n    const { mode } = await req.json()\n    switch (mode) {\n      case "none":\n        return Response.json({ questions: [] })\n      default:\n        questions = questions.map(toPublic)\n    }\n    return Response.json({ questions })'],
    ['낱말을 옮겨 적은 채점 결과', 'import { gradeWords } from "@/lib/words"', '    const { answers } = await req.json()\n    return Response.json(gradeWords(answers))', { 'src/lib/words.ts': 'import { quiz } from "./quiz"\nexport function gradeWords(answers: Answers) {\n  return quiz.questions.filter((q) => answers[q.id] === q.correctChoiceId).map((q) => ({ text: q.word, isCorrect: true }))\n}\n' }],
    ['같은 이름의 다른 변수', 'import { listItems } from "@/lib/service"', '    return Response.json(listItems())'],
    ['정답을 저장하고 id 만 응답', from('quiz'), '    const saved = await db.log.create({ data: { items: quiz.questions, first: { correctAnswerId: quiz.questions[0].correctAnswerId } } })\n    return Response.json({ data: { id: saved.id } })'],
    ['조회 조건으로 넘김', from('quiz'), '    const saved = await db.attempt.create({ data: { snapshot: quiz.questions } })\n    return Response.json({ id: saved.id })'],
  ].map(api([])),
  { name: '응답: 교사용 API', expect: [], pkg: next, files: { 'src/lib/quiz.ts': quizLib, 'src/app/api/teacher/quiz/route.ts': `${from('getQuiz')}\n${server('    return Response.json(getQuiz())')}` } },
)
cases.push({ name: '응답: 서버 액션 파일의 내부 함수', expect: [], pkg: next, files: { 'src/lib/quiz.ts': quizLib, 'src/app/actions.ts': '"use server"\nimport { loadQuiz } from "@/lib/quiz"\nasync function findQuestion(quizId: string, id: string) {\n  const quiz = await loadQuiz(quizId)\n  return quiz.questions.find((q) => q.id === id)\n}\nconst openAll = async (quizId: string) => {\n  return loadQuiz(quizId)\n}\nexport async function checkOne(quizId: string, id: string, choice: string) {\n  try {\n    const q = await findQuestion(quizId, id)\n    const all = await openAll(quizId)\n    return { matched: q.correctChoiceId === choice, total: all.questions.length }\n  } catch {\n    return { matched: false, total: 0 }\n  }\n}\n' } })
