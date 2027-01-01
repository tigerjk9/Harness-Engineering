// lesson-kit.mjs 자체 테스트: 수업 앱 틀을 넣고, 바꾸고, 선생님이 고친 파일을 지키는지 확인합니다.
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const KIT = fileURLToPath(new URL('../hooks/lesson-kit.mjs', import.meta.url))
const TEMPLATES = fileURLToPath(new URL('../templates/lesson', import.meta.url))
const KIND_NAMES = ['quiz', 'ticket', 'poll']

function project({ next = true } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'lesson-kit-'))
  if (next) {
    writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'demo', scripts: { dev: 'next dev' }, dependencies: { next: '16.0.0' } }))
    mkdirSync(path.join(root, 'src/app'), { recursive: true })
    writeFileSync(path.join(root, 'src/app/page.tsx'), 'export default function Home() { return <p>To get started, edit the page.tsx file.</p> }\n')
    writeFileSync(path.join(root, 'src/app/layout.tsx'), 'export const metadata = { title: "Create Next App" }\n')
    writeFileSync(path.join(root, '.gitignore'), 'node_modules/\n.env.*\n')
  }
  return root
}
function kit(root, ...args) {
  return kitWith({}, root, ...args)
}
function kitWith(env, root, ...args) {
  const run = spawnSync(process.execPath, [KIT, ...args], { encoding: 'utf8', env: { ...process.env, LESSON_KIT_ROOT: root, ...env } })
  return { code: run.status, out: run.stdout, err: run.stderr }
}
const read = (root, rel) => readFileSync(path.join(root, rel), 'utf8')
const teacherCode = (root) => /^TEACHER_CODE=(.+)$/m.exec(read(root, '.env.local'))?.[1]
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
}

test('list 는 세 가지 틀을 보여 준다', () => {
  const { code, out } = kit(project(), 'list')
  assert.equal(code, 0)
  for (const kind of KIND_NAMES) assert.match(out, new RegExp(`^${kind}\\s`, 'm'))
})

test('앱이 없으면 넣지 않고 만드는 법을 알려 준다', () => {
  const root = project({ next: false })
  const { code, err } = kit(root, 'add', 'quiz', '--no-install')
  assert.equal(code, 1)
  assert.match(err, /scaffold-next\.sh/)
  assert.equal(existsSync(path.join(root, 'src')), false)
})

test('모르는 틀 이름은 거절한다', () => {
  const { code, err } = kit(project(), 'add', 'homework', '--no-install')
  assert.equal(code, 1)
  assert.match(err, /quiz, ticket, poll/)
})

for (const kind of KIND_NAMES) {
  test(`add ${kind}: 파일, 암호, 무시 목록, 실행 명령을 준비한다`, () => {
    const root = project()
    const { code, out } = kit(root, 'add', kind, '--no-install')
    assert.equal(code, 0, out)
    for (const rel of ['src/app/page.tsx', 'src/app/teacher/page.tsx', 'src/lesson/content.ts', 'src/lesson/summary.ts', 'src/lesson/store.ts', 'src/lesson/lesson.css', 'src/components/lesson/Results.tsx']) {
      assert.ok(existsSync(path.join(root, rel)), `${rel} 가 있어야 한다`)
    }
    assert.doesNotMatch(read(root, 'src/app/page.tsx'), /To get started/)
    assert.equal(walk(path.join(root, 'src')).filter((file) => file.endsWith('.tpl')).length, 0)
    assert.match(teacherCode(root), /^[A-HJ-NP-Z2-9]{8}$/)
    assert.ok(out.includes(teacherCode(root)), '새로 만든 암호를 한 번 알려 준다')
    const ignored = read(root, '.gitignore').split(/\r?\n/)
    assert.ok(ignored.includes('.data/') && ignored.includes('.lesson-backup/'))
    const pkg = JSON.parse(read(root, 'package.json'))
    assert.equal(pkg.scripts.class, 'node .claude/hooks/lesson-kit.mjs class')
    assert.equal(pkg.scripts.dev, 'next dev -H 127.0.0.1', '개발 화면은 이 컴퓨터에서만 열린다')
    assert.ok(pkg.dependencies['qrcode-generator'])
    assert.equal(JSON.parse(kit(root, 'status').out).kind, kind)
  })
}

