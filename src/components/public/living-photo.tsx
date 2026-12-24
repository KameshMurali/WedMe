"use client";

import { useEffect, useRef } from "react";

import { motionAllowed, whileSeen } from "@/components/public/motion-gate";
import type { LivingScene } from "@/lib/template-motion";

// A design's photograph with the parts that move in life moving: flames, water,
// leaves, daylight (lib/template-motion.ts says which and where).
//
// The photograph itself is an ordinary <img> underneath, drawn first and never
// waited on. This lays a copy of it on top, drawn by the graphics chip, and only
// once that copy is on screen. No WebGL, a refused context, less motion or less
// data asked for: the still photograph is simply what stays.

const VERTEX = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}`;

const FRAGMENT = `
precision mediump float;
varying vec2 v;
uniform sampler2D photo, glow;
uniform vec4 fit;                 // how object-fit: cover crops the picture
uniform float t, fire, cloud, rays, waterAmount, waterBlue;
uniform vec4 water; uniform vec2 waterLine;
uniform vec4 zone[3]; uniform vec4 sway[3];

float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float box(vec2 u,vec4 z,float s){
  return smoothstep(z.x,z.x+s,u.x)*(1.-smoothstep(z.z-s,z.z,u.x))*smoothstep(z.y,z.y+s,u.y)*(1.-smoothstep(z.w-s,z.w,u.y));}

