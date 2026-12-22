"use client";

import { useEffect, useState } from "react";

import { countdownLine, daysUntil } from "@/lib/wedding-format";

// One quiet line instead of a ticking clock. It leaves the server already
// written, so a guest without JavaScript reads it too, and is then corrected to
// the guest's own calendar day.
export function DaysToGo({
  weddingDate,
  renderedOn,
  className,
}: {
  weddingDate: string;
  renderedOn: { year: number; month: number; day: number };
  className?: string;
}) {
  const [today, setToday] = useState(renderedOn);

  useEffect(() => {
    const read = () => {
      const now = new Date();
      setToday({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
    };
    read();
    const timer = window.setInterval(read, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const line = countdownLine(daysUntil(weddingDate, today));
  return line ? (
    <p className={className} suppressHydrationWarning>
      {line}
    </p>
  ) : null;
}
