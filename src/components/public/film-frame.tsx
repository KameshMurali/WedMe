"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { useState } from "react";

import { getYoutubeThumbnail } from "@/lib/youtube";

// A still until it is asked for. Five embedded players on one page is several
// megabytes of somebody else's script before a guest has read the date.
export function FilmFrame({ title, youtubeId, thumbnailUrl }: { title: string; youtubeId: string; thumbnailUrl: string | null }) {
  const [playing, setPlaying] = useState(false);
  // YouTube only makes the large still for some videos. The medium one is
  // always there, unless the film itself has gone: then no picture at all rather
  // than a broken one.
  const [still, setStill] = useState<string | null>(thumbnailUrl || getYoutubeThumbnail(youtubeId));
  const medium = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
  return (
    <div className="ws-film">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
          title={title}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)}>
          {still ? (
            <Image
              src={still}
              onError={() => setStill(still === medium ? null : medium)}
              alt=""
              fill
              sizes="(min-width: 900px) 50vw, 92vw"
              className="ws-cover-fit"
            />
          ) : null}
          <span className="ws-film-play">
            <Play aria-hidden="true" />
          </span>
          <span className="sr-only">Play {title}</span>
        </button>
      )}
    </div>
  );
}
