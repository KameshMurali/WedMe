"use client";

import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
}: {
  src: string;
  alt: string;
  focus: string;
  sizes: string;
  videoUrl?: string | null;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(true);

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
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || connection?.saveData) return;
    video.muted = true;
    void video.play().catch(() => undefined);
  }, []);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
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
      {videoUrl ? (
        <>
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
          <button type="button" className="ws-film-toggle" onClick={toggle}>
            {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            <span className="sr-only">{paused ? "Play the film" : "Pause the film"}</span>
          </button>
        </>
      ) : null}
    </>
  );
}
