import { QuizPlayer } from "@/components/lesson/QuizPlayer";
import { Sprout } from "@/components/lesson/Sprout";
import { lesson } from "@/lesson/content";
import { getPublicQuestions, getQuiz } from "@/lesson/quiz";

export default function Home() {
  const quiz = getQuiz();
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
        <QuizPlayer questions={getPublicQuestions(quiz)} shuffle={quiz.shuffleQuestions !== false} />
      </main>
    </>
  );
}
