"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

const WORDS = [
  { w: "em perfeita ordem.", c: "linear-gradient(100deg,#0e9f8e,#2f7fd1)" },
  { w: "sem cadeira vazia.", c: "linear-gradient(100deg,#f0764f,#e0457b)" },
  { w: "com cliente voltando.", c: "linear-gradient(100deg,#2f7fd1,#0e9f8e)" },
  { w: "com caixa batendo.", c: "linear-gradient(100deg,#18a058,#0e9f8e)" },
];

export function PortalWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % WORDS.length), 3200);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="tp-word">
      <AnimatePresence initial={false}>
        <motion.span
          key={WORDS[i].w}
          initial={{ opacity: 0, y: "0.45em", filter: "blur(12px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.7, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] } }}
          exit={{ opacity: 0, y: "-0.45em", filter: "blur(12px)", transition: { duration: 0.45, ease: [0.4, 0, 1, 1] } }}
        >
          {/* gradiente num filho: filter + background-clip:text no mesmo elemento some no Chrome */}
          <span className="tp-grad" style={{ backgroundImage: WORDS[i].c }}>{WORDS[i].w}</span>
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
