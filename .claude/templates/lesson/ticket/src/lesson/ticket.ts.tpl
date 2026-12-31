// 이해 정도 세 단계입니다. 새싹이 자란 만큼으로 보여 줍니다.
export const LEVELS = [
  { id: "seed", stage: 0, label: "아직 어려워요" },
  { id: "sprout", stage: 1, label: "조금 알 것 같아요" },
  { id: "flower", stage: 3, label: "친구에게 설명할 수 있어요" },
] as const;

export type LevelId = (typeof LEVELS)[number]["id"];
export const LINE_MAX = 120;

export function isLevelId(value: unknown): value is LevelId {
  return LEVELS.some((level) => level.id === value);
}
