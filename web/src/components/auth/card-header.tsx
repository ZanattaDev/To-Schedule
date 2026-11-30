import type { CSSProperties, ReactNode } from "react";
import { CalendarCheck2 } from "lucide-react";

export function CardHeader({ title, subtitle, icon }: { title: string; subtitle?: ReactNode; icon?: ReactNode }) {
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 14, textAlign: "center", marginBottom: 26 }}>
      <span style={{ "--d": 0 } as CSSProperties}>
        {icon ?? (
          <span className="ts-logo lg">
            <CalendarCheck2 size={30} />
          </span>
        )}
      </span>
      <div style={{ "--d": 1 } as CSSProperties}>
        <h1 className="ts-title ts-display">{title}</h1>
        {subtitle && <p className="ts-sub">{subtitle}</p>}
      </div>
    </div>
  );
}
