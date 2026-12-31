"use client";

import qrcode from "qrcode-generator";
import { useMemo } from "react";

function darkCells(value: string): { count: number; path: string } {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  const parts: string[] = [];
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) parts.push(`M${col} ${row}h1v1h-1z`);
    }
  }
  return { count, path: parts.join("") };
}

export function QrCode({ value, label }: { value: string; label: string }) {
  const { count, path } = useMemo(() => darkCells(value), [value]);
  return (
    <svg className="qr" viewBox={`-2 -2 ${count + 4} ${count + 4}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect x="-2" y="-2" width={count + 4} height={count + 4} fill="#ffffff" />
      <path d={path} fill="#17221c" />
    </svg>
  );
}