test('다시 넣어도 암호와 선생님이 고친 내용을 지킨다', () => {
  const root = project()
  kit(root, 'add', 'quiz', '--no-install')
  const code = teacherCode(root)
  assert.equal(kit(root, 'add', 'quiz', '--no-install').code, 0)
  assert.equal(teacherCode(root), code)

  writeFileSync(path.join(root, 'src/lesson/content.ts'), '// 우리 반 문제\n')
  const again = kit(root, 'add', 'quiz', '--no-install')
  assert.equal(again.code, 1)
  assert.match(again.err, /src\/lesson\/content\.ts/)
  assert.equal(read(root, 'src/lesson/content.ts'), '// 우리 반 문제\n')

  const forced = kit(root, 'add', 'quiz', '--no-install', '--force')
  assert.equal(forced.code, 0)
  const backups = walk(path.join(root, '.lesson-backup')).filter((file) => file.endsWith('content.ts.bak'))
  assert.equal(backups.length, 1)
  assert.equal(readFileSync(backups[0], 'utf8'), '// 우리 반 문제\n')
})

test('직접 만든 화면이 있으면 덮어쓰지 않는다', () => {
  const root = project()
  writeFileSync(path.join(root, 'src/app/page.tsx'), 'export default function Mine() { return null }\n')
  const { code, err } = kit(root, 'add', 'poll', '--no-install')
  assert.equal(code, 1)
  assert.match(err, /src\/app\/page\.tsx/)
  assert.equal(existsSync(path.join(root, 'src/lesson')), false)
})

test('다른 틀로 바꾸면 앞 틀의 파일과 빈 폴더를 치운다', () => {
  const root = project()
  kit(root, 'add', 'quiz', '--no-install')
  mkdirSync(path.join(root, '.next/types'), { recursive: true })
  assert.equal(kit(root, 'add', 'ticket', '--no-install').code, 0)
  assert.equal(existsSync(path.join(root, 'src/app/api/quiz')), false)
  assert.equal(existsSync(path.join(root, 'src/lesson/quiz.ts')), false)
  assert.equal(existsSync(path.join(root, 'src/components/lesson/QuizPlayer.tsx')), false)
  assert.equal(existsSync(path.join(root, '.next/types')), false)
  assert.ok(existsSync(path.join(root, 'src/app/api/ticket/route.ts')))
})

test('code: 암호만 보여 주고, --new 로 새로 만들며 다른 줄은 건드리지 않는다', () => {
  const root = project()
  assert.equal(kit(root, 'code').code, 1)
  writeFileSync(path.join(root, '.env.local'), 'OTHER_KEY=keep-me\n')
  kit(root, 'add', 'quiz', '--no-install')
  const first = kit(root, 'code').out.trim()
  assert.equal(first, teacherCode(root))
  assert.doesNotMatch(kit(root, 'code').out, /keep-me/)
  const second = kit(root, 'code', '--new').out.trim()
  assert.notEqual(second, first)
  assert.match(read(root, '.env.local'), /^OTHER_KEY=keep-me$/m)
  assert.equal(read(root, '.env.local').match(/^TEACHER_CODE=/gm).length, 1)
})

test('틀: 학생 화면으로 가는 파일에 정답 필드가 없다', () => {
  // 퀴즈 틀에서 정답을 읽어도 되는 곳은 서버에서만 도는 세 파일뿐이다
  const allowed = ['content.ts.tpl', 'quiz.ts.tpl', path.join('check', 'route.ts.tpl')]
  for (const file of walk(TEMPLATES)) {
    if (allowed.some((end) => file.endsWith(end))) continue
    assert.doesNotMatch(readFileSync(file, 'utf8'), /correctChoiceId|\.explanation|\.hint\b/, file)
  }
})

