import { Sprout } from "@/components/lesson/Sprout";
import { TicketForm } from "@/components/lesson/TicketForm";
import { lesson, ticket } from "@/lesson/content";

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
        <TicketForm prompts={ticket} />
      </main>
    </>
  );
}
