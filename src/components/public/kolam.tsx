"use client";

import { motion, useReducedMotion } from "motion/react";

import { KOLAM_DOTS as DOTS, KOLAM_PATH } from "@/components/public/kolam-path";
import { cn } from "@/lib/utils";

// A pulli kolam that draws itself.
//
// This is the one animation here that is the gesture rather than an effect
// applied to it: a kolam is drawn stroke by stroke at dawn, around a grid of
// pulli (dots), so animating the stroke is what the thing actually is. The dots
// are placed first, then the looping line is drawn through them — the same
// order a person would follow.
//
// Under reduced motion it renders COMPLETE, not faster. A half-drawn kolam is
// worse than a still one.

// A four-fold symmetric loop kolam: four petals turned around a centre pulli,
// written as ONE continuous path so `pathLength` reads as a single confident
// stroke rather than four racing each other. Coordinates are explicit rather
// than rotated by transform, because motion writes transforms to CSS and a CSS
// transform overrides an SVG transform attribute.
export function SelfDrawingKolam({ className }: { className?: string }) {
  const reduceMotion = useReducedMotion();

  return (
    <svg
      className={cn("text-[color:var(--primary)]", className)}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      {DOTS.map(([cx, cy], index) => (
        <motion.circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="2.6"
          fill="currentColor"
          initial={reduceMotion ? false : { opacity: 0, scale: 0 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.3, delay: index * 0.07 }}
        />
      ))}
      <motion.path
        d={KOLAM_PATH}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        // pathLength normalises the path to 0..1 regardless of its real length,
        // so the draw-on timing stays identical if the path is ever redrawn.
        initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{
          pathLength: { duration: 2.1, ease: "easeInOut", delay: 0.45 },
          opacity: { duration: 0.2, delay: 0.45 },
        }}
      />
    </svg>
  );
}
