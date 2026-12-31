#!/usr/bin/env node
// EduHarness verify v3 — 의존성 없는 정적 검증 엔진
//
// 사용법 (보통은 verify.sh 로 부릅니다):
//   node verify.mjs [경로...] [--full] [--files a,b] [--json] [--quiet] [--strict] [--self-critique]
//
//   (경로 없음)      프로젝트 전체에서 코드 파일을 찾아 검사 (src/·app/·pages/·lib/ 등 위치 무관)
//   --full           lint + tsc + test 도 실행
//   --files a,b      이 파일들에서 나온 문제만 보고 (분석은 프로젝트 전체 기준)
//   --json           JSON 출력
//   --quiet          마지막 요약 줄만 출력
//   --strict         REJECTED 이면 종료 코드 1 (pre-commit · CI 용)
//   --self-critique  @ts-ignore · console.error · TODO 까지 검사
//
// 마지막 줄 형식은 항상 같습니다:
//   CRITICAL_FAIL=N HIGH=통과/전체 MEDIUM=통과/전체 SCORE=N VERDICT=X
// 없는 경로를 주었거나 검사 도중 오류가 나면 VERDICT=ERROR, 종료 코드 2 입니다.
//
// 예외 처리: 문제 줄 또는 바로 윗줄에 이유와 함께 주석을 답니다.
//   // harness-ignore negative-feedback: 피해야 할 문구를 보여 주는 교사용 예시
//   이유가 없으면 무시되지 않습니다.
//
// 정규식 기반이라 모든 코드 모양을 알아보지는 못합니다. 오탐·미탐을 만나면
// .claude/tests/cases.mjs 에 사례를 먼저 추가한 뒤 고치세요.

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CODE_EXT = /\.(tsx?|jsx?|mts|cts|mjs|cjs)$/
const SKIP_ANY = new Set(['node_modules', '__tests__', '__mocks__', 'generated'])
// 패키지 맨 위(프로젝트 루트, package.json 이 있는 폴더)에 있을 때만 건너뜀.
// src/app/test/ 같은 라우트나 src/components/test/ 같은 기능 폴더는 검사 대상
const SKIP_TOP = new Set(['out', 'build', 'dist', 'coverage', 'public', 'docs', 'tests', 'test', 'e2e', '_workspace'])
const TEST_FILES = /(\.test\.|\.spec\.|\.stories\.|\.d\.ts$)/
const CONFIG_FILES = /\.config\.[mc]?[jt]s$/ // 비밀값 검사만 함
const AUTHOR_PATH = /(^|[/(])(teachers?|admin|instructors?|authoring)([)/]|$)/i
const SERVER_PATH = /(^|\/)(api|server|backend|functions|prisma|db|scripts)\/|\.server\.|(^|\/)route\.[tj]s$/
const ANSWER = `(?:${[
  'is_?[cC]orrect',
  'correct(?:Answer|Choice|Option)s?(?:Ids?|Index|Indexes|Indices|Idx)?', 'correct(?:Index|Indexes|Indices|Idx)',
  'correct_(?:answer|choice|option)s?(?:_ids?|_index|_idx)?', 'correct_(?:index|idx)',
  'rightAnswers?', 'right_answers?', 'answer(?:Key|Index|Idx)', 'answer_(?:key|index|idx)',
].join('|')})`
// 문항에서는 정답이지만 제출 화면에서는 학생이 고른 답일 수도 있는 이름
const PICKED = /^answer_?(?:index|idx)$/i
const esc = (s) => s.replace(/[$.*+?()[\]{}|\\^]/g, '\\$&')

// ── 규칙 정의 ─────────────────────────────────────────────────────
export const RULES = {
  'answer-exposure': { sev: 'CRITICAL', dim: 2, name: '정답 노출', fix: '응답·브라우저 코드에서 정답 필드를 빼고 서버에서 채점한 결과(score, message)만 보내세요. 형성평가에서 제출한 뒤 공개하는 것이라면, 채점하는 처리 안에서 서버가 가진 평가 유형을 quiz.type === "FORMATIVE" 로 확인한 자리에만 담으세요. 총괄평가에서는 공개하지 않습니다.' },
  'hardcoded-secret': { sev: 'CRITICAL', dim: 5, name: '비밀값 하드코딩', fix: '값을 .env.local 로 옮기고 process.env 로 읽으세요. 이미 커밋했다면 키를 재발급하세요.' },
  'negative-feedback': { sev: 'HIGH', dim: 3, name: '위축시키는 피드백 문구', fix: '"아직 아니에요. 다시 생각해볼까요?"처럼 다음 행동을 권하는 문구로 바꾸세요.' },
  'img-alt': { sev: 'HIGH', dim: 4, name: '이미지 alt 없음', fix: 'alt="설명"을 넣으세요. 장식용이면 alt="".' },
  'quiz-fieldset': { sev: 'HIGH', dim: 4, name: '선택지 그룹화 없음', fix: '선택지를 <fieldset><legend>문제</legend>…</fieldset>(또는 role="radiogroup")로 묶으세요.' },
  'feedback-live': { sev: 'HIGH', dim: 4, name: '피드백 aria-live 없음', fix: '피드백을 감싸는 요소에 aria-live="polite"(또는 role="status")를 넣고 항상 렌더링하세요.' },
  'quiz-type': { sev: 'HIGH', dim: 2, name: '형성/총괄 구분 없음', fix: 'Quiz에 type: "FORMATIVE" | "SUMMATIVE" 필드를 넣으세요.' },
  'console-log': { sev: 'MEDIUM', dim: 1, name: 'console.log 잔류', fix: '디버그 출력을 지우세요.' },
  'ts-any': { sev: 'MEDIUM', dim: 1, name: 'any 사용', fix: '구체 타입이나 unknown + 타입 가드를 쓰세요.' },
  'async-boundary': { sev: 'MEDIUM', dim: 1, name: '경계 함수 오류 처리 없음', fix: 'API 라우트·서버 액션·이벤트 핸들러의 await를 try-catch로 감싸세요.' },
  'long-file': { sev: 'MEDIUM', dim: 1, name: '파일 800줄 초과', fix: '기능별로 파일을 나누세요.' },
  'long-function': { sev: 'MEDIUM', dim: 1, name: '함수가 너무 김', fix: '일반 함수 50줄, 컴포넌트 120줄 이하로 나누세요.' },
  'deep-nesting': { sev: 'MEDIUM', dim: 1, name: '제어문 중첩 4단계 초과', fix: 'early return이나 함수 추출로 펴세요.' },
  'mutation': { sev: 'MEDIUM', dim: 1, name: '상태·인자 직접 변이', fix: '[...arr, x], toSorted()처럼 새 값을 만드세요. (함수 안에서 새로 만든 배열은 괜찮습니다)' },
  'progressbar': { sev: 'MEDIUM', dim: 4, name: '진도바 역할 없음', fix: 'role="progressbar"와 aria-valuenow/min/max를 넣거나 <progress>를 쓰세요.' },
  'grade-audit': { sev: 'MEDIUM', dim: 2, name: '성적 변경 기록 없음', fix: '같은 트랜잭션에서 gradeAuditLog.create()로 누가·언제·이유를 남기세요.' },
  'deficit-progress': { sev: 'MEDIUM', dim: 3, name: '결핍 중심 진도 문구', fix: '"벌써 N개 완료했어요!"처럼 완료한 양으로 표현하세요.' },
}
const CRITIQUE_RULES = {
  'ts-ignore': { sev: 'MEDIUM', dim: 1, name: '@ts-ignore 사용', fix: '타입 오류의 원인을 고치세요.' },
  'console-error': { sev: 'MEDIUM', dim: 1, name: 'console.error/warn 잔류', fix: '로거를 쓰거나 지우세요.' },
  'todo': { sev: 'MEDIUM', dim: 1, name: 'TODO/FIXME 잔류', fix: '처리하거나 progress.md로 옮기세요.' },
}

// ── 소스 마스킹 ───────────────────────────────────────────────────
// 길이와 줄바꿈을 유지한 채
//   text: 주석만 지운 원문 (문구·속성 검사용)
//   code: 주석과 문자열 내용까지 지운 원문 (구조 검사용)
// JSX 본문은 코드가 아니라 글이므로, 글에 흔한 모양(Don't · image/* · 짝 없는 `)은 문자열·주석으로 보지 않습니다.
export function mask(src) {
  const text = src.split(''), code = src.split('')
  const n = src.length
  const blank = (arr, a, b) => { for (let k = a; k < b && k < n; k++) if (src[k] !== '\n' && src[k] !== '\r') arr[k] = ' ' }
  let last = '', lastAt = -1 // 직전의 의미 있는 문자와 그 위치 (정규식 리터럴 판별)
  const regexCanStart = () => last === '' || '(,=:[!&|?;{'.includes(last) || (last === '>' && src[lastAt - 1] === '=') ||
    /(?:^|[^\w$.])(?:return|typeof|case|throw|await|yield)$/.test(src.slice(Math.max(0, lastAt - 8), lastAt + 1))

  function scan(i, inTemplate) {
    let depth = 0
    while (i < n) {
      const c = src[i], d = src[i + 1]
      if (c === '/' && d === '/' && src[i - 1] !== ':') {
        let j = src.indexOf('\n', i); if (j < 0) j = n
        blank(text, i, j); blank(code, i, j); i = j; continue
      }
      if (c === '/' && d === '*') {
        let j = src.indexOf('*/', i + 2)
        const eol = src.indexOf('\n', i)
        // 끝까지 닫히지 않거나, image/* 처럼 낱말에 붙어 있고 그 줄에서 닫히지 않으면 주석이 아니라 글자
        if (j < 0 || (/[\w$]/.test(src[i - 1] ?? '') && eol >= 0 && j > eol)) { i += 2; continue }
        j = j < 0 ? n : j + 2
        blank(text, i, j); blank(code, i, j); i = j; continue
      }
      if (c === '"' || c === "'") {
        let j = i + 1
        while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1
        // 낱말에 붙은 '(Don't)나 같은 줄에서 닫히지 않는 따옴표는 JSX 본문의 글자
        const apostrophe = c === "'" && /[A-Za-z0-9\u00c0-\uffff]/.test(src[i - 1] ?? '')
        if (src[j] === c && !apostrophe) { blank(code, i + 1, j); i = j + 1; last = c; lastAt = j; continue }
        i++; continue
      }
      if (c === '`') {
        if (src.indexOf('`', i + 1) < 0) { i++; continue } // 짝 없는 ` 는 글자
        let j = i + 1, from = j
        while (j < n && src[j] !== '`') {
          if (src[j] === '\\') { j += 2; continue }
          if (src[j] === '$' && src[j + 1] === '{') {
            blank(code, from, j)
            j = scan(j + 2, true); from = j; continue
          }
          j++
        }
        blank(code, from, j); i = j + 1; last = '`'; lastAt = j; continue
      }
      if (c === '/' && regexCanStart()) {
        let j = i + 1, cls = false
        while (j < n && src[j] !== '\n' && (cls || src[j] !== '/')) {
          if (src[j] === '\\') j++
          else if (src[j] === '[') cls = true
          else if (src[j] === ']') cls = false
          j++
        }
        if (src[j] === '/') { blank(code, i + 1, j); i = j + 1; last = '/'; lastAt = j; continue }
      }
      if (inTemplate) {
        if (c === '{') depth++
        else if (c === '}') { if (depth === 0) return i + 1; depth-- }
      }
      if (!/\s/.test(c)) { last = c; lastAt = i }
      i++
    }
    return i
  }
  scan(0, false)
  return { text: text.join(''), code: code.join('') }
}

// ── 파일 수집 ─────────────────────────────────────────────────────
const toPosix = (p) => p.split(path.sep).join('/')

