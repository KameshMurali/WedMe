"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

// A countdown to the wedding day, set over the hero photograph.
//
// THE NUMBERS LEAVE THE SERVER ALREADY FILLED IN. The server passes the moment
// it rendered (`renderedAt`) and the first paint is computed from that, so a
// guest with JavaScript off still reads "42 days, 6 hours" rather than a row of
// empty tiles. Once hydrated it ticks every 30 seconds - minutes are the
// smallest unit shown, because a seconds counter on an invitation reads as a
// sale ending, not a celebration arriving.
//
// It arrives with the rest of the hero copy (.hero-rise, passed in by the
// caller), which honours reduced motion and ends at the resting state.

type Parts = { days: number; hours: number; minutes: number };

function partsUntil(target: number, now: number): Parts | null {
  const diff = target - now;
  if (!Number.isFinite(diff) || diff <= 0) return null;
  const totalMinutes = Math.floor(diff / 60_000);
  return {
    days: Math.floor(totalMinutes / (60 * 24)),
    hours: Math.floor((totalMinutes % (60 * 24)) / 60),
    minutes: totalMinutes % 60,
  };
}

export function WeddingCountdown({
  weddingDate,
  renderedAt,
  className,
}: {
  weddingDate: string | Date;
  renderedAt: number;
  className?: string;
}) {
  const target = new Date(weddingDate).getTime();
  const [now, setNow] = useState(renderedAt);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const parts = partsUntil(target, now);
  // Once the day has come the countdown has nothing left to say, and an
  // invitation should not read "0 days" for the rest of its life.
  if (!parts) return null;

  const tiles: Array<{ value: number; label: string }> = [
    { value: parts.days, label: parts.days === 1 ? "Day" : "Days" },
    { value: parts.hours, label: parts.hours === 1 ? "Hour" : "Hours" },
    { value: parts.minutes, label: parts.minutes === 1 ? "Minute" : "Minutes" },
  ];

  return (
    <div
      className={cn("wedding-countdown", className)}
      aria-label={`${parts.days} days, ${parts.hours} hours and ${parts.minutes} minutes to go`}
      role="timer"
      aria-live="off"
    >
      <p className="text-[11px] uppercase tracking-[0.34em] text-white/75">Counting down</p>
      <div className="mt-3 flex items-stretch gap-2 sm:gap-3">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="flex min-w-[4.5rem] flex-col items-center rounded-2xl border border-white/20 bg-black/30 px-3 py-3 backdrop-blur-md sm:min-w-[5.5rem] sm:px-4"
          >
            <span
              suppressHydrationWarning
              className="font-display text-3xl leading-none text-white tabular-nums sm:text-4xl"
            >
              {String(tile.value).padStart(2, "0")}
            </span>
            <span suppressHydrationWarning className="mt-2 text-[10px] uppercase tracking-[0.24em] text-white/75">
              {tile.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
