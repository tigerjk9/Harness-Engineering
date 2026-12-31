// 이 앱의 얼굴인 새싹 친구입니다. stage 가 커질수록 자랍니다 (0 씨앗 → 3 꽃).
type SproutProps = { stage?: 0 | 1 | 2 | 3; size?: number; label?: string };

const STEM_TOP = [78, 56, 42, 34] as const;

/** 줄기에서 옆으로 뻗는 잎 한 장. side: -1 왼쪽, 1 오른쪽 */
function leaf(side: -1 | 1, y: number, size: number): string {
  const x = (offset: number) => 60 + side * offset * size;
  const up = (offset: number) => y - offset * size;
  return `M60 ${y} C${x(16)} ${up(4)} ${x(25)} ${up(15)} ${x(23)} ${up(24)} C${x(9)} ${up(22)} 60 ${up(13)} 60 ${y}Z`;
}

function Leaves({ stage }: { stage: number }) {
  const pairs = stage >= 2 ? [[68, 1], [52, 0.78]] : stage === 1 ? [[68, 0.9]] : [];
  return (
    <g fill="#3fbf7f" stroke="#0e4d3a" strokeWidth="2.5" strokeLinejoin="round">
      {pairs.flatMap(([y, size]) => [
        <path key={`left-${y}`} d={leaf(-1, y, size)} />,
        <path key={`right-${y}`} d={leaf(1, y, size)} />,
      ])}
    </g>
  );
}

function Flower() {
  return (
    <g transform="translate(60 26)">
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <ellipse key={turn} cx="0" cy="-11" rx="6.5" ry="9" fill="#ffc93c" stroke="#0e4d3a" strokeWidth="2.5" transform={`rotate(${turn})`} />
      ))}
      <circle r="7" fill="#ff6b4a" stroke="#0e4d3a" strokeWidth="2.5" />
    </g>
  );
}

export function Sprout({ stage = 1, size = 96, label }: SproutProps) {
  return (
    <svg className="sprout" width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={label ?? ""} aria-hidden={label ? undefined : true}>
      {stage >= 1 && <path d={`M60 80 V${STEM_TOP[stage]}`} stroke="#0e4d3a" strokeWidth="5" strokeLinecap="round" />}
      <Leaves stage={stage} />
      {stage === 3 && <Flower />}
      {stage === 0 && <ellipse cx="60" cy="74" rx="8" ry="6" fill="#8a5a2b" stroke="#0e4d3a" strokeWidth="2.5" />}
      <ellipse cx="60" cy="80" rx="27" ry="6" fill="#5b3a1e" stroke="#0e4d3a" strokeWidth="2.5" />
      <path d="M34 82 H86 L80 110 Q79 114 74 114 H46 Q41 114 40 110Z" fill="#ff8a5c" stroke="#0e4d3a" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="30" y="76" width="60" height="10" rx="5" fill="#ff6b4a" stroke="#0e4d3a" strokeWidth="2.5" />
      <circle cx="51" cy="97" r="2.8" fill="#0e4d3a" />
      <circle cx="69" cy="97" r="2.8" fill="#0e4d3a" />
      <path d="M53 103 Q60 109 67 103" fill="none" stroke="#0e4d3a" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