test('틀: 세 가지 모두 같은 공통 파일을 쓰고 저마다 내용·요약·결과 화면을 가진다', () => {
  for (const kind of KIND_NAMES) {
    for (const rel of ['src/app/page.tsx.tpl', 'src/lesson/content.ts.tpl', 'src/lesson/summary.ts.tpl', 'src/components/lesson/Results.tsx.tpl']) {
      assert.ok(existsSync(path.join(TEMPLATES, kind, rel)), `${kind}/${rel}`)
    }
  }
  rmSync(project(), { recursive: true, force: true })
})

test('class: 교실 주소는 와이파이를 먼저, 가상 장치를 맨 뒤에 고른다', async () => {
  const { classAddresses } = await import(new URL('../hooks/lesson-kit.mjs', import.meta.url).href)
  const found = classAddresses({
    'vEthernet (WSL)': [{ family: 'IPv4', internal: false, address: '172.20.0.1' }],
    'Loopback': [{ family: 'IPv4', internal: true, address: '127.0.0.1' }],
    '이더넷': [{ family: 'IPv4', internal: false, address: '10.0.0.7' }, { family: 'IPv6', internal: false, address: 'fe80::1' }],
    'Wi-Fi': [{ family: 'IPv4', internal: false, address: '192.168.0.23' }],
    '공인': [{ family: 'IPv4', internal: false, address: '8.8.8.8' }],
  })
  assert.deepEqual(found.map((item) => item.address), ['192.168.0.23', '10.0.0.7', '172.20.0.1'])
  assert.deepEqual(classAddresses({}), [])
})

test('class: 잘못된 --port 와 --host 는 앱을 켜기 전에 거절한다', () => {
  const root = project()
  kit(root, 'add', 'poll', '--no-install')
  mkdirSync(path.join(root, 'node_modules/next/dist/bin'), { recursive: true })
  writeFileSync(path.join(root, 'node_modules/next/dist/bin/next'), '')
  assert.match(kit(root, 'class', '--port', '80').err, /1024~65535/)
  assert.match(kit(root, 'class', '--host', 'example.com').err, /192\.168\.0\.5 같은 주소/)
  rmSync(root, { recursive: true, force: true })
})

test('틀: 학생 번호는 http 주소에서도 되는 방법으로 만들고 화면을 닫기 전까지 같은 값을 쓴다', () => {
  const source = readFileSync(path.join(TEMPLATES, 'base/src/lesson/student.ts.tpl'), 'utf8')
  assert.doesNotMatch(source.replace(/\/\/.*$/gm, ''), /randomUUID|Math\.random/)
  assert.match(source, /getRandomValues/)
  assert.match(source, /if \(remembered\) return remembered/)
})

test('add: 줄바꿈만 CRLF 로 바뀐 파일은 고친 것으로 보지 않는다', () => {
  const root = project()
  kit(root, 'add', 'poll', '--no-install')
  const file = path.join(root, 'src/lesson/content.ts')
  writeFileSync(file, readFileSync(file, 'utf8').replace(/\r?\n/g, '\r\n'))
  const again = kit(root, 'add', 'quiz', '--no-install')
  assert.equal(again.code, 0, again.err)
  assert.match(read(root, 'src/lesson/content.ts'), /correctChoiceId/)
  rmSync(root, { recursive: true, force: true })
})

test('add: 처음 만들어진 기본 화면도 덮어쓰기 전에 백업한다', () => {
  const root = project()
  const edited = 'export default function Home() { return <p>To get started, edit the page.tsx file. 우리 반 시간표</p> }\n'
  writeFileSync(path.join(root, 'src/app/page.tsx'), edited)
  const { code, out } = kit(root, 'add', 'quiz', '--no-install')
  assert.equal(code, 0)
  assert.match(out, /\.lesson-backup/)
  const kept = walk(path.join(root, '.lesson-backup')).filter((file) => file.endsWith('page.tsx.bak'))
  assert.equal(kept.length, 1)
  assert.equal(readFileSync(kept[0], 'utf8'), edited)
  rmSync(root, { recursive: true, force: true })
})