function walk(root, dir, out, explicit) {
  let entries
  try { entries = readdirSync(path.join(root, dir), { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    const rel = dir ? `${dir}/${e.name}` : e.name
    if (e.isDirectory()) {
      if (e.name.startsWith('.') || SKIP_ANY.has(e.name)) continue
      if (!explicit && SKIP_TOP.has(e.name) && (dir === '' || existsSync(path.join(root, dir, 'package.json')))) continue
      walk(root, rel, out, false)
    } else if ((CODE_EXT.test(e.name) && !TEST_FILES.test(e.name)) || e.name.endsWith('.prisma')) {
      out.push(rel)
    }
  }
}

function collect(root, paths) {
  const out = []
  if (!paths.length) walk(root, '', out, false)
  for (const p of paths) {
    const rel = toPosix(path.relative(root, path.resolve(root, p)))
    if (CODE_EXT.test(rel) && existsSync(path.join(root, rel))) out.push(rel)
    else walk(root, rel, out, true)
  }
  return [...new Set(out)]
}

// ── 구문 도우미 ───────────────────────────────────────────────────
const PAIRS = { '(': ')', '{': '}', '[': ']' }
const pairCache = new Map()
// 여는 괄호의 짝 위치 (없으면 -1). 파일마다 한 번만 계산
function closeOf(code, open) {
  let close = pairCache.get(code)
  if (!close) {
    close = new Int32Array(code.length).fill(-1)
    const stack = []
    for (let i = 0; i < code.length; i++) {
      const c = code[i]
      if (c === '(' || c === '{' || c === '[') stack.push(i)
      else if (c === ')' || c === '}' || c === ']') {
        // 짝이 맞는 가장 가까운 여는 괄호까지 닫음. JSX 본문의 짝 없는 괄호는 버림
        let k = stack.length - 1
        while (k >= 0 && stack.length - k <= 64 && PAIRS[code[stack[k]]] !== c) k--
        if (k >= 0 && PAIRS[code[stack[k]]] === c) { close[stack[k]] = i; stack.length = k }
      }
    }
    if (pairCache.size > 32) { pairCache.clear(); openCache.clear() }
    pairCache.set(code, close)
  }
  return close[open] ?? -1
}

// i 를 감싸는 가장 가까운 열린 괄호의 위치 (lo 앞으로는 보지 않음, 없으면 -1)
const openCache = new Map()
function openOf(code, close) {
  let open = openCache.get(code)
  if (!open) {
    open = new Int32Array(code.length).fill(-1)
    for (let i = 0; i < code.length; i++) if (PAIRS[code[i]]) { const j = closeOf(code, i); if (j >= 0) open[j] = i }
    openCache.set(code, open)
  }
  return open[close]
}
function enclosing(code, i, lo = 0) {
  for (let k = i - 1, depth = 0; k >= lo; k--) {
    const c = code[k]
    if (c === ')' || c === '}' || c === ']') { const o = depth ? -1 : openOf(code, k); if (o >= lo) k = o; else depth++ }
    else if (c === '(' || c === '{' || c === '[') { if (!depth) return k; depth-- }
  }
  return -1
}

// i 에서 시작하는 식이 끝나는 위치 (; , 닫는 괄호, 또는 이어지지 않는 줄바꿈)
function exprEnd(code, i) {
  let last = '', lastAt = -1
  for (; i < code.length; i++) {
    const c = code[i]
    if (PAIRS[c]) { const j = closeOf(code, i); if (j < 0) return i; i = j; last = code[j]; lastAt = j; continue }
    if (c === ';' || c === ',' || c === ')' || c === '}' || c === ']') return i
    if (c === '\n') {
      let k = i + 1
      while (k < code.length && /\s/.test(code[k])) k++
      const continues = '.?:&|+-*/=%'.includes(code[k] ?? '') || '=([{,.?:&|+-*/%'.includes(last) || (last === '>' && code[lastAt - 1] === '=')
      if (!continues) return i
      continue
    }
    if (!/\s/.test(c)) { last = c; lastAt = i }
  }
  return i
}

const allMatches = (re, s) => [...s.matchAll(re)]

// const 이름[: 타입] = [await] 식  →  [이름, 식의 시작 위치] 목록
function declarations(code, exported = false) {
  const out = []
  for (const m of allMatches(new RegExp(`\\b${exported ? 'export\\s+' : ''}(?:const|let|var)\\s+([\\w$]+)\\s*`, 'g'), code)) {
    let i = m.index + m[0].length
    if (code[i] === ':') {
      for (i++; i < code.length && !(code[i] === '=' && code[i + 1] !== '>') && code[i] !== '\n'; i++) {
        if (code[i] === ';') { i = -1; break }
        if (PAIRS[code[i]]) { const j = closeOf(code, i); if (j < 0) { i = -1; break } i = j }
      }
    }
    if (i < 0 || code[i] !== '=' || code[i + 1] === '=') continue
    const start = i + 1 + /^\s*(?:await\s+)?/.exec(code.slice(i + 1, i + 40))[0].length
    out.push({ name: m[1], index: m.index, start })
  }
  return out
}

// JSX 여는 태그 전체(속성 값 안의 > 는 건너뜀)
function tags(f, nameRe) {
  const out = []
  for (const m of allMatches(new RegExp(`<(?:${nameRe})(?=[\\s/>])`, 'g'), f.code)) {
    let depth = 0, i = m.index + m[0].length
    for (; i < f.code.length; i++) {
      const c = f.code[i]
      if (c === '{') depth++
      else if (c === '}') depth--
      else if (c === '>' && depth === 0) break
    }
    out.push({ index: m.index, end: i + 1, src: f.text.slice(m.index, i + 1) })
  }
  return out
}

// 본문이 { } 인 함수들. 이름·async 여부·본문 범위
function functions(f) {
  if (f.fns) return f.fns
  const { code } = f, out = []
  const add = (index, name, isAsync, open) => {
    if (code[open] !== '{') return
    const end = closeOf(code, open)
    if (end > 0) out.push({ index, name, isAsync, open, end })
  }
  // 반환 타입 표기(: Promise<{…}>)를 지나 본문 { 를 찾음
  const bodyAfter = (i, arrow) => {
    let depth = 0
    for (; i < code.length; i++) {
      const c = code[i]
      if (arrow && c === '=' && code[i + 1] === '>' && depth <= 0) { i += 2; while (/\s/.test(code[i] ?? '')) i++; return i }
      if (c === '<' || (c === '{' && depth > 0)) depth++
      else if ((c === '>' && code[i - 1] !== '=') || (c === '}' && depth > 0)) depth--
      else if (!arrow && c === '{' && depth <= 0) return i
      else if (c === ';' || (arrow && depth <= 0 && /[,)}{]/.test(c))) return -1
    }
    return -1
  }
  for (const m of allMatches(/(\basync\s+)?\bfunction\s*\*?\s*([\w$]*)\s*(?:<[^()]*>)?\s*\(/g, code)) {
    const close = closeOf(code, m.index + m[0].length - 1)
    if (close > 0) add(m.index, m[2], !!m[1], bodyAfter(close + 1, false))
  }
  for (const m of allMatches(/(\basync\s*)?(\()/g, code)) {
    const open = m.index + m[0].length - 1
    const close = closeOf(code, open)
    if (close < 0 || !/^\s*(:|=>)/.test(code.slice(close + 1, close + 40))) continue
    const body = bodyAfter(close + 1, true)
    if (body < 0) continue
    const before = code.slice(Math.max(0, m.index - 120), m.index)
    const name = before.match(/(?:const|let|var)\s+([\w$]+)[^=;]*=\s*(?:[\w$.]+\(\s*)?$/)?.[1] ?? before.match(/([\w$]+)\s*[=:]\s*\{?\s*$/)?.[1] ?? ''
    add(m.index, name, !!m[1], body)
  }
  return (f.fns = out)
}

// ── 프로젝트 모델 ─────────────────────────────────────────────────
const directive = (f, d) => new RegExp(`^\\s*(['"])${d}\\1`).test(f.text)

function load(root, rel) {
  const src = readFileSync(path.join(root, rel), 'utf8').replace(/^\uFEFF/, '')
  const f = { rel, src, ...mask(src), starts: [0], config: CONFIG_FILES.test(rel) }
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') f.starts.push(i + 1)
  f.jsx = /\.[jt]sx$/.test(rel) || (/\.[mc]?js$/.test(rel) && /<[A-Za-z][\w.]*[\s/>]/.test(f.code) && /return\s*\(?\s*</.test(f.code))
  return f
}

const lineOf = (f, index) => {
  let lo = 0, hi = f.starts.length - 1
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (f.starts[mid] <= index) lo = mid; else hi = mid - 1 }
  return lo + 1
}

function readPkg(root) {
  try { return JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) } catch { return null }
}

// Prisma 스키마에서 정답 필드를 가진 모델과, 그 모델을 가리키는 관계 필드 이름
function prismaSchema(files) {
  const models = new Map()
  for (const f of files) {
    if (!f.rel.endsWith('.prisma')) continue
    for (const m of allMatches(/\bmodel\s+(\w+)\s*\{([^}]*)\}/g, f.text)) {
      const fields = allMatches(/^[ \t]*(\w+)[ \t]+(\w+)/gm, m[2]).map((x) => [x[1], x[2]])
      models.set(m[1], { fields, answer: fields.some(([name]) => new RegExp(`^${ANSWER}$`).test(name))
        || (fields.some(([name]) => name === 'answer') && fields.some(([name]) => /^(?:choices|options)$/.test(name))) })
    }
  }
  const withAnswer = new Set([...models].filter(([, v]) => v.answer).map(([k]) => k))
  const rels = new Set()
  for (const [, v] of models) for (const [name, type] of v.fields) if (withAnswer.has(type)) rels.add(name)
  return { models: new Set([...withAnswer].map((x) => x.toLowerCase())), rels }
}

// import 그래프, 그리고 브라우저 번들에 들어가는 파일 집합
//   client   "use client" 파일과 거기서 (타입이 아닌) import 로 이어지는 파일
//   student  그중 교사·관리자 화면이 아닌 곳에서 시작해 닿는 파일
function projectModel(root, files, pkg) {
  // 문항 데이터에서 알아낸 정답 필드 이름. 다른 파일이 그 이름을 응답에 싣는지 보는 데 씀.
  // answer·correct 처럼 한 낱말이거나 answerId 처럼 학생 답안에도 쓰는 이름은 제외
  const learned = new Set(files.filter((f) => !f.rel.endsWith('.prisma')).flatMap((f) => quizAnswers(f, 0, f.code.length).map((x) => x.what)).filter(isTelling))
  const names = `(?:${[ANSWER, ...[...learned].map(esc)].join('|')})`
  for (const f of files) f.answerNames = names
  const byPath = new Map(files.map((f) => [f.rel, f]))
  const bases = (from, spec) => (spec.startsWith('.') ? [path.posix.join(path.posix.dirname(from), spec)]
    : /^[@~]\//.test(spec) ? [`src/${spec.slice(2)}`, spec.slice(2), `app/${spec.slice(2)}`] : [])
  const resolve = (from, spec) => {
    for (const b of bases(from, spec)) {
      const stem = b.replace(/\.[mc]?jsx?$/, '')
      for (const c of [b, ...['.ts', '.tsx', '.js', '.jsx', '.mjs', '/index.ts', '/index.tsx', '/index.js', '/index.jsx'].map((x) => stem + x)]) if (byPath.has(c)) return byPath.get(c)
    }
    return null
  }
  const importers = new Map(files.map((f) => [f, []]))
  for (const f of files) {
    f.imports = []
    for (const m of allMatches(/(?:import|export)\s+(type\s+)?([^'";]*?\sfrom\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]/g, f.text)) {
      const spec = m[3] ?? m[4], target = resolve(f.rel, spec)
      f.imports.push({ spec, target, index: m.index, typeOnly: !!m[1], clause: m[2] ?? '' })
      if (target && !m[1]) importers.get(target).push(f)
    }
  }
  const isNext = !!(pkg?.dependencies?.next ?? pkg?.devDependencies?.next) || files.some((f) => directive(f, 'use client'))
  const isServer = (f) => directive(f, 'use server') || SERVER_PATH.test(f.rel) || /from\s+['"](server-only|express|@prisma\/client|fastify|hono)['"]/.test(f.text)
  const roots = files.filter((f) => !f.rel.endsWith('.prisma') && (directive(f, 'use client') ||
    (!isServer(f) && (isNext ? /^(src\/)?pages\//.test(f.rel) : f.jsx))))
  const reach = (from) => {
    const seen = new Set(from), queue = [...from]
    while (queue.length) {
      for (const imp of queue.pop().imports) {
        const t = imp.target
        if (t && !imp.typeOnly && !seen.has(t) && !directive(t, 'use server')) { seen.add(t); queue.push(t) }
      }
    }
    return seen
  }
  const jsonPath = (from, spec) => bases(from, spec).map((b) => path.join(root, b)).find((p) => existsSync(p))
  return { client: reach(roots), student: reach(roots.filter((f) => !AUTHOR_PATH.test(f.rel))), roots: new Set(roots), importers, jsonPath, schema: prismaSchema(files), learned }
}

// ── 정답 노출 ─────────────────────────────────────────────────────
// 값을 그대로 통과시키는 호출. 그 인자는 응답 본문과 같게 봄
const TRANSPARENT = /(?:JSON\.stringify|JSON\.parse|structuredClone|superjson\.\w+|Object\.(?:assign|freeze)|\.json|\bnew\s+(?:Next)?Response)\s*(?:<[^()]*>)?\s*$/
// 조회 조건·저장 데이터·제외 목록의 키는 결과에 실리는 필드가 아님
const QUERY_KEY = /\b(?:where|omit|orderBy|create|update|cursor|by|having|AND|OR|NOT)\s*:\s*$/
const KEYWORD_PAREN = /(?:^|[^\w$.])(?:return|await|if|while|for|switch|typeof|void|yield|case|in|of)\s*$/
const PRISMA_FIND = /(?:\bawait\s+)?[\w$.]*\.(\w+)\.find(?:Unique|First|Many)(?:OrThrow)?\s*\(/g

// Prisma 조회가 정답 열을 가져오는가. select·omit 을 쓰지 않으면 모든 열을 가져옵니다
function fetchesAnswers(code, schema, model, open, close) {
  const plain = (s) => !/\b(?:select|omit)\s*:/.test(s)
  const args = code.slice(open, close + 1)
  if (schema.models.has(model.toLowerCase()) && plain(args)) return true
  return [...schema.rels].some((r) => allMatches(new RegExp(`\\b${r}\\s*:\\s*(true\\b|\\{)`, 'g'), args).some((x) => {
    const at = open + x.index, parent = enclosing(code, at, open)
    if (parent < 0 || !/\b(?:include|select)\s*:\s*$/.test(code.slice(Math.max(open, parent - 16), parent))) return false
    return x[1] !== '{' || plain(code.slice(at, closeOf(code, at + x[0].length - 1) + 1))
  }))
}

// [a,b) 범위(응답 본문·초기화 식)에서 정답이 값으로 실려 나가는 자리를 찾습니다.
//   키로 쓰임        { correctAnswerId: … } · { isCorrect } · select: { isCorrect: true }
//   값으로 실림      { answer: q.correctAnswerId } · [q.correctIndex] · json(quiz) · { ...quiz } · json(await db.question.findMany())
// 비교, 임의 함수의 인자(grade(q, a) · grade({ answer: q.correctAnswerId })), 꺼내서 버리는 구조분해,
// where·omit 조건, select: { correctAnswerId: false } 는 채점·조회에 쓰는 것이므로 제외합니다.
function leaks(f, a, b, tainted = [], schema = null) {
  const { code, text } = f, out = []
  const prev = (i) => { while (i >= a && /\s/.test(code[i])) i--; return i }
  const next = (i) => { while (i < b && /\s/.test(code[i])) i++; return i }
  const at = (i) => (i < a ? '(' : i >= b ? ')' : code[i])
  const outer = (i) => enclosing(code, i, a)
  const before = (k, n = 40) => code.slice(Math.max(a, k - n), k)
  const isPattern = (open) => { const close = closeOf(code, open); return close > 0 && /^\s*(?:\)\s*(?::[^=]*)?=>|=(?![=>]))/.test(code.slice(close + 1, close + 60)) }
  // 감싸는 괄호를 따라 올라가며 이 자리가 결과에 실리는지 판단: 조회 조건 안이거나 임의 함수의 인자면 실리지 않음
  const dropped = (i, arrow = false) => {
    let select = false
    for (let k = outer(i); k >= 0; k = outer(k)) {
      const pre = before(k)
      if (/=>\s*$/.test(pre)) { arrow = true; continue }
      if (code[k] !== '(') {
        if (QUERY_KEY.test(pre)) return true
        if (/\b(?:select|include)\s*:\s*$/.test(pre)) select = true
        continue
      }
      if (!/[\w$\])>]\s*$/.test(pre) || KEYWORD_PAREN.test(pre) || TRANSPARENT.test(pre)) continue // 묶음 괄호 · 통과 호출
      if (arrow) { arrow = false; continue } // 콜백을 받는 호출(map 등): 콜백이 결과를 만듦
      if (select) { select = false; continue } // 조회 호출: select 가 결과 모양을 정함
      return true
    }
    return false
  }
  const isKey = (s, e) => {
    const n = next(e)
    if (at(n) !== ':' || code[n + 1] === ':' || /^\s*false\b/.test(code.slice(n + 1, n + 8))) return false
    const pc = at(prev(s - 1)), enc = outer(s)
    return (pc === '{' || pc === ',') && enc >= 0 && code[enc] === '{' && !isPattern(enc) && !dropped(s)
  }
  const carried = (s, e) => {
    const p = prev(s - 1), pc = at(p), enc = outer(s), n = at(next(e))
    if (!',}])'.includes(n) && !(pc === '?' && n === ':')) return false
    const arrow = pc === '>' && code[p - 1] === '='
    if (dropped(s, arrow)) return false
    if (arrow) return enc >= 0 && /\.(?:map|flatMap)\s*$/.test(before(enc, 12))
    if (pc === ':' || pc === '?') return !(enc >= 0 && code[enc] === '{' && isPattern(enc))
    if (pc === '.' && code.slice(p - 2, p + 1) === '...') return true
    if (enc >= 0 && code[enc] === '{') return (pc === '{' || pc === ',') && !isPattern(enc) // { quiz }
    return '([,'.includes(pc)
  }
  for (const m of allMatches(new RegExp(`(?<![\\w$])${f.answerNames}(?![\\w$])`, 'g'), text.slice(a, b))) {
    const s = a + m.index, e = s + m[0].length
    if (code[s] === ' ') { // 문자열 안: 따옴표 친 키("isCorrect": …)만 봄
      if (!/['"]/.test(text[s - 1]) || text[e] !== text[s - 1]) continue
      if (isKey(s - 1, e + 1)) out.push({ index: s, what: m[0] })
      continue
    }
    const chain = /(?:[\w$]+(?:\[[^\][]*\])?\??\.)*$/.exec(code.slice(Math.max(a, s - 120), s))[0]
    if (isKey(s, e) || carried(s - chain.length, e)) out.push({ index: s, what: m[0], raw: /^\s*:\s*(?:['"`[]|-?\d)/.test(text.slice(e, e + 40)) })
  }
  for (const x of quizAnswers(f, a, b)) if (!dropped(x.index)) out.push({ ...x, raw: !/^['"]?\s*:\s*[\w$]+\??\./.test(text.slice(x.index + x.what.length, x.index + x.what.length + 60)) })
  for (const t of tainted) {
    for (const m of allMatches(new RegExp(`(?<![\\w$]|(?<!\\.\\.)\\.)${esc(t.name)}(?![\\w$])`, 'g'), code.slice(a, b))) {
      let s = a + m.index
      if (s < t.lo || s > t.hi) continue
      let e = s + t.name.length
      if (t.paths) { const range = reach(code, s, t); if (!range) continue; [s, e] = range }
      // 정답을 그대로 실어 나르는 꼬리: qs[0] · qs! · qs.slice(0, 5) · quiz.questions · qs ?? []
      for (; !t.paths;) {
        const rest = code.slice(e, e + 40)
        const step = /^\s*(?:!(?!=)|\[\s*\d+\s*\])/.exec(rest)
        if (step) { e += step[0].length; continue }
        const call = /^\s*\??\.(?:slice|sort|toSorted|reverse|toReversed|concat|flat|at|find|findLast)\s*\(/.exec(rest)
        if (call) { const c = closeOf(code, e + call[0].length - 1); if (c < 0) break; e = c + 1; continue }
        const rel = t.rel && schema ? /^\s*\??\.([\w$]+)/.exec(rest) : null
        if (rel && schema.rels.has(rel[1])) { e += rel[0].length; continue }
        break
      }
      const tail = /^\s*(?:(?:\?\?|\|\|)\s*(?:\[\s*\]|null|\{\s*\})|(?:as|satisfies)\s+[\w$.<>[\]| ]+?(?=\s*[,}\])]|$))/.exec(code.slice(e, t.paths ? Math.min(b, e + 80) : e + 80))
      if (tail) e += tail[0].length
      if (carried(s, e)) out.push({ index: s, what: t.name, tainted: true, raw: !t.names, names: t.names, revealed: t.revealed, paths: t.paths, top: t.top })
    }
  }
  if (schema?.models.size) {
    for (const m of allMatches(PRISMA_FIND, code.slice(a, b))) {
      const s = a + m.index, open = s + m[0].length - 1, close = closeOf(code, open)
      if (close > 0 && close < b && fetchesAnswers(code, schema, m[1], open, close) && carried(s, close + 1)) out.push({ index: s, what: `${m[1]} 조회 결과`, tainted: true, raw: true })
    }
  }
  return out
}

// 보기와 나란히 값이 적힌 answer: { choices: […], answer: 2 }. answer 만으로는 FAQ 나 학생 답안일 수 있어 보기가 있을 때만 정답으로 봄.
// correct·solution 도 같고, key 는 식별자로 흔히 쓰이므로 id 가 따로 있고 값이 번호일 때만 봄
function namedAnswers(f, a, b) {
  const { code, text } = f, out = []
  for (const m of allMatches(/(?<![\w$.])(answer|correct|solution|key)(['"]?)\s*:\s*(?=-?\d|['"`\[]|(?:q|quiz|question|item)\.(?:answer|correct|solution|key)\b)/g, text.slice(a, b))) {
    const s = a + m.index, open = enclosing(code, s, a), close = open < 0 ? -1 : closeOf(code, open)
    if (code[open] !== '{' || close < 0 || (code[s] === ' ') !== (m[2] !== '')) continue
    const obj = text.slice(open, close)
    if (!/[{,\s'"](?:choices|options)['"]?\s*[:,]/.test(obj) || /(['"`])\1/.test(obj)) continue // 빈 문자열이 있으면 새 문항 입력 양식
    if (m[1] === 'key' && !(/[{,\s'"]id['"]?\s*[:,]/.test(obj) && /^\s*(?:\d|\w+\.key\b)/.test(text.slice(s + m[0].length)))) continue
    out.push({ index: s, what: m[1] })
  }
  return out
}

// 이름이 낯선 정답({ choices: […], keyChoiceId: "b" }). 만드는 사람마다 이름이 달라, 값이 보기 중 하나를 가리키는지 봅니다.
//   value    적힌 값(숫자·문자열·그 목록)
//   choices  { set: 보기의 id·글, list: 배열로 적혔는가, known: 보기를 읽을 수 있었는가 }
const NOT_ANSWER = /^(?:attempt(?:ed)?|entered|students?|learners?|submitted|given|your|my|users?|picked|chosen|selected|default|initial|current|preset|checked|saved|draft|last|prev|previous)$/
const PLAIN = /^(?:choices|options|id|name|label|title|text|type|kind|category|value|placeholder|question|prompt|stem|q|align|sort|model|theme|recommended|fallback|exclusive|other|min|max|difficulty|points|score|level|unit)$/
const EXPECTED = /^(?:target|winner|expected|truth)$/
const nameWords = (name) => name.split(/_|(?=[A-Z])/).filter(Boolean).map((w) => w.toLowerCase())
// key·right 는 sortKey, rightLabel 처럼 다른 뜻으로 흔해, 혼자 쓰이거나 뒤에 보기·번호가 올 때(keyChoiceId)만 봄
const hasAnswerWord = (name) => /^(?:key|right)(?:$|_?(?:answer|choice|option|id|index|idx))/i.test(name) || nameWords(name).some((w) => /^(?:answers?|correct|solutions?|ans)$/.test(w))
function isAnswerField(name, value, choices, keys) {
  const words = nameWords(name), last = words.at(-1)
  if (PLAIN.test(name) || words.some((w) => NOT_ANSWER.test(w)) || (words.includes('response') && !words.includes('correct'))) return false
  const named = hasAnswerWord(name), expected = EXPECTED.test(words[0])
  const list = Array.isArray(value) ? value : [value]
  if (!list.length || list.some((v) => v === '')) return false
  const pointing = list.every((v) => choices.set.has(String(v)))
  const asked = keys.some((k) => /^(?:question|prompt|stem|problem|q)$/.test(k))
  if (list.every((v) => typeof v === 'string')) {
    if (!choices.known) return named && words.length > 1 && /^(?:ids?|choices?|options?)$/.test(last)
    if (!pointing) return false
    return named || (expected ? asked || keys.includes('text') : asked && keys.some((k) => /^(?:explanation|rationale)$/.test(k)))
  }
  if (!list.every((v) => Number.isInteger(v)) || (choices.known && !choices.list)) return false
  if (expected) return pointing && (asked || keys.includes('text'))
  if (!Array.isArray(value) && /^(?:choices|options)$/.test(last)) return false // answerOptions: 4 는 보기 개수
  if (name === 'key') return keys.includes('id') // key 는 식별자로도 흔히 쓰임
  return named && name !== 'right' && /^(?:answers?|correct|solutions?|right|ans|key|index|indexes|indices|idx|ids?|no|num|choices?|options?|pos|position)$/.test(last)
}
// 여러 뜻으로 쓰이는 이름(answerId 는 학생이 고른 보기일 수도 있음)은 다른 파일에서 찾지 않음
const isTelling = (name) => /_|[a-z][A-Z]/.test(name) && hasAnswerWord(name) && !/^answers?_?(?:ids?|no|num|key|index|idx|type|text)$/i.test(name)

// [a,b) 안의 문항 데이터에서 정답 필드의 위치와 이름
function quizAnswers(f, a, b) {
  const { code, text } = f, out = namedAnswers(f, a, b), seen = new Set()
  const literal = (from, to) => { // 적힌 값. 뒤에 붙은 as const, satisfies T 등은 무시
    while (from < to && /\s/.test(text[from])) from++
    if (code[from] === '[') {
      const end = closeOf(code, from), items = []
      if (end < 0 || end >= to) return undefined
      for (const [x, y] of parts(from + 1, end)) if (text.slice(x, y).trim()) items.push(literal(x, y))
      return items.some((x) => x === undefined || Array.isArray(x)) ? undefined : items
    }
    const m = /^(?:(-?\d+)|(['"`])((?:(?!\2)[^\\]|\\.)*)\2)\s*(?:$|(?:as|satisfies)\b)/.exec(text.slice(from, Math.min(to, from + 2000)))
    return !m ? undefined : m[1] !== undefined ? Number(m[1]) : m[3]
  }
  const parts = (from, to) => { // 맨 바깥 단계의 쉼표로 나눔
    const list = []
    for (let i = from, end; i < to; i = end + 1) {
      for (end = i; end < to && code[end] !== ',' && code[end] !== ';';) { const c = PAIRS[code[end]] ? closeOf(code, end) : -1; end = c > 0 ? c + 1 : end + 1 }
      list.push([i, Math.min(end, to)])
    }
    return list
  }
  const fieldsOf = (open, close) => parts(open + 1, close).flatMap(([x, y]) => {
    const kv = /^(\s*(['"]?))([\w$]+)\2\s*(:|$)/.exec(text.slice(x, Math.min(y, x + 400)).trimEnd())
    return kv ? [{ name: kv[3], index: x + kv[1].length, from: kv[4] ? x + kv[0].length : -1, to: y }] : []
  })
  for (const m of allMatches(/(?<![\w$.])(?:choices|options)['"]?\s*[:,}]/g, text.slice(a, b))) {
    const open = enclosing(code, a + m.index, a), close = open < 0 ? -1 : closeOf(code, open)
    if (code[open] !== '{' || close < 0 || close > b || seen.has(open)) continue
    seen.add(open)
    const fields = fieldsOf(open, close), keys = fields.map((x) => x.name)
    const shown = fields.find((x) => /^(?:choices|options)$/.test(x.name) && x.from >= 0)
    if (fields.some((x) => /^(?:question|prompt|stem|text)$/.test(x.name) && x.from >= 0 && literal(x.from, x.to) === '')) continue // 새 문항 입력 양식
    const choices = { set: new Set(), list: false, known: false }
    if (shown) {
      let at = shown.from
      while (/\s/.test(text[at])) at++
      const end = '[{'.includes(code[at]) ? closeOf(code, at) : -1
      if (end > 0) {
        Object.assign(choices, { list: code[at] === '[', known: true })
        const add = (v) => { if (v !== undefined && !Array.isArray(v)) choices.set.add(String(v)) }
        if (choices.list) {
          for (const [x, y] of parts(at + 1, end)) {
            const o = x + text.slice(x, y).search(/\S/)
            if (code[o] === '{') for (const k of fieldsOf(o, closeOf(code, o))) { if (k.from >= 0 && CHOICE_KEY.test(k.name)) add(literal(k.from, k.to)) }
            else add(literal(x, y))
          }
          if (choices.set.has('') && !/\b(?:image|img|src|url|audio|icon)\b/i.test(text.slice(at, end))) continue
        } else for (const k of fieldsOf(at, end)) if (k.from >= 0) { const v = literal(k.from, k.to); if (typeof v === 'string') { add(k.name); add(v) } }
      }
    }
    for (const x of fields) {
      const value = x.from < 0 ? undefined : literal(x.from, x.to)
      if (value !== undefined && isAnswerField(x.name, value, choices, keys) && !out.some((o) => o.index === x.index)) out.push({ index: x.index, what: x.name })
    }
  }
  return out
}
const CHOICE_KEY = /^(?:id|value|key|text|label|content)$/

// JSON 문항 데이터에 정답 필드가 있는가
function jsonHasAnswer(raw) {
  const json = raw.replace(/^\uFEFF/, '')
  if (new RegExp(`"${ANSWER}"\\s*:`).test(json) || (/"answer"\s*:/.test(json) && /"(?:choices|options)"\s*:/.test(json))) return true
  const walk = (v) => {
    if (Array.isArray(v)) return v.some(walk)
    if (!v || typeof v !== 'object') return false
    const shown = v.choices ?? v.options, keys = Object.keys(v)
    if (shown && typeof shown === 'object') {
      const list = Array.isArray(shown), items = list ? shown.flatMap((x) => (x && typeof x === 'object' ? Object.entries(x).filter(([k]) => CHOICE_KEY.test(k)).map(([, y]) => y) : [x]))
        : Object.entries(shown).flatMap(([k, x]) => (typeof x === 'string' ? [k, x] : []))
      const choices = { set: new Set(items.map(String)), list, known: true }
      if (keys.some((k) => isAnswerField(k, v[k], choices, keys))) return true
    }
    return Object.values(v).some(walk)
  }
  try { return walk(JSON.parse(json)) } catch { return false }
}

// 정답이 든 채로 export 된 상수 이름 (데이터 파일)
function answerExports(f) {
  if (f.answerExports) return f.answerExports
  const out = new Set()
  for (const d of declarations(f.code, true)) if (leaks(f, d.start, exprEnd(f.code, d.start)).length) out.add(d.name)
  return (f.answerExports = out)
}

// 정답을 담고 있는 이름과 그 이름이 통하는 범위:
// 정답 필드를 조회했거나, 정답 키가 든 객체·목록을 만들었거나, 정답 데이터를 import 했거나, 그런 목록의 원소를 받는 것
function taintedVars(f, ctx, allowed = () => false, whole = () => false) {
  const { code } = f, { schema } = ctx, out = []
  const fns = functions(f)
  const scope = (i) => { const fn = fns.filter((x) => x.open < i && x.end > i).sort((x, y) => y.open - x.open)[0]; return fn ? [fn.open, fn.end] : [0, code.length] }
  for (const imp of f.imports) {
    if (imp.typeOnly || !imp.target || imp.target.rel.endsWith('.prisma')) continue
    for (const name of answerExports(imp.target)) if (new RegExp(`(?<![\\w$])${esc(name)}(?![\\w$])`).test(imp.clause)) out.push({ name, lo: 0, hi: code.length })
  }
  // 선언과, 목록에 모으는 자리(results.push({ id, isCorrect }))를 적힌 순서대로 봄
  const declared = declarations(code), added = new Set()
  const pushes = allMatches(/(?<![\w$.])([A-Za-z_$][\w$]*)(?:[?!]?\.[\w$]+)*\s*[?!]?\.(?:push|unshift)\s*\(/g, code).map((m) => ({ push: true, name: m[1], index: m.index, start: m.index + m[0].length }))
  for (const m of [...declared, ...pushes].sort((x, y) => x.index - y.index)) {
    if (m.push) {
      const end = closeOf(code, m.start - 1)
      const from = declared.filter((d) => d.name === m.name && d.index < m.index).map((d) => scope(d.index)).filter(([lo, hi]) => lo <= m.index && hi >= m.index).pop()
      if (!(end > m.start) || !from) continue
      const all = leaks(f, m.start, end, out, schema), denied = all.filter((x) => !allowed(x)), found = denied.length ? denied : all
      if (!found.length) continue
      const names = found.some((x) => x.raw || whole(x)) ? undefined : [...new Set(found.flatMap((x) => x.names ?? [x.what]))]
      const key = [m.name, ...from, !denied.length, names].join('|')
      if (!added.has(key)) { added.add(key); out.push({ revealed: !denied.length, name: m.name, lo: from[0], hi: from[1], names }) }
      continue
    }
    const start = m.start, end = exprEnd(code, start), [lo, hi] = scope(m.index)
    const q = schema.models.size ? /^[\w$.]*\.(\w+)\.find(?:Unique|First|Many)(?:OrThrow)?\s*\(/.exec(code.slice(start, start + 120)) : null
    const open = q ? start + q[0].length - 1 : -1, close = q ? closeOf(code, open) : -1
    if (close > 0 && fetchesAnswers(code, schema, q[1], open, close)) out.push({ name: m.name, lo, hi, rel: true })
    else {
      const all = leaks(f, start, end, out, schema), denied = all.filter((x) => !allowed(x)), found = denied.length ? denied : all
      if (found.length) out.push({ revealed: !denied.length, name: m.name, lo, hi, names: found.some((x) => x.raw || whole(x)) ? undefined : [...new Set(found.flatMap((x) => x.names ?? [x.what]))] })
    }
  }
  // 목록의 원소를 받는 이름: qs.map((q) => …) · for (const q of qs)
  for (const t of [...out]) {
    const name = esc(t.name)
    for (const m of allMatches(new RegExp(`(?<![\\w$.])${name}\\??\\.(?:map|flatMap|forEach|filter|find|some|every)\\s*\\(\\s*(?:async\\s*)?\\(?\\s*([\\w$]+)`, 'g'), code)) {
      if (m.index < t.lo || m.index > t.hi) continue
      const open = code.indexOf('(', m.index + t.name.length), close = closeOf(code, open)
      if (close > 0) out.push({ name: m[1], lo: open, hi: close, names: t.names, revealed: t.revealed })
    }
    for (const m of allMatches(new RegExp(`\\bfor\\s*\\(\\s*(?:const|let)\\s+([\\w$]+)\\s+of\\s+${name}(?![\\w$])`, 'g'), code)) {
      if (m.index >= t.lo && m.index <= t.hi) out.push({ name: m[1], lo: m.index, hi: t.hi, names: t.names, revealed: t.revealed })
    }
  }
  return out
}

// ── 클라이언트 컴포넌트로 넘기는 문항 ──
// 다른 파일의 함수가 돌려준 값(getQuiz())과 객체의 속성(quiz.questions)을 따라가, 문항이 정답째 prop 에 실리는지 봅니다.
//   name·lo·hi  이름과 그 이름이 통하는 범위
//   call        부른 결과에 문항이 든 함수인가
//   paths       문항까지 가는 속성 이름. quiz.title 처럼 여기 없는 속성을 꺼내면 문항이 아님
const KEEPS_ITEMS = /^\s*[?!]?\.(?:slice|sort|toSorted|reverse|toReversed|concat|flat|at|find|findLast|filter)\s*\(/
const SHUFFLED = /(?<![\w$.])(?:(?:_|lodash)\.)?(?:(?:seeded|random|stable|get|to|fisherYates)*shuffled?(?:Array|List|Items?|Questions?|Quiz|Seeded|InPlace|(?:With(?!out)|By)\w*(?:Seed|Id|Key|Rng))?|randomi[sz]e(?:Array|List|Items?|Questions?|Order)?|Array\.from)\s*\(\s*$/i // 순서만 바꾸거나 복사하는 함수. 다른 함수는 정답을 뺐을 수 있어 따라가지 않음
const ITEM_CALLBACK = /^\s*[?!]?\.(?:map|flatMap|forEach|filter|find|some|every)\s*\(\s*(?:async\s*)?\(?\s*([\w$]+)/
const ARROW = /^(?:(?:React\.)?cache\(\s*|unstable_cache\(\s*)?(?:async\s*)?(?:\((?:[^()]|\([^()]*\))*\)|[\w$]+)\s*(?::[^=;]*)?=>\s*/

// e 뒤에 이어 붙은 것 가운데 문항을 그대로 두는 것(! · [0] · .slice(0, 3) · .questions · ?? [])을 지난 위치
const NTH = /^\s*(?:\d+|(?:[\w$]+\.)*(?:[in]|\w*(?:idx|index|num|number|no|step|cursor|pos|position|current)))\s*$/i // 목록에서 하나를 고르는 번호
const picksOne = (before, index) => /questions\s*(?:[?!]\.?)?\s*$/i.test(before) || NTH.test(index) // quiz.questions[step] · list[i]. units[params.unit] 은 묶음
function keepsOn(code, e, paths, item = false) {
  for (;;) {
    const rest = code.slice(e, e + 80)
    const bang = /^\s*!(?!=)/.exec(rest), open = /^\s*(?:\?\.\s*)?\[(?!\s*['"`])/.exec(rest) ?? KEEPS_ITEMS.exec(rest), field = /^\s*[?!]?\.\s*([\w$]+)(?!\s*\(|[\w$])/.exec(rest)
    const other = /^\s*(?:\?\?|\|\|)\s*(?:await\s+)?(?:[\w$.]+|(?=[[{(]))/.exec(rest) // ?? [] · ?? notFound()
    if (item && /^\s*(?:\?\.\s*)?\[\s*(?:lang|locale|lng|field)\s*\]/.test(rest)) return e // 문항 하나에서 고른 글: q[lang]
    if (bang) e += bang[0].length
    else if (open) { const c = closeOf(code, e + open[0].length - 1); if (c < 0) return e; item ||= (/\[$/.test(open[0]) && picksOne(code.slice(Math.max(0, e - 40), e), code.slice(e + open[0].length, c))) || /(?:at|find|findLast)\s*\($/.test(open[0]); e = c + 1 }
    else if (field && paths?.has(field[1])) e += field[0].length
    else if (other) { e += other[0].length; const c = PAIRS[code[e]] ? closeOf(code, e) : -1; if (c > 0) e = c + 1 }
    else return e
  }
}

// s 에 있는 이름에서 시작해 문항을 그대로 실어 나르는 데까지의 범위: (await getQuiz()).questions · shuffle(quiz.questions) · [...qs].sort(f)
function reach(code, s, t) {
  let e = s + t.name.length
  if (t.call) {
    const call = /^\s*(?:<[^()]*>)?\s*\(/.exec(code.slice(e, e + 80))
    e = call ? closeOf(code, e + call[0].length - 1) + 1 : 0
    if (e <= 0) return null
  }
  for (;;) {
    e = keepsOn(code, e, t.paths, t.item)
    const head = code.slice(Math.max(0, s - 80), s)
    const before = /(?<![\w$.])await\s+$/.exec(head) ?? /(?<![\w$.])[\w$.?!]+\s*(?:&&|\|\||\?\?)\s*$/.exec(head) // await … · quiz && quiz.questions
    if (before) { s -= before[0].length; continue }
    const mixed = SHUFFLED.exec(head), wrap = mixed ?? /\[\s*\.\.\.\s*$/.exec(head) ?? /(?<![\w$\])>]\s*)\(\s*$/.exec(head)
    if (!wrap) return [s, e]
    const from = s - wrap[0].length, close = closeOf(code, from + wrap[0].search(/[([]/))
    // 묶은 것 안에 다른 것이 더 있으면 멈춤. 섞는 함수는 시드 같은 인자를 더 받음
    const more = close < e ? 'x' : code.slice(e, close).trim()
    if (more && !(mixed && more[0] === ',' && !/^Array/.test(wrap[0])) && !/^(?:as|satisfies)\s+[\w$.<>[\]| ]+$/.test(more)) return [s, e]
    s = from; e = close + 1
  }
}

// 문항 데이터에 적힌 정답인가. 채점 결과({ isCorrect, message })나 가린 값(correctAnswerId: undefined)과 구별함
const MASKED = /^['"]?\s*:\s*(?:undefined|null|void 0|-1|''|"")\s*(?=[,}]|$)/
const COVERED = /^\s*:\s*(?:undefined|null|void 0|-?\d+|true|false|\[\s*\]|(['"`])[^'"`]*\1)\s*$/ // 펼친 뒤 정답 자리에 적은 고정된 값
function inQuestion(f, x) {
  const open = enclosing(f.code, x.index), end = closeOf(f.code, open), after = f.text.slice(x.index + x.what.length, end)
  if (f.code[open] !== '{' || end < 0 || MASKED.test(after)) return false
  if (/^is_?correct$/i.test(x.what)) { if (!/^['"]?\s*:\s*(?:true|false|[\w$.?]+\.is_?correct)\b/i.test(after)) return false } // 견주어 낸 맞음 여부
  const keys = [...allMatches(/([\w$]+)\s*(?=[:,}])/g, f.code.slice(open, end + 1)), ...allMatches(/['"]([\w$]+)['"]\s*:/g, f.text.slice(open, end))].map((m) => m[1])
  if (!keys.some((k) => /^(?:choices|options|prompt|question|stem|text|label|content|problem)$/.test(k))) return false
  return x.raw || /^['"]?\s*:\s*(?:true|false)\b/.test(after) || !keys.some((k) => /^(?:score|message|feedback|(?:submitted|selected|picked|given|student|user|attempt)\w*)$/.test(k))
}

// [a,b) 의 식이 문항을 정답째 내보내는 자리들
function questionLeaks(f, a, b, vars, schema) {
  const { code } = f
  // 이 이름이 문항의 정답 필드인가. 문항을 만든 자리에서 알아낸 이름(=answer)이 있으면 그것만 봄
  const isAnswer = (x, key) => (x.paths && [...x.paths].some((p) => p[0] === '=') ? x.paths.has(`=${key}`) : new RegExp(`^(?:${f.answerNames}|answer|correct|solution)$`).test(key))
  // 정답 필드를 지우는 코드가 같은 함수에 있으면 판단하지 않음: delete q.answer · c.isCorrect = undefined.
  // 어느 사본에서 지웠는지까지는 알 수 없고, 잘못 잡으면 작업이 막힘
  const fn = functions(f).filter((x) => x.open < a && x.end >= b).sort((x, y) => x.open - y.open)[0], body = fn ? f.text.slice(fn.open, fn.end) : ''
  const made = (name) => { // 문항을 펼치지 않고 따로 만든 객체인가
    const m = new RegExp(`\\b(?:const|let|var)\\s+${esc(name)}\\b[^=;\\n]*=\\s*\\{`).exec(body)
    return !!m && !body.slice(m.index, closeOf(code, fn.open + m.index + m[0].length - 1) - fn.open).includes('...')
  }
  const wiped = allMatches(/(?<!\.)\bdelete\b[^;\n]*|\bReflect\.deleteProperty\s*\([^)]*\)|(?:(?<![\w$.])([\w$]+)|\(\s*([\w$]+)\s+as\b[^()]*\))[\w$.[\]!?]*(?:\.[\w$]+|\[\s*['"][\w$]+['"]\s*\])\s*=\s*(?:undefined|null)\b/g, body)
    .filter((m) => !(m[1] ?? m[2]) || !made(m[1] ?? m[2]))
    .flatMap((m) => allMatches(/\.\s*([\w$]+)|['"]([\w$]+)['"]/g, m[0]).map((x) => x[1] ?? x[2]))
  return leaks(f, a, b, vars, schema).filter((x) => {
    if (!x.tainted && !inQuestion(f, x)) return false
    if (x.top && x.paths && (bindings(f).get(x.what) ?? []).some((b) => !['assign', 'import'].includes(b.kind) && b.lo > 0 && b.lo < x.index && b.hi >= x.index
      && (!b.pattern || new RegExp(`(?<![\\w$.]|=\\s*)${esc(x.what)}\\s*[,}\\]=]`).test(code.slice(b.at, closeOf(code, b.at) + 1))))) return false // 안쪽에 같은 이름의 다른 변수
    if (x.tainted && wiped.some((key) => isAnswer(x, key))) return false
    // 펼친 뒤에 문항이나 정답을 바꿔 적음: { ...quiz, questions: 골라 담은 것 } · { ...q, correctAnswerId: undefined }
    if (x.tainted && /\.\.\.\s*$/.test(code.slice(Math.max(a, x.index - 8), x.index))) {
      const open = enclosing(code, x.index, a), end = closeOf(code, open)
      if (code[open] === '{' && splitAt(code, x.index, end, ',').slice(1).some(([p, q]) => {
        const key = /^\s*([\w$]+)\s*(?=:|$)/.exec(code.slice(p, q))
        return key && (x.paths?.has(key[1]) || (isAnswer(x, key[1]) && COVERED.test(f.text.slice(p + key[0].length, q))))
      })) return false
    }
    // 감싼 괄호 뒤에서 다른 것으로 바꿈: (quiz.questions ?? []).map(…) · [quiz].map(…) · qs.map(…).length
    for (let k = enclosing(code, x.index, a); k >= 0; k = enclosing(code, k, a)) {
      const close = code[k] === '{' ? -1 : closeOf(code, k)
      if (close > 0 && /^\s*\??\./.test(code.slice(keepsOn(code, close + 1, x.paths), b))) return false
    }
    return true
  })
}

// 데이터에 적힌 문항이 아니라, 다른 문항에서 골라 적은 것인가: { prompt: q.prompt, correctAnswerId: q.correctAnswerId } · { prompt, isCorrect: true }
function pickedFrom(f, x) {
  if (/^['"]?\s*(?:[,}]|:\s*(?!(?:true|false)\b|[A-Z][\w$]*\.[\w$]+\s*[,}])[A-Za-z_$])/.test(f.text.slice(x.index + x.what.length, x.index + x.what.length + 60))) return true // Choice.B 같은 상수는 데이터에 적은 정답
  const open = enclosing(f.code, x.index)
  return splitAt(f.code, open + 1, closeOf(f.code, open), ',').some(([a, b]) => /^\s*(?:prompt|question|stem|text|label|content|problem|choices|options)\s*(?:$|:\s*[A-Za-z_$][\w$]*[?!]?\.\s*(?:prompt|question|stem|text|label|content|problem|title|choices|options|word|term|name|sentence|passage)(?![\w$]|\s*\())/.test(f.code.slice(a, b)))
}

// [a,b) 의 식에 문항이 정답째 실리면 그 문항까지 가는 속성 이름들, 아니면 null
function questionPaths(f, a, b, vars, schema) {
  const found = questionLeaks(f, a, b, vars, schema)
  if (!found.length) return null
  const paths = new Set()
  const nameBefore = (i) => /([\w$]+)['"]?\s*:\s*(?:await\s+)?$/.exec(f.text.slice(Math.max(a, i - 80), i))?.[1]
  // 문항이 통째로 실린 것이 아니라 정답 필드를 골라 적은 것({ id: q.id, correctAnswerId: q.correctAnswerId })뿐인가. API 응답에서는 기존 규칙에 맡김
  paths.picked = found.every((x) => (x.tainted ? x.paths?.picked : pickedFrom(f, x)))
  for (const x of found) {
    for (const p of x.paths ?? (x.tainted ? schema.rels : [])) paths.add(p)
    if (!x.tainted) paths.add(`=${x.what}`) // 정답 필드의 이름
    else paths.add(nameBefore(x.index) ?? x.what) // { quiz: getQuiz() } · { quiz }
    for (let k = enclosing(f.code, x.index, a); k >= 0; k = enclosing(f.code, k, a)) { const p = nameBefore(k); if (p) paths.add(p) }
  }
  return paths
}

// JSON 문항 데이터에서 정답까지 가는 속성 이름
function jsonPaths(v, out = new Set()) {
  if (Array.isArray(v)) v.forEach((x) => jsonPaths(x, out))
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (x && typeof x === 'object' && jsonHasAnswer(JSON.stringify(x))) { out.add(k); jsonPaths(x, out) }
  return out
}

// import 해 온 이름 가운데 문항이 든 것
function importedQuestions(f, imp, ctx) {
  const first = /^\s*([\w$]+)\s*(?:,|\s+from\b)/.exec(imp.clause)?.[1]
  if (imp.typeOnly || !imp.clause) return []
  if (imp.spec.endsWith('.json')) {
    const p = first && ctx.jsonPath(f.rel, imp.spec)
    try {
      const json = p && statSync(p).size < 2e6 ? readFileSync(p, 'utf8') : ''
      return json && jsonHasAnswer(json) ? [{ name: first, paths: jsonPaths(JSON.parse(json.replace(/^\uFEFF/, ''))) }] : []
    } catch { return [] } // 읽을 수 없는 파일
  }
  if (!imp.target || imp.target.rel.endsWith('.prisma')) return []
  const all = /^\s*\*\s+from\b/.test(imp.clause), space = /^\s*\*\s+as\s+([\w$]+)/.exec(imp.clause)?.[1]
  return (ctx.questions.get(imp.target)?.vars ?? []).filter((t) => t.top).flatMap((t) => {
    const names = allMatches(new RegExp(`[{,]\\s*${esc(t.name)}(?:\\s+as\\s+([\\w$]+))?\\s*(?=[,}])`, 'g'), imp.clause).map((m) => m[1] ?? t.name)
    if (all && t.name !== 'default') names.push(t.name)
    if (first && t.name === 'default') names.push(first)
    if (space) names.push(`${space}.${t.name}`)
    return names.map((name) => ({ name, call: t.call, paths: t.paths }))
  })
}

// 파일마다 문항을 정답째 담고 있는 이름들. 새로 알아낸 것이 있으면 그 파일을 import 하는 파일을 다시 봄
function questionVars(f, ctx) {
  if (!ctx.questions) {
    ctx.questions = new Map()
    const queue = [...ctx.importers.keys()].filter((x) => !x.rel.endsWith('.prisma')), waiting = new Set(queue)
    for (let i = 0; i < queue.length; i++) {
      const file = queue[i], state = ctx.questions.get(file) ?? { vars: [], known: new Set(), turns: 0 }, size = state.vars.length
      waiting.delete(file)
      ctx.questions.set(file, state)
      findQuestions(file, ctx, state)
      if (state.vars.length > size && ++state.turns < 8) for (const x of ctx.importers.get(file)) if (!waiting.has(x)) { waiting.add(x); queue.push(x) }
    }
  }
  return ctx.questions.get(f)?.vars ?? []
}
function findQuestions(f, ctx, { vars: out, known }) {
  const { code } = f, { schema } = ctx
  const fns = functions(f)
  const inner = (i) => fns.filter((x) => x.open < i && x.end > i).sort((x, y) => y.open - x.open)[0]
  const single = (a, b) => { // quiz.questions[0] · qs.find(…) ?? null
    const m = /^(?!\[)([^]*?)(?:\[([^[\]]*)\]|\.(?:at|find|findLast)\s*\([^]*\))\s*!?\s*$/.exec(code.slice(a, b).replace(/\s*(?:\?\?|\|\|)\s*(?:null|undefined|notFound\(\))\s*$/, ''))
    return !!m && (m[2] === undefined || picksOne(m[1], m[2]))
  }
  const add = (name, at, paths, call = false, item = false) => { // at 이 없으면 파일 전체에서 통하는 이름
    const fn = at === undefined ? undefined : inner(at), [lo, hi] = fn ? [fn.open, fn.end] : [0, code.length]
    addRange({ name, lo, hi, paths, call, item, top: !fn })
  }
  const addRange = (t) => {
    const key = [t.name, t.lo, t.hi, t.call, !!t.paths.picked, ...[...t.paths].sort()].join('|')
    if (!known.has(key)) { known.add(key); out.push(t) }
  }
  for (const imp of f.imports) for (const t of importedQuestions(f, imp, ctx)) add(t.name, undefined, t.paths, t.call)
  const carries = (a, b) => questionPaths(f, a, b, out, schema), declared = declarations(code)
  // [a,b) 에서 목록의 원소를 받는 이름: quiz.questions.map((q) => …) · for (const q of quiz.questions)
  const elements = (t, a, b) => allMatches(new RegExp(`(?<![\\w$]|(?<!\\.\\.)\\.)${esc(t.name)}(?![\\w$])`, 'g'), code.slice(a, b)).flatMap((m) => {
    const at = a + m.index, range = at >= t.lo && at <= t.hi && reach(code, at, t)
    if (!range) return []
    const each = { paths: t.paths, call: false, top: false, item: true }
    const item = ITEM_CALLBACK.exec(code.slice(range[1], range[1] + 120)), loop = /\bfor\s*\(\s*(?:const|let)\s+([\w$]+)\s+of\s+$/.exec(code.slice(Math.max(0, range[0] - 80), range[0]))
    const open = item ? range[1] + item[0].indexOf('(') : -1
    return [...(item ? [{ ...each, name: item[1], lo: open, hi: closeOf(code, open) }] : []), ...(loop ? [{ ...each, name: loop[1], lo: range[1], hi: inner(range[1])?.end ?? code.length }] : [])]
  })
  // let 으로 선언한 이름과, 거기에 대입하는 식의 위치
  const lets = allMatches(/\b(?:let|var)\s+(?:([\w$]+)|\{([^{}]*)\})/g, code).flatMap((m) => {
    const fn = inner(m.index), lo = fn?.open ?? 0, body = code.slice(lo, fn?.end ?? code.length)
    return (m[1] ? [m[1]] : allMatches(/(?:^|,)\s*(?:[\w$]+\s*:\s*)?([\w$]+)/g, m[2]).map((x) => x[1])).map((name) => ({
      name, index: m.index,
      sets: allMatches(new RegExp(`(?<![\\w$.]|(?:let|var|const)\\s+)${esc(name)}\\s*=(?![=>])(?:\\s*(?:await\\s+)?(?=[^\\s{])|\\s+(?=\\{))`, 'g'), body).slice(0, 40).map((x) => ({ at: lo + x.index, start: lo + x.index + x[0].length })),
    }))
  })
  const CASE = /(?:\bcase\b[^:\n]*|\bdefault)\s*:\s*$/
  // 대입이 실행되는 때: 'always' 늘 · 'if' · 'else' · 'case' · '' 그 밖의 조건
  const when = (v, at) => {
    const level = enclosing(code, v.index)
    let block = enclosing(code, at)
    if (CASE.test(code.slice(Math.max(0, block - 80), Math.max(0, block)))) block = enclosing(code, block) // case 1: { … }
    if (block !== level && (code[block] !== '{' || enclosing(code, block) !== level)) return ''
    const from = block === level ? at : block, near = code.slice(Math.max(0, from - 400), from), head = near.trimEnd()
    if (/\belse$/.test(head)) return 'else'
    if (head.endsWith(')')) {
      const open = openOf(code, from - 1 - (near.length - head.length)), word = /\b(if|for|while|switch)\s*$/.exec(code.slice(Math.max(0, open - 20), Math.max(0, open)))?.[1]
      if (word === 'if' && code.slice(open + 1, from - 1 - (near.length - head.length)).trim() === v.name) return 'always' // if (list) list = …
      if (word) return { if: 'if', switch: 'case' }[word] ?? ''
    }
    return (block === level ? !/(?:&&|\|\||\?)$/.test(head) : /\btry$/.test(head)) ? 'always' : ''
  }
  // switch 의 모든 갈래에 대입이 있는가. default 가 있어야 하고, 다음 갈래로 이어지는 빈 case 와 문항을 쓰지 않고 return·throw 로 끝나는 갈래는 괜찮음
  const allCases = (ats, name) => {
    let open = enclosing(code, ats[0])
    if (CASE.test(code.slice(Math.max(0, open - 80), open))) open = enclosing(code, open)
    const labels = allMatches(/\b(?:case\b[^:\n]*|default\s*):/g, code.slice(open, closeOf(code, open))).map((m) => ({ at: open + m.index, end: open + m.index + m[0].length, name: m[0] })).filter((m) => enclosing(code, m.at) === open)
    return labels.some((m) => m.name.startsWith('default')) && labels.every((m, i) => {
      const to = labels[i + 1]?.at ?? closeOf(code, open), own = code.slice(m.end, to).trim()
      const level = own[0] === '{' ? code.indexOf('{', m.end) : open
      const ends = allMatches(/\b(?:return|throw)\b/g, code.slice(m.end, to)).some((x) => {
        const at = m.end + x.index, head = code.slice(m.end, at).trimEnd(), paren = head.endsWith(')') ? openOf(code, m.end + head.length - 1) : -1
        return enclosing(code, at) === level && !/\belse$/.test(head) && !(paren > 0 && /\b(?:if|for|while)\s*$/.test(code.slice(Math.max(0, paren - 10), paren))) // if (…) return 은 늘 끝나는 것이 아님
      })
      return ats.some((at) => at > m.end && at < to) || (!own && i < labels.length - 1) || (ends && !new RegExp(`(?<![\\w$]|(?<!\\.\\.)\\.)(?!(?<=[{,]\\s*)${esc(name)}\\s*:)${esc(name)}(?![\\w$]|\\s*\\??\\.length\\b)`).test(own)) // [...list] 는 쓰는 것, { list: [] } 의 키는 아님
    })
  }
  // 골라 담은 값을 다시 대입한 이름(list = list.map(…))은 문항으로 보지 않음. 조건이 붙으면 두 갈래에서 모두 바꿀 때만
  const cleaned = (d, paths) => lets.some((v) => {
    if (v.name !== d.name || v.index !== d.index) return false
    const self = { name: v.name, lo: 0, hi: code.length, paths }
    const sets = v.sets.map(({ at, start }) => {
      const end = exprEnd(code, start), empty = BENIGN.test(f.text.slice(start, end))
      return { on: when(v, at), at, empty, clean: empty || !questionPaths(f, start, end, [...out, self, ...elements(self, start, end)], schema) }
    })
    const every = (on) => sets.some((x) => x.on === on) && sets.every((x) => x.on !== on || x.clean)
    if (!sets.some((x) => x.clean && !x.empty)) return false
    return sets.some((x) => x.on === 'always' && x.clean && !x.empty) || (every('if') && every('else')) || (every('case') && allCases(sets.filter((x) => x.on === 'case').map((x) => x.at), v.name))
  })
  // 아래에 선언한 함수를 위에서 부르기도 하므로 새로 알아낸 것이 없을 때까지 되풀이함
  for (let size = -1, turn = 0; size !== out.length && turn < 5; turn++) {
    size = out.length
    for (const d of declared) {
      const arrow = ARROW.exec(code.slice(d.start, d.start + 400))
      if (/^(?:async\s+)?function\b/.test(code.slice(d.start, d.start + 20)) || (arrow && code[d.start + arrow[0].length] === '{')) continue
      const start = d.start + (arrow?.[0].length ?? 0), paths = carries(start, exprEnd(code, start))
      if (paths && !cleaned(d, paths)) add(d.name, d.index, paths, !!arrow, !arrow && single(start, exprEnd(code, start)))
    }
    // 나중에 대입한 값: let quiz; quiz = await getQuiz()
    for (const v of lets) {
      const all = v.sets.map(({ start }) => carries(start, exprEnd(code, start))).filter(Boolean), paths = Object.assign(new Set(all.flatMap((x) => [...x])), { picked: all.every((x) => x.picked) })
      if (all.length && !cleaned(v, paths)) add(v.name, v.index, paths)
    }
    for (const m of allMatches(/\b(?:const|let|var)\s*\{([^{}]*)\}\s*(?::[^=;]*)?=\s*(?:await\s+)?/g, code)) {
      const start = m.index + m[0].length, paths = carries(start, exprEnd(code, start))
      for (const x of paths ? allMatches(/(?:^|,)\s*([\w$]+)(?:\s*:\s*([\w$]+))?/g, m[1]) : []) if (paths.has(x[1]) && !cleaned({ name: x[2] ?? x[1], index: m.index }, paths)) add(x[2] ?? x[1], m.index, paths)
    }
    // 하나씩 모음: for (const q of quiz.questions) list.push(q)
    for (const m of allMatches(/(?<![\w$.])([\w$]+)\.(?:push|unshift)\s*\(/g, code)) {
      const start = m.index + m[0].length, end = closeOf(code, start - 1), paths = end > start ? carries(start, end) : null
      const d = paths && declared.filter((x) => x.name === m[1] && x.index < m.index).pop()
      if (d && !cleaned(d, paths)) add(m[1], d.index, paths)
    }
    for (const m of allMatches(/\b(?:const|let|var)\s*\[([^[\]]*)\]\s*=\s*await\s+Promise\.all\s*\(\s*\[/g, code)) {
      const start = m.index + m[0].length, names = m[1].split(',').map((x) => x.trim())
      splitAt(code, start, closeOf(code, start - 1), ',').forEach(([a, b], i) => {
        const paths = /^[\w$]+$/.test(names[i] ?? '') ? carries(a, b) : null
        if (paths) add(names[i], m.index, paths)
      })
    }
    for (const fn of fns) {
      if (!fn.name || /^[A-Z]/.test(fn.name) || inner(fn.index)) continue
      for (const m of allMatches(/\breturn\b[ \t]*/g, code.slice(fn.open, fn.end))) {
        const start = fn.open + m.index + m[0].length, paths = inner(start) === fn ? carries(start, exprEnd(code, start)) : null
        if (paths) add(fn.name, undefined, paths, true)
      }
    }
    for (const m of allMatches(/\bexport\s+default\s+(?:async\s+)?(?:function\s+)?([\w$]*)/g, code)) {
      const start = m.index + m[0].length, same = out.find((t) => t.top && t.name === m[1]), paths = m[1] ? same?.paths : carries(start, exprEnd(code, start))
      if (paths) add('default', undefined, paths, !!same?.call)
    }
    for (const t of [...out]) for (const x of elements(t, 0, code.length)) addRange(x)
  }
}

// ── 형성평가에서 제출한 뒤의 정답 공개 ──
// 알아본 모양만 허용하고, 알아보지 못한 모양은 지금까지처럼 정답 노출로 잡습니다.
//   1. 학생이 낸 답을 정답과 견주는 처리(POST·PUT·PATCH, 서버 액션) 안이고, 견주는 코드와 같은 갈래
//   2. 서버가 조회한 평가 유형이 FORMATIVE 로 확인된 자리. 요청에서 온 유형은 학생이 바꿀 수 있음
//   3. 필드를 골라 담음. 문항을 통째로 보내면 아직 풀지 않은 문항의 정답까지 나감
const FORMATIVE = String.raw`(?:'(?:FORMATIVE|formative)'|"(?:FORMATIVE|formative)"|[\w$.]+\.(?:FORMATIVE|Formative))`
const CHAIN = String.raw`[\w$]+(?:[?!]?\.[\w$]+|\[\d+\])*!?`
const TYPE_IS = [new RegExp(`^(${CHAIN})\\s*([!=])==?\\s*${FORMATIVE}$`), new RegExp(`^${FORMATIVE}\\s*([!=])==?\\s*(${CHAIN})$`)]
const BENIGN = /^\s*(?:undefined|null|false|\{\s*\}|\[\s*\]|(['"`])\1)?\s*$/
const ID_LIKE = /^(?!.*(?:type|mode|kind)).*(?:^|_|[a-z])(?:ids?|uuid|slug|code|key|no|number)$|^ids?$/i
const LOOKUP = /^(?:find|load|get|fetch|read|lookup|require|ensure|select)(?!All$)(?!\w*(?:Body|Input|Payload|Param|Request|Header|Cookie|Form|Json|Query|Submission|Answer))[A-Z_]\w*$/
const DB = /^(?:db|prisma|tx|trx|supabase|knex|drizzle|database)$|(?:Db|Prisma|Repo|Repository)$/i
const GRADER = /^(?:grade|score)(?:Quiz|Answers?|Submissions?|Questions?|Attempt|Responses?|Choices?)?$|^(?:check|is|compare)(?:Answers?|Choices?|Responses?|\w*Correct\w*)$/
const WHOLE = /^(?:next\w*|prev\w*|rest|data|upcoming|following|current|.*(?:quiz|quizzes|questions?|items?|problems?|cards?|decks?|exercises?|tasks?|sections?|rows?|records?|entry|entit(?:y|ies)))$/i // 문항이 통째로 들었을 이름
// 목록처럼 s 로 끝나도 함께 보내도 되는 필드
const PLURAL_OK = /^(?:choices|options|tags|hints|points|seconds|minutes|hours|days|attempts|stats|progress|\w*(?:ss|us|is)|(?:is|has)[A-Z]\w*|\w+(?:Ids|Points|Seconds|Minutes|Attempts))$/
const TEXTUAL = /message|feedback|hint|label|(?<!con)text|explanation|encourag|praise|percent|score|(?<!ac)count|total|title|format|calculate|compute|progress|remaining|left|streak|level|badge|rank|uuid|average|(?<!gene|ope|ite)rate|ratio(?!n)/i
const DB_WRITE = /^(?:create|insert|update|upsert|delete|execute|\$)/

// 괄호 밖의 연산자로 [a, b) 를 나눔
function splitAt(code, a, b, op) {
  const out = []
  let from = a
  for (let i = a; i < b; i++) {
    if (PAIRS[code[i]]) { const c = closeOf(code, i); if (c > 0) i = c; continue }
    if (code.startsWith(op, i)) { out.push([from, i]); i += op.length - 1; from = i + 1 }
  }
  out.push([from, b])
  return out
}
function trimRange(code, a, b) {
  while (a < b && /\s/.test(code[a])) a++
  while (b > a && /\s/.test(code[b - 1])) b--
  return [a, b]
}
// 조건 ? 앞 : 뒤 의 [? 위치, : 위치]
function ternaryAt(code, a, b) {
  let ask = -1, depth = 0
  for (let i = a; i < b; i++) {
    if (PAIRS[code[i]]) { const c = closeOf(code, i); if (c > 0) i = c; continue }
    if (code[i] === '?' && !'.?'.includes(code[i + 1]) && code[i - 1] !== '?') { if (ask < 0) ask = i; else depth++ }
    else if (code[i] === ':' && ask >= 0) { if (depth) depth--; else return [ask, i] }
  }
  return null
}

// 이름이 어디서 왔는지: 선언, 매개변수, for…of, 대입
function bindings(f) {
  if (f.binds) return f.binds
  const { code } = f, out = new Map()
  const put = (name, b) => { if (!out.has(name)) out.set(name, []); out.get(name).push({ name, ...b }) }
  const names = (a, b) => allMatches(/(?<![\w$.])[A-Za-z_$][\w$]*(?![\w$]|\s*:)/g, code.slice(a, b)).map((m) => m[0])
  const block = (i) => { let k = enclosing(code, i); while (k >= 0 && code[k] !== '{') k = enclosing(code, k); return k < 0 ? [-1, code.length] : [k, closeOf(code, k)] }
  for (const m of allMatches(/\b(const|let|var)\s+/g, code)) {
    let i = m.index + m[0].length
    const at = i, pattern = code[i] === '{' || code[i] === '['
    const list = pattern ? names(i, closeOf(code, i)) : [/^[\w$]*/.exec(code.slice(i, i + 80))[0]]
    i = pattern ? closeOf(code, i) + 1 : i + list[0].length
    if (i <= at) continue
    while (/\s/.test(code[i] ?? '')) i++
    if (code[i] === ':') for (i++; i < code.length && !(code[i] === '=' && code[i + 1] !== '>') && !';)'.includes(code[i]) && !(code[i] === '\n' && !/^\s*[|&]/.test(code.slice(i, i + 80)) && !'|&:'.includes(code[i - 1])); i++) if (PAIRS[code[i]]) { const c = closeOf(code, i); if (c < 0) break; i = c }
    const [lo, hi] = block(m.index), b = { kind: m[1], pattern, at, lo, hi }
    const loop = /^(?:of|in)\b/.exec(code.slice(i, i + 3))
    if (loop) Object.assign(b, { kind: 'of', start: i + 2, end: closeOf(code, enclosing(code, i)) })
    else if (code[i] === '=') [b.start, b.end] = trimRange(code, i + 1, exprEnd(code, i + 1))
    for (const name of new Set(list)) put(name, b)
  }
  const params = (open, close, lo, hi, fn) => {
    for (const [a, b] of splitAt(code, open + 1, close, ',')) {
      const [s] = trimRange(code, a, b), c = PAIRS[code[s]] ? closeOf(code, s) : -1
      for (const name of c > 0 ? names(s, c) : [/^(?:\.\.\.)?([\w$]*)/.exec(code.slice(s, b))[1]]) if (name) put(name, { kind: 'param', open, lo, hi, fn, pattern: c > 0, at: s })
    }
  }
  for (const fn of functions(f)) { const o = code.indexOf('(', fn.index), c = closeOf(code, o); if (c > 0 && c <= fn.open) params(o, c, o, fn.end, fn) }
  for (const m of allMatches(/=>\s*/g, code)) {
    const p = code.slice(Math.max(0, m.index - 200), m.index).trimEnd().length + Math.max(0, m.index - 200) - 1, body = m.index + m[0].length
    const hi = code[body] === '{' ? closeOf(code, body) : exprEnd(code, body)
    if (code[p] === ')') { const o = openOf(code, p); if (o >= 0) params(o, p, o, hi, null) }
    else { const id = /[\w$]+$/.exec(code.slice(Math.max(0, p - 60), p + 1)); if (id) put(id[0], { kind: 'param', open: p + 1 - id[0].length, lo: p - id[0].length, hi, fn: null }) }
  }
  for (const m of allMatches(/(?<![\w$.])([A-Za-z_$][\w$]*)((?:[?!]?\.[\w$]+|\[[^\]\n]*\])*)\s*(?:\?\?|\|\||&&|\+|-)?=(?![=>])/g, code)) {
    if (/\b(?:const|let|var)\s+$/.test(code.slice(Math.max(0, m.index - 10), m.index))) continue
    const start = m.index + m[0].length
    put(m[1], { kind: 'assign', member: !!m[2], lo: -1, hi: code.length, start, end: exprEnd(code, start), at: m.index })
  }
  for (const m of allMatches(/[}\]]\s*=(?![=>])/g, code)) { // ({ type } = body)
    const o = openOf(code, m.index)
    if (o < 0 || /(?:\b(?:const|let|var)\s+|[\w$\])]|:\s*)$/.test(code.slice(Math.max(0, o - 12), o))) continue
    for (const name of new Set(names(o, m.index))) put(name, { kind: 'assign', member: true, lo: -1, hi: code.length, at: o })
  }
  for (const m of allMatches(/\bObject\.assign\s*\(\s*([\w$]+)\s*,/g, code)) {
    const close = closeOf(code, code.indexOf('(', m.index))
    if (close > 0) put(m[1], { kind: 'assign', member: true, merge: true, lo: -1, hi: code.length, at: m.index, start: m.index + m[0].length, end: close })
  }
  for (const m of allMatches(/(?<![\w$.])([A-Za-z_$][\w$]*)(?:[?!]?\.[\w$]+)*[?!]?\.(?:push|unshift)\s*\(/g, code)) {
    const start = m.index + m[0].length, end = closeOf(code, start - 1)
    if (!(end > start)) continue
    const own = (out.get(m[1]) ?? []).filter((b) => b.kind !== 'assign' && b.lo < m.index && b.hi >= m.index).sort((x, y) => y.lo - x.lo)[0] // 같은 이름을 쓰는 다른 함수와 섞지 않음
    put(m[1], { kind: 'assign', member: true, push: true, lo: own?.lo ?? -1, hi: own?.hi ?? code.length, at: m.index, start, end })
  }
  for (const imp of f.imports) for (const name of imp.clause.match(/[A-Za-z_$][\w$]*/g) ?? []) put(name, { kind: 'import', lo: -1, hi: code.length })
  return (f.binds = out)
}

function formativeReveal(f, actions, schema) {
  const { code, text } = f
  if (!/formative/i.test(text)) return { at: () => false, whole: () => false }
  const visible = (name, i) => (bindings(f).get(name) ?? []).filter((b) => b.lo < i && b.hi >= i)
  const roots = (a, b) => allMatches(/(?<![\w$.]|(?<!\.\.)\.)[A-Za-z_$][\w$]*(?![\w$]|\s*:(?!:))/g, code.slice(a, b)).map((m) => ({ name: m[0], at: a + m.index }))
  const unwrap = (a, b) => { // await, 묶음 괄호, as 타입, 끝의 ! 를 벗김
    for (;;) {
      [a, b] = trimRange(code, a, b)
      const wait = /^await\s+/.exec(code.slice(a, a + 12))
      if (wait) { a += wait[0].length; continue }
      if (code[a] === '(' && closeOf(code, a) === b - 1) { a++; b--; continue }
      const as = /\s(?:as|satisfies)\s+[\w$.<>[\]| ]+$/.exec(code.slice(Math.max(a, b - 80), b))
      if (as) { b -= as[0].length; continue }
      if (code[b - 1] === '!') { b--; continue }
      return [a, b]
    }
  }

  // ── 서버가 조회한 값인가 ──
  const busy = new Set(), known = new Map()
  const trusted = (name, i) => {
    const list = visible(name, i)
    if (!list.some((b) => b.kind === 'import' || b.start !== undefined)) return false
    return list.every((b) => {
      if (known.has(b)) return known.get(b)
      if (busy.has(b)) return false
      busy.add(b)
      const ok = b.kind === 'import' ? true : b.kind === 'param' || b.kind === 'of' || b.member ? false : b.start === undefined ? true : fromServer(b)
      busy.delete(b)
      known.set(b, ok)
      return ok
    })
  }
  const fromServer = (b) => {
    if (b.lo < 0 && b.kind === 'const' && /^(?:\{|\[|new Map\b)/.test(code.slice(b.start, b.start + 10))) return true // 모듈에 적힌 데이터
    const all = b.pattern && code[b.at] === '[' ? /^(?:await\s+)?Promise\.all\s*\(\s*\[/.exec(code.slice(b.start, b.end)) : null
    if (!all) return trustedExpr(b.start, b.end)
    const n = splitAt(code, b.at + 1, closeOf(code, b.at), ',').findIndex(([x, y]) => new RegExp(`(?<![\\w$])${esc(b.name)}(?![\\w$])`).test(code.slice(x, y)))
    const open = b.start + all[0].length - 1, item = splitAt(code, open + 1, closeOf(code, open), ',')[n]
    return !!item && trustedExpr(...item)
  }
  const trustedExpr = (a, b) => {
    [a, b] = unwrap(a, b)
    const either = (list) => { const rest = list.filter(([x, y]) => !BENIGN.test(text.slice(x, y))); return rest.length > 0 && rest.every(([x, y]) => trustedExpr(x, y)) }
    const ask = ternaryAt(code, a, b)
    if (ask) return either([[ask[0] + 1, ask[1]], [ask[1] + 1, b]])
    for (const op of ['??', '||']) { const parts = splitAt(code, a, b, op); if (parts.length > 1) return either(parts) }
    const root = /^[A-Za-z_$][\w$]*/.exec(code.slice(a, b))?.[0]
    if (!root) return false
    let i = a + root.length, path = [root], called = false, db = false
    while (i < b) {
      const rest = code.slice(i, Math.min(b, i + 200))
      const prop = /^\s*[?!]?\.\s*([\w$]+)/.exec(rest), generic = /^<[^()]*>\s*(?=\()/.exec(rest), open = i + /^\s*(?:[?]\.)?/.exec(rest)[0].length
      if (prop) { path.push(prop[1]); i += prop[0].length; continue }
      if (generic) { i += generic[0].length; continue }
      if (code[open] !== '(' && code[open] !== '[') return false
      const close = closeOf(code, open)
      if (close < 0) return false
      if (code[open] === '(') {
        const last = path.at(-1)
        if (!called) {
          db = path.length > 1 && path.slice(0, -1).some((x) => DB.test(x))
          const onData = path.length > 1 && /^(?:find|findLast|at|get)$/.test(last) && trusted(root, a)
          if (!(db ? !DB_WRITE.test(last) : LOOKUP.test(last) || onData) || submitted(root, a)) return false
        } else if (db ? DB_WRITE.test(last) : !/^(?:at|find|slice|filter)$/.test(last)) return false
        if (!onlyIds(open + 1, close)) return false
        called = true
      }
      i = close + 1
    }
    return called || trusted(root, a)
  }
  // 조회에 넘기는 요청 값은 id 여야 함. 유형이나 요청 본문을 통째로 넘기면 그 결과도 믿지 않음
  const onlyIds = (a, b) => roots(a, b).every(({ name, at }) => {
    const list = visible(name, at)
    if (!list.length || list.some((x) => x.kind === 'param' && x.open >= a) || trusted(name, at)) return true
    const tail = /^(?:[?!]?\.[\w$]+)*/.exec(code.slice(at + name.length, b))[0], end = at + name.length + tail.length
    const key = /\.get$/.test(tail) ? /^\(\s*['"]([\w-]+)['"]/.exec(text.slice(end, b))?.[1] : tail.split('.').at(-1) || name
    return !!key && ID_LIKE.test(key) || !submitted(name, at)
  })

  // ── 요청에서 온 값인가 ──
  const mine = new Set()
  const tracing = new Set(), traced = new Map()
  const submitted = (name, i) => visible(name, i).some((b) => came(b))
  const came = (b) => {
    if (b.push) return false
    if (traced.has(b)) return traced.get(b)
    if (tracing.has(b)) return false
    tracing.add(b)
    let hit = false
    if (b.kind === 'param') {
      const from = /([\w$]+)((?:[?!]?\.[\w$]+|\([^()]*\)|\[[^\]]*\])*)[?!]?\.\w+\s*\(\s*(?:async\s*)?$/.exec(code.slice(Math.max(0, b.open - 200), b.open))
      hit = b.fn && mine.has(b.fn) || !!from && !trusted(from[1], b.open) && allMatches(/[A-Za-z_$][\w$]*/g, from[1] + from[2]).some((m) => submitted(m[0], b.open))
    } else if (b.start !== undefined) hit = roots(b.start, b.end).some((r) => submitted(r.name, r.at)) && !(b.kind !== 'of' && !b.member && fromServer(b))
    tracing.delete(b)
    traced.set(b, hit)
    return hit
  }
  // 학생이 보낸 값으로만 이루어진 이름. 서버 값과 섞인 이름은 제외
  const owning = new Set(), owned = new Map()
  const own = (name, i) => {
    const list = visible(name, i).filter((b) => !(b.kind === 'assign' && b.member))
    return list.length > 0 && list.every((b) => {
      if (!came(b) || owning.has(b)) return false
      if (b.start === undefined) return true
      if (owned.has(b)) return owned.get(b)
      owning.add(b)
      const ok = roots(b.start, b.end).every((r) => { const from = visible(r.name, r.at); return !from.length || from.every((x) => x.kind === 'import' || (x.lo >= b.start && x.hi <= b.end)) || own(r.name, r.at) })
      owning.delete(b)
      owned.set(b, ok)
      return ok
    })
  }

  // ── 조건 ── want: 식이 참일 때(true) 또는 거짓일 때(false) 성립하는가
  const holds = (a, b, want, atom) => {
    [a, b] = unwrap(a, b)
    if (a >= b || ternaryAt(code, a, b)) return false
    for (const [op, every] of [['||', want], ['&&', !want]]) {
      const parts = splitAt(code, a, b, op)
      if (parts.length > 1) return parts[every ? 'every' : 'some'](([x, y]) => holds(x, y, want, atom))
    }
    if (code[a] === '!' && code[a + 1] !== '=') return holds(a + 1, b, !want, atom)
    return atom(a, b, want)
  }
  const isFormative = (a, b, want) => {
    const t = text.slice(a, b)
    if (/^[\w$]+$/.test(t)) {
      const list = visible(t, a)
      return list.length === 1 && list[0].kind === 'const' && !list[0].pattern && list[0].start < a && holds(list[0].start, list[0].end, want, isFormative)
    }
    const m = TYPE_IS[0].exec(t), n = m ? null : TYPE_IS[1].exec(t)
    if (!m && !n) return false
    return ((m ? m[2] : n[1]) === '=') === want && trusted(/^[\w$]+/.exec(m ? m[1] : n[2])[0], a)
  }
  const isPost = (a, b, want) => { const m = /^[\w$.]*\bmethod\s*([!=])==?\s*(['"])(?:POST|PUT|PATCH)\2$/.exec(text.slice(a, b)); return !!m && (m[1] === '=') === want }

  // ── 이 자리에 왔다면 조건이 성립하는가 ──
  const back = (i, lo) => { const s = Math.max(lo, i - 200); return s + code.slice(s, i).trimEnd().length - 1 } // i 앞의 마지막 글자
  const ifCond = (close, lone = false) => { // close 가 if (…) 의 닫는 괄호면 조건의 범위. lone: else 나 for 에 딸리지 않은 if 만
    const open = code[close] === ')' ? openOf(code, close) : -1, m = open > 0 ? /\bif\s*$/.exec(code.slice(Math.max(0, open - 8), open)) : null
    if (!m) return null
    if (lone) {
      const p = back(open - m[0].length, 0)
      if (/\b(?:else|do)$/.test(code.slice(Math.max(0, p - 5), p + 1))) return null
      if (code[p] === ')' && /\b(?:if|for|while|with)\s*(?:await\s*)?$/.test(code.slice(Math.max(0, openOf(code, p) - 14), openOf(code, p)))) return null
    }
    return [open + 1, close]
  }
  const isBlock = (k) => code[k] === '{' && !/(?:[(,:=[?&|]|\breturn)$/.test(code.slice(Math.max(0, k - 12), k).trimEnd().replace(/=>$/, ')'))
  const leaves = (at, before) => { // at 의 문장이 return·throw 로 끝나고 before 앞에서 끝나는가
    const exit = /^(?:return|throw)\b[ \t]*/.exec(code.slice(at, at + 40))
    if (exit) return exprEnd(code, at + exit[0].length) < before
    const end = code[at] === '{' ? closeOf(code, at) : -1
    if (end < 0 || end >= before) return false
    return allMatches(/\b(?:return|throw)\b/g, code.slice(at, end)).some((m) => {
      const i = at + m.index, p = back(i, at)
      return enclosing(code, i, at) === at && code[p] !== ':' && !/\belse$/.test(code.slice(at, p + 1)) && !(code[p] === ')' && /\b(?:if|for|while)\s*(?:await\s*)?$/.test(code.slice(Math.max(at, openOf(code, p) - 14), openOf(code, p))))
    })
  }
  const guardedValue = (a, b, atom) => { // 조건 ? 정답 : undefined · 조건 && 정답
    const ask = ternaryAt(code, a, b)
    if (ask) return holds(a, ask[0], true, atom) && BENIGN.test(text.slice(ask[1] + 1, b))
    if (splitAt(code, a, b, '||').length > 1 || splitAt(code, a, b, '??').length > 1) return false
    return splitAt(code, a, b, '&&').slice(0, -1).some(([x, y]) => holds(x, y, true, atom))
  }
  const guarded = (i, floor, atom, value = true) => {
    const key = value && /^['"]?[\w$]+['"]?\s*:(?!:)/.exec(text.slice(i, i + 80))
    if (key) {
      const [a, b] = trimRange(code, i + key[0].length, exprEnd(code, i + key[0].length))
      if (guardedValue(a, b, atom)) return true
    }
    // const correctAnswerId = 조건 ? 정답 : undefined 를 그대로 담은 경우
    const alias = value && /^(?:['"]?[\w$]+['"]?\s*:\s*)?([\w$]+)\s*(?=[,}])/.exec(text.slice(i, i + 120))?.[1]
    const from = alias ? visible(alias, i) : [] // let 이면 대입마다 확인
    if (from.some((b) => b.start !== undefined) && from.every((b) => !b.pattern && !b.member && b.kind !== 'param' && b.kind !== 'import' && b.kind !== 'of'
      && (b.start === undefined || BENIGN.test(text.slice(b.start, b.end)) || (b.start < i && b.at > floor && (guardedValue(b.start, b.end, atom) || (b.kind === 'assign' && guarded(b.at, floor, atom, false))))))) return true
    for (let cur = i, k = enclosing(code, cur, floor); k >= floor; cur = k, k = k > floor ? enclosing(code, k, floor) : -1) {
      const tops = [] // cur 앞, 같은 깊이의 글자 위치 (뒤에서 앞으로)
      for (let p = cur - 1; p > k; p--) { tops.push(p); if (')}]'.includes(code[p])) { const o = openOf(code, p); if (o > k) p = o } }
      // 조건 ? 여기 : … · 조건 && 여기
      for (let n = 0; n < tops.length; n++) {
        const p = tops[n], c = code[p]
        if (',;:'.includes(c) || (c === '=' && !'=!<>'.includes(code[p - 1]) && code[p + 1] !== '=')) break
        const and = c === '&' && code[p - 1] === '&', ask = c === '?' && !'.?'.includes(code[p + 1]) && code[p - 1] !== '?'
        if (c === '|' || (c === '?' && code[p + 1] === '?')) break
        if (!and && !ask) continue
        let a = k + 1
        for (const q of tops.slice(n + 1)) {
          if (',;:'.includes(code[q]) || (code[q] === '?' && !'.?'.includes(code[q + 1]) && code[q - 1] !== '?') || code.slice(q - 2, q + 1) === '...' || code.slice(q - 1, q + 1) === '=>'
            || (code[q] === '=' && !'=!<>'.includes(code[q - 1]) && !'=>'.includes(code[q + 1]))) { a = q + 1; break }
          if (code[q] === 'n' && /\breturn$/.test(code.slice(Math.max(0, q - 6), q + 1))) { a = q + 1; break }
        }
        if (holds(a, and ? p - 1 : p, true, atom)) return true
        if (and) break
      }
      for (const p of tops) { // if (조건) return 여기
        const r = ifCond(p)
        if (r && /^\s*(?:return\b)?[^;{}\n]*$/.test(code.slice(p + 1, cur)) && holds(...r, true, atom)) return true
      }
      if (code[k] !== '{') continue
      const r = ifCond(back(k, 0)) // if (조건) { 여기 }
      if (r && holds(...r, true, atom)) return true
      for (const p of tops) { // if (조건 아님) return …; 여기
        if (/^(?:case\b|default\s*:)/.test(code.slice(p, p + 10)) && !/[\w$.]/.test(code[p - 1])) break // switch 의 다른 갈래
        const cond = ifCond(p, true)
        if (cond && holds(...cond, false, atom) && leaves(p + 1 + code.slice(p + 1).search(/\S/), cur)) return true
      }
    }
    return false
  }

  // ── 학생이 낸 답을 정답과 견주는 자리 ──
  const NAMES = `(?<![\\w$])${f.answerNames}(?![\\w$])`
  const field = new RegExp(`${NAMES}|\\.(?:answers?|correct|solution)(?![\\w$]|\\??\\.length)`)
  // 값 전체가 정답인 이름만 정답으로 봄: q.correctAnswerId · new Set(정답들) · choices.find((c) => c.isCorrect). 정답을 안에 품은 quiz 는 아님
  const isAnswerValue = (b) => {
    if (b.pattern || b.start === undefined || b.kind === 'assign' || b.kind === 'of') return false
    const init = code.slice(...unwrap(b.start, b.end))
    if (!new RegExp(NAMES).test(init) || /^\s*\{/.test(init)) return false
    return new RegExp(`^[\\w$.?![\\]]+\\.${f.answerNames}$`).test(init) || /^(?:new\s+(?:Set|Map)|Object\.fromEntries|Array\.from)\b/.test(init)
      || /(?:choices|options|answers)[?!]?\.(?:find|filter)\s*\(/.test(init) || new RegExp(`\\.map\\s*\\(\\s*\\(?[\\w$]+\\)?\\s*=>\\s*[\\w$.]+\\.${f.answerNames}\\s*\\)$`).test(init)
  }
  const answerSide = (a, b) => field.test(code.slice(a, b)) || roots(a, b).some((r) => visible(r.name, r.at).some(isAnswerValue))
  const studentSide = (a, b) => roots(a, b).some(({ name, at }) => {
    if (!submitted(name, at)) return false
    const chain = name + /^(?:[?!]?\.[\w$]+)*/.exec(code.slice(at + name.length, b))[0]
    return !/ids?$/i.test(chain) || /choice|opt|answer|pick|select/i.test(chain)
  })
  const serverSide = (a, b) => roots(a, b).some(({ name, at }) => !/ids?$/i.test(name + /^(?:[?!]?\.[\w$]+)*/.exec(code.slice(at + name.length, b))[0]) && (trusted(name, at) || (!submitted(name, at) && visible(name, at).some((x) => x.kind === 'param' || x.kind === 'of'))))
  const gradeSites = (fn) => {
    const out = [], lo = fn.open + 1, body = code.slice(lo, fn.end)
    for (const m of allMatches(/(?<![=!<>])[!=]==?(?!=)/g, body)) {
      const op = lo + m.index, end = op + m[0].length
      let a = op, b = end
      while (a > lo && (!',;{(?&|:=['.includes(code[a - 1]) || (code[a - 1] === '?' && code[a] === '.'))) { a--; if (')]}'.includes(code[a])) { const o = openOf(code, a); if (o < lo) break; a = o } if (/^return\b/.test(code.slice(a, a + 7))) { a += 6; break } }
      while (b < fn.end && !',;)}]?&|:\n'.includes(code[b]) || (code[b] === '?' && code[b + 1] === '.')) { if (PAIRS[code[b]]) { const c = closeOf(code, b); if (c < 0) break; b = c } b++ }
      if ((answerSide(a, op) && studentSide(end, b)) || (answerSide(end, b) && studentSide(a, op))) out.push(op)
    }
    for (const m of allMatches(/([\w$]+)((?:[?!]?\.[\w$]+)*)\s*\(/g, body)) {
      const at = lo + m.index, open = at + m[0].length - 1, close = closeOf(code, open), name = (m[2].split('.').at(-1) || m[1]).trim()
      if (close < 0) continue
      const grader = GRADER.test(name) && serverSide(open + 1, close)
      const member = /^(?:includes|has|every|some)$/.test(name) && answerSide(at, open - name.length)
      if ((grader || member) && studentSide(open + 1, close)) out.push(at)
      // 고른 보기를 찾아 그 보기의 정답 여부를 봄: choices.find((c) => c.id === choiceId)?.isCorrect
      if (/(?:(?:choices|options|answers)[?!]?\.find|\.(?:choice|option)\.find\w+)$/.test(m[1] + m[2]) && studentSide(open + 1, close)) {
        const bound = [...bindings(f).values()].flat().find((x) => x.kind === 'const' && !x.pattern && x.start <= at && x.end >= close)
        if (/^\s*[?!]?\.is_?[cC]orrect\b/.test(code.slice(close + 1, close + 20)) || (bound && new RegExp(`(?<![\\w$.])${esc(bound.name)}[?!]?\\.is_?[cC]orrect\\b`).test(body))) out.push(at)
      }
    }
    return out
  }
  const sameBranch = (g, i, floor) => {
    for (let k = enclosing(code, g, floor); k >= floor; k = k > floor ? enclosing(code, k, floor) : -1) {
      const before = code.slice(Math.max(0, k - 200), k).trimEnd()
      if (i > k && i < closeOf(code, k)) {
        if (!/\)$/.test(before) || !/\bswitch\s*$/.test(code.slice(Math.max(0, openOf(code, back(k, 0)) - 10), openOf(code, back(k, 0))))) return true
        const [x, y] = g < i ? [g, i] : [i, g]
        return !allMatches(/\b(?:case\b|default\s*:)/g, code.slice(x, y)).some((m) => enclosing(code, x + m.index, k) === k)
      }
      if (code[k] === '{' && (/\belse$/.test(before) || ifCond(back(k, 0)))) return false
      if (code[k] === '{' && /\)$/.test(before) && /\bswitch\s*$/.test(code.slice(Math.max(0, openOf(code, back(k, 0)) - 10), openOf(code, back(k, 0))))) return false
    }
    return true
  }
  const handlers = new Map()
  const handler = (fn) => {
    if (handlers.has(fn)) return handlers.get(fn)
    const action = actions.includes(fn)
    let route = '' // app.post("/submit", wrap(async (req, res) => …)) 에서 post
    for (let k = enclosing(code, fn.index); k >= 0 && code[k] === '(' && !route; k = enclosing(code, k)) route = /\.(get|post|put|patch|delete|all|use)\s*$/.exec(code.slice(Math.max(0, k - 12), k))?.[1] ?? ''
    const named = action || /^(?:POST|PUT|PATCH)$/.test(fn.name) || /^(?:post|put|patch)$/.test(route)
    const byMethod = !named && /\bmethod\s*[!=]==?\s*(['"])(?:POST|PUT|PATCH)\1/.test(text.slice(fn.open, fn.end))
    if (!named && !byMethod) { handlers.set(fn, null); return null }
    mine.add(fn)
    const info = { byMethod, sites: gradeSites(fn) }
    handlers.set(fn, info)
    return info
  }
  const graded = (i, fn, info) => {
    let span = null // 이 자리를 담은 가장 바깥 식
    for (let k = enclosing(code, i, fn.open + 1); k > fn.open; k = enclosing(code, k, fn.open + 1)) if (!isBlock(k)) span = [k, closeOf(code, k)]
    return info.sites.some((g) => (g < i || (span && g > span[0] && g < span[1])) && sameBranch(g, i, fn.open))
  }

  // ── 정답과 함께 나가는 나머지 값 ──
  // 문항을 통째로 담으면 아직 풀지 않은 문항의 정답까지 나감. 안전하다고 알아본 값만 허용
  const checking = new Set(), checked = new Map()
  const safeName = (name, i) => {
    if (/^(?:true|false|null|undefined|NaN)$/.test(name)) return true
    const list = visible(name, i)
    if (!list.length) return false
    return list.every((b) => {
      if (checked.has(b)) return checked.get(b)
      if (checking.has(b)) return true
      checking.add(b)
      const ok = safeBinding(b, name, i)
      checking.delete(b)
      checked.set(b, ok)
      return ok
    })
  }
  const receiverOf = (open) => { // 콜백을 받는 호출의 대상: 여기.map( … )
    const m = /[?!]?\.(?:map|flatMap|filter|find|some|every|forEach|sort|toSorted)\s*$/.exec(code.slice(Math.max(0, open - 20), open))
    return m ? operandStart(open - m[0].length) : null
  }
  const operandStart = (end) => { // end 에서 끝나는 a.b(…)[…] 의 범위
    let a = end
    for (;;) {
      const p = back(a, 0)
      if (')]'.includes(code[p])) { const o = openOf(code, p); if (o < 0) return null; a = o; if (code[p] === ')' && !/[\w$>]\s*$/.test(code.slice(Math.max(0, o - 4), o))) return [a, end]; continue }
      if ('?!'.includes(code[p])) { a = p; continue }
      const w = /[\w$]+$/.exec(code.slice(Math.max(0, p - 60), p + 1))
      if (!w) return a < end ? [a, end] : null
      a = p + 1 - w[0].length
      const q = back(a, 0)
      if (code[q] !== '.' || code[q - 1] === '.') return [a, end]
      a = code[q - 1] === '?' ? q - 1 : q
    }
  }
  const exact = new RegExp(`^${f.answerNames}$`), used = new Map()
  // 이 파일이 보기마다 든 정답 여부를 읽는가: chosen.isCorrect · ({ isCorrect }) => …
  const marked = /[?!]?\.(?:isCorrect|is_correct)(?![\w$])|\{[^{}]*(?<![\w$])(?:isCorrect|is_correct)(?![\w$])[^{}]*\}\s*(?::[^()=]*)?\)\s*=>/.test(code)
  // 함께 보내도 되는 필드 이름인가. 목록(s 로 끝남)이거나, 이 파일에서 그 안의 정답을 꺼내 쓰는 이름이면 문항으로 봄
  const fieldOk = (name) => {
    if (exact.test(name)) return true
    if (WHOLE.test(name) || schema?.rels.has(name) || (/s$/i.test(name) && !PLURAL_OK.test(name))) return false
    if (/^(?:choices|options)$/.test(name) && marked) return false
    if (!used.has(name)) used.set(name, new RegExp(`(?<![\\w$])${esc(name)}[?!]?(?:\\[[^\\]]*\\]|\\.(?:at|find)\\s*\\([^()]*\\))?[?!]?\\.${f.answerNames}(?![\\w$])`
      + `|(?<![\\w$])${esc(name)}[?!]?\\.\\w+\\s*\\(\\s*\\(?\\s*([\\w$]+)\\s*\\)?\\s*=>[^;\\n]*?(?<![\\w$.])\\1[?!]?\\.${f.answerNames}(?![\\w$])`).test(code))
    return !used.get(name)
  }
  const rested = (b, name) => new RegExp(`\\.\\.\\.\\s*${esc(name)}(?![\\w$])`).test(code.slice(b.at, closeOf(code, b.at)))
  const picked = (b, name) => { // const { id, prompt } = q · ({ id, prompt }) => …
    const pattern = code.slice(b.at, closeOf(code, b.at)), source = new RegExp(`([\\w$]+)\\s*:\\s*${esc(name)}(?![\\w$])`).exec(pattern)?.[1] ?? name
    return code[b.at] === '{' && !rested(b, name) && !new RegExp(`\\[[^\\]]*(?<![\\w$])${esc(name)}(?![\\w$])`).test(pattern) && fieldOk(source) && fieldOk(name)
  }
  const safeBinding = (b, name, i) => {
    if (b.member) return b.start !== undefined && splitAt(code, b.start, b.end, ',').every(([x, y]) => safePart(x, y, false)) // payload.next = … · Object.assign(payload, …)
    if (b.kind === 'import') return /^[A-Z][A-Z0-9_]*$/.test(name) && fieldOk(name) // PRAISE 같은 상수. 정답이 든 데이터는 따로 잡음
    if (b.kind === 'param') {
      if (own(name, i) || /^(?:i|idx|index|n)$/.test(name)) return true
      if (b.pattern) return picked(b, name)
      const from = receiverOf(enclosing(code, b.open + (code[b.open] === '(' ? 0 : 1)))
      return !!from && safe(...from)
    }
    if (b.start === undefined) return true
    if (b.kind === 'of') return safe(b.start, b.end)
    if (b.pattern) {
      if (own(name, i) || picked(b, name)) return true
      const all = code[b.at] === '[' ? /^(?:await\s+)?Promise\.all\s*\(\s*\[/.exec(code.slice(b.start, b.end)) : null
      if (!all) return code[b.at] === '{' && !rested(b, name) && safe(b.start, b.end)
      const n = splitAt(code, b.at + 1, closeOf(code, b.at), ',').findIndex(([x, y]) => trimRange(code, x, y)[1] - trimRange(code, x, y)[0] === name.length && code.slice(...trimRange(code, x, y)) === name)
      const open = b.start + all[0].length - 1, item = splitAt(code, open + 1, closeOf(code, open), ',')[n]
      return !!item && safe(...item)
    }
    return safe(b.start, b.end)
  }
  const safe = (a, b, key = '') => {
    [a, b] = unwrap(a, b)
    if (BENIGN.test(text.slice(a, b)) || /^(?:['"`]|[-+]?\d)/.test(text.slice(a, b))) return true
    const ask = ternaryAt(code, a, b)
    if (ask) return safe(ask[0] + 1, ask[1], key) && safe(ask[1] + 1, b, key)
    for (const op of ['??', '||']) { const parts = splitAt(code, a, b, op); if (parts.length > 1) return parts.every(([x, y]) => safe(x, y, key)) }
    const and = splitAt(code, a, b, '&&')
    if (and.length > 1) return safe(...and.at(-1), key)
    if (code[a] === '!') return true
    if (['===', '!==', '==', '!=', '>=', '<=', ' > ', ' < ', ' in ', ' + ', ' - ', ' * ', ' / ', ' % '].some((op) => splitAt(code, a, b, op).length > 1)) return true
    if ((code[a] === '{' || code[a] === '[') && closeOf(code, a) === b - 1) return splitAt(code, a + 1, b - 1, ',').every(([x, y]) => safePart(x, y, code[a] === '{'))
    if (/^new\s+Date\b/.test(code.slice(a, b))) return true
    // a.b(…).c
    const root = /^[A-Za-z_$][\w$]*/.exec(code.slice(a, b))?.[0]
    if (!root) return false
    let i = a + root.length, last = root, dotted = false, ok = null // ok: 지금까지의 값이 안전한가 (null 이면 아직 이름뿐)
    const mineOnly = own(root, a), local = () => mineOnly || safeName(root, a), now = () => ok ?? (dotted ? local() || fieldOk(last) : local())
    while (i < b) {
      const rest = code.slice(i, Math.min(b, i + 200)), prop = /^\s*[?!]?\.\s*([\w$]+)/.exec(rest)
      if (prop) { // 필드 하나를 꺼내면 이름으로 판단
        const open = i + prop[0].length + /^\s*/.exec(code.slice(i + prop[0].length, b))[0].length
        if (code[open] !== '(') { last = prop[1]; dotted = true; ok = ok && fieldOk(last) ? true : null; i += prop[0].length; continue }
        const close = closeOf(code, open), before = ok ?? (local() || (dotted && /^(?:choices|options|tags|hints)$/.test(last) && fieldOk(last)))
        if (close < 0) return false
        if (/^(?:map|flatMap|\$transaction)$/.test(prop[1])) ok = safeCallback(open, close)
        else if (/^(?:filter|slice|sort|toSorted|reverse|toReversed|at|find|concat|flat|get)$/.test(prop[1])) ok = before
        else if (prop[1] === 'reduce') ok = /,\s*\d+\s*$/.test(code.slice(open, close))
        else ok = /^(?:Math|Date|Number|Object\.keys)$/.test(root) || /^(?:toFixed|toISOString|toString|toLocale\w+|join|trim|padStart|getTime|includes|has|some|every|indexOf|now)$/.test(prop[1]) || safeCall(prop[1], key, open, close)
        last = prop[1]; dotted = true; i = close + 1
        continue
      }
      const open = i + /^\s*(?:\?\.)?/.exec(rest)[0].length, close = PAIRS[code[open]] ? closeOf(code, open) : -1
      if (close < 0) return false
      if (code[open] === '[') ok = ok ?? local()
      else if (code[open] === '(') ok = /^(?:String|Number|Boolean|parseInt|parseFloat)$/.test(root) || safeCall(root, key, open, close)
      else return false
      dotted = true; i = close + 1
    }
    return now()
  }
  const safeCall = (name, key, open, close) => GRADER.test(name) || (splitAt(code, open + 1, close, ',').every(([x, y]) => safePart(x, y, false)) && !WHOLE.test(name) && !DB_WRITE.test(name) && (TEXTUAL.test(name) || (!LOOKUP.test(name) && TEXTUAL.test(key))))
  const safeCallback = (open, close) => {
    const m = /^\s*(?:async\s*)?(?:\([^()]*\)|[\w$]+)\s*=>\s*/.exec(code.slice(open + 1, close))
    if (!m) return false
    const at = open + 1 + m[0].length
    if (code[at] !== '{') return safe(at, splitAt(code, at, close, ',')[0][1])
    const end = closeOf(code, at)
    return allMatches(/\breturn\b[ \t]*/g, code.slice(at, end)).every((r) => { const x = at + r.index + r[0].length; return safe(x, exprEnd(code, x)) })
  }
  const safePart = (a, b, object) => {
    [a, b] = trimRange(code, a, b)
    if (a >= b) return true
    if (code.startsWith('...', a)) return safe(a + 3, b)
    const key = object ? /^(?:['"]?([\w$-]+)['"]?|\[[^\]]*\])\s*:/.exec(text.slice(a, b)) : null
    return key ? safe(a + key[0].length, b, key[1] ?? '') : safe(a, b)
  }
  const parts = new Map()
  const whole = (x) => {
    if (x.tainted && !x.raw && !safeName(x.what, x.index)) return true // payload.next = 문항 처럼 나중에 붙인 것까지 봄
    const outer = functions(f).filter((fn) => fn.open < x.index && fn.end > x.index).reduce((m, fn) => Math.min(m, fn.open), Infinity)
    if (outer === Infinity) return true
    for (let k = enclosing(code, x.index, outer + 1); k > outer; k = enclosing(code, k, outer + 1)) {
      if (isBlock(k)) continue
      if (code[k] === '(' && /\b(?:if|while|for|switch|catch)\s*$/.test(code.slice(Math.max(0, k - 10), k))) continue
      if (!parts.has(k)) parts.set(k, splitAt(code, k + 1, closeOf(code, k), ',').map(([a, b]) => ({ a, b })))
      const response = code[k] === '(' && /(?:\.json|\bResponse)\s*(?:<[^()]*>)?\s*$/.test(code.slice(Math.max(0, k - 60), k)) // 둘째 인자는 상태와 헤더
      for (const part of parts.get(k)) {
        const { a, b } = part
        if (x.index < a || x.index >= b) { if (!response && !(part.safe ??= safePart(a, b, code[k] === '{'))) return true; continue }
        const ask = ternaryAt(code, a, b) // 조건 ? 이 값 : 다른 값
        if (ask && x.index > ask[0] && !(x.index < ask[1] ? safe(ask[1] + 1, b) : safe(ask[0] + 1, ask[1]))) return true
      }
    }
    return false
  }
  return {
    whole,
    at: (x) => (x.revealed ? !whole(x) : false) || !x.raw && functions(f).some((fn) => {
      if (fn.open >= x.index || fn.end <= x.index) return false
      const info = handler(fn)
      return !!info && info.sites.length > 0 && graded(x.index, fn, info) && guarded(x.index, fn.open, isFormative) && (!info.byMethod || guarded(x.index, fn.open, isPost)) && !whole(x)
    }),
  }
}

// 브라우저 코드에서, 서버가 제출 뒤에 공개하기로 한 이름을 채점 결과에서 읽는가. 알아보지 못하면 문항이 든 정답으로 봄
const RESULT = /(?<!search)(?:results?|feedbacks?|reviews?|graded|submissions?|reveals?|outcomes?)$|^submi\w*(?<!question|quiz|choice|option|item|button|form)$/i
function readsResult(f, s, e) {
  const { code, text } = f, name = text.slice(s, e)
  const named = (x) => !!x && RESULT.test(x.replace(/Props$/, ''))
  const namedScreen = (x) => named(x.replace(/(?:Panel|Card|View|Box|List|Banner|Message|Screen|Section)$/, ''))
  // data·res 처럼 뜻이 넓은 이름은 제출 요청에서 온 값일 때만
  const fromSubmit = (x, i, depth = 0) => {
    const from = (bindings(f).get(x) ?? []).filter((b) => b.lo < i && b.hi >= i)
    return depth < 4 && from.length > 0 && from.every((b) => {
      if (b.kind !== 'const' || b.start === undefined) return false
      return submitInit(text.slice(b.start, b.end), b.start, depth)
    })
  }
  const submitInit = (raw, i, depth = 0) => {
    const init = raw.trim().replace(/\s+as\s+[\w$.<>[\]| ]+$/, '').replace(/^\(([\s\S]*)\)$/, '$1')
    if (/\/(?:start|begin|next|questions?|quiz(?:zes)?|load)\/?['"`?]|\/(?:start|begin)\//.test(init)) return false // 문제를 받아 오는 요청
    return /\bmethod\s*:\s*['"](?:POST|PUT|PATCH)['"]|^(?:await\s+)?(?:submit|grade|check)\w*\s*\(|^(?:React\.)?use(?:ActionState|FormState)\s*\(\s*(?:submit|grade|check)\w*|^useMutation\s*\([\s\S]*\b(?:submit|grade|check)[A-Z]\w*/.test(init)
      || fromSubmit(/^(?:await\s+)?([\w$]+)[?!]?\.json\s*\(\s*\)$/.exec(init)?.[1], i, depth + 1)
  }
  // result · result.answers · data.results[0]. 문항으로 끝나면 결과가 아님
  const isResult = (chain, i) => {
    const parts = chain.replace(/\[[^\]]*\]|[?!]/g, '').split('.').filter(Boolean)
    return parts.length > 0 && !/(?:question|quiz|quizzes|questions|choices?|options?)$/i.test(parts.at(-1)) && (parts.some(named) || fromSubmit(parts[0], i))
  }
  const overResults = (open) => { const m = /([\w$.?![\]]+?)[?!]?\.(?:map|flatMap|filter|find|some|every|forEach)\s*\(\s*$/.exec(code.slice(Math.max(0, open - 120), open)); return !!m && isResult(m[1], open) }
  const readAt = (i) => {
    const chain = /([\w$][\w$.?![\]]*)\.$/.exec(code.slice(Math.max(0, i - 80), i))?.[1], base = chain && /^[\w$]+(?=[?!]?$)/.exec(chain)?.[0]
    if (!chain) return false
    const from = (bindings(f).get(base) ?? []).filter((b) => b.lo < i && b.hi >= i)
    return isResult(chain, i) || (from.length > 0 && from.every((b) => (b.kind === 'param' ? overResults(b.open) : b.kind === 'const' && !b.pattern && b.start !== undefined && isResult(/^([\w$.?!]+?)[?!]?(?:\.(?:find|at)\s*\([\s\S]*\)|\[[^\]]*\])[?!]?$/.exec(code.slice(b.start, b.end))?.[1] ?? '', b.start))))
  }
  if (code[s - 1] === '.') return readAt(s)
  const value = /^(?:['"]?\s*:\s*|\s*=\s*\{\s*)([\w$.?![\]]+)/.exec(text.slice(e, e + 120)) // 키와 JSX prop
  if (value && value[1].endsWith(`.${name}`)) return readAt(e + value[0].length - name.length)
  const declared = (i) => { // 구조분해나 타입 선언 안의 이름이면 어디서 왔는지, 아니면 null
    const open = enclosing(code, i), close = open < 0 ? -1 : closeOf(code, open)
    if (close < 0 || code[open] !== '{') return null
    const type = /\b(?:interface|type)\s+([\w$]+)[^;{}]*$/.exec(code.slice(Math.max(0, open - 120), open))
    if (type && type[1] === 'Props') { // 이 타입을 받는 컴포넌트 이름으로 판단
      const owners = allMatches(/\bfunction\s+([A-Z][\w$]*)\s*\(\s*\{[^{}]*\}\s*:\s*Props\b|\bconst\s+([A-Z][\w$]*)\s*=\s*\(\s*\{[^{}]*\}\s*:\s*Props\b/g, code)
      return owners.length > 0 && owners.every((m) => namedScreen(m[1] ?? m[2]))
    }
    if (type) return named(type[1])
    const after = code.slice(close + 1, close + 160), eq = /^\s*(?::[^=;)]*)?=(?![=>])\s*(?:await\s+)?([\w$.?![\]]+)\s*(?:[;\n,)]|$)/.exec(after)
    if (eq) return isResult(eq[1], i)
    const call = /^\s*(?::[^=;)]*)?=(?![=>])\s*/.exec(after)
    if (call) return submitInit(text.slice(close + 1 + call[0].length, exprEnd(code, close + 1 + call[0].length)), i)
    if (/\b(?:const|let|var)\s*$/.test(code.slice(Math.max(0, open - 8), open))) return false
    const typed = /^\s*:\s*([\w$]+)\s*[,)]/.exec(after)
    if (typed && typed[1] !== 'Props') return named(typed[1])
    if (/^\s*(?::|\))/.test(after)) { // function ResultPanel({ correctAnswerId }: Props)
      const owner = /\bfunction\s+([A-Z][\w$]*)\s*\(\s*$|\bconst\s+([A-Z][\w$]*)\s*=\s*\(\s*$/.exec(code.slice(Math.max(0, open - 80), open))
      if (owner) return namedScreen(owner[1] ?? owner[2])
      if (typed) return false
    }
    if (/^\s*[,)]/.test(after) && code[enclosing(code, open)] === '(' && /^\s*\)?\s*=>/.test(code.slice(closeOf(code, enclosing(code, open)), closeOf(code, enclosing(code, open)) + 8))) return overResults(enclosing(code, open))
    return null
  }
  const here = declared(s)
  if (here !== null) return here
  if (/^['"]?\s*:/.test(text.slice(e, e + 10))) return false
  const all = allMatches(new RegExp(`(?<![\\w$.])${esc(name)}(?![\\w$])`, 'g'), code).map((m) => declared(m.index)).filter((x) => x !== null)
  return all.length > 0 && all.every(Boolean)
}

function checkAnswerExposure(f, ctx, hit) {
  if (f.rel.endsWith('.prisma')) return
  // 교사·관리자 화면은 정답을 다루는 곳. 단, 학생 화면이 가져다 쓰는 데이터 파일은 예외가 아님
  if (AUTHOR_PATH.test(f.rel) && (f.jsx || !ctx.student.has(f))) return
  const token = new RegExp(`(?<![\\w$])${f.answerNames}(?![\\w$])`, 'g')
  const picked = (name) => PICKED.test(name) || !new RegExp(`^${ANSWER}$`).test(name)
  // 브라우저로 내려가는 파일
  if (ctx.client.has(f)) {
    const typeBodies = ctx.roots.has(f) ? [] : allMatches(/\b(?:interface\s+\w+[^{;]*|type\s+\w+[^={;]*=\s*)\{/g, f.code)
      .map((m) => { const o = m.index + m[0].length - 1; return [o, closeOf(f.code, o)] })
    const states = new Set(allMatches(/\[\s*([\w$]+)\s*,[^\]]*\]\s*=\s*(?:React\.)?useState\b/g, f.code).map((m) => m[1]))
    for (const m of allMatches(token, f.text)) {
      if (typeBodies.some(([a, b]) => m.index > a && m.index < b)) continue
      if (ctx.revealed.has(m[0]) && readsResult(f, m.index, m.index + m[0].length)) continue
      const isBool = /^is_?correct$/i.test(m[0])
      const before = f.text[m.index - 1], after = f.text.slice(m.index + m[0].length)
      // isCorrect 는 데이터에 값으로 박혀 있거나(isCorrect: true) 선택지가 들고 있을 때(choice.isCorrect)만 노출.
      // 화면 상태 이름, 채점 결과를 읽는 코드(result.isCorrect), 맞힌 개수를 세는 state 는 노출이 아님
      if (isBool && !/^['"]?\s*:\s*(true|false)\b/.test(after)) {
        const base = /([\w$]+)\??\.$/.exec(f.text.slice(Math.max(0, m.index - 40), m.index))?.[1] ?? ''
        if (!/choice|option|^(c|o|ch|opt)$/i.test(base)) continue
      }
      // answerIndex 는 값이 박혀 있거나(answerIndex: 2) 문항에서 꺼낼 때(q.answerIndex)만. 제출할 답의 번호는 노출이 아님
      if (picked(m[0]) && !/^['"]?\s*:\s*\d/.test(after)
        && !/(?:\b(?:q|quiz|question|item|current\w*)|\])[?!]?\.$/i.test(f.text.slice(Math.max(0, m.index - 40), m.index))) continue
      if (before !== '.' && states.has(m[0])) continue
      hit('answer-exposure', f, m.index, `브라우저로 내려가는 코드에 ${m[0]}`)
    }
    for (const x of quizAnswers(f, 0, f.code.length)) hit('answer-exposure', f, x.index, `브라우저로 내려가는 코드에 보기와 정답(${x.what})`)
    for (const imp of f.imports) {
      if (imp.typeOnly || !imp.spec.endsWith('.json')) continue
      const p = ctx.jsonPath(f.rel, imp.spec)
      try {
        const json = p && statSync(p).size < 2e6 ? readFileSync(p, 'utf8') : ''
        if (json && jsonHasAnswer(json)) hit('answer-exposure', f, imp.index, `브라우저로 내려가는 ${imp.spec} 에 정답 필드`)
      } catch { /* 읽을 수 없는 파일 */ }
    }
    return
  }
  // 서버 파일: 응답 본문과 서버 액션의 반환값
  const { code } = f
  const payloads = []
  for (const m of allMatches(/(?:\.json|\bres(?:ponse)?(?:\.status\([^)]*\))?\.send|\bnew\s+(?:Next)?Response)\s*(?:<[^()]*>)?\s*\(/g, code)) {
    const open = m.index + m[0].length - 1, end = closeOf(code, open)
    if (end > open + 1) payloads.push([open + 1, end])
  }
  const fns = functions(f)
  const fileAction = directive(f, 'use server')
  const actions = fns.filter((fn) => (fileAction ? !fns.some((o) => o.open < fn.open && o.end > fn.end)
    : /^\{\s*(['"])use server\1/.test(f.text.slice(fn.open, fn.open + 40))))
  if (actions.length || fileAction) {
    for (const m of allMatches(/\breturn\b[ \t]*/g, code)) {
      const inner = fns.filter((fn) => fn.open < m.index && fn.end > m.index).sort((x, y) => y.open - x.open)[0]
      const start = m.index + m[0].length
      if (inner && actions.includes(inner) && !/[;\n}]/.test(code[start] ?? ';')) payloads.push([start, exprEnd(code, start)])
    }
    // export const f = async () => ({ … })
    if (fileAction) for (const m of allMatches(/=>\s*\(/g, code)) {
      const open = m.index + m[0].length - 1, end = closeOf(code, open)
      if (end > 0 && !fns.some((fn) => fn.open < m.index && fn.end > m.index)) payloads.push([open + 1, end])
    }
    // export const f = async () => getQuiz()
    if (fileAction) for (const m of allMatches(/\bexport\s+const\s+[\w$]+\s*=\s*(?:async\s*)?\([^()]*\)[^=;\n]*=>\s*(?![\s({])/g, code)) payloads.push([m.index + m[0].length, exprEnd(code, m.index + m[0].length)])
  }
  const reveal = formativeReveal(f, actions, ctx.schema)
  const allowed = (x) => {
    if (!reveal.at(x)) return false
    for (const name of x.names ?? [x.what]) ctx.revealed.add(name)
    ctx.reveals.push({ file: f.rel, line: lineOf(f, x.index) })
    return true
  }
  const tainted = taintedVars(f, ctx, allowed, reveal.whole)
  const seen = new Set()
  const report = (list, where) => {
    for (const x of list) {
      if (seen.has(x.index) || allowed(x)) continue
      seen.add(x.index)
      hit('answer-exposure', f, x.index, x.tainted ? `정답이 든 ${x.what} 를 그대로 ${where}` : `${where}에 ${x.what}`)
    }
  }
  // "use server" 파일에서 export 하지 않은 함수의 반환값은 브라우저로 가지 않음
  const inside = (i) => {
    const fn = fileAction && actions.find((x) => x.open < i && x.end > i), name = fn && esc(fn.name)
    return !!name && !new RegExp(`\\bexport\\b[^\\n]*\\bfunction\\s*\\*?\\s*${name}(?![\\w$])|\\bexport\\s+(?:const|let|default)\\b[^\\n]*(?<![\\w$.])${name}(?![\\w$]|\\s*\\()|\\bexport\\s*\\{[^}]*(?<![\\w$])${name}(?![\\w$])`).test(code)
  }
  for (const [a, b] of payloads) {
    report(leaks(f, a, b, tainted, ctx.schema), '응답')
    // 다른 파일에서 온 문항. 형성평가 제출 뒤에 골라 담은 것인지는 같은 기준으로 봄
    if (inside(a)) continue
    report(questionLeaks(f, a, b, questionVars(f, ctx), ctx.schema).filter((x) => x.paths && !x.paths.picked)
      .map((x) => ({ index: x.index, what: x.what, tainted: true, raw: false, names: [...x.paths].filter((p) => p[0] === '=').map((p) => p.slice(1)) })), '응답')
  }
  // 서버 컴포넌트가 클라이언트 컴포넌트로 넘기는 prop (서버 컴포넌트끼리는 직렬화되지 않으므로 제외)
  if (f.jsx) {
    // 모음 파일(components/index.ts)을 거쳐 가져온 컴포넌트가 실제로 적힌 파일
    const source = (file, name, depth = 0) => {
      const named = (x) => new RegExp(`(?<![\\w$])${esc(name)}(?![\\w$])`).test(x.clause)
      const all = (x) => /^\s*\*\s+from\b/.test(x.clause) && new RegExp(`\\bexport\\s+(?:async\\s+)?(?:function|const|class)\\s+${esc(name)}(?![\\w$])`).test(x.target.code)
      const via = depth < 4 && !ctx.client.has(file) && file.imports.find((x) => x.target && !x.typeOnly && file.text.startsWith('export', x.index) && (named(x) || all(x)))
      return via ? source(via.target, name, depth + 1) : file
    }
    for (const t of tags(f, '[A-Z][\\w.]*')) {
      const name = /^<([\w$]+)/.exec(t.src)[1]
      const imp = f.imports.find((x) => new RegExp(`(?<![\\w$])${esc(name)}(?![\\w$])`).test(x.clause))
      if (imp?.target && !ctx.client.has(source(imp.target, name))) continue
      // 클라이언트 컴포넌트로 확인된 것만 문항을 따라가 봄. 같은 파일에 적었거나 어디 있는지 모르는 컴포넌트는 제외
      const late = new RegExp(`\\bconst\\s+${esc(name)}\\s*=\\s*(?:dynamic|lazy|React\\.lazy)\\b[^;]*?\\bimport\\(\\s*(['"])([^'"]+)\\1`).exec(f.text)?.[2]
      const target = imp?.target ?? f.imports.find((x) => late && x.spec === late)?.target, sends = !!target && ctx.client.has(source(target, name))
      if (allMatches(new RegExp(`\\s(${ANSWER})\\s*=`, 'g'), t.src).some((x) => !picked(x[1]))) { hit('answer-exposure', f, t.index, '정답 데이터를 컴포넌트 prop으로 전달'); continue }
      for (const m of allMatches(/=\s*\{|\{\s*\.\.\./g, code.slice(t.index, t.end))) {
        const open = t.index + m.index + m[0].indexOf('{'), close = closeOf(code, open)
        if (close > 0 && leaks(f, open + 1, close, tainted, ctx.schema).some((x) => !x.revealed)) { hit('answer-exposure', f, t.index, '정답 데이터를 컴포넌트 prop으로 전달'); break }
        if (close < 0 || !sends) continue
        const whole = questionLeaks(f, open + 1, close, questionVars(f, ctx), ctx.schema).find((x) => x.paths)
        if (whole) { hit('answer-exposure', f, t.index, `정답이 든 ${whole.what} 의 문항을 컴포넌트 prop으로 전달`); break }
      }
    }
  }
}

function checkSecrets(f, hit) {
  const placeholder = /example|placeholder|dummy|sample|your[-_]|xxx|changeme|<|\.\.\./i
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const named = /(?<![\w$])([\w$]*(?:api_?key|password|passwd|secret|token|private_?key))['"]?\s*(?::\s*string\s*)?(?::|[!=]==?|=)\s*(['"`])([\x21-\x7e]{8,}?)\2/gi
  // 화면 상태·오류 코드에 붙는 이름: showPassword · newPassword · WRONG_PASSWORD
  const uiName = /^(?:show|hide|new|old|confirm|reset|forgot|wrong|invalid|change|toggle|current|repeat|verify|is|has|no|missing|weak|update|enter)_?(?:password|passwd|secret|token)$/i
  for (const m of allMatches(named, f.text)) {
    const name = m[1], v = m[3], strong = /pass|secret/i.test(name), letters = !/\d/.test(v)
    if (v.includes('${') || placeholder.test(v) || uiName.test(name)) continue
    if (/^(current-|new-)?password$|^\/|^https?:|^[a-z]+(?:[./:][a-z]+)+$/i.test(v)) continue // 경로·i18n 키
    if (/^\^|\(\?|\.\*|\{\d+,\d*\}|\\[dws]/.test(v)) continue // 정규식 패턴
    if (letters && (norm(name).includes(norm(v)) || norm(v).includes(norm(name)))) continue // 이름과 같은 말: 라벨·상수 이름
    if (letters && /^[A-Za-z][A-Za-z'’-]*[.!?]$/.test(v)) continue // 안내 문구
    if (!strong && /^-{0,2}[A-Za-z]+(?:[._/:-](?:[A-Za-z]+|v?\d{1,4}))+$/.test(v)) continue // edu_app_session_v2 · text-gray-500 · colors.primary.500
    if (letters && /^[a-z]+(?:[A-Z][a-z]+)+$|^[A-Za-z]+(?:-[A-Za-z]+){2,}$/.test(v) && !/secret|key/i.test(v)) continue // toggleVisibility · w-full-rounded
    if (!strong && letters && v.length < 16) continue
    hit('hardcoded-secret', f, m.index)
  }
  for (const m of allMatches(/(?<![\w-])(sk-[\w-]{16,}|sk_live_\w{10,}|AKIA[0-9A-Z]{16}|gh[pousr]_\w{30,}|github_pat_\w{20,}|AIza[\w-]{30,}|xox[abp]-[\w-]{10,}|sb_secret_\w{10,}|hf_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY)/g, f.text)) {
    if (m[1].startsWith('sk-') && !/\d/.test(m[1])) continue // sk-cube-grid 같은 CSS 클래스
    if (!placeholder.test(m[1])) hit('hardcoded-secret', f, m.index)
  }
  for (const m of allMatches(/\bBearer\s+([A-Za-z0-9._~+/-]{20,})/g, f.text)) {
    if (/\d/.test(m[1]) && /[A-Za-z]/.test(m[1]) && !placeholder.test(m[1])) hit('hardcoded-secret', f, m.index, 'Authorization 헤더에 박힌 토큰')
  }
  for (const m of allMatches(/eyJ[\w-]{10,}\.(eyJ[\w-]{10,})\.[\w-]{10,}/g, f.text)) {
    let role = ''
    try { role = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')).role ?? '' } catch { /* JWT 가 아님 */ }
    if (role !== 'anon') hit('hardcoded-secret', f, m.index, role === 'service_role' ? 'Supabase service_role 키' : 'JWT')
  }
  for (const m of allMatches(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqps?):\/\/[^\s:@/'"`]+:([^\s@/'"`]{4,})@([^\s/'"`:?]+)/g, f.text)) {
    if (m[1].includes('${') || placeholder.test(m[1]) || /^(password|postgres|root|pass|secret|admin|user)$/i.test(m[1]) || /^(localhost|127\.0\.0\.1)$/.test(m[2])) continue
    hit('hardcoded-secret', f, m.index, 'DB 접속 주소에 비밀번호')
  }
  for (const m of allMatches(/process\.env\.(\w*(?:KEY|SECRET|TOKEN|PASSWORD)\w*)\s*(?:\|\||\?\?)\s*(['"`])([\x21-\x7e]{8,}?)\2/g, f.text)) {
    if (!placeholder.test(m[3]) && (/\d/.test(m[3]) || /SECRET|PASSWORD/.test(m[1]))) hit('hardcoded-secret', f, m.index, '환경 변수가 없을 때 쓰는 기본값')
  }
  for (const m of allMatches(/NEXT_PUBLIC_\w*(SECRET|SERVICE_ROLE|PRIVATE)\w*/g, f.text)) hit('hardcoded-secret', f, m.index, `${m[0]} 는 브라우저에 공개됩니다`)
}

function checkMessages(f, hit) {
  // "틀린 답도 괜찮아요" · "정답이 아니어도" 처럼 격려하는 문장, "AI가 틀렸다." 같은 서술문은 제외
  const bad = /틀렸(?:습니다|어요|네요|음|어(?!도|요))|틀린 (?:답(?!도|이라도|이어도|을 골라도)|것 같)|오답(?:입니다|이에요|이네요|이야|[!.])|정답이 아(?:닙니다|니에요|니야|니네요|니다|님)|땡[!~]|\bWrong answer\b|\bIncorrect answer\b|\bIncorrect[.!]|\bYou failed\b|\bThat['’]s wrong\b|Sorry,?\s+(that['’]s|your answer|you['’]?\s*a?re)[^"'<\n]*(wrong|incorrect)/gi
  for (const m of allMatches(bad, f.text)) hit('negative-feedback', f, m.index, `"${m[0]}"`)
  // "저장에 실패했습니다" 같은 시스템 오류는 제외하고 학습 결과에 쓰인 경우만
  const system = /네트워크|서버|연결|저장|로딩|불러오|전송|업로드|다운로드|로그인|인증|결제|요청|다시 시도|잠시 후|오류/
  for (const m of allMatches(/실패(했습니다|했어요)/g, f.text)) {
    const line = lineOf(f, m.index)
    const before = f.text.slice(f.starts[line - 1], m.index), after = f.text.slice(m.index, f.starts[line] ?? f.text.length)
    if (system.test(after.split(/["'`<]/)[0])) continue
    if (/["'`>]\s*$/.test(before) || /(퀴즈|문제|시험|평가|도전|학습|풀이)(에|를|을|는|은)?\s*$/.test(before)) hit('negative-feedback', f, m.index, `"${m[0]}"`)
  }
  for (const m of allMatches(/개[^"'`<>\n]{0,10}남(았|은)/g, f.text)) hit('deficit-progress', f, m.index)
}

function checkA11y(f, ctx, hit) {
  if (!f.jsx) return
  const imgs = tags(f, /from\s+['"]next\/image['"]/.test(f.text) ? 'img|Image' : 'img')
  for (const t of imgs) if (!/\salt(\s*=|[\s/>])/.test(t.src) && !/\{\s*\.\.\./.test(t.src)) hit('img-alt', f, t.index)

  // 이 파일이나, 이 파일을 가져다 쓰는 부모 컴포넌트가 묶어 주면 통과
  const here = (re) => re.test(f.text) || (ctx.importers.get(f) ?? []).some((g) => re.test(g.text))
  const radios = tags(f, 'input').filter((t) => /type\s*=\s*\{?\s*['"]radio['"]/.test(t.src))
  const choiceMap = /\b(quiz|question)/i.test(f.text) ? /(?:\bchoices|\b(?:question|quiz|q|item|current\w*)\??\.options)\??\.map\s*\([\s\S]{0,600}?\bon(?:Click|Change)\b/.exec(f.code) : null
  const mapped = /\.map\s*\(/.test(f.code)
  if ((radios.length > 1 || (radios.length && mapped) || choiceMap) && !here(/<fieldset[\s>]|role\s*=\s*\{?['"](radiogroup|group)['"]|<(?:RadioGroup|ToggleGroup|Fieldset)[\w.]*[\s>]/)) {
    hit('quiz-fieldset', f, radios[0]?.index ?? choiceMap.index)
  }
  if (!AUTHOR_PATH.test(f.rel) && !here(/aria-live|role\s*=\s*\{?['"](status|alert)['"]|<output[\s>]|<(?:LiveRegion|Announc\w*|Alert|Toast)[\w.]*[\s/>]/)) {
    const m = allMatches(/>\s*(\{)[^{}<]*?(?<![\w$.])[\w$]*[fF]eedback\b/g, f.code).find((x) => f.code[x.index - 1] !== '=')
    if (m) hit('feedback-live', f, m.index + m[0].indexOf('{'))
  }
  if (!/role\s*=\s*\{?['"]progressbar['"]|<progress[\s>]|<Progress(?:\.Root|Primitive[\w.]*)?[\s/>]/.test(f.text)) {
    const m = /\b(?:function|const)\s+\w*ProgressBar\b/.exec(f.code)
    if (m) hit('progressbar', f, m.index)
  }
}

function checkCode(f, ctx, hit) {
  const { code } = f
  if (!/(^|\/)scripts\//.test(f.rel)) for (const m of allMatches(/\bconsole\.log\s*\(/g, code)) hit('console-log', f, m.index)
  if (/\.[mc]?tsx?$/.test(f.rel)) for (const m of allMatches(/(:|\bas|<|,|\|)\s*any\b(?!\s*[:(=])/g, code)) hit('ts-any', f, m.index)
  const lines = f.starts.length - (f.src.endsWith('\n') ? 1 : 0)
  if (lines > 800) hit('long-file', f, 0, `${lines}줄`)

  // useState 값이나 인자(파일 안에 선언이 없는 이름)를 직접 바꾸는 경우만. 함수 안에서 만든 배열, reduce 누적값은 제외
  const states = new Set(allMatches(/\[\s*([\w$]+)\s*,[^\]]*\]\s*=\s*(?:React\.)?useState\b/g, code).map((m) => m[1]))
  for (const m of allMatches(/(?<![\w$.\])])([\w$]+(?:\??\.[\w$]+)*)\.(push|splice|pop|shift|unshift|sort|reverse)\s*\(/g, code)) {
    const root = m[1].split(/\??\./)[0]
    if (root === 'this' || /^(acc|accumulator|memo|draft)$/.test(root) || /\.current\b|router|history|navigat|stream|queue|stack|controller/i.test(m[1])) continue
    if (!states.has(root) && new RegExp(`\\b(?:const|let|var|import)\\s+(?:[{[][^=;]*?)?\\b${esc(root)}\\b`).test(code)) continue
    hit('mutation', f, m.index, `${m[1]}.${m[2]}()`)
  }

  const isServerAction = directive(f, 'use server')
  const isRoute = /(^|\/)api\/|(^|\/)route\.[tj]s$/.test(f.rel)
  for (const fn of functions(f)) {
    const body = code.slice(fn.open, fn.end)
    const len = lineOf(f, fn.end) - lineOf(f, fn.open) + 1
    const isComponent = f.jsx && (!fn.name || /^[A-Z]/.test(fn.name))
    if (len > (isComponent ? 120 : 50)) hit('long-function', f, fn.index, `${fn.name || '익명 함수'} ${len}줄`)
    const exported = /export\s+(default\s+)?(const\s+[\w$]+\s*[^=]*=\s*)?$/.test(code.slice(Math.max(0, fn.index - 80), fn.index))
    const boundary = (isRoute && exported) || (isServerAction && exported) || (ctx.client.has(f) && f.jsx && /^(handle|on|submit)/.test(fn.name))
    if (fn.isAsync && boundary && /\bawait\b/.test(body) && !/\btry\s*\{|\.catch\s*\(/.test(body)) hit('async-boundary', f, fn.index, fn.name)
  }

  const stack = []
  let reported = false
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '{') {
      const before = code.slice(Math.max(0, i - 200), i)
      stack.push(/\b(else|try|finally|do)\s*$/.test(before) || /\b(if|for|while|switch|catch)\s*(await\s*)?\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)\s*$/.test(before))
      if (!reported && stack.filter(Boolean).length > 4) { hit('deep-nesting', f, i); reported = true }
    } else if (code[i] === '}') { if (stack.pop()) reported = stack.filter(Boolean).length >= 4 && reported }
  }

  if (!ctx.client.has(f)) {
    const m = /\b(?:updateGrade|updateScore|gradeUpdate|changeGrade)\w*\s*(?:=|\()|\b(?:grade|score)s?\.(?:update|upsert)(?:Many)?\s*\(/i.exec(code)
    if (m && !/audit|grade_?(?:history|change|log)/i.test(f.text)) hit('grade-audit', f, m.index)
  }
}

function checkQuizType(files, hit) {
  if (files.some((f) => /\b(FORMATIVE|SUMMATIVE)\b/i.test(f.text))) return
  for (const f of files) {
    const m = /\b(?:interface|class|model)\s+Quiz\b|\btype\s+Quiz\s*=/.exec(f.code)
    if (m) return hit('quiz-type', f, m.index)
  }
}

function checkCritique(f, hit) {
  for (const m of allMatches(/@ts-(ignore|nocheck)/g, f.src)) hit('ts-ignore', f, m.index)
  for (const m of allMatches(/\bconsole\.(error|warn)\s*\(/g, f.code)) hit('console-error', f, m.index)
  for (const m of allMatches(/\b(TODO|FIXME|HACK):/g, f.src)) hit('todo', f, m.index)
}

// ── 분석 진입점 (훅에서도 그대로 import) ──────────────────────────
export function analyze(root, { paths = [], files: only = null, selfCritique = false } = {}) {
  const all = collect(root, paths).map((rel) => load(root, rel))
  const files = all.filter((f) => !f.config)
  const rules = selfCritique ? { ...RULES, ...CRITIQUE_RULES } : RULES
  const findings = [], ignored = [], badIgnores = []
  const ctx = projectModel(root, files, readPkg(root))
  const seen = new Set()
  const hit = (rule, f, index, detail = '') => {
    const line = lineOf(f, index), key = `${rule}|${f.rel}|${line}`
    if (seen.has(key)) return
    seen.add(key)
    const item = { rule, sev: rules[rule].sev, file: f.rel, line, detail }
    for (const l of [line, line - 1]) {
      const text = l > 0 ? f.src.slice(f.starts[l - 1], f.starts[l] ?? f.src.length) : ''
      const m = text.match(/harness-ignore\s+([\w-]+)\s*(?::\s*(.*?))?\s*(?:\*\/.*)?$/)
      if (!m || m[1] !== rule) continue
      if (m[2]?.trim()) { ignored.push({ ...item, reason: m[2].trim() }); return }
      badIgnores.push(item)
    }
    findings.push(item)
  }
  // 일부 경로만 검사해도 스키마는 프로젝트 것을 씀
  if (paths.length) ctx.schema = prismaSchema(collect(root, []).filter((rel) => rel.endsWith('.prisma')).map((rel) => load(root, rel)))
  // 서버가 제출 뒤에 공개하는 이름을 먼저 모음. 일부 경로만 검사할 때도 프로젝트 전체에서 찾음
  Object.assign(ctx, { revealed: new Set(), reveals: [] })
  if (files.some((f) => ctx.client.has(f))) {
    const every = paths.length ? collect(root, []).map((rel) => load(root, rel)).filter((f) => !f.config) : files
    const whole = paths.length ? Object.assign(projectModel(root, every, readPkg(root)), { revealed: ctx.revealed, reveals: [] }) : ctx
    for (const f of every) if (!whole.client.has(f)) checkAnswerExposure(f, whole, () => {})
    ctx.reveals = []
  }
  for (const f of all) {
    if (f.rel.endsWith('.prisma')) continue
    checkSecrets(f, hit)
    if (f.config) continue
    checkAnswerExposure(f, ctx, hit)
    checkMessages(f, hit)
    checkA11y(f, ctx, hit)
    checkCode(f, ctx, hit)
    if (selfCritique) checkCritique(f, hit)
  }
  checkQuizType(files, hit)
  const keep = only && new Set(only.map((p) => toPosix(path.relative(root, path.resolve(root, p)))))
  const pick = (list) => (keep ? list.filter((x) => keep.has(x.file)) : list)
  const order = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 }
  return {
    rules,
    fileCount: files.filter((f) => !f.rel.endsWith('.prisma')).length,
    findings: pick(findings).sort((a, b) => order[a.sev] - order[b.sev] || a.file.localeCompare(b.file) || a.line - b.line),
    ignored: pick(ignored), badIgnores: pick(badIgnores), checks: [],
    reveals: pick([...new Map(ctx.reveals.map((x) => [`${x.file}:${x.line}`, x])).values()]).filter((x) => !findings.some((y) => y.rule === 'answer-exposure' && y.file === x.file && y.line === x.line)),
  }
}

export function score(result) {
  const failed = new Set(result.findings.map((x) => x.rule))
  const tally = (sev) => {
    const ids = Object.keys(result.rules).filter((id) => result.rules[id].sev === sev)
    return { total: ids.length, pass: ids.filter((id) => !failed.has(id)).length }
  }
  const c = tally('CRITICAL'), h = tally('HIGH'), m = tally('MEDIUM')
  for (const k of result.checks) if (!k.skipped) { h.total++; if (k.ok) h.pass++ }
  const cFail = c.total - c.pass
  const value = (cFail ? 0 : 20) + Math.floor((h.pass * 50) / h.total) + Math.floor((m.pass * 30) / m.total)
  // 검사한 파일이 0개면 합격이 아니라 '평가 대상 없음'
  const verdict = result.fileCount === 0 ? 'SETUP_REQUIRED'
    : cFail || h.pass < h.total ? 'REJECTED'
      : m.pass * 100 < m.total * 80 ? 'CONDITIONAL' : 'APPROVED'
  if (verdict === 'SETUP_REQUIRED') return { verdict, value: 0, line: 'CRITICAL_FAIL=0 HIGH=0/0 MEDIUM=0/0 SCORE=0 VERDICT=SETUP_REQUIRED' }
  return { verdict, value, line: `CRITICAL_FAIL=${cFail} HIGH=${h.pass}/${h.total} MEDIUM=${m.pass}/${m.total} SCORE=${value} VERDICT=${verdict}` }
}

export function formatFindings(result, { limit = 5 } = {}) {
  const icon = { CRITICAL: '🔴', HIGH: '🟡', MEDIUM: '🟢' }, out = []
  for (const id of Object.keys(result.rules)) {
    const list = result.findings.filter((x) => x.rule === id)
    if (!list.length) continue
    const r = result.rules[id]
    out.push(`${icon[r.sev]} ${r.sev} [${id}] ${r.name} (${list.length}건)`)
    for (const x of list.slice(0, limit)) out.push(`   ${x.file}:${x.line}${x.detail ? `  ${x.detail}` : ''}`)
    if (list.length > limit) out.push(`   … 외 ${list.length - limit}건`)
    out.push(`   → ${r.fix}`)
  }
  return out.join('\n')
}

// ── --full: lint · tsc · test 를 동시에 실행 ──────────────────────
function run(root, label, cmd) {
  return new Promise((done) => {
    const child = spawn(cmd, { cwd: root, shell: true, env: { ...process.env, CI: '1', FORCE_COLOR: '0' }, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    const add = (d) => { out = (out + d).slice(-20000) }
    child.stdout.on('data', add); child.stderr.on('data', add)
    child.on('error', (e) => done({ label, ok: false, output: String(e) }))
    child.on('close', (code) => done({ label, ok: code === 0, output: out.trim().split('\n').slice(-25).join('\n') }))
  })
}

function hasTests(root, dir = '') {
  for (const e of readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue
    if (e.isDirectory() ? hasTests(root, path.join(dir, e.name)) : /\.(test|spec)\.[mc]?[jt]sx?$/.test(e.name)) return true
  }
  return false
}

// Next.js 15.5+ 는 LayoutProps·PageProps 같은 전역 타입을 따로 생성합니다. 없으면 갓 만든 앱도 tsc 가 실패합니다
async function typecheck(root) {
  let next = ''
  try { next = JSON.parse(readFileSync(path.join(root, 'node_modules/next/package.json'), 'utf8')).version } catch { /* Next.js 아님 */ }
  const [major, minor] = next.split('.').map(Number)
  if (major > 15 || (major === 15 && minor >= 5)) await run(root, 'typegen', 'npx --no-install next typegen')
  return run(root, 'tsc', 'npx --no-install tsc --noEmit')
}

export async function fullChecks(root) {
  const scripts = readPkg(root)?.scripts ?? {}
  const skip = (label, why) => ({ label, ok: true, skipped: why })
  return Promise.all([
    scripts.lint ? run(root, 'lint', 'npm run lint --silent') : skip('lint', 'package.json에 lint 스크립트 없음'),
    !existsSync(path.join(root, 'tsconfig.json')) ? skip('tsc', 'tsconfig.json 없음')
      : existsSync(path.join(root, 'node_modules/typescript')) ? typecheck(root)
        : { label: 'tsc', ok: false, output: 'typescript가 설치돼 있지 않습니다 — npm install 후 다시 실행하세요.' },
    !scripts.test || /no test specified/.test(scripts.test) ? skip('test', 'package.json에 test 스크립트 없음')
      : !hasTests(root) ? skip('test', '테스트 파일 없음') : run(root, 'test', 'npm test --silent'),
  ])
}

// ── CLI ───────────────────────────────────────────────────────────
const ERROR_LINE = 'CRITICAL_FAIL=0 HIGH=0/0 MEDIUM=0/0 SCORE=0 VERDICT=ERROR'

async function main(argv) {
  const flags = new Set(), paths = []
  let files = null
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--files' || a.startsWith('--files=')) files = (a.includes('=') ? a.slice(8) : argv[++i] ?? '').split(',').filter(Boolean)
    else if (a.startsWith('--')) flags.add(a)
    else paths.push(a)
  }
  if (flags.has('--check-only')) return console.log('VERDICT=OK')
  const root = process.cwd()
  const missing = [...paths, ...(files ?? [])].filter((p) => !existsSync(path.resolve(root, p)))
  if (missing.length) {
    console.log(`없는 경로입니다: ${missing.join(', ')}`)
    console.log(ERROR_LINE)
    process.exitCode = 2
    return
  }
  const result = analyze(root, { paths, files, selfCritique: flags.has('--self-critique') })
  if (flags.has('--full') && result.fileCount) result.checks = await fullChecks(root)
  const s = score(result)
  if (flags.has('--json')) {
    const { findings, ignored, badIgnores, reveals, checks, fileCount } = result
    console.log(JSON.stringify({ verdict: s.verdict, score: s.value, fileCount, findings, ignored, badIgnores, reveals, checks }, null, 2))
  } else {
    if (!flags.has('--quiet')) {
      if (s.verdict === 'SETUP_REQUIRED') console.log('검사할 코드 파일이 없습니다. 앱이 아직 없다면 /quickstart 로 시작하세요.')
      else console.log(`검사한 파일 ${result.fileCount}개`)
      const body = formatFindings(result)
      if (body) console.log(body)
      for (const k of result.checks) {
        if (k.skipped) console.log(`⏭️  ${k.label} 건너뜀 — ${k.skipped}`)
        else console.log(k.ok ? `✅ ${k.label}` : `🟡 HIGH [${k.label}] 실패\n${k.output.replace(/^/gm, '   ')}`)
      }
      for (const x of result.ignored) console.log(`ℹ️  예외 [${x.rule}] ${x.file}:${x.line} — ${x.reason}`)
      for (const x of result.reveals) console.log(`ℹ️  형성평가 제출 뒤 정답 공개 ${x.file}:${x.line} — 낸 문항의 정답만 나가는지 확인하세요`)
      for (const x of result.badIgnores) console.log(`⚠️  이유 없는 harness-ignore 는 적용되지 않습니다: ${x.file}:${x.line}`)
    }
    console.log(s.line)
  }
  if (flags.has('--strict') && s.verdict === 'REJECTED') process.exitCode = 1
}

// 심볼릭 링크·정션을 거쳐 실행해도 같은 파일로 알아보도록 실제 경로로 비교
const real = (p) => { try { return realpathSync(p) } catch { return path.resolve(p) } }
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  try {
    await main(process.argv.slice(2))
  } catch (e) {
    console.log(`검사 도중 오류가 났습니다: ${e?.stack ?? e}`)
    console.log(ERROR_LINE)
    process.exitCode = 2
  }
}
