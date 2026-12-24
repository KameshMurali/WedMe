import type { Metadata } from "next";
import Image from "next/image";

import { GuestUploadForm } from "@/components/forms/guest-upload-form";
import { PageTitle } from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { getApprovedGuestUploadsBySlug } from "@/server/repositories/guest-engagement";
import { leaveMissingSite } from "@/server/services/site-access";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";
import { directBlobUploadsEnabled } from "@/server/storage/upload-config";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return {};
  return {
    title: `Guest Memories | ${snapshot.site.coupleNames}'s Wedding`,
    description: `Share your photos, clips, and moments from ${snapshot.site.coupleNames}'s wedding. Guest uploads are moderated by the couple and displayed in a shared memories wall.`,
    alternates: { canonical: `/${slug}/memories` },
  };
}

export default async function MemoriesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [snapshot, uploads] = await Promise.all([
    getPublishedSiteSnapshot(slug),
    getApprovedGuestUploadsBySlug(slug),
  ]);

  if (!snapshot) return leaveMissingSite(slug);

  return (
    <SiteShell snapshot={snapshot} activeHref={`/${slug}/memories`}>
      <PageTitle title="Share your photographs">
        The moments you caught are the ones we missed. Send us as many as you like.
      </PageTitle>
      <section className="ws-section">
        <div className="ws-wrap">
          <GuestUploadForm
            slug={slug}
            isOpen={snapshot.publish.isUploadsOpen}
            events={snapshot.events.map((event) => ({ id: event.id, title: event.title }))}
            useSignedUploads={directBlobUploadsEnabled}
          />
        </div>
      </section>
      {uploads.length ? (
        <section className="ws-section">
          <div className="ws-wrap">
            <h2>From our guests</h2>
            <ul className="ws-memories">
              {uploads.map((upload) => (
                <li key={upload.id}>
                  {upload.url ? (
                    <div className="ws-memories-media">
                      {upload.type === "IMAGE" ? (
                        <Image
                          src={upload.url}
                          alt={upload.caption ?? `Shared by ${upload.submitterName}`}
                          fill
                          sizes="(min-width: 640px) 33vw, 92vw"
                          className="ws-cover-fit"
                        />
                      ) : (
                        <video src={upload.url} controls playsInline preload="metadata" />
                      )}
                    </div>
                  ) : upload.externalUrl ? (
                    <a href={upload.externalUrl} target="_blank" rel="noreferrer nofollow" className="ws-link">
                      Watch their video
                    </a>
                  ) : null}
                  {upload.caption ? <p>{upload.caption}</p> : null}
                  {upload.message ? <p>{upload.message}</p> : null}
                  <p className="ws-event-sub">
                    {[upload.submitterName, upload.event?.title].filter(Boolean).join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </SiteShell>
  );
}
