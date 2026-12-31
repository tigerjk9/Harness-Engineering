// 학생마다 문제 순서를 다르게 정합니다. 같은 학생 번호에는 늘 같은 순서가 나옵니다.

/** 글자를 0 이상 2^32 미만의 수로 바꿉니다. 같은 글자는 늘 같은 수가 됩니다. 순서를 정하는 데만 쓰고, 비밀을 지키는 데는 쓰지 않습니다. */
function placeOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  // "q1"과 "q2"처럼 끝 글자만 다른 이름도 멀리 떨어지게 한 번 더 섞습니다.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** 문제마다 따로 자리를 정하므로, 문제를 더하거나 빼도 나머지 문제끼리의 앞뒤는 그대로입니다. */
export function orderFor<T extends { id: string }>(questions: T[], student: string): T[] {
  return questions
    .map((question) => ({ question, place: placeOf(`${student}:${question.id}`) }))
    .sort((a, b) => a.place - b.place)
    .map((item) => item.question);
}
