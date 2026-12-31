/* 수업 앱의 모습. 숲의 초록, 햇살 노랑, 화분의 주황을 씁니다. */
.lesson {
  --forest: #0e4d3a;
  --forest-deep: #093627;
  --leaf: #1f8f5c;
  --mint: #d9f5e3;
  --lime: #c9f27b;
  --cream: #fff8e7;
  --paper: #ffffff;
  --sun: #ffc93c;
  --coral: #ff6b4a;
  --coral-deep: #b93a1d;
  --ink: #17221c;
  --ink-soft: #46584e;
  --line: #d9cfb4;
  margin: 0;
  min-height: 100vh;
  background: var(--cream);
  color: var(--ink);
  font-family: "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif;
  font-size: 18px;
  line-height: 1.6;
  word-break: keep-all;
  overflow-wrap: anywhere;
  -webkit-text-size-adjust: 100%;
}
.lesson *, .lesson *::before, .lesson *::after { box-sizing: border-box; }
.lesson p, .lesson h1, .lesson h2, .lesson ul, .lesson ol { margin: 0; padding: 0; }
.lesson ul, .lesson ol { list-style: none; }
.lesson :focus-visible { outline: 4px solid var(--sun); outline-offset: 3px; }
/* 화면이 바뀔 때 자리만 옮겨 주는 제목과 문제 글에는 테두리를 그리지 않습니다 */
.lesson [tabindex="-1"]:focus { outline: none; }
.lesson .sprout { flex: none; display: block; }

