import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const base = mkdtempSync(path.join(tmpdir(), 'harness-hooks-'))
after(() => rmSync(base, { recursive: true, force: true }))
let id = 0
async function repo() {
  const root = path.join(base, `r ${id++}`)
  cpSync(path.join(SRC, 'hooks'), path.join(root, '.claude/hooks'), { recursive: true })
  cpSync(path.join(SRC, 'skills'), path.join(root, '.claude/skills'), { recursive: true })
  const write = (p, s) => { mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); writeFileSync(path.join(root, p), s) }
  const sh = (cmd, input = '') => new Promise((done, fail) => {
    const p = spawn('bash', ['-c', cmd], { cwd: root })
    let out = ''
    p.stdout.setEncoding('utf8').on('data', (d) => { out += d }); p.stderr.setEncoding('utf8').on('data', (d) => { out += d })
    p.on('error', fail).on('close', (code) => done({ code, out }))
    p.stdin.on('error', () => {}).end(input)
  })
  const hook = async (event, input) => (await sh(`node .claude/hooks/harness-hook.mjs ${event}`, JSON.stringify({ cwd: root, session_id: 's', ...input }))).out
  write('.gitignore', '.env.local\n.claude/.harness-state.json\n')
  write('package.json', '{}')
  write('src/ok.ts', 'export const a = 1\n')
  await sh('git init -q && git config user.email t@t && git config user.name t && git config core.autocrlf false && git add -A && git commit -qm init')
  return { root, write, sh, hook, read: (p) => readFileSync(path.join(root, p), 'utf8'), has: (p) => existsSync(path.join(root, p)) }
}
const BAD = 'export const m = "틀렸습니다"\n'
const CP = 'bash .claude/hooks/harness-checkpoint.sh'

