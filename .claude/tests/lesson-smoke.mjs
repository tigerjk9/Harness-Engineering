#!/usr/bin/env node
// 수업 앱을 실제로 켜서 확인합니다: 답을 받고, 정리하고, 지우고, 정답이 학생 화면으로 새지 않는지.
//   앱 폴더에서:  npm run build  →  node .claude/tests/lesson-smoke.mjs <quiz|ticket|poll>
// 틀에 들어 있는 처음 내용(content.ts)을 기준으로 봅니다. 응답이 있는 앱에서는 돌리지 않습니다.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import path from 'node:path'

const ROOT = process.env.LESSON_KIT_ROOT ?? process.cwd()
const DATA = path.join(ROOT, '.data/responses.json')
const CODE = 'SMOKE234'
const kind = process.argv[2]
let base = ''

const freePort = () => new Promise((resolve) => {
  const probe = createServer()
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address()
    probe.close(() => resolve(port))
  })
})

async function post(url, body, headers = { 'Content-Type': 'application/json' }) {
  const res = await fetch(base + url, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) })
  return { status: res.status, data: await res.json().catch(() => null) }
}
const results = async () => (await post('/api/teacher/results', { code: CODE })).data
const stored = () => JSON.parse(readFileSync(DATA, 'utf8'))

function walk(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
}

async function common() {
  const health = await (await fetch(`${base}/api/health`)).json()
  assert.deepEqual(health, { storage: 'local', teacherCode: true })
  assert.equal((await fetch(`${base}/`)).status, 200)
  assert.equal((await fetch(`${base}/teacher`)).status, 200)
  for (const url of ['/api/teacher/results', '/api/teacher/clear']) {
    assert.equal((await post(url, { code: 'WRONG234' })).status, 401, `${url}: 틀린 암호`)
    assert.equal((await post(url, {})).status, 401, `${url}: 암호 없음`)
    assert.equal((await post(url, 'not json')).status, 400, `${url}: 읽을 수 없는 내용`)
    assert.equal((await post(url, { code: CODE, pad: 'x'.repeat(20000) })).status, 400, `${url}: 지나치게 큰 요청`)
    const unsized = await fetch(base + url, { method: 'POST', duplex: 'half', body: new ReadableStream({ start(stream) { stream.enqueue(new TextEncoder().encode(JSON.stringify({ code: CODE, pad: 'x'.repeat(20000) }))); stream.close() } }) })
    assert.equal(unsized.status, 400, `${url}: 크기를 알려 주지 않는 큰 요청`)
  }
  assert.equal((await fetch(`${base}/api/teacher/results`)).status, 405)
}

async function quiz() {
  const content = readFileSync(path.join(ROOT, 'src/lesson/content.ts'), 'utf8')
  const secrets = [...content.matchAll(/(?:hint|explanation): "([^"]+)"/g)].map((found) => found[1])
  assert.equal(secrets.length, 6, '처음 내용의 힌트와 설명 여섯 개를 읽어야 한다')

  // 정답, 힌트, 설명은 학생 기기로 가는 어떤 것에도 없어야 한다
  const html = await (await fetch(`${base}/`)).text()
  const rsc = await (await fetch(`${base}/`, { headers: { RSC: '1' } })).text()
  const prerendered = walk(path.join(ROOT, '.next/server/app')).filter((file) => /\.(html|rsc|body|meta)$/.test(file))
  const scripts = walk(path.join(ROOT, '.next/static')).filter((file) => file.endsWith('.js'))
  assert.ok(prerendered.some((file) => file.endsWith('index.html')), '미리 만든 학생 화면을 찾아야 한다')
  assert.ok(scripts.length > 0, '학생 기기로 가는 스크립트를 찾아야 한다')
  const shipped = [...walk(path.join(ROOT, '.next/static')), ...prerendered]
  const pages = [['/', html], ['/ (RSC)', rsc], ...shipped.map((file) => [path.relative(ROOT, file), readFileSync(file, 'utf8')])]
  for (const [name, text] of pages) {
    assert.ok(!text.includes('correctChoiceId'), `${name} 에 정답 필드가 있다`)
    for (const secret of secrets) assert.ok(!text.includes(secret), `${name} 에 힌트나 설명이 있다`)
  }
  assert.ok(html.includes('물의 세 가지 모습'))
  const shuffled = !/shuffleQuestions: false/.test(content)
  assert.match(rsc, new RegExp(`"shuffle":${shuffled}`), '내용 파일의 순서 설정이 학생 화면에 전해져야 한다')

  const send = (sid, questionId, choiceId) => post('/api/quiz/check', { sid, nickname: `${sid}번`, questionId, choiceId })
  assert.equal((await send('s1', 'nope', 'a')).status, 404)
  assert.equal((await send('s1', 'q1', 'zzz')).status, 400, '없는 보기는 받지 않는다')
  assert.equal((await post('/api/quiz/check', { sid: 's1', pad: 'x'.repeat(20000) })).status, 400)
  assert.equal(existsSync(DATA), false, '거절한 답은 저장하지 않는다')

  const wrong = await send('s1', 'q1', 'a')
  assert.deepEqual(wrong.data, { isCorrect: false, message: secrets[0] })
  const right = await send('s1', 'q1', 'b')
  assert.deepEqual(right.data, { isCorrect: true, message: secrets[1] })
  for (const [questionId, choiceId] of [['q2', 'a'], ['q3', 'c']]) assert.equal((await send('s1', questionId, choiceId)).data.isCorrect, true)
  assert.equal((await send('s2', 'q1', 'b')).data.isCorrect, true)

  const first = (await results()).summary
  assert.equal(first.total, 3)
  assert.deepEqual(first.students.map((student) => [student.nickname, student.solved, student.done]), [['s1번', 3, true], ['s2번', 1, false]])
  assert.deepEqual(first.questions.map((question) => [question.tried, question.firstTry, question.solved]), [[2, 1, 2], [1, 1, 1], [1, 1, 1]])
  assert.equal(first.older, 0)

  // 문제를 고치기 전에 받은 응답(표시가 다른 응답)은 세지 않고, 몇 개인지만 알려 준다
  writeFileSync(DATA, JSON.stringify([...stored(), { kind: 'quiz', sid: 'old', nickname: '옛 응답', questionId: 'q1', version: 'before-edit', correct: true, at: 1 }, { kind: 'quiz', sid: 's1', nickname: 's1번', questionId: 'gone', version: 'x', correct: true, at: 2 }]))
  const second = (await results()).summary
  assert.equal(second.older, 2)
  assert.deepEqual(second.students.map((student) => student.solved), [3, 1])

  // 깨진 파일은 지우지 않고 이름을 바꿔 남긴다
  writeFileSync(DATA, `${readFileSync(DATA, 'utf8')}!`)
  assert.equal((await send('s3', 'q1', 'b')).status, 200)
  assert.equal(stored().length, 1)
  assert.equal(readdirSync(path.dirname(DATA)).filter((name) => name.includes('.broken-')).length, 1)
}

