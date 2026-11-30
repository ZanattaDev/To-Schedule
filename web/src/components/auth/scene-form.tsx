"use client";

import type { ReactNode } from "react";
import { emitScene } from "./time-portal-events";

/** Liga qualquer formulário dentro dele à cena 3D: foco, digitação e saída do campo. */
export function SceneForm({ children }: { children: ReactNode }) {
  return (
    <div
      onFocusCapture={(e) => (e.target as HTMLElement).matches("input") && emitScene("focus")}
      onBlurCapture={(e) => {
        const next = e.relatedTarget as HTMLElement | null;
        if (!next || !e.currentTarget.contains(next)) emitScene("blur");
      }}
      onInputCapture={() => emitScene("type")}
    >
      {children}
    </div>
  );
}
