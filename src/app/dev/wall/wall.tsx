"use client";

import { useEffect, useState } from "react";

import { templateRegistry } from "@/lib/template-registry";

type Settings = { views: string[]; keys: string[]; w: number; h: number; ys: number[]; scale: number };

function readSettings(): Settings {
  const query = new URLSearchParams(window.location.search);
  const number = (key: string, fallback: number) => Number(query.get(key) ?? fallback) || fallback;
  const keys = query.get("keys")?.split(",").filter(Boolean);
  return {
    views: (query.get("view") ?? "home").split(","),
    keys: keys?.length ? keys : templateRegistry.map((template) => template.key),
    w: number("w", 390),
    h: number("h", 844),
    ys: (query.get("y") ?? "0").split(",").map(Number),
    scale: number("scale", 1),
  };
}

export function DeviceWall() {
  const [settings, setSettings] = useState<Settings | null>(null);
  // The frames start a moment late so a screenshot tool that waits for the page
  // to load is not also made to read sixteen whole sites.
  useEffect(() => {
    const timer = window.setTimeout(() => setSettings(readSettings()), 1500);
    return () => window.clearTimeout(timer);
  }, []);
  if (!settings) return null;
  const { views, keys, w, h, ys, scale } = settings;
  const frames = keys.flatMap((key) => views.flatMap((view) => ys.map((y) => ({ key, view, y }))));
  return (
    // aria-hidden: a wall of sixteen whole sites is for looking at, not reading.
    <div aria-hidden="true" className="flex flex-wrap gap-1 bg-neutral-300 p-1">
      {frames.map(({ key, view, y }) => (
        <figure key={`${key}-${view}-${y}`} style={{ width: w * scale }}>
          <figcaption className="h-4 truncate text-xs leading-4 text-black">
            {key} · {view} · {w} · y{y}
          </figcaption>
          <div style={{ width: w * scale, height: h * scale, overflow: "hidden" }}>
            <iframe
              title={key}
              src={`/dev/template-gallery/${key}/${view}`}
              width={w}
              height={h}
              style={{ border: 0, transform: `scale(${scale})`, transformOrigin: "0 0" }}
              onLoad={(event) => {
                const frame = event.currentTarget.contentWindow;
                frame?.scrollTo({ top: y, behavior: "instant" });
                // Again once the page has settled: the first can be undone while
                // it is still starting up.
                window.setTimeout(() => frame?.scrollTo({ top: y, behavior: "instant" }), 2500);
              }}
            />
          </div>
        </figure>
      ))}
    </div>
  );
}
