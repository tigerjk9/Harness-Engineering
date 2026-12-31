import { OpinionForm } from "@/components/lesson/OpinionForm";
import { Sprout } from "@/components/lesson/Sprout";
import { lesson, poll, REASON_MAX } from "@/lesson/content";

export default function Home() {
  return (
    <>
      <header className="hero">
        <div className="hero__text">
          <p className="hero__eyebrow">{lesson.grade} · {lesson.subject}</p>
          <h1 className="hero__title">{lesson.title}</h1>
          <p className="hero__sub">{lesson.intro}</p>
        </div>
        <Sprout stage={2} size={132} />
      </header>
      <main className="stage">
        <OpinionForm poll={poll} reasonMax={REASON_MAX} />
      </main>
    </>
  );
}
