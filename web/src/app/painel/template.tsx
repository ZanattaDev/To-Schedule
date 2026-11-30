"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

/** Troca de página do painel com uma entrada suave. */
export default function PanelTemplate({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transitionEnd: { transform: "none" } }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}
