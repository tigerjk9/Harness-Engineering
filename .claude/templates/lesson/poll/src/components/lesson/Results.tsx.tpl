import { Sprout } from "@/components/lesson/Sprout";
import type { OptionSummary, Summary } from "@/lesson/summary";

function OptionRow({ option, total }: { option: OptionSummary; total: number }) {
  const percent = total === 0 ? 0 : Math.round((option.count / total) * 100);
  return (
    <li className="bar">
      <p className="bar__label">{option.text}</p>
      <div className="bar__track" role="img" aria-label={`${total}명 가운데 ${option.count}명`}>
        <div className="bar__fill" style={{ width: `${percent}%` }} />
      </div>
      <p className="bar__value">{option.count}명 · {percent}%</p>
      <ul className="notes">
        {option.reasons.map((item) => (
          <li key={item.sid} className="note">
            <p className="note__line">{item.reason}</p>
            <p className="note__by">{item.nickname}</p>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function Results({ summary }: { summary: Summary }) {
  if (summary.count === 0) {
    return (
      <section className="card empty">
        <Sprout stage={0} size={120} />
        <h2 className="card__title">아직 응답이 없어요</h2>
        <p>학생이 생각을 보내면 여기에 바로 나타나요.</p>
      </section>
    );
  }
  return (
    <>
      <section className="stats" aria-label="한눈에 보기">
        <p className="stat"><strong>{summary.count}</strong>명이 생각을 보냈어요</p>
      </section>
      <section className="card">
        <h2 className="card__title">{summary.question}</h2>
        <ul className="bars">
          {summary.options.map((option) => <OptionRow key={option.id} option={option} total={summary.count} />)}
        </ul>
      </section>
    </>
  );
}