void main(){
  // A push in so slow it is felt and not seen.
  float push=.018*(1.-cos(t*.11));
  vec2 c=v+(vec2(.5)-v)*push;
  vec2 u=fit.xy+c*fit.zw;
  vec2 d=vec2(0.);

  for(int i=0;i<3;i++){
    float m=box(u,zone[i],.1);
    if(m>0.&&sway[i].z>0.){
      vec2 arm=u-sway[i].xy;
      float reach=min(length(arm)*2.2,1.);
      float wind=sin(t*sway[i].w+u.x*5.)*.6+sin(t*sway[i].w*1.73+u.y*7.+1.3)*.3+(noise(u*9.+t*.5)-.5)*.8;
      d+=vec2(wind,wind*.28)*sway[i].z*reach*m;
    }
  }

  float w=box(u,water,.03)*step(.00001,waterAmount);
  if(waterLine.y!=0.) w*=1.-smoothstep(-.03,.03,u.y-(waterLine.x+waterLine.y*u.x));
  if(waterBlue>.5){vec3 s=texture2D(photo,u).rgb;w*=smoothstep(.02,.14,s.b-s.r);}
  float glint=0.;
  if(w>0.){
    float depth=clamp((u.y-water.y)/max(water.w-water.y,.01),0.,1.);
    float k=mix(170.,46.,depth);
    float r=sin(u.y*k-t*1.5+noise(vec2(u.x*6.,u.y*18.-t*.35))*5.);
    float r2=sin(u.y*k*1.9+t*1.1+u.x*12.);
    d.x+=(r*.7+r2*.3)*waterAmount*mix(.45,1.7,depth)*w;
    d.y+=r2*waterAmount*.35*w;
    glint=smoothstep(.72,1.,noise(vec2(u.x*46.,u.y*150.-t*.7)))*w;
  }

  vec3 col=texture2D(photo,u+d).rgb;

  if(fire>0.){
    float hot=smoothstep(.62,.95,dot(col,vec3(.5,.4,.1)))*smoothstep(.04,.2,col.r-col.b);
    // A flame leans before it dims.
    vec2 lean=vec2(sin(t*3.1+u.x*60.)*.6+noise(vec2(t*2.2,u.x*40.))-.5,noise(vec2(t*3.,u.x*50.))-.5)*.0022*hot*fire;
    col=mix(col,texture2D(photo,u+d+lean).rgb,.8);
    float flick=noise(vec2(t*2.6,floor(u.x*22.)*7.3))*.6+noise(vec2(t*6.5,floor(u.x*22.)*3.1))*.4;
    vec3 halo=texture2D(glow,u+d).rgb;
    float slow=noise(vec2(t*1.1+u.x*3.,u.y*2.));
    col*=1.+(flick-.5)*.34*hot*fire;
    col+=halo*vec3(1.,.72,.42)*((slow-.36)*.5+(flick-.5)*.12)*fire;
  }

  float lum=dot(col,vec3(.3,.59,.11));
  if(cloud>0.){
    float n=noise(vec2(u.x*1.7-t*.13,u.y*1.1+t*.04))*.7+noise(vec2(u.x*3.6-t*.21,u.y*2.5))*.3;
    col*=1.+(n-.5)*cloud*smoothstep(.25,.85,lum)*1.5;
  }
  if(rays>0.){
    float a=u.x*.86-u.y*.5;
    float b=noise(vec2(a*9.+t*.06,t*.07))*.65+noise(vec2(a*21.-t*.05,t*.05+4.))*.35;
    float shaft=smoothstep(.5,.9,b)*(1.-u.y*.72);
    col+=vec3(1.,.97,.9)*shaft*rays*(.35+.65*lum);
  }
  if(waterAmount>0.) col+=glint*lum*.55;

  gl_FragColor=vec4(col,1.);
}`;

function program(gl: WebGLRenderingContext) {
  const made = gl.createProgram();
  if (!made) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
}

function texture(gl: WebGLRenderingContext, unit: number, source: TexImageSource) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
}

// The bright, warm parts of the picture, spread out: the light they throw.
function glowOf(image: HTMLImageElement) {
  const small = document.createElement("canvas");
  small.width = 64;
  small.height = 36;
  const context = small.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, 64, 36);
  const pixels = context.getImageData(0, 0, 64, 36);
  const { data } = pixels;
  const light = new Float32Array(64 * 36);
  for (let i = 0; i < light.length; i += 1) {
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    light[i] = Math.max(0, r * 0.6 + g * 0.4 - 92) * (r > b + 12 ? 1 : 0.15);
  }
  for (let y = 0; y < 36; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      let sum = 0;
      let weight = 0;
      for (let dy = -4; dy <= 4; dy += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
          const [px, py] = [x + dx, y + dy];
          if (px < 0 || py < 0 || px > 63 || py > 35) continue;
          const near = Math.exp(-(dx * dx + dy * dy) / 9);
          sum += light[py * 64 + px] * near;
          weight += near;
        }
      }
      const at = (y * 64 + x) * 4;
      const value = Math.min(255, (sum / weight) * 1.5);
      data[at] = value;
      data[at + 1] = value;
      data[at + 2] = value;
    }
  }
  context.putImageData(pixels, 0, 0);
  return small;
}

/** One of the movements a part of the page arrives with (wedding-motion.css). */
function arriving(one: Animation) {
  return one.playState === "running" && /^ws-(write|unveil|ink|stretch|land)$/.test((one as CSSAnimation).animationName ?? "");
}

export function LivingPhoto({ scene }: { scene: LivingScene }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const image = canvas?.parentElement?.querySelector("img");
    if (!canvas || !image || !motionAllowed()) return;

    let stop = () => {};
    let gone = false;

    // Builds the picture and sets it going. Answers how to put it out again.
    const light = () => {
      const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
      const made = gl && !gl.isContextLost() && program(gl);
      if (!gl || !made) return null;
      gl.useProgram(made);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const corner = gl.getAttribLocation(made, "p");
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

      const at = (name: string) => gl.getUniformLocation(made, name);
      try {
        texture(gl, 0, image);
        const glow = scene.fire ? glowOf(image) : null;
        if (glow) texture(gl, 1, glow);
      } catch {
        return null;
      }
      gl.uniform1i(at("photo"), 0);
      gl.uniform1i(at("glow"), 1);
      gl.uniform1f(at("fire"), scene.fire ?? 0);
      gl.uniform1f(at("cloud"), scene.cloud ?? 0);
      gl.uniform1f(at("rays"), scene.rays ?? 0);
      gl.uniform1f(at("waterAmount"), scene.water?.amount ?? 0);
      gl.uniform1f(at("waterBlue"), scene.water?.blue ? 1 : 0);
      gl.uniform4f(at("water"), ...(scene.water?.zone ?? ([0, 0, 0, 0] as const)));
      gl.uniform2f(at("waterLine"), ...(scene.water?.under ?? ([0, 0] as const)));
      for (let i = 0; i < 3; i += 1) {
        const part = scene.sway?.[i];
        gl.uniform4f(at(`zone[${i}]`), ...(part?.zone ?? ([0, 0, 0, 0] as const)));
        gl.uniform4f(at(`sway[${i}]`), part?.from[0] ?? 0, part?.from[1] ?? 0, part?.amount ?? 0, part?.speed ?? 0);
      }
      const fit = at("fit");
      const clock = at("t");

      const measure = () => {
        const { clientWidth, clientHeight } = canvas;
        if (!clientWidth || !clientHeight) return;
        const sharp = Math.min(window.devicePixelRatio || 1, 1.75);
        canvas.width = Math.min(1600, Math.round(clientWidth * sharp));
        canvas.height = Math.round((canvas.width * clientHeight) / clientWidth);
        gl.viewport(0, 0, canvas.width, canvas.height);
        // The same crop the <img> has: object-fit: cover, at its focus.
        const box = clientWidth / clientHeight;
        const own = image.naturalWidth / image.naturalHeight;
        const wide = own > box ? box / own : 1;
        const tall = own > box ? 1 : own / box;
        const [x, y] = getComputedStyle(image).objectPosition.split(" ").map((part) => parseFloat(part) / 100);
        gl.uniform4f(fit, (1 - wide) * (x || 0), (1 - tall) * (y || 0), wide, tall);
      };
      const sizes = new ResizeObserver(measure);
      sizes.observe(canvas);
      measure();

      const rest = whileSeen(canvas, (seconds) => {
        gl.uniform1f(clock, seconds);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        canvas.dataset.live = "true";
      });
      return () => {
        rest();
        sizes.disconnect();
      };
    };

    // The graphics chip is held only while the picture is on the screen, and given
    // back after: a phone has little to give. And never before the browser has
    // unpacked the photograph: handed one it had not drawn yet, from below the
    // screen, Safari's engine froze and then closed the page.
    const begin = () => {
      if (gone || !image.naturalWidth) return;
      let out: (() => void) | null = null;
      let seen = false;
      let handle: WEBGL_lose_context | null = null;
      // Building it takes a moment of the phone's whole attention, and a guest who has
      // just reached this photograph is reading the words being written beside it. Those
      // finish first. (On the first screen the wait has already been had, below.)
      const patience = canvas.closest(".ws-hero") ? 0 : 2400;
      let turn = 0;

      const put = () => {
        out?.();
        out = null;
        // The still photograph underneath is what shows from here.
        delete canvas.dataset.live;
      };
      const lost = (event: Event) => {
        // Without this the browser never gives it back.
        event.preventDefault();
        put();
        // Back on the screen before the loss was even told: ask once it is over.
        if (seen) window.setTimeout(() => seen && handle?.restoreContext(), 0);
      };
      const restored = () => {
        if (seen && !out) out = light();
      };
      canvas.addEventListener("webglcontextlost", lost);
      canvas.addEventListener("webglcontextrestored", restored);

      const take = async () => {
        await image.decode().catch(() => {});
        if (gone || !seen || out) return;
        if (handle && canvas.getContext("webgl")?.isContextLost()) {
          handle.restoreContext();
          return;
        }
        out = light();
        handle ??= canvas.getContext("webgl")?.getExtension("WEBGL_lose_context") ?? null;
      };

      // Not in the middle of anything still arriving: words being written, a picture
      // being uncovered. They would stop dead while this is built.
      const settled = () => {
        if (document.getAnimations().some(arriving)) turn = window.setTimeout(settled, 500);
        else void take();
      };

      const watch = new IntersectionObserver(([entry]) => {
        seen = entry.isIntersecting;
        window.clearTimeout(turn);
        if (seen) turn = window.setTimeout(settled, patience);
        else if (out) {
          put();
          handle?.loseContext();
        }
      });
      watch.observe(canvas);

      stop = () => {
        seen = false;
        window.clearTimeout(turn);
        watch.disconnect();
        canvas.removeEventListener("webglcontextlost", lost);
        canvas.removeEventListener("webglcontextrestored", restored);
        put();
        handle?.loseContext();
      };
    };

    // A photograph still being uncovered (arrivals.tsx) is left to open first. On a
    // slow phone, building this in that same second is what makes it open in jerks.
    const veil = canvas.parentElement;
    const opened = (event: AnimationEvent) => {
      if (event.target !== veil) return;
      veil?.removeEventListener("animationend", opened);
      begin();
    };
    const start = () => {
      const opening =
        veil?.dataset.arrive === "wait" ||
        (veil?.dataset.arrive === "go" && veil.getAnimations().some((one) => one.playState === "running"));
      if (opening) veil?.addEventListener("animationend", opened);
      else begin();
    };

    // After the photograph has come to rest, so the two are never seen apart.
    const cover = canvas.closest(".ws-hero")?.querySelector<HTMLElement>(".ws-opening:not([hidden])");
    const wait = window.setTimeout(
      () => {
        if (image.complete) start();
        else image.addEventListener("load", start, { once: true });
      },
      cover ? 4200 : 2000,
    );
    return () => {
      gone = true;
      window.clearTimeout(wait);
      image.removeEventListener("load", start);
      veil?.removeEventListener("animationend", opened);
      stop();
    };
  }, [scene]);

  return <canvas ref={ref} className="ws-living" aria-hidden="true" />;
}
