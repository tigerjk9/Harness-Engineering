"use client";

import { useSyncExternalStore } from "react";
import { ArrivalTitle } from "@/components/lesson/ArrivalTitle";
import { QrCode } from "@/components/lesson/QrCode";

const never = () => () => undefined;
const isThisComputerOnly = (url: string) => /\/\/(([\w-]+\.)*localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(url);

type Props = { classUrl: string | null; big: boolean; onToggle: () => void };

/**
 * 학생에게 보여 줄 주소와 QR. classUrl 은 같은 와이파이에서 열 수 있는 이 컴퓨터의 주소입니다.
 * big 이면 QR 만 크게 보여 줍니다. TV 에 띄워도 학생 별명과 응답이 보이지 않습니다.
 */
export function SharePanel({ classUrl, big, onToggle }: Props) {
  const origin = useSyncExternalStore(never, () => window.location.origin, () => "");
  const url = isThisComputerOnly(origin) && classUrl ? classUrl : origin;
  if (!url) return null;

  if (isThisComputerOnly(url)) {
    return (
      <section className="card share share--waiting" aria-labelledby="share-title">
        <ArrivalTitle id="share-title" className="card__title">아직 이 컴퓨터에서만 열려요</ArrivalTitle>
        <p>학생 기기에서 열려면 Claude에게 이렇게 말해 주세요.</p>
        <p className="say">학생에게 나눠 줘</p>
      </section>
    );
  }

  return (
    <section className={big ? "card share share--big" : "card share"} aria-labelledby="share-title">
      <div className="share__text">
        <ArrivalTitle id="share-title" className="card__title">{big ? "카메라로 QR을 찍어 주세요" : "학생에게 보여 주세요"}</ArrivalTitle>
        <p>{big ? "주소를 직접 입력해도 열려요." : "카메라로 QR을 찍거나 주소를 입력하면 열려요."}</p>
        <p className="share__url">{url.replace(/^https?:\/\//, "")}</p>
        <button className="button button--quiet" type="button" onClick={onToggle}>
          {big ? "응답 보기로 돌아가기" : "QR만 크게 띄우기"}
        </button>
        {!big && <p className="quiet">크게 띄우면 학생 별명과 응답이 화면에 나오지 않아요.</p>}
      </div>
      <QrCode value={url} label="학생 화면으로 가는 QR 코드" />
    </section>
  );
}
