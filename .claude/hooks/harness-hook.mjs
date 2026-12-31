// harness-hook.mjs — .claude/settings.json 훅의 본체
//
//   session  SessionStart        세션 시작 때 현재 상태를 한 번 알려 줍니다.
//   edit     PostToolUse(편집)   방금 고친 파일의 CRITICAL/HIGH 문제를 파일:줄로 알려 줍니다.
//   stop     Stop                바뀐 파일에 CRITICAL/HIGH 가 남아 있으면 완료를 한 번 막습니다.
//
// 문제가 없으면 아무것도 출력하지 않습니다. 훅 자체의 오류는 작업을 막지 않습니다.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyze, formatFindings, score } from '../skills/verify/verify.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const STATE = path.join(ROOT, '.claude/.harness-state.json')
const git = (...args) => {
  const r = spawnSync('git', ['-c', 'core.quotepath=off', ...args], { cwd: ROOT, encoding: 'utf8' })
  return r.status === 0 ? r.stdout : ''
}
// 링크를 거친 경로(macOS 의 /var → /private/var, 윈도의 정션)를 실제 경로로 맞춤
const real = (p) => { try { return realpathSync.native(p) } catch { return p } }
const read = (p) => { try { return readFileSync(path.join(ROOT, p), 'utf8') } catch { return '' } }
const blocking = (r) => ({ ...r, findings: r.findings.filter((x) => x.sev !== 'MEDIUM') })
const say = (event, additionalContext) => console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext } }))

// git status 의 경로는 저장소 맨 위 기준이므로, 하네스 폴더 기준으로 바꿉니다
function changedFiles() {
  const prefix = git('rev-parse', '--show-prefix').trim()
  return git('status', '--porcelain', '-uall', '-z').split('\0')
    .filter((x) => /^[ MADRCU?]{2} /.test(x)).map((x) => x.slice(3))
    .filter((x) => x.startsWith(prefix)).map((x) => x.slice(prefix.length))
}

// 이름이 같으면 개인 스킬(~/.claude/skills)이 프로젝트 스킬보다 우선해, 하네스의 절차가 불리지 않습니다
function shadowedSkills() {
  const personal = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(homedir(), '.claude'), 'skills')
  const text = (p) => { try { return readFileSync(p, 'utf8').replaceAll('\r\n', '\n') } catch { return '' } }
  try {
    return readdirSync(path.join(ROOT, '.claude/skills')).filter((name) => {
      const mine = text(path.join(personal, name, 'SKILL.md'))
      return mine && mine !== text(path.join(ROOT, '.claude/skills', name, 'SKILL.md'))
    })
  } catch { return [] }
}

function session() {
  const out = []
  const shadowed = shadowedSkills()
  if (shadowed.length) out.push(`개인 스킬이 이름이 같은 프로젝트 스킬을 가립니다: ${shadowed.join(', ')}. 이 스킬이 필요하면 Skill 도구로 부르지 말고 ${shadowed.map((x) => `.claude/skills/${x}/SKILL.md`).join(', ')} 를 직접 읽고 그 절차를 따르세요.`)
  if (/\[YOUR_PROJECT_NAME\]/.test(read('CLAUDE.md'))) out.push('CLAUDE.md가 아직 템플릿 상태입니다. 사용자가 수업에 쓸 앱(퀴즈·한 줄 정리·의견 모으기)을 원하거나 개발 용어 없이 말하면 Skill 도구로 start 를, 개발 프로젝트 설정을 원하면 quickstart 를 부르세요.')
  const r = analyze(ROOT), s = score(r)
  if (s.verdict !== 'SETUP_REQUIRED') out.push(`verify: ${s.line}`)
  const urgent = formatFindings(blocking(r), { limit: 3 })
  if (urgent) out.push(urgent)
  const loop = read('.execution-loop-state').trim()
  if (loop && !loop.startsWith('완료')) out.push(`끝나지 않은 루프: ${loop}`)
  const cp = git('for-each-ref', '--sort=-refname', '--count=1', '--format=%(contents:subject)', 'refs/harness/checkpoints').trim()
  if (cp) out.push(`마지막 체크포인트: ${cp}`)
  if (out.length) say('SessionStart', `[EduHarness]\n${out.join('\n')}`)
}

function edit(input) {
  const file = input.tool_input?.file_path
  if (!file) return
  const rel = path.relative(real(ROOT), real(path.resolve(input.cwd ?? ROOT, file)))
  if (rel.startsWith('..') || path.isAbsolute(rel) || !/\.([mc]?[jt]sx?|prisma)$/.test(rel)) return
  const r = blocking(analyze(ROOT, { files: [rel] }))
  if (r.findings.length) say('PostToolUse', `[EduHarness] 방금 고친 파일에서 문제를 찾았습니다. 이어서 고치세요.\n${formatFindings(r)}`)
}

function stop(input) {
  if (input.stop_hook_active) return
  const files = changedFiles().filter((f) => /\.([mc]?[jt]sx?|prisma)$/.test(f))
  if (!files.length) return
  const r = blocking(analyze(ROOT, { files }))
  if (!r.findings.length) return
  // 같은 문제로 두 번 막지 않습니다 (질문만 주고받는 턴을 방해하지 않도록)
  const key = `${input.session_id}|${r.findings.map((x) => `${x.rule}:${x.file}:${x.detail}`).join('|')}`
  let last = ''
  try { last = JSON.parse(readFileSync(STATE, 'utf8')).stop } catch { /* 첫 실행 */ }
  if (last === key) return
  mkdirSync(path.dirname(STATE), { recursive: true })
  writeFileSync(STATE, JSON.stringify({ stop: key }))
  console.log(JSON.stringify({
    decision: 'block',
    reason: `[EduHarness] 바뀐 파일에 CRITICAL/HIGH 문제가 남아 있습니다. 고친 뒤 마치세요. 이번 작업과 무관하거나 의도한 것이라면 고치지 말고 사용자에게 그 사실을 알리세요.\n${formatFindings(r)}`,
  }))
}

// 표준 입력을 끝까지 읽습니다. readFileSync(0) 은 macOS 에서 데이터가 아직 오지 않았을 때 EAGAIN 으로 실패해
// 입력을 통째로 놓치므로 쓰지 않습니다. 입력을 닫아 주지 않는 실행기에 대비해 3초 뒤에는 읽은 데까지만 씁니다.
function readInput() {
  if (process.stdin.isTTY) return Promise.resolve('')
  return new Promise((done) => {
    let raw = ''
    const finish = () => { clearTimeout(timer); process.stdin.destroy(); done(raw) }
    const timer = setTimeout(finish, 3000)
    process.stdin.setEncoding('utf8').on('data', (d) => { raw += d }).on('end', finish).on('error', finish)
  })
}

try {
  const raw = await readInput()
  const input = raw.trim() ? JSON.parse(raw) : {}
  const run = { session, edit, stop }[process.argv[2]]
  if (run && existsSync(ROOT)) run(input)
} catch (e) {
  console.error(`harness-hook: ${e.message}`)
}
