import { findQuestion, getQuiz, questionVersion } from "@/lesson/quiz";
import { explainStorageError, saveAnswer, type Entry } from "@/lesson/store";
import { cleanNickname, cleanText, readSent, refuseUnreadable } from "@/lesson/text";

// 학생이 고른 답을 서버에서 채점합니다. 정답 번호는 내보내지 않습니다.
export async function POST(request: Request) {
  try {
    const body = await readSent(request);
    if (!body) return refuseUnreadable();
    const quiz = getQuiz();
    const question = findQuestion(quiz, body.questionId);
    if (!question) return Response.json({ message: "문제를 찾지 못했어요. 화면을 새로 열어 주세요." }, { status: 404 });
    if (!question.choices.some((choice) => choice.id === body.choiceId)) {
      return Response.json({ message: "보기를 하나 골라 주세요." }, { status: 400 });
    }

    const isCorrect = question.correctChoiceId === body.choiceId;
    const version = questionVersion(question);
    const record = { kind: "quiz", nickname: cleanNickname(body.nickname), questionId: question.id, version, correct: isCorrect, at: Date.now() };
    // 결과에 쓰는 것만 남깁니다: 처음 낸 답(한 번에 맞혔는지)과, 다시 풀어 맞힌 답(끝내 풀었는지). 몇 번을 다시 풀어도 늘지 않습니다.
    const entries: Entry[] = [{ slot: [question.id, version, "first"], keep: "first", record }];
    if (isCorrect) entries.push({ slot: [question.id, version, "solved"], keep: "last", onlyIfTaken: true, record });
    await saveAnswer(request, cleanText(body.sid, 40), entries);

    if (quiz.type !== "FORMATIVE") return Response.json({ received: true });
    return Response.json({ isCorrect, message: isCorrect ? question.explanation : question.hint });
  } catch (error) {
    return explainStorageError(error) ?? Response.json({ message: "답을 보내지 못했어요. 다시 눌러 주세요." }, { status: 500 });
  }
}
