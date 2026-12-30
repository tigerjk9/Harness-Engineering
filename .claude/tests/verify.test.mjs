// 실행: node --test .claude/tests/*.test.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { analyze, score } from '../skills/verify/verify.mjs'
import { cases } from './cases.mjs'

const base = mkdtempSync(path.join(tmpdir(), 'harness-verify-'))
after(() => rmSync(base, { recursive: true, force: true }))
let id = 0
export function project({ pkg = {}, files }) {
  const root = path.join(base, `공백 있는 폴더 ${id++}`)
  for (const [name, body] of Object.entries({ 'package.json': JSON.stringify(pkg), ...files })) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true })
    writeFileSync(path.join(root, name), body)
  }
  return root
}

for (const c of cases) {
  test(`${c.expect.length ? '탐지' : '정상'}: ${c.name}`, () => {
    const r = analyze(project(c))
    assert.deepEqual([...new Set(r.findings.map((x) => x.rule))].sort(), [...c.expect].sort(), JSON.stringify(r.findings))
  })
}

test('줄 번호가 정확하다 (CRLF 포함)', () => {
  const r = analyze(project({ files: { 'src/a.tsx': 'const a = 1\r\n/* 주석\r\n */\r\nexport const A = () => <img src="x" />\r\n' } }))
  assert.equal(r.findings[0].line, 4)
})

test('검사할 코드가 없으면 합격이 아니라 SETUP_REQUIRED', () => {
  assert.equal(score(analyze(project({ files: { 'README.md': '' } }))).verdict, 'SETUP_REQUIRED')
})

test('node_modules·테스트 파일은 검사하지 않는다', () => {
  const bad = 'export const m = "틀렸습니다"\n'
  assert.equal(analyze(project({ files: { 'node_modules/x/a.ts': bad, 'src/a.test.ts': bad, 'src/a.ts': 'export {}\n' } })).findings.length, 0)
})

test('CLI: 마지막 줄 형식과 --strict 종료 코드', () => {
  const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../skills/verify/verify.mjs')
  const cwd = project({ files: { 'src/a.ts': 'export const m = "틀렸습니다"\n' } })
  const r = spawnSync('node', [cli, '--strict'], { cwd, encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(r.stdout, /src\/a\.ts:1/)
  assert.match(r.stdout.trim().split('\n').at(-1), /^CRITICAL_FAIL=0 HIGH=4\/5 MEDIUM=10\/10 SCORE=90 VERDICT=REJECTED$/)
})
