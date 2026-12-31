// 수업 내용은 이 파일에만 있습니다. 문제를 바꾸려면 여기만 고치면 됩니다.
// (Claude에게 "3번 문제를 분수 덧셈으로 바꿔 줘"처럼 말해도 됩니다.)
import type { Quiz } from "@/lesson/quiz";

export const lesson = {
  title: "물의 세 가지 모습",
  subject: "과학",
  grade: "초등 4학년",
  intro: "얼음, 물, 수증기는 어떻게 다를까요? 틀려도 괜찮아요. 몇 번이든 다시 풀 수 있어요.",
};

export const quiz: Quiz = {
  // FORMATIVE: 배우려고 푸는 퀴즈. 몇 번이든 다시 풀고, 풀고 나면 설명을 보여 줍니다.
  type: "FORMATIVE",
  // true: 학생마다 문제 순서가 다릅니다. 적힌 순서대로 풀게 하려면 false 로 바꾸세요.
  shuffleQuestions: true,
  questions: [
    {
      id: "q1",
      prompt: "얼음을 따뜻한 곳에 두면 어떻게 될까요?",
      choices: [
        { id: "a", text: "그대로 얼음으로 있다" },
        { id: "b", text: "녹아서 물이 된다" },
        { id: "c", text: "더 단단해진다" },
      ],
      correctChoiceId: "b",
      hint: "여름에 얼음과자를 손에 들고 있으면 어떻게 되는지 떠올려 보세요.",
      explanation: "얼음은 열을 받으면 녹아서 물이 돼요. 고체가 액체로 바뀌는 거예요.",
    },
    {
      id: "q2",
      prompt: "젖은 빨래가 마르면 물은 어디로 갈까요?",
      choices: [
        { id: "a", text: "수증기가 되어 공기 중으로 간다" },
        { id: "b", text: "빨래 속으로 숨는다" },
        { id: "c", text: "없어져 버린다" },
      ],
      correctChoiceId: "a",
      hint: "물은 없어지지 않아요. 눈에 보이지 않는 모습으로 바뀔 뿐이에요.",
      explanation: "물은 수증기가 되어 공기 중으로 흩어져요. 이것을 증발이라고 해요.",
    },
    {
      id: "q3",
      prompt: "차가운 컵 겉에 물방울이 맺히는 까닭은 무엇일까요?",
      choices: [
        { id: "a", text: "컵 안의 물이 새어 나와서" },
        { id: "b", text: "컵이 땀을 흘려서" },
        { id: "c", text: "공기 중의 수증기가 차가워져 물이 되어서" },
      ],
      correctChoiceId: "c",
      hint: "컵 겉은 차가워요. 그 둘레의 공기 속에는 무엇이 들어 있을까요?",
      explanation: "공기 중의 수증기가 차가운 컵을 만나 물방울로 바뀌어요. 이것을 응결이라고 해요.",
    },
  ],
};
