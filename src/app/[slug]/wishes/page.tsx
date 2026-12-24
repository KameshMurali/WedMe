import type { Metadata } from "next";

import { GuestMessageForm } from "@/components/forms/guest-message-form";
import { PageTitle } from "@/components/public/sections";
import { SiteShell } from "@/components/public/site-shell";
import { getApprovedGuestMessagesBySlug } from "@/server/repositories/guest-engagement";
import { leaveMissingSite } from "@/server/services/site-access";
import { getPublishedSiteSnapshot } from "@/server/services/site-snapshot";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const snapshot = await getPublishedSiteSnapshot(slug);
  if (!snapshot) return {};
  return {
    title: `Wishes for ${snapshot.site.coupleNames} | ToNewBeginning`,
    description: `Leave a message, blessing, or heartfelt memory for ${snapshot.site.coupleNames} on their wedding day. Public messages appear in the couple's guestbook wall.`,
    alternates: { canonical: `/${slug}/wishes` },
  };
}

export default async function WishesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [snapshot, messages] = await Promise.all([
    getPublishedSiteSnapshot(slug),
    getApprovedGuestMessagesBySlug(slug),
  ]);

  if (!snapshot) return leaveMissingSite(slug);

  return (
    <SiteShell snapshot={snapshot} activeHref={`/${slug}/wishes`}>
      <PageTitle title="Wishes">A few words for us, now or after the day.</PageTitle>
      <section className="ws-section">
        <div className="ws-wrap">
          <GuestMessageForm slug={slug} isOpen={snapshot.publish.isMessagesOpen} />
        </div>
      </section>
      {messages.length ? (
        <section className="ws-section">
          <div className="ws-wrap">
            <h2>From our guests</h2>
            <ul className="ws-notes">
              {messages.map((message) => (
                <li key={message.id}>
                  {/* message.feedback is written to the couple alone, and is
                      never printed here. */}
                  <blockquote>{message.message}</blockquote>
                  <cite>{message.authorName}</cite>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </SiteShell>
  );
}