describe('훅과 스크립트', { concurrency: 4 }, () => {
test('edit 훅: 고친 파일의 문제만 파일:줄로 알린다', async () => {
  const r = await repo()
  r.write('src/bad.ts', BAD)
  assert.match(JSON.parse(await r.hook('edit', { tool_input: { file_path: path.join(r.root, 'src/bad.ts') } })).hookSpecificOutput.additionalContext, /src\/bad\.ts:1/)
  assert.equal(await r.hook('edit', { tool_input: { file_path: path.join(r.root, 'src/ok.ts') } }), '')
  assert.equal(await r.hook('edit', { tool_input: { file_path: path.join(r.root, 'README.md') } }), '')
})

test('edit 훅: 링크를 거친 경로로 받은 파일도 알아본다', async () => {
  const r = await repo()
  r.write('src/bad.ts', BAD)
  const link = `${r.root} link`
  symlinkSync(r.root, link, 'junction')
  assert.match(await r.hook('edit', { cwd: link, tool_input: { file_path: path.join(link, 'src/bad.ts') } }), /src\/bad\.ts:1/)
})

test('session 훅: 개인 스킬이 프로젝트 스킬을 가리면 알린다', async () => {
  const r = await repo()
  const run = () => r.sh('CLAUDE_CONFIG_DIR="$PWD/개인" node .claude/hooks/harness-hook.mjs session', '{}')
  r.write('개인/skills/verify/SKILL.md', r.read('.claude/skills/verify/SKILL.md').replace(/\r?\n/g, '\r\n'))
  assert.doesNotMatch((await run()).out, /가립니다/) // 줄바꿈만 다른 같은 내용
  r.write('개인/skills/edu-harness/SKILL.md', '옛 버전')
  assert.match((await run()).out, /가립니다: edu-harness\. .*\.claude\/skills\/edu-harness\/SKILL\.md 를 직접 읽고/)
})

test('stop 훅: 바뀐 파일의 문제로 한 번만 막는다', async () => {
  const r = await repo()
  assert.equal(await r.hook('stop', {}), '')
  r.write('src/새 파일.ts', BAD)
  assert.equal(await r.hook('stop', { stop_hook_active: true }), '')
  assert.equal(JSON.parse(await r.hook('stop', {})).decision, 'block')
  assert.equal(await r.hook('stop', {}), '')
})

test('훅은 깨진 입력에도 작업을 막지 않는다', async () => {
  assert.equal((await (await repo()).sh('node .claude/hooks/harness-hook.mjs stop', '{깨진')).code, 0)
})

test('체크포인트: 작업 파일을 건드리지 않고, 되돌리고, 다시 취소할 수 있다', async () => {
  const r = await repo()
  r.write('src/작업 중.ts', 'v1'); r.write('.env.local', 'SECRET')
  assert.equal((await r.sh(`${CP} checkpoint "구현 전"`)).code, 0)
  assert.equal(r.read('src/작업 중.ts'), 'v1')
  r.write('src/작업 중.ts', 'v2'); r.write('new dir/추가.ts', 'x'); await r.sh('rm src/ok.ts')
  const head = (await r.sh('git rev-parse HEAD')).out
  assert.equal((await r.sh(`${CP} restore`)).code, 0)
  assert.equal(r.read('src/작업 중.ts'), 'v1')
  assert.ok(r.has('src/ok.ts') && !r.has('new dir/추가.ts'))
  assert.equal(r.read('.env.local'), 'SECRET')
  assert.equal((await r.sh('git rev-parse HEAD')).out, head)
  assert.equal((await r.sh('git stash list')).out, '')
  assert.equal((await r.sh(`${CP} restore 2`)).code, 0)
  assert.equal(r.read('src/작업 중.ts'), 'v2')
  assert.ok(!r.has('src/ok.ts') && r.has('new dir/추가.ts'))
})

test('체크포인트: 변경이 없는 상태도 저장되고, 없는 번호는 실패한다', async () => {
  const r = await repo()
  assert.equal((await r.sh(`${CP} checkpoint 시작`)).code, 0)
  r.write('src/ok.ts', 'broken')
  assert.equal((await r.sh(`${CP} restore 9`)).code, 1)
  assert.equal(r.read('src/ok.ts'), 'broken')
  assert.equal((await r.sh(`${CP} restore 1`)).code, 0)
  assert.equal(r.read('src/ok.ts'), 'export const a = 1\n')
})

test('체크포인트: 나중에 .gitignore 에 넣은 파일도 되돌리기 전에 백업한다', async () => {
  const r = await repo()
  r.write('conf.txt', 'old'); await r.sh(`${CP} checkpoint 처음`)
  r.write('.gitignore', '.env.local\n.claude/.harness-state.json\nconf.txt\n'); r.write('conf.txt', 'NEW')
  assert.equal((await r.sh(`${CP} restore 1`)).code, 0)
  assert.equal(r.read('conf.txt'), 'old')
  assert.equal((await r.sh(`${CP} restore 2`)).code, 0)
  assert.equal(r.read('conf.txt'), 'NEW')
})

test('체크포인트: 보관되지 않는 파일이 든 폴더는 덮어쓰지 않는다', async () => {
  const r = await repo()
  r.write('data', 'file'); await r.sh(`${CP} checkpoint 처음`)
  await r.sh('rm data'); r.write('data/k.local', 'KEEP'); r.write('.gitignore', '*.local\n')
  const res = await r.sh(`${CP} restore 1`)
  assert.equal(res.code, 1)
  assert.match(res.out, /data\/k\.local/)
  assert.equal(r.read('data/k.local'), 'KEEP')
})

test('체크포인트: 폴더 자리에 놓인 보관되지 않는 파일은 덮어쓰지 않는다', async () => {
  const r = await repo()
  r.write('data/a', 'v1'); await r.sh(`${CP} checkpoint 처음`)
  await r.sh('rm -r data'); r.write('data', 'PRECIOUS'); r.write('.gitignore', '/data\n')
  assert.equal((await r.sh(`${CP} restore 1`)).code, 1)
  assert.equal(r.read('data'), 'PRECIOUS')
})

test('체크포인트: 안에 있는 다른 git 저장소는 경고하고 건드리지 않는다', async () => {
  const r = await repo()
  await r.sh(`${CP} checkpoint 처음`)
  r.write('sub/page.tsx', 'v1')
  await r.sh('cd sub && git init -q && git config user.email t@t && git config user.name t && git add -A && git commit -qm init')
  assert.match((await r.sh(`${CP} checkpoint 둘째`)).out, /따로 git 저장소인 폴더는 저장되지 않습니다[\s\S]*sub/)
  assert.equal((await r.sh(`${CP} restore 1`)).code, 0)
  assert.equal(r.read('sub/page.tsx'), 'v1')
})

test('stop 훅: 하네스가 git 저장소의 하위 폴더에 있어도 동작한다', async () => {
  const r = await repo()
  await r.sh('rm -rf .git')
  const outer = path.join(base, `outer ${id++}`), inner = path.join(outer, 'app')
  mkdirSync(outer, { recursive: true }); cpSync(r.root, inner, { recursive: true })
  const run = (cmd, input = '') => new Promise((done) => {
    const p = spawn('bash', ['-c', cmd], { cwd: inner }); let out = ''
    p.stdout.setEncoding('utf8').on('data', (d) => { out += d }); p.on('close', () => done(out)); p.stdin.end(input)
  })
  await run('cd .. && git init -q && git config user.email t@t && git config user.name t && git add -A && git commit -qm init')
  writeFileSync(path.join(inner, 'src/bad.ts'), BAD)
  assert.equal(JSON.parse(await run('node .claude/hooks/harness-hook.mjs stop', JSON.stringify({ session_id: 's' }))).decision, 'block')
})

test('pre-commit: 스테이징한 내용에 문제가 있으면 작업 폴더를 고쳤어도 막는다', async () => {
  const r = await repo()
  cpSync(path.join(SRC, '../.husky/pre-commit'), path.join(r.root, '.husky/pre-commit'))
  assert.equal((await r.sh('sh .husky/pre-commit')).code, 0)
  r.write('src/a.tsx', 'export const A = () => <img src="a" />\n'); await r.sh('git add src/a.tsx')
  r.write('src/a.tsx', 'export const A = () => <img src="a" alt="" />\n')
  const res = await r.sh('sh .husky/pre-commit')
  assert.equal(res.code, 1)
  assert.match(res.out, /스테이징한 내용 기준/)
  await r.sh('git add src/a.tsx')
  assert.equal((await r.sh('sh .husky/pre-commit')).code, 0)
})

test('verify.sh: 엔진이 돌지 못하면 합격이 아니라 ERROR', async () => {
  const r = await repo()
  r.write('.claude/skills/verify/verify.mjs', 'syntax error (')
  const res = await r.sh('bash .claude/skills/verify/verify.sh --strict')
  assert.equal(res.code, 2)
  assert.match(res.out, /VERDICT=ERROR/)
})

test('measure.sh: 기준점이 없거나 잴 수 없으면 0점 대신 실패한다', async () => {
  const r = await repo(), M = 'bash .claude/skills/objective-loop/measure.sh'
  assert.equal((await r.sh(`${M} check`)).code, 1)
  r.write('src/bad.ts', BAD)
  assert.equal((await r.sh(`${M} baseline 시작`)).code, 0)
  await r.sh('rm src/bad.ts')
  assert.match((await r.sh(`${M} check`)).out, /\+10/)
})

test('scaffold-next.sh: 기존 프로젝트는 건드리지 않는다', async () => {
  assert.equal((await (await repo()).sh('bash .claude/hooks/scaffold-next.sh app')).code, 1)
})
})