async function ticket() {
  const send = (sid, level, line) => post('/api/ticket', { sid, nickname: `${sid}번`, level, line })
  assert.equal((await send('s1', 'unknown', '한 줄')).status, 400)
  assert.equal((await send('s1', 'seed', '   ')).status, 400)
  assert.equal((await send('s1', 'seed', '분수가 어려워요')).status, 200)
  assert.equal((await send('s1', 'flower', '이제 알겠어요')).status, 200)
  assert.equal((await send('s2', 'sprout', '조금 알겠어요')).status, 200)
  const { summary } = await results()
  assert.equal(summary.count, 2, '같은 학생이 다시 내면 마지막 것만 센다')
  assert.deepEqual(summary.levels.map((level) => level.lines.map((item) => item.line)), [[], ['조금 알겠어요'], ['이제 알겠어요']])
}

async function poll() {
  const send = (sid, optionId, reason = '') => post('/api/opinion', { sid, nickname: `${sid}번`, optionId, reason })
  assert.equal((await send('s1', 'maybe')).status, 400)
  assert.equal((await send('s1', 'yes', '재미있어서')).status, 200)
  assert.equal((await send('s1', 'rule', '시끄러울 수 있어서')).status, 200)
  assert.equal((await send('s2', 'no')).status, 200)
  const first = (await results()).summary
  assert.equal(first.count, 2, '같은 학생이 다시 내면 마지막 것만 센다')
  assert.deepEqual(first.options.map((option) => option.count), [0, 1, 1])
  assert.deepEqual(first.options[1].reasons.map((item) => item.reason), ['시끄러울 수 있어서'])

  // 질문이나 보기를 고치기 전에 받은 생각은 세지 않는다
  writeFileSync(DATA, JSON.stringify([...stored(), { kind: 'opinion', sid: 'old', nickname: '옛 응답', optionId: 'yes', version: 'before-edit', reason: '', at: 1 }]))
  const second = (await results()).summary
  assert.equal(second.count, 2)
  assert.equal(second.older, 1)
}

async function clearing() {
  assert.equal((await post('/api/teacher/clear', { code: CODE })).status, 200)
  assert.deepEqual(stored(), [])
  const { summary, storage } = await results()
  assert.equal(storage, 'local')
  assert.equal(summary.count ?? summary.students.length, 0)
}

async function waitUntilOpen(server) {
  for (let tries = 0; tries < 80 && server.exitCode === null; tries += 1) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return true
    } catch { /* 아직 켜지는 중 */ }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return false
}

async function main() {
  const checks = { quiz, ticket, poll }
  if (!checks[kind]) throw new Error('쓰는 법: node .claude/tests/lesson-smoke.mjs <quiz|ticket|poll>')
  const next = path.join(ROOT, 'node_modules/next/dist/bin/next')
  if (!existsSync(path.join(ROOT, '.next/BUILD_ID'))) throw new Error('먼저 npm run build 를 실행하세요.')
  // .data 폴더를 통째로 지우므로, 그 안에 무엇이든 있으면 돌리지 않습니다.
  if (existsSync(path.dirname(DATA))) throw new Error('.data 폴더가 있습니다. 응답을 받은 적이 없는 앱에서만 돌립니다(선생님 화면에서 지웠어도 폴더는 남습니다).')

  const port = await freePort()
  base = `http://127.0.0.1:${port}`
  const server = spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, TEACHER_CODE: CODE, LESSON_CLASS_URL: '' },
  })
  try {
    if (!(await waitUntilOpen(server))) throw new Error('앱이 켜지지 않았습니다.')
    await common()
    await checks[kind]()
    await clearing()
    console.log(`✅ ${kind}: 켜서 확인했습니다.`)
  } finally {
    server.kill()
    rmSync(path.dirname(DATA), { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(`❌ ${kind ?? ''}: ${error.message}`)
  process.exit(1)
})
