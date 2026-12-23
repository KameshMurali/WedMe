"use client";

import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { LivingPhoto } from "@/components/public/living-photo";
import { motionAllowed } from "@/components/public/motion-gate";
import type { LivingScene } from "@/lib/template-motion";

// The opening picture: a still, and the couple's film over it when there is one.
//
// The still is always rendered, so a film that is slow, blocked or missing
// costs the guest nothing. The film only starts once the page is running, never
// for someone who has asked for less motion or to save data, and always has a
// pause button.
export function HeroMedia({
  src,
  alt,
  focus,
  sizes,
  videoUrl,
  scene,
}: {
  src: string;
  alt: string;
  focus: string;
  sizes: string;
  videoUrl?: string | null;
  scene?: LivingScene;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(true);
  // The petals and lights around the picture move too, so without a film there
  // is still something to pause.
  const [moving, setMoving] = useState(false);

  // Most uploads are phone photographs taken upright. A wide band would cut
  // two standing people down to a strip, so the layouts that use one turn into
  // two columns when the picture is taller than it is wide.
  function noteShape(width: number, height: number) {
    if (!width || !height) return;
    const hero = (imageRef.current ?? videoRef.current)?.closest<HTMLElement>(".ws-hero");
    if (hero) hero.dataset.orient = height > width * 1.05 ? "portrait" : "landscape";
  }

  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete) noteShape(image.naturalWidth, image.naturalHeight);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!motionAllowed()) return;
    video.muted = true;
    void video.play().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (videoUrl || !motionAllowed()) return;
    // Told after the first paint: the server cannot know what this guest wants.
    const told = window.setTimeout(() => {
      setMoving(true);
      setPaused(false);
    }, 0);
    return () => window.clearTimeout(told);
  }, [videoUrl]);

  // One button for everything that moves by itself: the film when there is one,
  // and what is in the air (motion-gate.ts reads this off the outer element).
  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const video = videoRef.current;
    const still = !paused;
    const site = event.currentTarget.closest<HTMLElement>(".ws");
    if (site) site.dataset.still = String(still);
    if (!video) setPaused(still);
    else if (still) video.pause();
    else void video.play().catch(() => undefined);
  }

  return (
    <>
      <Image
        ref={imageRef}
        src={src}
        alt={alt}
        fill
        priority
        sizes={sizes}
        className="ws-cover-fit"
        style={{ objectPosition: focus }}
        onLoad={(event) => {
          if (!videoUrl) noteShape(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
        }}
      />
      {scene ? <LivingPhoto scene={scene} /> : null}
      {videoUrl ? (
        <video
          ref={videoRef}
          src={videoUrl}
          muted
          loop
          playsInline
          preload="metadata"
          className="ws-cover-fit ws-hero-film"
          data-ready={ready}
          aria-hidden="true"
          onLoadedMetadata={(event) => noteShape(event.currentTarget.videoWidth, event.currentTarget.videoHeight)}
          onPlaying={() => {
            setReady(true);
            setPaused(false);
          }}
          onPause={() => setPaused(true)}
        />
      ) : null}
      {videoUrl || moving ? (
        <button type="button" className="ws-film-toggle" data-quiet={!videoUrl} onClick={toggle}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          <span className="sr-only">
            {videoUrl ? (paused ? "Play the film" : "Pause the film") : paused ? "Play the animation" : "Pause the animation"}
          </span>
        </button>
      ) : null}
    </>
  );
}
