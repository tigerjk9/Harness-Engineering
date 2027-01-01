#!/usr/bin/env node
// lesson-kit.mjs — 바로 쓰는 수업 앱 틀을 이 프로젝트에 넣고, 교실에서 여는 일을 돕습니다.
//
//   node .claude/hooks/lesson-kit.mjs list                 고를 수 있는 틀
//   node .claude/hooks/lesson-kit.mjs add <틀> [--force] [--no-install]
//   node .claude/hooks/lesson-kit.mjs status               지금 들어 있는 틀 (JSON)
//   node .claude/hooks/lesson-kit.mjs code [--new]         선생님 암호 보기 / 새로 만들기
//   node .claude/hooks/lesson-kit.mjs class [--port 3000] [--host 192.168.0.5]
//                                                          같은 와이파이의 학생 기기에서 열 수 있게 켜기
//
// 틀 파일은 .claude/templates/lesson/ 에 .tpl 로 들어 있습니다 (그대로 두면 lint 가 검사하지 않습니다).
// code 는 .env.local 에서 이 스크립트가 만든 TEACHER_CODE 한 줄만 읽습니다. 다른 값은 출력하지 않습니다.
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomInt } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { connect, createServer } from 'node:net'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = process.env.LESSON_KIT_ROOT ? path.resolve(process.env.LESSON_KIT_ROOT) : path.resolve(HERE, '../..')
const TEMPLATES = path.resolve(HERE, '../templates/lesson')
const MANIFEST = path.join(ROOT, '.claude/lesson-kit.json')
const ENV_FILE = path.join(ROOT, '.env.local')

export const KINDS = {
  quiz: { name: '형성평가 퀴즈', about: '객관식 문제를 풀면 바로 채점하고, 틀리면 힌트를 주고 다시 풀게 합니다.', words: ['퀴즈', '문제', '형성평가'] },
  ticket: { name: '수업 끝 한 줄 정리', about: '오늘 배운 것을 한 줄로 쓰고, 얼마나 이해했는지 새싹으로 고릅니다.', words: ['한줄', '정리', '출구', '티켓', '소감'] },
  poll: { name: '의견 모으기', about: '질문에 생각을 고르고 까닭을 씁니다. 선생님 화면에서 막대로 함께 봅니다.', words: ['의견', '투표', '토론', '생각', '설문'] },
}
// 앱을 처음 만들면 생기는 기본 파일. 틀로 바꾸되, 그 안에 직접 넣은 것이 있을 수 있어 백업해 둡니다.
const STARTER = { 'src/app/page.tsx': /To get started|next\.svg/, 'src/app/layout.tsx': /Create Next App/ }
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 8 // 32^8 가지. 인터넷에 오래 올려 두어도 하나씩 넣어 맞히기 어렵습니다.

const say = (text) => process.stdout.write(`${text}\n`)
const fail = (text) => { process.stderr.write(`${text}\n`); process.exit(1) }
// 줄바꿈(CRLF/LF)만 다른 것은 고친 것으로 보지 않습니다. 윈도우의 git 이 파일을 되돌릴 때 줄바꿈을 바꿉니다.
const hash = (text) => createHash('sha256').update(String(text).replace(/\r\n/g, '\n')).digest('hex')
const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : null)
const readJson = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return null } }

function walk(dir, base = dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    return statSync(full).isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join('/')]
  })
}

/** 틀이 프로젝트에 놓을 파일: { 'src/app/page.tsx': '내용', … } */
export function templateFiles(kind) {
  const files = {}
  for (const part of ['base', kind]) {
    for (const rel of walk(path.join(TEMPLATES, part))) {
      if (rel.endsWith('.tpl')) files[rel.slice(0, -4)] = readFileSync(path.join(TEMPLATES, part, rel), 'utf8')
    }
  }
  return files
}

export function findKind(word) {
  const key = String(word ?? '').trim().toLowerCase()
  if (KINDS[key]) return key
  return Object.keys(KINDS).find((kind) => KINDS[kind].name === word || KINDS[kind].words.some((item) => key.includes(item))) ?? null
}

function newCode() {
  return Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
}