function devAfterAdd(dev) {
  const root = project()
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ ...JSON.parse(read(root, 'package.json')), scripts: { dev } }))
  const { out } = kit(root, 'add', 'ticket', '--no-install')
  const after = JSON.parse(read(root, 'package.json')).scripts.dev
  rmSync(root, { recursive: true, force: true })
  return { after, warned: /다른 기기에도 열릴 수/.test(out) }
}

test('add: 옵션이 붙은 dev 명령도 이 컴퓨터에서만 열리게 하고, 주소를 직접 정한 명령은 바꾸지 않고 알린다', () => {
  assert.deepEqual(devAfterAdd('next dev --turbopack'), { after: 'next dev --turbopack -H 127.0.0.1', warned: false })
  assert.deepEqual(devAfterAdd('next dev -p 4000'), { after: 'next dev -p 4000 -H 127.0.0.1', warned: false })
  assert.deepEqual(devAfterAdd('next dev -H localhost'), { after: 'next dev -H localhost', warned: false })
  assert.deepEqual(devAfterAdd('next dev -H 0.0.0.0'), { after: 'next dev -H 0.0.0.0', warned: true })
  assert.deepEqual(devAfterAdd('node server.js'), { after: 'node server.js', warned: true })
})

test('add: git 저장소가 아니어도 뒤에 예외 규칙이 있으면 무시 규칙을 다시 맨 끝에 넣고, 되풀이해 넣지는 않는다', () => {
  const root = project()
  writeFileSync(path.join(root, '.gitignore'), 'node_modules/\n.env.*\n!.env.local\n')
  kit(root, 'add', 'quiz', '--no-install')
  const once = read(root, '.gitignore')
  const lines = once.split('\n')
  assert.ok(lines.lastIndexOf('.env.local') > lines.indexOf('!.env.local'))
  kit(root, 'add', 'quiz', '--no-install')
  assert.equal(read(root, '.gitignore'), once)
  rmSync(root, { recursive: true, force: true })
})

test('add: 백업은 린트가 검사하지 않는 이름(.bak)으로 둔다', () => {
  const root = project()
  kit(root, 'add', 'quiz', '--no-install')
  writeFileSync(path.join(root, 'src/lesson/content.ts'), 'export const broken: any = 1\n')
  kit(root, 'add', 'poll', '--no-install', '--force')
  const kept = walk(path.join(root, '.lesson-backup'))
  assert.ok(kept.length > 0)
  assert.deepEqual(kept.filter((file) => !file.endsWith('.bak')), [])
  rmSync(root, { recursive: true, force: true })
})

const git = (root, ...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' })
const exposed = (root, rel) => git(root, 'check-ignore', '-q', '--no-index', rel).status === 1

test('add: .gitignore 에 예외 규칙이 있어도 암호와 응답이 git 에 올라가지 않게 한다', () => {
  const root = project()
  if (git(root, 'init', '-q').status !== 0) return
  writeFileSync(path.join(root, '.gitignore'), 'node_modules/\n.env.*\n!.env.local\n.data/\n!.data/\n')
  assert.equal(kit(root, 'add', 'quiz', '--no-install').code, 0)
  for (const rel of ['.env.local', '.data/responses.json', '.lesson-backup/x']) assert.equal(exposed(root, rel), false, `${rel} 은 무시돼야 한다`)
  rmSync(root, { recursive: true, force: true })
})

test('code --new: .gitignore 가 없어도 암호 파일을 무시 목록에 넣고, 이미 올라간 파일은 알려 준다', () => {
  const root = project()
  if (git(root, 'init', '-q').status !== 0) return
  rmSync(path.join(root, '.gitignore'))
  writeFileSync(path.join(root, '.env.local'), 'OTHER_KEY=keep-me\n')
  git(root, 'add', '-f', '.env.local')
  const { code, out } = kit(root, 'code', '--new')
  assert.equal(code, 0)
  assert.equal(exposed(root, '.env.local'), false)
  assert.match(out, /git rm --cached \.env\.local/)
  assert.equal(out.trim().split('\n').at(-1), teacherCode(root), '마지막 줄은 암호다')
  rmSync(root, { recursive: true, force: true })
})

test('틀: 학생 화면으로 보내는 문제 타입은 정답·힌트·설명을 받지 않는다', () => {
  const source = readFileSync(path.join(TEMPLATES, 'quiz/src/lesson/quiz.ts.tpl'), 'utf8')
  const type = /export type PublicQuestion = \{[^}]+\}/.exec(source)?.[0] ?? ''
  for (const field of ['correctChoiceId', 'hint', 'explanation']) assert.match(type, new RegExp(`${field}\\?: never`))
})

