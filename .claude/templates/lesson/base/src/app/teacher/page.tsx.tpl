import type { Metadata } from "next";
import { Sprout } from "@/components/lesson/Sprout";
import { TeacherRoom } from "@/components/lesson/TeacherRoom";

export const metadata: Metadata = { title: "선생님 화면" };

export default function TeacherPage() {
  return (
    <>
      <header className="hero hero--teacher">
        <div className="hero__text">
          <p className="hero__eyebrow">선생님 화면</p>
          <h1 className="hero__title">우리 반 응답</h1>
        </div>
        <Sprout stage={3} size={112} />
      </header>
      <main className="stage stage--wide">
        <TeacherRoom />
      </main>
    </>
  );
}
