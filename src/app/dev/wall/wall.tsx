"use client";

import { useEffect, useState } from "react";

import { templateRegistry } from "@/lib/template-registry";

type Settings = { view: string; keys: string[]; w: number; h: number; y: number; scale: number };

function readSettings(): Settings {
  const query = new URLSearchParams(window.location.search);
  const number = (key: string, fallback: number) => Number(query.get(key) ?? fallback) || fallback;
  const keys = query.get("keys")?.split(",").filter(Boolean);
  return {
    view: query.get("view") ?? "home",
    keys: keys?.length ? keys : templateRegistry.map((template) => template.key),
    w: number("w", 390),
    h: number("h", 844),
    y: number("y", 0),
    scale: number("scale", 1),
  };
}

export function DeviceWall() {
  const [settings, setSettings] = useState<Settings | null>(null);
  useEffect(() => setSettings(readSettings()), []);
  if (!settings) return null;
  const { view, keys, w, h, y, scale } = settings;
  return (
    <div className="flex flex-wrap gap-2 bg-neutral-300 p-2">
      {keys.map((key) => (
        <figure key={key} style={{ width: w * scale }}>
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
              }}
            />
          </div>
        </figure>
      ))}
    </div>
  );
}
