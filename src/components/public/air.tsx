"use client";

import { useEffect, useRef } from "react";

import { motionAllowed, whileSeen } from "@/components/public/motion-gate";
import { airFalls, type AirKind } from "@/lib/template-motion";

// What is in the air: petals, sparks, dust in a beam of light.
//
// Few, slow, and at three distances. The near ones are large, soft and faint, the
// way a lens sees them; that, and not the number, is what gives the page depth.

type Look = {
  shape: "petal" | "slim" | "light" | "disc" | "star" | "glint";
  colors: string[];
  count: number;
  size: [number, number];
  // Pixels a second.
  fall: [number, number];
  drift: number;
  alpha: number;
  // Lights twinkle at this rate; 0 is steady.
  twinkle: number;
  // Which part of the frame they live in, from the top.
  band?: [number, number];
};

const LOOKS: Record<AirKind, Look> = {
  candle: { shape: "light", colors: ["#ffd9a0"], count: 26, size: [2.5, 11], fall: [-9, -3], drift: 7, alpha: 0.75, twinkle: 0.7 },
  roses: { shape: "petal", colors: ["#fff4f1", "#f7dcdc", "#efc3c8"], count: 20, size: [15, 46], fall: [20, 44], drift: 26, alpha: 0.95, twinkle: 0 },
  dust: { shape: "light", colors: ["#fff3dd"], count: 22, size: [2, 8], fall: [-4, 5], drift: 6, alpha: 0.7, twinkle: 0.5 },
  bokeh: { shape: "disc", colors: ["#ffcf8f", "#ffb765", "#ffe3bb"], count: 18, size: [16, 84], fall: [-12, -3], drift: 9, alpha: 0.3, twinkle: 0.45 },
  marigold: { shape: "slim", colors: ["#f08a1d", "#f6a62c", "#d9650f"], count: 22, size: [13, 34], fall: [26, 52], drift: 22, alpha: 0.95, twinkle: 0 },
  sparks: { shape: "light", colors: ["#ffb04a", "#ffd58a"], count: 40, size: [3, 13], fall: [-34, -10], drift: 14, alpha: 0.9, twinkle: 1.7 },
  gold: { shape: "light", colors: ["#ffcf7a", "#ffe6b0"], count: 28, size: [3, 12], fall: [4, 14], drift: 10, alpha: 0.85, twinkle: 1.3 },
  fireflies: { shape: "light", colors: ["#ffe3a0", "#f4f0d8"], count: 20, size: [4, 14], fall: [-7, 7], drift: 20, alpha: 0.95, twinkle: 0.9 },
  sunbeam: { shape: "light", colors: ["#ffffff", "#fff6e2"], count: 34, size: [2, 10], fall: [-5, 6], drift: 8, alpha: 0.85, twinkle: 0.6 },
  embers: { shape: "light", colors: ["#ffb35c", "#ff8a4a", "#ffd9a0"], count: 26, size: [3, 13], fall: [-28, -8], drift: 14, alpha: 0.85, twinkle: 1.4 },
  stars: { shape: "star", colors: ["#ffffff", "#ffeecb"], count: 30, size: [1.4, 4.5], fall: [0, 0], drift: 0, alpha: 0.95, twinkle: 1.1, band: [0, 0.3] },
  jasmine: { shape: "petal", colors: ["#ffffff", "#fdf6ec", "#f6e6e2"], count: 17, size: [11, 30], fall: [16, 34], drift: 20, alpha: 0.95, twinkle: 0 },
  bougainvillea: { shape: "petal", colors: ["#d4257c", "#e85a9d", "#b5165f"], count: 18, size: [15, 40], fall: [14, 30], drift: 58, alpha: 0.92, twinkle: 0 },
  pollen: { shape: "light", colors: ["#fff0c0", "#ffe08e"], count: 30, size: [3, 12], fall: [-6, 5], drift: 18, alpha: 0.85, twinkle: 0.6 },
  dusk: { shape: "light", colors: ["#ffdf9c", "#ffc46b"], count: 20, size: [4, 14], fall: [-8, 6], drift: 18, alpha: 0.95, twinkle: 1 },
  glints: { shape: "glint", colors: ["#ffffff"], count: 14, size: [9, 28], fall: [0, 0], drift: 0, alpha: 0.95, twinkle: 0.9, band: [0.38, 0.62] },
};