test('code: 선생님이 정한 암호가 8자보다 짧으면 알려 주되, 암호는 그대로 보여 준다', () => {
  const root = project()
  kit(root, 'add', 'quiz', '--no-install')
  assert.equal(kit(root, 'code').err, '')
  assert.equal(JSON.parse(kit(root, 'status').out).teacherCodeShort, false)
  writeFileSync(path.join(root, '.env.local'), 'TEACHER_CODE=1234\n')
  const { code, out, err } = kit(root, 'code')
  assert.deepEqual([code, out], [0, '1234\n'], '표준 출력에는 암호만 나온다')
  assert.match(err, /8자보다 짧아/)
  assert.equal(JSON.parse(kit(root, 'status').out).teacherCodeShort, true)
  rmSync(root, { recursive: true, force: true })
})

test('status: 수업 내용이 예시 그대로인지 알려 준다', () => {
  for (const kind of ['quiz', 'ticket', 'poll']) {
    const root = project()
    assert.equal(JSON.parse(kit(root, 'status').out).exampleContent, false, '틀을 넣기 전')
    kit(root, 'add', kind, '--no-install')
    assert.equal(JSON.parse(kit(root, 'status').out).exampleContent, true, kind)
    const content = path.join(root, 'src/lesson/content.ts')
    writeFileSync(content, read(root, 'src/lesson/content.ts').replace(/\r?\n/g, '\r\n'))
    assert.equal(JSON.parse(kit(root, 'status').out).exampleContent, true, '줄바꿈만 다르면 예시 그대로다')
    writeFileSync(content, read(root, 'src/lesson/content.ts').replace(/title: "[^"]+"/, 'title: "분수의 덧셈"'))
    assert.equal(JSON.parse(kit(root, 'status').out).exampleContent, false, `${kind}: 고친 뒤`)
    // 예시가 지금 틀과 다르던 때에 만든 앱도, 넣은 뒤 고치지 않았으면 예시 그대로다
    const manifest = JSON.parse(read(root, '.claude/lesson-kit.json'))
    manifest.files['src/lesson/content.ts'] = createHash('sha256').update(read(root, 'src/lesson/content.ts').replace(/\r\n/g, '\n')).digest('hex')
    writeFileSync(path.join(root, '.claude/lesson-kit.json'), JSON.stringify(manifest))
    assert.equal(JSON.parse(kit(root, 'status').out).exampleContent, true, `${kind}: 예전 틀`)
    rmSync(root, { recursive: true, force: true })
  }
})

test('status: 클라우드에서 도는지 알려 준다', () => {
  const root = project()
  assert.equal(JSON.parse(kitWith({ CLAUDE_CODE_REMOTE: 'true' }, root, 'status').out).remote, true)
  assert.equal(JSON.parse(kitWith({ CLAUDE_CODE_REMOTE: '' }, root, 'status').out).remote, false)
  rmSync(root, { recursive: true, force: true })
})

test('틀: 학생이 답을 내는 곳은 모두 자리를 정해 저장한다', () => {
  // 자리가 없으면 한 학생이 여러 번 보내 응답 자리를 다 채울 수 있다
  for (const [kind, rel] of [['quiz', 'quiz/check'], ['ticket', 'ticket'], ['poll', 'opinion']]) {
    const source = readFileSync(path.join(TEMPLATES, kind, 'src/app/api', rel, 'route.ts.tpl'), 'utf8')
    assert.match(source, /await saveAnswer\(request, cleanText\(body\.sid, 40\), /, kind)
    assert.match(source, /slot: \[/, kind)
  }
})

test('틀: 문제 순서는 학생마다 다르고 같은 학생에게는 늘 같다', async () => {
  // 타입 표시만 걷어 내면 그대로 도는 파일이라, 틀에 든 코드를 그대로 불러 확인한다
  const source = readFileSync(path.join(TEMPLATES, 'quiz/src/lesson/order.ts.tpl'), 'utf8')
    .replace('<T extends { id: string }>', '').replace(/: (?:string|number|T\[\])(?=[,) ])/g, '')
  const { orderFor } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`)
  const written = ['q1', 'q2', 'q3', 'q4'].map((id) => ({ id }))
  const ids = (list) => list.map((question) => question.id).join(' ')
  const students = Array.from({ length: 2400 }, (_, index) => `student-${index}`)

  const count = new Map()
  for (const student of students) {
    const order = orderFor(written, student)
    assert.deepEqual(order, orderFor(written, student), '같은 학생에게는 같은 순서')
    assert.equal(ids(order.toSorted((a, b) => a.id.localeCompare(b.id))), 'q1 q2 q3 q4', '빠지거나 겹치는 문제가 없다')
    count.set(ids(order), (count.get(ids(order)) ?? 0) + 1)
    // 문제를 하나 빼도 나머지의 앞뒤는 그대로다
    assert.equal(ids(orderFor(written.slice(0, 3), student)), ids(order.filter((question) => question.id !== 'q4')))
  }
  assert.equal(ids(written), 'q1 q2 q3 q4', '받은 목록을 바꾸지 않는다')
  assert.equal(count.size, 24, '네 문제로 만들 수 있는 순서가 모두 나온다')
  for (const [order, times] of count) assert.ok(times > 50 && times < 150, `${order}: ${times}번 (고르게 나오면 100번 안팎)`)
})

test('틀: 학생 화면은 학생 번호로 순서를 정하고, 내용 파일에서 끌 수 있다', () => {
  const page = readFileSync(path.join(TEMPLATES, 'quiz/src/app/page.tsx.tpl'), 'utf8')
  const player = readFileSync(path.join(TEMPLATES, 'quiz/src/components/lesson/QuizPlayer.tsx.tpl'), 'utf8')
  assert.match(page, /shuffle=\{quiz\.shuffleQuestions !== false\}/)
  assert.match(player, /shuffle && student \? orderFor\(written, student\) : written/)
  assert.match(player, /setStudent\(studentId\(\)\)/)
  assert.match(player, /onReady=\{start\}/)
  assert.equal(player.match(/\bwritten\b/g).length, 3, '적힌 순서의 목록은 순서를 정할 때만 쓴다. 화면과 채점은 정한 순서를 쓴다')
  assert.match(readFileSync(path.join(TEMPLATES, 'quiz/src/lesson/content.ts.tpl'), 'utf8'), /^ {2}shuffleQuestions: true,$/m)
})

test('틀: 응답 파일은 없을 때만 빈 것으로 보고, 요청은 크기를 확인한 뒤에 읽는다', () => {
  const store = readFileSync(path.join(TEMPLATES, 'base/src/lesson/store.ts.tpl'), 'utf8')
  assert.match(store, /=== "ENOENT"\) return \[\]/)
  const routes = walk(TEMPLATES).filter((file) => file.endsWith('route.ts.tpl'))
  for (const file of routes) assert.doesNotMatch(readFileSync(file, 'utf8'), /request\.json\(\)/, `${path.basename(path.dirname(file))} 는 readSent 로 읽어야 한다`)
})
