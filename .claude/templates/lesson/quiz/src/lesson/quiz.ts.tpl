// 퀴즈의 모양과, 문제를 찾아 주는 함수입니다. 정답은 서버 안에서만 씁니다.
import { createHash } from "node:crypto";
import { quiz } from "@/lesson/content";

export type Choice = { id: string; text: string };
export type Question = {
  id: string;
  prompt: string;
  choices: Choice[];
  correctChoiceId: string;
  hint: string;
  explanation: string;
};
/** shuffleQuestions: false 라고 적었을 때만 적힌 순서대로 냅니다. 적지 않으면 학생마다 섞습니다. */
export type Quiz = { type: "FORMATIVE" | "SUMMATIVE"; shuffleQuestions?: boolean; questions: Question[] };
/** 학생 화면으로 보내는 문제. 정답, 힌트, 설명이 없습니다. 실수로 문제를 통째로 넘기면 타입 검사에서 걸립니다. */
export type PublicQuestion = { id: string; prompt: string; choices: Choice[]; correctChoiceId?: never; hint?: never; explanation?: never };

function mistakes(target: Quiz): string[] {
  const ids = target.questions.map((question) => question.id);
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
  const noAnswer = target.questions.filter((question) => !question.choices.some((choice) => choice.id === question.correctChoiceId));
  return [
    ...repeated.map((id) => `문제 id "${id}" 가 두 번 나옵니다.`),
    ...noAnswer.map((question) => `문제 "${question.id}" 의 correctChoiceId 가 보기에 없습니다.`),
  ];
}

const found = mistakes(quiz);
if (found.length > 0) throw new Error(`src/lesson/content.ts 를 확인해 주세요. ${found.join(" ")}`);

export function getQuiz(): Quiz {
  return quiz;
}

export function findQuestion(target: Quiz, id: unknown): Question | undefined {
  return target.questions.find((question) => question.id === id);
}

/** 문제의 글·보기·정답이 바뀌면 달라지는 표시. 고치기 전에 받은 응답을 새 문제의 결과에 섞지 않으려고 씁니다. */
export function questionVersion(question: Question): string {
  const body = JSON.stringify([question.prompt, question.choices.map((choice) => [choice.id, choice.text]), question.correctChoiceId]);
  return createHash("sha256").update(body).digest("hex").slice(0, 12);
}

export function getPublicQuestions(target: Quiz): PublicQuestion[] {
  return target.questions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    choices: question.choices.map((choice) => ({ id: choice.id, text: choice.text })),
  }));
}