/* 첫 화면의 큰 초록 면 */
.lesson .hero {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 40px max(24px, calc((100vw - 720px) / 2)) 84px;
  background: radial-gradient(circle at 88% 12%, #17694f 0 22%, transparent 23%), radial-gradient(circle at 8% 110%, #17694f 0 26%, transparent 27%), var(--forest);
  color: var(--cream);
  overflow: hidden;
}
.lesson .hero--teacher { padding-bottom: 72px; background: radial-gradient(circle at 92% 0%, #35250f 0 24%, transparent 25%), #24180a; }
.lesson .hero__text { min-width: 0; }
.lesson .hero__eyebrow { display: inline-block; padding: 4px 14px; border-radius: 999px; background: var(--lime); color: var(--forest-deep); font-size: 0.85rem; font-weight: 800; }
.lesson .hero__title { margin-top: 14px; font-size: clamp(2.3rem, 9vw, 4rem); font-weight: 900; line-height: 1.12; letter-spacing: -0.02em; }
.lesson .hero__sub { margin-top: 14px; max-width: 30em; color: #e3f3ea; font-size: 1.05rem; }
.lesson .hero .sprout { filter: drop-shadow(0 6px 0 rgba(0, 0, 0, 0.18)); }

/* 초록 면 위로 올라오는 종이 */
.lesson .stage { position: relative; display: grid; gap: 20px; width: min(100% - 32px, 720px); margin: -52px auto 0; padding-bottom: 64px; }
.lesson .stage--wide { width: min(100% - 32px, 980px); }
.lesson .card { display: grid; gap: 20px; padding: 28px 24px; border-radius: 28px; background: var(--paper); box-shadow: 0 2px 0 var(--line), 0 18px 40px rgba(14, 77, 58, 0.12); }
.lesson .card__title { font-size: 1.35rem; font-weight: 900; line-height: 1.3; }
.lesson .card__help { margin-top: -12px; color: var(--ink-soft); font-size: 0.95rem; }

/* 입력 칸 */
.lesson .field { display: grid; gap: 8px; }
.lesson .field__label { font-size: 1.15rem; font-weight: 800; line-height: 1.4; }
.lesson .field__help { color: var(--ink-soft); font-size: 0.9rem; }
.lesson .field__input { width: 100%; min-height: 60px; padding: 14px 18px; border: 3px solid var(--forest); border-radius: 18px; background: var(--cream); color: var(--ink); font: inherit; font-size: 1.15rem; }
.lesson .field__input::placeholder { color: #7b8a80; }
.lesson .field__input--area { min-height: 120px; resize: vertical; }
.lesson .field__input--code { letter-spacing: 0.3em; text-align: center; text-transform: uppercase; font-weight: 800; font-size: 1.5rem; }

/* 단추: 흙처럼 아래가 두툼합니다 */
.lesson .button { display: inline-flex; align-items: center; justify-content: center; width: 100%; min-height: 64px; padding: 14px 24px; border: 0; border-radius: 999px; background: var(--forest); box-shadow: inset 0 -6px 0 var(--forest-deep); color: var(--cream); font: inherit; font-size: 1.2rem; font-weight: 900; cursor: pointer; transition: transform 0.08s ease; }
.lesson .button:active { transform: translateY(2px); box-shadow: inset 0 -3px 0 var(--forest-deep); }
.lesson .button:disabled { background: #aab5ae; box-shadow: inset 0 -6px 0 #8b978f; color: #f4f6f5; cursor: not-allowed; }
.lesson .button--sun { background: var(--sun); box-shadow: inset 0 -6px 0 #d99f12; color: var(--ink); }
.lesson .button--danger { background: var(--coral-deep); box-shadow: inset 0 -6px 0 #8a2710; }
.lesson .button--quiet { min-height: 52px; background: transparent; box-shadow: inset 0 0 0 3px var(--forest); color: var(--forest); font-size: 1.05rem; }

/* 보기 고르기 */
.lesson .choices, .lesson .levels { display: grid; gap: 12px; min-width: 0; margin: 0; padding: 0; border: 0; }
.lesson .choices__prompt { padding: 0 0 8px; font-size: clamp(1.3rem, 5vw, 1.6rem); font-weight: 900; line-height: 1.4; }
.lesson .choice { position: relative; display: flex; align-items: center; gap: 14px; min-height: 68px; padding: 12px 18px; border: 3px solid var(--line); border-radius: 22px; background: var(--cream); cursor: pointer; }
.lesson .choice input, .lesson .level-pick input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.lesson .choice__mark { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--paper); box-shadow: inset 0 0 0 3px var(--forest); color: var(--forest); font-weight: 900; }
.lesson .choice__text { font-size: 1.15rem; font-weight: 700; line-height: 1.4; }
/* 고른 보기: 숫자 동그라미가 채워집니다(:has 를 모르는 오래된 기기에서도 보입니다) */
.lesson .choice input:checked + .choice__mark { background: var(--forest); color: var(--cream); }
.lesson .choice input:focus-visible + .choice__mark { outline: 4px solid var(--sun); outline-offset: 3px; }
.lesson .choice:has(input:checked) { border-color: var(--forest); background: var(--mint); }
.lesson .choice:has(input:focus-visible), .lesson .level-pick:has(input:focus-visible) { outline: 4px solid var(--sun); outline-offset: 3px; }
.lesson fieldset:disabled .choice { cursor: default; opacity: 0.75; }

/* 새싹으로 고르는 이해 정도 */
.lesson .levels { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.lesson .levels .choices__prompt { grid-column: 1 / -1; }
.lesson .level-pick { position: relative; display: grid; justify-items: center; gap: 6px; padding: 14px 6px 12px; border: 3px solid var(--line); border-radius: 22px; background: var(--cream); text-align: center; cursor: pointer; }
.lesson .level-pick__text { font-size: 0.98rem; font-weight: 800; line-height: 1.3; }
.lesson .level-pick:has(input:checked) { border-color: var(--forest); background: var(--mint); }
/* 색을 구별하기 어려워도, 오래된 기기에서도 고른 것이 보이게 표시를 붙입니다 */
.lesson .level-pick input:checked ~ .level-pick__text::before { content: "✓ "; }
.lesson .level-pick input:focus-visible ~ .level-pick__text { text-decoration: underline; text-decoration-thickness: 3px; }

/* 채점 결과 */
.lesson .feedback { display: grid; gap: 6px; }
/* 비어 있어도 화면에서 지우지 않습니다. 지우면 화면 낭독기가 새로 나온 결과를 읽지 못합니다. 자리만 차지하지 않게 뺍니다. */
.lesson .feedback:empty, .lesson .notice:empty { position: absolute; min-height: 0; }
.lesson .feedback--good, .lesson .feedback--again, .lesson .feedback--noted, .lesson .feedback--trouble { padding: 18px 20px; border-radius: 20px; }
.lesson .feedback--good, .lesson .feedback--noted { background: var(--mint); color: var(--forest-deep); }
.lesson .feedback--again { background: #fff0c2; color: #4a3600; }
.lesson .feedback--trouble { background: #ffe2d9; color: #6b1f0c; }
.lesson .feedback__head { font-size: 1.2rem; font-weight: 900; }

/* 자라는 새싹 진도 */
.lesson .grow { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 14px; row-gap: 6px; padding: 10px 20px 12px; border-radius: 24px; background: var(--paper); box-shadow: 0 2px 0 var(--line), 0 18px 40px rgba(14, 77, 58, 0.12); }
.lesson .grow .sprout { grid-row: span 2; align-self: end; }
.lesson .grow__bar { align-self: end; }
.lesson .grow__text { align-self: start; }
.lesson .card--question { scroll-margin-bottom: 24px; }
.lesson .grow__bar { height: 16px; border-radius: 999px; background: #e7e0c9; overflow: hidden; }
.lesson .grow__fill { height: 100%; border-radius: 999px; background: var(--leaf); transition: width 0.4s ease; }
.lesson .grow__text { color: var(--ink-soft); font-size: 0.95rem; font-weight: 700; }

/* 다 했을 때 */
.lesson .done, .lesson .empty { justify-items: center; text-align: center; }
.lesson .done { background: var(--lime); }
.lesson .done__title { font-size: clamp(1.7rem, 7vw, 2.4rem); font-weight: 900; line-height: 1.25; }

.lesson .notice { min-height: 1.6em; color: var(--coral-deep); font-weight: 700; }
.lesson .quiet { color: var(--ink-soft); font-size: 0.95rem; }
.lesson .warning { padding: 16px 20px; border-radius: 20px; background: #ffe2d9; color: #6b1f0c; font-weight: 700; }
.lesson .say { justify-self: start; padding: 10px 18px; border-radius: 16px 16px 16px 4px; background: var(--forest); color: var(--cream); font-weight: 800; }

/* 선생님 화면 */
.lesson .room { display: grid; gap: 20px; }
.lesson .card--hello { max-width: 520px; width: 100%; margin: 0 auto; }
.lesson .share { grid-template-columns: 1fr auto; align-items: center; background: var(--lime); }
.lesson .share--waiting { grid-template-columns: 1fr; background: #fff0c2; }
.lesson .share--big { grid-template-columns: 1fr; justify-items: center; text-align: center; min-height: 60vh; align-content: center; }
.lesson .share--big .share__text { justify-items: center; }
.lesson .share--big .share__url { font-size: clamp(1.8rem, 6vw, 3.6rem); }
.lesson .share--big .qr { order: -1; width: min(44vh, 80vw); }
.lesson .share .button { justify-self: start; width: auto; }
.lesson .share--big .button { justify-self: center; }
.lesson .share__text { display: grid; gap: 8px; min-width: 0; }
.lesson .share__url { font-size: clamp(1.3rem, 4.5vw, 2.2rem); font-weight: 900; line-height: 1.2; }
.lesson .qr { width: clamp(140px, 30vw, 220px); height: auto; border-radius: 16px; }
.lesson .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
.lesson .stat { padding: 20px 24px; border-radius: 24px; background: var(--forest); color: var(--cream); font-size: 1.1rem; font-weight: 800; }
.lesson .stat strong { margin-right: 6px; font-size: 3rem; font-weight: 900; line-height: 1; }
.lesson .stat--sun { background: var(--sun); color: var(--ink); }
.lesson .bars { display: grid; gap: 22px; }
.lesson .bar { display: grid; gap: 8px; }
.lesson .bar__label { display: flex; gap: 10px; align-items: baseline; font-size: 1.1rem; font-weight: 800; line-height: 1.4; }
.lesson .bar__number { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--forest); color: var(--cream); font-size: 0.95rem; }
.lesson .bar__track { height: 26px; border-radius: 999px; background: #e7e0c9; overflow: hidden; }
.lesson .bar__fill { height: 100%; min-width: 6px; border-radius: 999px; background: var(--leaf); transition: width 0.4s ease; }
.lesson .bar__value { color: var(--ink-soft); font-size: 0.95rem; font-weight: 700; }
.lesson .chips { display: flex; flex-wrap: wrap; gap: 10px; }
.lesson .chip { display: inline-flex; align-items: center; gap: 10px; padding: 8px 8px 8px 16px; border-radius: 999px; background: var(--cream); box-shadow: inset 0 0 0 2px var(--line); font-weight: 800; }
.lesson .chip__count { padding: 2px 12px; border-radius: 999px; background: var(--paper); color: var(--ink-soft); font-size: 0.9rem; }
.lesson .chip--done { background: var(--mint); box-shadow: inset 0 0 0 2px var(--leaf); }
.lesson .chip--done .chip__count { background: var(--forest); color: var(--cream); }
.lesson .level__head { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 12px; }
.lesson .level__count strong { font-size: 2.2rem; font-weight: 900; }
.lesson .level--seed { background: #fff0c2; }
.lesson .notes { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
.lesson .notes:empty { display: none; }
.lesson .note { display: grid; gap: 6px; padding: 14px 16px; border-radius: 6px 18px 18px 18px; background: var(--paper); box-shadow: inset 0 0 0 2px var(--line); }
.lesson .note__line { font-weight: 700; line-height: 1.5; }
.lesson .note__by { color: var(--ink-soft); font-size: 0.88rem; }
.lesson .room__foot { display: grid; gap: 12px; justify-items: start; }
.lesson .room__foot .button { width: auto; }
.lesson .confirm { display: grid; gap: 12px; padding: 20px; border-radius: 24px; background: #ffe2d9; }
.lesson .confirm .button { width: 100%; }

@media (max-width: 560px) {
  .lesson .hero { padding-top: 28px; }
  .lesson .hero { padding-bottom: 72px; }
  .lesson .hero > .sprout { width: 112px; height: 112px; margin-right: -8px; }
  .lesson .hero__sub { font-size: 1rem; }
  .lesson .card { padding: 22px 18px; border-radius: 24px; }
  .lesson .share { grid-template-columns: 1fr; justify-items: center; text-align: center; }
  .lesson .level-pick .sprout { width: 64px; height: 64px; }
}
@media (prefers-reduced-motion: reduce) {
  .lesson * { transition: none !important; }
}
