import { Sprout } from "@/components/lesson/Sprout";
import type { LevelSummary, Summary } from "@/lesson/summary";

function LevelCard({ level }: { level: LevelSummary }) {
  return (
    <section className={`card level level--${level.id}`}>
      <header className="level__head">
        <Sprout stage={level.stage} size={72} />
        <h2 className="card__title">{level.label}</h2>
        <p className="level__count"><strong>{level.lines.length}</strong>명</p>
      </header>
      <ul className="notes">
        {level.lines.map((item) => (
          <li key={item.sid} className="note">
            <p className="note__line">{item.line}</p>
            <p className="note__by">{item.nickname}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Results({ summary }: { summary: Summary }) {
  if (summary.count === 0) {
    return (
      <section className="card empty">
        <Sprout stage={0} size={120} />
        <h2 className="card__title">아직 응답이 없어요</h2>
        <p>학생이 한 줄을 남기면 여기에 바로 나타나요.</p>
      </section>
    );
  }
  return (
    <>
      <section className="stats" aria-label="한눈에 보기">
        <p className="stat"><strong>{summary.count}</strong>명이 남겼어요</p>
        <p className="stat stat--sun"><strong>{summary.levels[0].lines.length}</strong>명은 도움이 필요해요</p>
      </section>
      {summary.levels.map((level) => <LevelCard key={level.id} level={level} />)}
    </>
  );
}