function currentCode() {
  const match = /^TEACHER_CODE=(.*)$/m.exec(read(ENV_FILE) ?? '')
  return match ? match[1].trim().replace(/^["']|["']$/g, '') : ''
}

const codeIsShort = () => currentCode().length > 0 && currentCode().length < CODE_LENGTH

// 암호를 잠그지 않는 대신(학생이 일부러 틀려 선생님 화면을 잠글 수 있어서) 짧은 암호를 쓰지 않도록 알립니다.
function warnShortCode() {
  if (codeIsShort()) process.stderr.write(`⚠️ 선생님 암호가 ${CODE_LENGTH}자보다 짧아 하나씩 넣어 맞히기 쉽습니다. node .claude/hooks/lesson-kit.mjs code --new 로 새로 만드세요.\n`)
}

function writeCode(code) {
  const before = read(ENV_FILE) ?? ''
  const line = `TEACHER_CODE=${code}`
  const next = /^TEACHER_CODE=.*$/m.test(before) ? before.replace(/^TEACHER_CODE=.*$/m, line) : `${before}${before && !before.endsWith('\n') ? '\n' : ''}# 선생님 화면(/teacher)을 여는 암호\n${line}\n`
  writeFileSync(ENV_FILE, next)
}

// 올라가면 안 되는 것: 규칙 → 그 규칙이 가려야 하는 파일
const KEEP_OUT = { '.data/': '.data/responses.json', '.lesson-backup/': '.lesson-backup/x', '.env.local': '.env.local' }
const git = (...args) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })

/**
 * 학생 응답·백업·선생님 암호가 git 에 올라가지 않게 .gitignore 를 채웁니다.
 * git 저장소면 git 에게 직접 물어봅니다(뒤에 !.env.local 같은 예외가 있어도 잡힙니다).
 * 이미 git 에 올라가 있어 .gitignore 로는 막을 수 없는 파일을 돌려줍니다.
 */
function ensureIgnored() {
  const file = path.join(ROOT, '.gitignore')
  const before = read(file) ?? ''
  const lines = before.split(/\r?\n/).map((line) => line.trim())
  const inRepo = git('rev-parse', '--is-inside-work-tree').status === 0
  // git 이 없는 폴더: 규칙이 있는지, 그 뒤에 그것을 뒤집는 예외(!.env.local 등)가 없는지 직접 봅니다.
  const openByText = (entry) => {
    const covers = (line) => line === entry || (entry === '.env.local' && (line === '.env.*' || line === '.env*'))
    const undoes = (line) => line.startsWith('!') && line.includes(entry.replace(/(\.local|\/)$/, ''))
    return lines.findLastIndex(covers) <= lines.findLastIndex(undoes)
  }
  const open = (entry) => (inRepo ? git('check-ignore', '-q', '--no-index', KEEP_OUT[entry]).status === 1 : openByText(entry))
  const missing = Object.keys(KEEP_OUT).filter(open)
  // 맨 끝에 덧붙입니다. .gitignore 는 마지막에 맞은 규칙이 이깁니다.
  if (missing.length) writeFileSync(file, `${before}${before.endsWith('\n') || !before ? '' : '\n'}\n# 수업 앱: 학생 응답, 백업, 선생님 암호는 올리지 않습니다\n${missing.join('\n')}\n`)
  if (!inRepo) return []
  return ['.env.local', '.data/responses.json'].filter((rel) => git('ls-files', '--error-unmatch', rel).status === 0)
}

function warnTracked(tracked) {
  for (const rel of tracked) {
    say(`⚠️  ${rel} 이 이미 git 에 올라가 있습니다. 저장소를 공개하면 함께 보입니다. 빼려면: git rm --cached ${rel}`)
  }
}

/** 넣기 전에 계획을 세웁니다. 선생님이 고친 파일은 conflicts 에 담습니다. */
export function planInstall(kind) {
  const files = templateFiles(kind)
  const installed = readJson(MANIFEST)?.files ?? {}
  const mine = (rel, now) => installed[rel] === hash(now)
  const isStarter = (rel) => STARTER[rel]?.test(read(path.join(ROOT, rel)) ?? '') ?? false
  const changed = Object.keys(files).filter((rel) => {
    const now = read(path.join(ROOT, rel))
    return now !== null && hash(now) !== hash(files[rel]) && !mine(rel, now)
  })
  const stale = Object.keys(installed).filter((rel) => !(rel in files) && existsSync(path.join(ROOT, rel)))
  const staleEdited = stale.filter((rel) => !mine(rel, read(path.join(ROOT, rel))))
  return {
    files,
    conflicts: [...changed.filter((rel) => !isStarter(rel)), ...staleEdited],
    starters: changed.filter(isStarter),
    stale,
  }
}