const SPRITE = 96;

function sprite(shape: Look["shape"], color: string, soft: number) {
  const canvas = document.createElement("canvas");
  // Drawn at twice the size, so a petal close to the lens is still a petal.
  canvas.width = SPRITE * 2;
  canvas.height = SPRITE * 2;
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  const mid = SPRITE / 2;
  c.scale(2, 2);
  c.translate(mid, mid);
  if (soft) c.filter = `blur(${soft}px)`;

  if (shape === "petal" || shape === "slim") {
    const wide = shape === "petal" ? 25 : 12;
    // Darker where it was joined, light on the curled edge.
    const shade = c.createLinearGradient(-wide, 32, wide, -32);
    shade.addColorStop(0, color);
    shade.addColorStop(0.55, color);
    shade.addColorStop(1, "#ffffff");
    c.fillStyle = shade;
    c.shadowColor = "rgba(60,20,20,0.28)";
    c.shadowBlur = 5;
    c.beginPath();
    c.moveTo(0, 34);
    c.bezierCurveTo(-wide * 1.25, 14, -wide * 1.15, -26, -wide * 0.22, -33);
    c.quadraticCurveTo(0, -27, wide * 0.3, -34);
    c.bezierCurveTo(wide * 1.2, -24, wide * 1.2, 14, 0, 34);
    c.fill();
    c.shadowBlur = 0;
    c.globalCompositeOperation = "source-atop";
    const fold = c.createRadialGradient(-wide * 0.4, 8, 2, 0, 6, 40);
    fold.addColorStop(0, "rgba(80,20,30,0.24)");
    fold.addColorStop(0.6, "rgba(80,20,30,0.03)");
    fold.addColorStop(1, "rgba(80,20,30,0)");
    c.fillStyle = fold;
    c.fillRect(-mid, -mid, SPRITE, SPRITE);
    return canvas;
  }

  if (shape === "glint") {
    c.fillStyle = color;
    for (const turn of [0, Math.PI / 2]) {
      c.save();
      c.rotate(turn);
      c.beginPath();
      c.moveTo(-44, 0);
      c.quadraticCurveTo(0, -3.4, 44, 0);
      c.quadraticCurveTo(0, 3.4, -44, 0);
      c.fill();
      c.restore();
    }
  }

  const light = c.createRadialGradient(0, 0, 0, 0, 0, shape === "glint" ? 18 : 46);
  if (shape === "disc") {
    // Out of focus: an even disc with a slightly brighter rim.
    light.addColorStop(0, `${color}aa`);
    light.addColorStop(0.82, `${color}c0`);
    light.addColorStop(0.9, `${color}ee`);
    light.addColorStop(1, `${color}00`);
  } else {
    light.addColorStop(0, "#ffffff");
    light.addColorStop(0.12, color);
    light.addColorStop(0.32, `${color}55`);
    light.addColorStop(1, `${color}00`);
  }
  c.fillStyle = light;
  c.fillRect(-mid, -mid, SPRITE, SPRITE);
  return canvas;
}

type Speck = {
  x: number;
  y: number;
  near: number;
  size: number;
  fall: number;
  phase: number;
  turn: number;
  spin: number;
  picture: HTMLCanvasElement;
};

