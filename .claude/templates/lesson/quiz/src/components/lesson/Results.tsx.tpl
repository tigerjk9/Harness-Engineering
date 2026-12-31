import { Sprout } from "@/components/lesson/Sprout";
import type { QuestionSummary, Summary } from "@/lesson/summary";

function QuestionRow({ question, index }: { question: QuestionSummary; index: number }) {
  const percent = question.tried === 0 ? 0 : Math.round((question.firstTry / question.tried) * 100);
  return (
    <li className="bar">
      <p className="bar__label"><span className="bar__number">{index + 1}</span>{question.prompt}</p>
      <div className="bar__track" role="img" aria-label={`푼 학생 ${question.tried}명 가운데 ${question.firstTry}명이 한 번에 맞혔어요`}>
        <div className="bar__fill" style={{ width: `${percent}%` }} />
      </div>
      <p className="bar__value">{question.tried === 0 ? "아직 푼 학생이 없어요" : `${question.tried}명 중 ${question.firstTry}명이 한 번에 맞힘`}</p>
    </li>
  );
}

export function Results({ summary }: { summary: Summary }) {
  const finished = summary.students.filter((student) => student.done).length;
  if (summary.students.length === 0) {
    return (
      <section className="card empty">
        <Sprout stage={0} size={120} />
        <h2 className="card__title">아직 응답이 없어요</h2>
        <p>학생이 문제를 풀면 여기에 바로 나타나요.</p>
      </section>
    );
  }
  return (
    <>
      <section className="stats" aria-label="한눈에 보기">
        <p className="stat"><strong>{summary.students.length}</strong>명 참여</p>
        <p className="stat stat--sun"><strong>{finished}</strong>명 끝까지 완료</p>
      </section>
      <section className="card">
        <h2 className="card__title">문제별로 보기</h2>
        <p className="card__help">막대가 짧은 문제는 다시 짚어 주면 좋아요. 학생마다 문제 순서가 다를 수 있으니, 번호 대신 문제 내용으로 말해 주세요.</p>
        <ol className="bars">
          {summary.questions.map((question, index) => <QuestionRow key={question.id} question={question} index={index} />)}
        </ol>
      </section>
      <section className="card">
        <h2 className="card__title">학생별로 보기</h2>
        <ul className="chips">
          {summary.students.map((student) => (
            <li key={student.sid} className={student.done ? "chip chip--done" : "chip"}>
              {student.nickname}<span className="chip__count">{student.solved}/{summary.total}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
