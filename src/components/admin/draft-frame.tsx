"use client";

import { useEffect, useRef, useState } from "react";
import { Monitor, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";

const SIZES = {
  phone: { width: 390, height: 780 },
  laptop: { width: 1280, height: 800 },
} as const;

// The draft at a real device width, scaled down to fit when the dashboard is
// narrower than the device.
export function DraftFrame({ src }: { src: string }) {
  const [device, setDevice] = useState<keyof typeof SIZES>("phone");
  const [room, setRoom] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const { width, height } = SIZES[device];

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const scale = room ? Math.min(1, room / width) : 1;

  return (
    <div>
      <div className="flex gap-2" role="group" aria-label="Preview size">
        <Button
          type="button"
          size="sm"
          variant={device === "phone" ? "solid" : "outline"}
          aria-pressed={device === "phone"}
          onClick={() => setDevice("phone")}
        >
          <Smartphone className="h-4 w-4" />
          Phone
        </Button>
        <Button
          type="button"
          size="sm"
          variant={device === "laptop" ? "solid" : "outline"}
          aria-pressed={device === "laptop"}
          onClick={() => setDevice("laptop")}
        >
          <Monitor className="h-4 w-4" />
          Laptop
        </Button>
      </div>
      <div ref={boxRef} className="mt-4 min-w-0">
        <div
          className="mx-auto overflow-hidden rounded-xl border border-[color:var(--border)] bg-white"
          style={{ width: width * scale, height: height * scale }}
        >
          <iframe
            src={src}
            title="Your draft"
            width={width}
            height={height}
            style={{ transform: `scale(${scale})`, transformOrigin: "0 0", maxWidth: "none", border: 0 }}
          />
        </div>
      </div>
    </div>
  );
}