export function Air({ kind }: { kind: AirKind }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const look = LOOKS[kind];
    // Lights far out of focus are the largest thing drawn here and have no detail in
    // them: drawn small, off the graphics chip. On it, Safari's engine froze about one
    // opening in seventy and then closed the page.
    const blurred = look.shape === "disc";
    const c = canvas?.getContext("2d", { willReadFrequently: blurred });
    if (!canvas || !c || !motionAllowed()) return;
    const falling = airFalls(kind);
    const sharp = blurred ? 0.6 : Math.min(window.devicePixelRatio || 1, 2);
    const between = ([low, high]: [number, number], at = Math.random()) => low + (high - low) * at;

    const pictures = look.colors.map((color) => ({
      crisp: sprite(look.shape, color, 0),
      soft: sprite(look.shape, color, falling ? 6 : 0),
    }));

    let width = 0;
    let height = 0;
    let specks: Speck[] = [];

    const make = (first: boolean): Speck => {
      // Squared, so most are far away and a few pass close to the lens.
      const near = Math.random() ** 2;
      const pair = pictures[Math.floor(Math.random() * pictures.length)];
      const fall = between(look.fall) * (0.55 + near * 0.9);
      const [top, bottom] = look.band ?? [0, 1];
      return {
        x: Math.random() * width,
        y: first || look.band ? height * between([top, bottom]) : fall >= 0 ? -40 : height + 40,
        near,
        size: between(look.size, near),
        fall,
        phase: Math.random() * Math.PI * 2,
        turn: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.1,
        picture: near > 0.62 && falling ? pair.soft : pair.crisp,
      };
    };

    const measure = () => {
      const grew = !width;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      canvas.width = Math.round(width * sharp);
      canvas.height = Math.round(height * sharp);
      const room = Math.min(1, 0.55 + width / 2400);
      const count = Math.round(look.count * room);
      if (grew || specks.length !== count) specks = Array.from({ length: count }, () => make(true));
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(canvas);
    measure();

    const stop = whileSeen(canvas, (seconds, step) => {
      if (!width) return;
      c.setTransform(sharp, 0, 0, sharp, 0, 0);
      c.clearRect(0, 0, width, height);
      c.globalCompositeOperation = falling ? "source-over" : "lighter";
      // They arrive; they are not switched on.
      const arrive = Math.min(1, seconds / 2.5);
      // One breath of wind for all of them, so they move as one air.
      const gust = 0.6 + Math.sin(seconds * 0.31) * 0.4;

      specks.forEach((speck, index) => {
        const sway = Math.sin(seconds * (0.5 + speck.near * 0.4) + speck.phase);
        speck.y += speck.fall * step * (falling ? 0.8 + Math.abs(sway) * 0.4 : 1);
        speck.x += (sway * look.drift * 0.7 + (falling ? look.drift * gust * 0.5 : 0)) * step;
        speck.turn += speck.spin * step;
        if (speck.y > height + 44 || speck.y < -44) specks[index] = make(false);
        if (speck.x > width + 44) speck.x = -40;
        if (speck.x < -44) speck.x = width + 40;

        let alpha = look.alpha * arrive;
        if (falling) alpha *= speck.near > 0.62 ? 0.6 : 0.95;
        if (look.twinkle) {
          const pulse = 0.5 + 0.5 * Math.sin(seconds * look.twinkle * (1 + speck.near) + speck.phase * 3);
          alpha *= look.shape === "glint" ? Math.max(0, pulse * 2.4 - 1.4) : 0.18 + 0.82 * pulse;
          if (look.shape === "glint" && pulse < 0.02) {
            speck.x = Math.random() * width;
          }
        }
        if (alpha <= 0.01) return;

        c.globalAlpha = Math.min(1, alpha);
        c.save();
        c.translate(speck.x, speck.y);
        if (falling) {
          c.rotate(speck.turn + sway * 0.5);
          // A petal turning over: never quite edge-on, or it would blink out.
          const over = Math.sin(seconds * (0.9 + speck.near * 0.5) + speck.phase * 2);
          c.scale(1, 0.28 + 0.72 * Math.abs(over));
        }
        // The drawing fills two thirds of its sprite; a light's core far less.
        const side = speck.size * (falling ? 1.4 : look.shape === "disc" ? 2 : look.shape === "glint" ? 2 : 3.4);
        c.drawImage(speck.picture, -side / 2, -side / 2, side, side);
        c.restore();
      });
      c.globalAlpha = 1;
    });

    return () => {
      stop();
      sizes.disconnect();
    };
  }, [kind]);

  return <canvas ref={ref} className="ws-air" data-air={kind} aria-hidden="true" />;
}
