"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Sparkline } from "@/components/panel/charts";

export function FadeIn({ children, i = 0, className = "" }: { children: ReactNode; i?: number; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }} className={className}>
      {children}
    </motion.div>
  );
}

export function Spark({ values }: { values: number[] }) {
  return <Sparkline values={values} height={44} />;
}

export function Progress({ value, color = "#0e9f8e" }: { value: number; color?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
      <motion.div className="h-full rounded-full" style={{ backgroundColor: color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value)}%` }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} />
    </div>
  );
}
