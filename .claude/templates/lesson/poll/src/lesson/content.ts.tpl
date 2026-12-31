// 수업 내용은 이 파일에만 있습니다. 질문과 보기를 바꾸려면 여기만 고치면 됩니다.
// (Claude에게 "보기를 네 개로 늘려 줘"처럼 말해도 됩니다.)
export const lesson = {
  title: "우리 반 생각 모으기",
  subject: "학급 회의",
  grade: "초등 4학년",
  intro: "정해진 답은 없어요. 내 생각을 고르고, 까닭도 들려주세요.",
};

export const poll = {
  question: "쉬는 시간에 교실에서 보드게임을 해도 될까요?",
  options: [
    { id: "yes", text: "해도 좋아요" },
    { id: "rule", text: "규칙을 정하면 좋아요" },
    { id: "no", text: "하지 않는 게 좋아요" },
  ],
  reasonPrompt: "그렇게 생각한 까닭을 써 주세요. 쓰지 않아도 괜찮아요.",
};

export const REASON_MAX = 120;
