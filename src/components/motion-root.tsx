"use client";
import { MotionConfig } from "motion/react";

/** Honours the system's reduced-motion setting everywhere. */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}>{children}</MotionConfig>;
}