function backUp(rels) {
  if (rels.length === 0) return null
  const dir = path.join(ROOT, '.lesson-backup', new Date().toISOString().replace(/[:.]/g, '-'))
  for (const rel of rels) {
    // 이름 끝에 .bak 를 붙입니다. 그대로 두면 린트가 백업 파일까지 검사합니다.
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
    cpSync(path.join(ROOT, rel), `${path.join(dir, rel)}.bak`)
  }
  return path.relative(ROOT, dir).split(path.sep).join('/')
}

/** 다른 틀로 바꿀 때 앞 틀의 파일, 빈 폴더, 앞 틀을 가리키는 빌드 찌꺼기를 치웁니다. */
function removeStale(rels) {
  if (rels.length === 0) return
  for (const rel of rels) {
    rmSync(path.join(ROOT, rel))
    for (let dir = path.dirname(rel); dir !== '.' && readdirSync(path.join(ROOT, dir)).length === 0; dir = path.dirname(dir)) rmSync(path.join(ROOT, dir), { recursive: true })
  }
  for (const generated of ['.next/types', '.next/dev/types']) rmSync(path.join(ROOT, generated), { recursive: true, force: true })
}

function setUpPackage(install) {
  const file = path.join(ROOT, 'package.json')
  const pkg = readJson(file)
  pkg.scripts = { ...pkg.scripts, class: 'node .claude/hooks/lesson-kit.mjs class' }
  // next dev 는 그대로 두면 같은 와이파이의 모든 기기에 열리고, 개발용 주소로 수업 내용(정답 포함)이 보입니다.
  const dev = pkg.scripts.dev ?? ''
  const hasHost = /(^|\s)(-H|--hostname)(\s|=)/.test(dev)
  if (/^next dev(\s|$)/.test(dev) && !hasHost) pkg.scripts.dev = `${dev} -H 127.0.0.1`
  else if (!/(-H|--hostname)[\s=](127\.0\.0\.1|localhost)(\s|$)/.test(dev)) {
    say('⚠️  package.json 의 dev 명령이 다른 기기에도 열릴 수 있습니다. 개발 화면으로는 수업 내용(정답 포함)이 보이니, 학생에게 줄 때는 npm run class 를 쓰세요.')
  }
  if (!pkg.dependencies?.['qrcode-generator']) pkg.dependencies = { ...pkg.dependencies, 'qrcode-generator': '^2.0.4' }
  writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`)
  // package.json 에 적혀 있어도 지난번 설치가 끊겼을 수 있어, 실제로 들어왔는지 봅니다.
  if (!install || existsSync(path.join(ROOT, 'node_modules/qrcode-generator'))) return true
  const npm = spawnSync('npm install', { cwd: ROOT, stdio: 'inherit', shell: true })
  return npm.status === 0
}

function add(args) {
  const force = args.includes('--force')
  const kind = findKind(args.find((arg) => !arg.startsWith('--')))
  if (!kind) fail(`어떤 틀을 넣을지 알려 주세요: ${Object.keys(KINDS).join(', ')}\n  예: node .claude/hooks/lesson-kit.mjs add quiz`)
  const pkg = readJson(path.join(ROOT, 'package.json'))
  if (!pkg) fail('아직 앱의 뼈대가 없습니다. 먼저 실행하세요: bash .claude/hooks/scaffold-next.sh')
  if (!pkg.dependencies?.next) fail('이 틀은 Next.js 앱에 넣습니다. package.json 에 next 가 없습니다.')

  const { files, conflicts, starters, stale } = planInstall(kind)
  if (conflicts.length && !force) {
    fail(`직접 고친 파일이 있어 멈췄습니다. 덮어쓰지 않았습니다.\n${conflicts.map((rel) => `  - ${rel}`).join('\n')}\n백업해 두고 바꾸려면 --force 를 붙이세요.`)
  }
  const backup = backUp([...conflicts, ...starters])
  removeStale(stale)
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(ROOT, rel)), { recursive: true })
    writeFileSync(path.join(ROOT, rel), text)
  }
  mkdirSync(path.dirname(MANIFEST), { recursive: true })
  writeFileSync(MANIFEST, `${JSON.stringify({ kind, files: Object.fromEntries(Object.entries(files).map(([rel, text]) => [rel, hash(text)])) }, null, 2)}\n`)
  const tracked = ensureIgnored()
  const fresh = !currentCode()
  if (fresh) writeCode(newCode())
  const installed = setUpPackage(!args.includes('--no-install'))

  say(`✅ "${KINDS[kind].name}" 틀을 넣었습니다 (파일 ${Object.keys(files).length}개).`)
  if (backup) say(`   바꾸기 전 파일은 ${backup} 에 백업했습니다.`)
  say('   수업 내용: src/lesson/content.ts (이 파일만 고치면 됩니다)')
  say(`   선생님 암호: ${currentCode()}${fresh ? ' (새로 만들었습니다)' : ''}`)
  say('   열어 보기: npm run dev → 학생 화면은 출력에 나온 주소, 선생님 화면은 그 주소 뒤에 /teacher')
  warnTracked(tracked)
  if (!installed) fail('❌ npm install 이 끝나지 않았습니다. 인터넷 연결을 확인하고 npm install 을 다시 실행하세요.')
}

/** 수업 내용이 틀을 넣을 때 들어온 예시 그대로인가. 틀이 나중에 바뀌어도 맞도록, 넣을 때 적어 둔 값과 견줍니다. */
function contentIsExample(manifest) {
  const content = read(path.join(ROOT, 'src/lesson/content.ts'))
  return content !== null && hash(content) === manifest?.files?.['src/lesson/content.ts']
}

function status() {
  const manifest = readJson(MANIFEST)
  const pkg = readJson(path.join(ROOT, 'package.json'))
  say(JSON.stringify({
    app: Boolean(pkg?.dependencies?.next),
    kind: manifest?.kind ?? null,
    kindName: manifest?.kind ? KINDS[manifest.kind]?.name ?? null : null,
    teacherCode: Boolean(currentCode()),
    teacherCodeShort: codeIsShort(),
    exampleContent: contentIsExample(manifest),
    installed: existsSync(path.join(ROOT, 'node_modules/next')),
    responses: existsSync(path.join(ROOT, '.data/responses.json')),
    // Claude Code 가 웹이나 휴대폰에서 클라우드로 돌 때 true. 선생님 컴퓨터가 아니어서 교실 와이파이로 열 수 없습니다.
    remote: process.env.CLAUDE_CODE_REMOTE === 'true',
  }, null, 2))
}

function code(args) {
  const renew = args.includes('--new')
  if (renew) {
    writeCode(newCode())
    warnTracked(ensureIgnored())
  }
  const value = currentCode()
  if (!value) fail('선생님 암호가 아직 없습니다. 틀을 먼저 넣거나 --new 를 붙여 새로 만드세요.')
  say(value)
  warnShortCode()
  // 암호만 출력에 남기려고 안내는 stderr 로 보냅니다.
  if (renew) process.stderr.write('앱이 켜져 있으면 껐다가 다시 켜야 새 암호가 적용됩니다.\n')
}

const PRIVATE_IPV4 = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/
const VIRTUAL_ADAPTER = /vethernet|virtual|vmware|vbox|wsl|hyper-v|docker|tailscale|zerotier|vpn|tun|tap|bluetooth/i
const WIFI_ADAPTER = /wi-?fi|wlan|wireless|무선|^en\d|^wl/i

/** 학생 기기가 닿을 만한 이 컴퓨터의 주소들. 와이파이를 앞에, 가상 장치(VPN 등)를 뒤에 둡니다. */
export function classAddresses(interfaces = networkInterfaces()) {
  const found = []
  for (const [name, list] of Object.entries(interfaces)) {
    for (const item of list ?? []) {
      if (item.family !== 'IPv4' || item.internal || !PRIVATE_IPV4.test(item.address)) continue
      found.push({ name, address: item.address, rank: VIRTUAL_ADAPTER.test(name) ? 2 : WIFI_ADAPTER.test(name) ? 0 : 1 })
    }
  }
  return found.sort((a, b) => a.rank - b.rank)
}

function option(args, name) {
  const at = args.indexOf(name)
  return at >= 0 ? args[at + 1] : undefined
}

function canListen(port, host) {
  return new Promise((resolve) => {
    const probe = createServer()
    // 이 컴퓨터에 IPv6 가 없어서 나는 오류는 "쓰는 중"이 아닙니다.
    probe.once('error', (error) => resolve(error.code !== 'EADDRINUSE' && error.code !== 'EACCES'))
    probe.once('listening', () => probe.close(() => resolve(true)))
    probe.listen(port, host)
  })
}

function someoneAnswers(port, host) {
  return new Promise((resolve) => {
    const socket = connect({ port, host })
    const done = (answer) => { socket.destroy(); resolve(answer) }
    socket.setTimeout(500, () => done(false))
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
  })
}

/** 윈도우에서는 npm run dev 가 켜져 있어도 같은 번호로 또 켜집니다. 그래서 직접 말을 걸어 봅니다. */
async function portIsFree(port) {
  for (const host of ['0.0.0.0', '::']) if (!(await canListen(port, host))) return false
  for (const host of ['127.0.0.1', '::1']) if (await someoneAnswers(port, host)) return false
  return true
}

async function waitUntilOpen(port, server) {
  for (let tries = 0; tries < 60 && server.exitCode === null; tries += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`)
      if (res.ok) return true
    } catch {
      // 아직 켜지는 중
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

async function openClass(args) {
  const port = Number(option(args, '--port') ?? 3000)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) fail('--port 는 1024~65535 사이 숫자여야 합니다.')
  const next = path.join(ROOT, 'node_modules/next/dist/bin/next')
  if (!existsSync(next)) fail('앱이 아직 설치되지 않았습니다. npm install 을 먼저 실행하세요.')
  if (!currentCode()) fail('선생님 암호가 없습니다. node .claude/hooks/lesson-kit.mjs code --new 로 만드세요.')
  warnShortCode()

  const host = option(args, '--host')
  if (host !== undefined && !/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) fail('--host 는 192.168.0.5 같은 주소여야 합니다.')
  const candidates = classAddresses()
  const chosen = host ?? candidates[0]?.address
  if (!chosen) fail('와이파이나 유선 인터넷에 연결되어 있지 않아 교실 주소를 만들 수 없습니다.')
  const address = `http://${chosen}:${port}`
  if (!(await portIsFree(port))) {
    fail(`${port}번 자리를 다른 프로그램이 쓰고 있습니다. npm run dev 가 켜져 있으면 끄고 다시 실행하거나, npm run class -- --port ${port + 1} 처럼 다른 번호를 쓰세요.`)
  }

  say('앱을 준비하는 중입니다 (1~2분).')
  const build = spawnSync(process.execPath, [next, 'build'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] })
  if (build.status !== 0) fail('❌ 앱을 준비하지 못했습니다. 위의 오류를 고친 뒤 다시 실행하세요.')

  const server = spawn(process.execPath, [next, 'start', '-H', '0.0.0.0', '-p', String(port)], {
    cwd: ROOT, stdio: 'inherit', env: { ...process.env, LESSON_CLASS_URL: address },
  })
  server.on('exit', (exitCode) => process.exit(exitCode ?? 0))
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))

  if (!(await waitUntilOpen(port, server))) {
    server.kill()
    fail('❌ 앱이 켜지지 않았습니다. 위의 오류를 확인하세요.')
  }
  say(`\n✅ 교실에서 열 준비가 됐습니다. 이 창을 닫으면 꺼집니다.\n   학생 화면:   ${address}\n   선생님 화면: http://localhost:${port}/teacher (학생에게 보여 줄 QR 이 여기에 나옵니다)\n   학생 기기는 이 컴퓨터와 같은 와이파이에 있어야 합니다.\n   윈도우가 "액세스 허용"을 물으면 허용을 눌러 주세요.\n   내용을 고쳤으면 껐다가 다시 실행해야 바뀐 내용이 보입니다.`)
  if (!host && candidates.length > 1) {
    say(`   이 컴퓨터에 연결이 여러 개 있습니다. 학생 기기에서 열리지 않으면 다른 주소로 다시 실행해 보세요:`)
    for (const other of candidates.slice(1)) say(`     npm run class -- --host ${other.address}   (${other.name})`)
  }
}

function list() {
  for (const [kind, info] of Object.entries(KINDS)) say(`${kind.padEnd(7)} ${info.name} — ${info.about}`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2)
  const commands = { list, add, status, code, class: openClass }
  if (!commands[command]) fail('사용법: node .claude/hooks/lesson-kit.mjs <list | add <틀> | status | code [--new] | class [--port N]>')
  commands[command](args)
}
