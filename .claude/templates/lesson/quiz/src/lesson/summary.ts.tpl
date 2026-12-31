// 모은 응답을 선생님 화면에 보여 줄 모양으로 정리합니다.
import { getQuiz, questionVersion } from "@/lesson/quiz";

type Attempt = { kind: "quiz"; sid: string; nickname: string; questionId: string; version: string; correct: boolean; at: number };

export type QuestionSummary = { id: string; prompt: string; tried: number; firstTry: number; solved: number };
/** done: 끝까지 했는지. 배우려고 푸는 퀴즈는 모두 맞혔을 때, 받기만 하는 평가는 모두 답했을 때입니다. */
export type StudentSummary = { sid: string; nickname: string; solved: number; done: boolean };
/** older: 문제를 고치거나 지우기 전에 받아서 세지 않은 응답 수 */
export type Summary = { total: number; students: StudentSummary[]; questions: QuestionSummary[]; older: number };

function isAttempt(value: unknown): value is Attempt {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return item.kind === "quiz" && typeof item.sid === "string" && typeof item.nickname === "string"
    && typeof item.questionId === "string" && typeof item.version === "string"
    && typeof item.correct === "boolean" && typeof item.at === "number";
}

function group(attempts: Attempt[], keyOf: (attempt: Attempt) => string): Map<string, Attempt[]> {
  const groups = new Map<string, Attempt[]>();
  for (const attempt of attempts) {
    const list = groups.get(keyOf(attempt));
    if (list) list.push(attempt);
    else groups.set(keyOf(attempt), [attempt]);
  }
  return groups;
}

export function summarize(records: unknown[]): Summary {
  const quiz = getQuiz();
  const versions = new Map(quiz.questions.map((question) => [question.id, questionVersion(question)]));
  const all = records.filter(isAttempt);
  // 지금 문제와 글·보기·정답이 같은 것에 낸 응답만 셉니다.
  const attempts = all.filter((attempt) => versions.get(attempt.questionId) === attempt.version).toSorted((a, b) => a.at - b.at);
  // 학생이 많아도 느려지지 않게, 응답을 학생과 문제로 한 번씩만 나눠 둡니다.
  const byStudent = group(attempts, (attempt) => attempt.sid);
  const byQuestion = group(attempts, (attempt) => attempt.questionId);

  const questions = quiz.questions.map((question) => {
    const perStudent = [...group(byQuestion.get(question.id) ?? [], (attempt) => attempt.sid).values()];
    return {
      id: question.id,
      prompt: question.prompt,
      tried: perStudent.length,
      firstTry: perStudent.filter((list) => list[0].correct).length,
      solved: perStudent.filter((list) => list.some((attempt) => attempt.correct)).length,
    };
  });

  const students = [...byStudent].map(([sid, mine]) => {
    const solved = new Set(mine.filter((attempt) => attempt.correct).map((attempt) => attempt.questionId)).size;
    const answered = new Set(mine.map((attempt) => attempt.questionId)).size;
    const done = (quiz.type === "FORMATIVE" ? solved : answered) === quiz.questions.length;
    return { sid, nickname: mine[mine.length - 1].nickname, solved, done };
  });

  return { total: questions.length, students, questions, older: all.length - attempts.length };
}
