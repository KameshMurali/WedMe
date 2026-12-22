import { type Prisma } from "@prisma/client";
import { cache } from "react";

import { reservedSlugs, sectionLabels, sectionOrder } from "@/lib/constants";
import type { ReadinessInput } from "@/lib/readiness";
import { findTemplateByKey } from "@/lib/template-registry";
import { slugify } from "@/lib/utils";
import { prisma } from "@/server/prisma";
import {
  demoDashboardSite,
  demoDashboardSummary,
  isDemoSiteId,
  isDemoSiteSlug,
  isDemoUserId,
} from "@/server/services/demo-site";
import { ensureTemplatePresetByKey } from "@/server/services/template-presets";

// Lightweight include for public site rendering — excludes RSVP responses,
// guest uploads, messages, and analytics that buildSnapshot() never reads.
// Cuts the DB payload for every public page load significantly.
export const publicWeddingSiteInclude = {
  couple: true,
  templatePreset: true,
  theme: true,
  publishSettings: true,
  sectionConfigs: {
    orderBy: { position: "asc" },
  },
  storyMilestones: {
    orderBy: { sortOrder: "asc" },
  },
  events: {
    orderBy: { sortOrder: "asc" },
  },
  scheduleItems: {
    orderBy: { sortOrder: "asc" },
  },
  tidbits: {
    orderBy: { sortOrder: "asc" },
  },
  faqItems: {
    orderBy: { sortOrder: "asc" },
  },
  travelGuideItems: {
    orderBy: { sortOrder: "asc" },
  },
  dressCodeGuides: {
    include: {
      event: true,
    },
    orderBy: { sortOrder: "asc" },
  },
  mediaAssets: {
    orderBy: { sortOrder: "asc" },
  },
  embeddedVideos: {
    orderBy: { sortOrder: "asc" },
  },
  registryLinks: {
    orderBy: { sortOrder: "asc" },
  },
} satisfies Prisma.WeddingSiteInclude;

// Full include for dashboard/admin contexts that need RSVP and upload data.
export const weddingSiteInclude = {
  ...publicWeddingSiteInclude,
  inviteGroups: {
    include: {
      guests: true,
      responses: {
        include: {
          eventSelections: true,
        },
      },
    },
  },
  rsvpResponses: {
    include: {
      eventSelections: {
        include: {
          event: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  },
  guestUploads: {
    include: {
      event: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  },
  guestMessages: {
    orderBy: {
      createdAt: "desc",
    },
  },
  // analyticsEvents is deliberately NOT included. Nothing reads
  // `record.analyticsEvents` anywhere — the dashboard's numbers come from
  // `prisma.analyticsEvent.count()` in getDashboardSummary below — so loading
  // the relation sorted every row of the site's analytics table into memory on
  // every publish and every dashboard load, then dropped it. With the public
  // write endpoint now rate-limited the table is bounded, but an unbounded
  // read of a guest-writable table on the couple's own publish path is the
  // wrong shape regardless. Add a `take` here if a consumer ever needs rows.
} satisfies Prisma.WeddingSiteInclude;

const editableWeddingSiteSelect = {
  id: true,
  slug: true,
  headline: true,
  couple: {
    select: {
      id: true,
      partnerOneName: true,
      partnerTwoName: true,
    },
  },
} satisfies Prisma.WeddingSiteSelect;

const workspaceShellSelect = {
  id: true,
  slug: true,
  brandName: true,
  couple: {
    select: {
      partnerOneName: true,
      partnerTwoName: true,
    },
  },
  publishSettings: {
    select: {
      status: true,
    },
  },
} satisfies Prisma.WeddingSiteSelect;

const dashboardOverviewSelect = {
  id: true,
  rsvpResponses: {
    select: {
      id: true,
      guestName: true,
      status: true,
      attendeeCount: true,
    },
    orderBy: {
      createdAt: "desc",
    },
    take: 5,
  },
} satisfies Prisma.WeddingSiteSelect;

const templateSettingsSelect = {
  templatePreset: {
    select: {
      key: true,
    },
  },
  theme: {
    select: {
      paletteKey: true,
      headingFontKey: true,
      bodyFontKey: true,
      primaryColor: true,
      accentColor: true,
      backgroundColor: true,
      surfaceColor: true,
      textColor: true,
      mutedColor: true,
      borderRadius: true,
      buttonVariant: true,
      shadowStyle: true,
    },
  },
} satisfies Prisma.WeddingSiteSelect;

const contentEditorSelect = {
  slug: true,
  storyMilestones: {
    select: {
      title: true,
      shortLabel: true,
      eventDateLabel: true,
      description: true,
      imageUrl: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  tidbits: {
    select: {
      title: true,
      body: true,
      category: true,
      iconKey: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  faqItems: {
    select: {
      question: true,
      answer: true,
      category: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  travelGuideItems: {
    select: {
      category: true,
      title: true,
      description: true,
      url: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  dressCodeGuides: {
    select: {
      eventId: true,
      title: true,
      guidance: true,
      inspirationImage: true,
      palette: true,
      event: {
        select: {
          id: true,
          title: true,
        },
      },
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  events: {
    select: {
      id: true,
      title: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  embeddedVideos: {
    select: {
      title: true,
      typeLabel: true,
      youtubeUrl: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  registryLinks: {
    select: {
      label: true,
      url: true,
      category: true,
      note: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
} satisfies Prisma.WeddingSiteSelect;

const eventsEditorSelect = {
  id: true,
  slug: true,
  events: {
    select: {
      id: true,
      title: true,
      subtitle: true,
      description: true,
      startDateTime: true,
      endDateTime: true,
      dayLabel: true,
      locationName: true,
      fullAddress: true,
      googleMapsUrl: true,
      dressCode: true,
      notes: true,
      imageUrl: true,
      rsvpRequired: true,
      audience: true,
      contactName: true,
      contactPhone: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
  scheduleItems: {
    select: {
      title: true,
      category: true,
      description: true,
      startDateTime: true,
      endDateTime: true,
      dayLabel: true,
      locationName: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  },
} satisfies Prisma.WeddingSiteSelect;

const rsvpManagerSelect = {
  slug: true,
  couple: {
    select: {
      partnerOneName: true,
      partnerTwoName: true,
    },
  },
  rsvpResponses: {
    select: {
      id: true,
      guestName: true,
      guestEmail: true,
      guestPhone: true,
      status: true,
      attendeeCount: true,
      inviteCode: true,
      guestSide: true,
      mealPreference: true,
      accessibilityNeeds: true,
      accommodationNeeds: true,
      specialRequests: true,
      travelNotes: true,
      noteToCouple: true,
      createdAt: true,
      eventSelections: {
        select: {
          id: true,
          status: true,
          event: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  },
} satisfies Prisma.WeddingSiteSelect;

const uploadManagerSelect = {
  guestUploads: {
    select: {
      id: true,
      caption: true,
      submitterName: true,
      message: true,
      type: true,
      status: true,
      // Couples need to see what they're approving — surface the media URL,
      // external link, mime, size, and submission timestamp.
      url: true,
      externalUrl: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
      event: {
        select: {
          title: true,
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  },
  guestMessages: {
    select: {
      id: true,
      authorName: true,
      visibility: true,
      status: true,
      message: true,
      feedback: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  },
} satisfies Prisma.WeddingSiteSelect;

const settingsSiteSelect = {
  id: true,
  slug: true,
  brandName: true,
  couple: {
    select: {
      partnerOneName: true,
      partnerTwoName: true,
    },
  },
  headline: true,
  subtitle: true,
  tagline: true,
  weddingDate: true,
  locationSummary: true,
  heroImageUrl: true,
  heroVideoUrl: true,
  seoTitle: true,
  seoDescription: true,
  ogImageUrl: true,
  canonicalUrl: true,
  publishSettings: {
    select: {
      visibility: true,
      status: true,
      noIndex: true,
      isRsvpOpen: true,
      isUploadsOpen: true,
      isMessagesOpen: true,
    },
  },
} satisfies Prisma.WeddingSiteSelect;

export type PublicWeddingSiteRecord = Prisma.WeddingSiteGetPayload<{
  include: typeof publicWeddingSiteInclude;
}>;

export type WeddingSiteRecord = Prisma.WeddingSiteGetPayload<{
  include: typeof weddingSiteInclude;
}>;

export type EditableWeddingSiteRecord = Prisma.WeddingSiteGetPayload<{
  select: typeof editableWeddingSiteSelect;
}>;

export type WorkspaceShellRecord = Prisma.WeddingSiteGetPayload<{
  select: typeof workspaceShellSelect;
}>;

function toTitleCase(value: string) {
  return value
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function getFallbackProfile(email: string) {
  const localPart = email.split("@")[0] ?? "celebration";
  const title = toTitleCase(localPart) || "Celebration";
  const partnerOneName = title;
  const partnerTwoName = "Partner";
  const brandName = `${partnerOneName} & ${partnerTwoName}`;
  const weddingDate = new Date();
  weddingDate.setMonth(weddingDate.getMonth() + 6);

  return {
    partnerOneName,
    partnerTwoName,
    brandName,
    weddingDate,
  };
}

async function createAvailableSlug(
  transaction: Prisma.TransactionClient,
  preferredValue: string,
) {
  const normalizedBase = slugify(preferredValue).replace(/_/g, "-");
  const fallbackBase = normalizedBase.length >= 3 ? normalizedBase : "wedding-site";
  const base = reservedSlugs.includes(fallbackBase) ? `${fallbackBase}-site` : fallbackBase;

  for (let index = 0; index < 25; index += 1) {
    const candidate = index === 0 ? base : `${base}-${index + 1}`;
    const existing = await transaction.weddingSite.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }
  }

  return `${base}-${Date.now().toString(36).slice(-6)}`;
}

async function bootstrapWorkspaceForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      couple: true,
    },
  });

  if (!user) {
    return null;
  }

  const template = findTemplateByKey("classic-elegant");

  return prisma.$transaction(async (transaction: Prisma.TransactionClient) => {
    const existingSite = await transaction.weddingSite.findFirst({
      where: {
        couple: {
          primaryUserId: userId,
        },
      },
      select: {
        id: true,
      },
    });

    if (existingSite) {
      return existingSite;
    }

    const templatePreset = await ensureTemplatePresetByKey(template.key, transaction);
    const fallbackProfile = getFallbackProfile(user.email);
    const couple =
      user.couple ??
      (await transaction.couple.create({
        data: {
          primaryUserId: user.id,
          partnerOneName: fallbackProfile.partnerOneName,
          partnerTwoName: fallbackProfile.partnerTwoName,
          brandName: fallbackProfile.brandName,
          weddingDate: fallbackProfile.weddingDate,
        },
      }));

    const weddingDate = couple.weddingDate ?? fallbackProfile.weddingDate;
    const slug = await createAvailableSlug(
      transaction,
      couple.brandName || `${couple.partnerOneName}-${couple.partnerTwoName}`,
    );

    return transaction.weddingSite.create({
      data: {
        coupleId: couple.id,
        templatePresetId: templatePreset.id,
        slug,
        brandName: couple.brandName,
        headline: `${couple.partnerOneName} & ${couple.partnerTwoName} are getting married`,
        subtitle:
          "A joyful celebration filled with family, rituals, music, and beautiful memories.",
        tagline: "Welcome to our wedding website",
        weddingDate,
        locationSummary: "Location details coming soon",
        theme: {
          create: template.themeDefaults,
        },
        publishSettings: {
          create: {
            status: "DRAFT",
            visibility: "PUBLIC",
            isRsvpOpen: true,
            isUploadsOpen: true,
            isMessagesOpen: true,
            lastDraftSavedAt: new Date(),
          },
        },
        sectionConfigs: {
          create: sectionOrder.map((type, index) => ({
            type,
            label: sectionLabels[type],
            position: index,
            enabled: true,
          })),
        },
      },
      select: {
        id: true,
      },
    });
  });
}

async function ensureWeddingSiteIdForUserImpl(userId: string) {
  // This is the single choke point for eleven dashboard resolvers, so it is
  // where a falsy userId has to die. The signature says `string`, but the value
  // originates in a JWT and TypeScript cannot enforce it across that boundary.
  //
  // Prisma STRIPS `undefined` filter fields rather than rejecting them, so
  // `where: { couple: { primaryUserId: undefined } }` does not match nothing —
  // it drops the join entirely. Measured against Postgres 16:
  //
  //   SELECT "WeddingSite"."id" FROM "WeddingSite" WHERE 1=1 LIMIT $1 OFFSET $2
  //
  // which returned a DIFFERENT tenant's site. Falling through to
  // bootstrapWorkspaceForUser would be no better: it would mint a workspace for
  // a user that does not exist. Refuse before either query runs.
  if (typeof userId !== "string" || userId.length === 0) {
    console.error("ensureWeddingSiteIdForUser called without a userId; refusing to resolve a tenant");
    return null;
  }

  if (isDemoUserId(userId)) {
    return demoDashboardSite.id;
  }

  try {
    const site = await prisma.weddingSite.findFirst({
      where: {
        couple: {
          primaryUserId: userId,
        },
      },
      select: {
        id: true,
      },
    });

    if (site) {
      return site.id;
    }
  } catch (error) {
    console.error("ensureWeddingSiteIdForUser lookup failed", error);
  }

  try {
    const createdSite = await bootstrapWorkspaceForUser(userId);
    return createdSite?.id ?? null;
  } catch (error) {
    console.error("bootstrapWorkspaceForUser failed", error);
    return null;
  }
}

const loadWeddingSiteIdForUser = cache(async (userId: string) => ensureWeddingSiteIdForUserImpl(userId));

async function ensureWeddingSiteIdForUser(userId: string) {
  return loadWeddingSiteIdForUser(userId);
}

export async function getWeddingSiteBySlug(slug: string) {
  // Slugs are always stored lowercase (see slugify()), but guests may open a
  // shared/typed URL with different casing (e.g. /KAMMON). Normalize so the
  // lookup is case-insensitive instead of dead-ending on a 404.
  const normalizedSlug = slug.trim().toLowerCase();
  try {
    const site = await prisma.weddingSite.findUnique({
      where: { slug: normalizedSlug },
      include: publicWeddingSiteInclude,
    });

    return site ?? (isDemoSiteSlug(normalizedSlug) ? (demoDashboardSite as unknown as PublicWeddingSiteRecord) : null);
  } catch (error) {
    console.error("getWeddingSiteBySlug failed", error);
    return isDemoSiteSlug(normalizedSlug) ? (demoDashboardSite as unknown as PublicWeddingSiteRecord) : null;
  }
}

export async function ensureWeddingSiteForUser(userId: string) {
  return ensureWeddingSiteIdForUser(userId);
}

export async function getEditableWeddingSiteForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as EditableWeddingSiteRecord;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: editableWeddingSiteSelect,
    });
  } catch (error) {
    console.error("getEditableWeddingSiteForUser failed", error);
    return null;
  }
}

export async function getWorkspaceShellForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as WorkspaceShellRecord;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: workspaceShellSelect,
    });
  } catch (error) {
    console.error("getWorkspaceShellForUser failed", error);
    return null;
  }
}

export async function getDashboardOverviewForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as Prisma.WeddingSiteGetPayload<{
      select: typeof dashboardOverviewSelect;
    }>;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: dashboardOverviewSelect,
    });
  } catch (error) {
    console.error("getDashboardOverviewForUser failed", error);
    return null;
  }
}

// Lightweight counts + flags feeding the readiness score. Kept separate from
// the overview select so the dashboard card doesn't pull full relations.
export async function getReadinessInputForUser(userId: string): Promise<ReadinessInput | null> {
  if (isDemoUserId(userId)) {
    const publish = demoDashboardSite.publishSettings;
    return {
      eventCount: demoDashboardSite.events.length,
      storyCount: demoDashboardSite.storyMilestones.length,
      galleryCount: demoDashboardSite.mediaAssets.filter((asset) => asset.category === "GALLERY").length,
      dressCodeCount: demoDashboardSite.dressCodeGuides.length,
      hasHeroImage: Boolean(demoDashboardSite.heroImageUrl),
      status: publish.status,
      isRsvpOpen: publish.isRsvpOpen,
      publishedAt: publish.publishedAt,
      lastDraftSavedAt: publish.lastDraftSavedAt,
    };
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    const site = await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: {
        heroImageUrl: true,
        publishSettings: {
          select: {
            status: true,
            isRsvpOpen: true,
            publishedAt: true,
            lastDraftSavedAt: true,
          },
        },
        _count: {
          select: {
            events: true,
            storyMilestones: true,
            dressCodeGuides: true,
            mediaAssets: { where: { category: "GALLERY" } },
          },
        },
      },
    });

    if (!site) {
      return null;
    }

    return {
      eventCount: site._count.events,
      storyCount: site._count.storyMilestones,
      galleryCount: site._count.mediaAssets,
      dressCodeCount: site._count.dressCodeGuides,
      hasHeroImage: Boolean(site.heroImageUrl),
      status: site.publishSettings?.status ?? "DRAFT",
      isRsvpOpen: site.publishSettings?.isRsvpOpen ?? false,
      publishedAt: site.publishSettings?.publishedAt ?? null,
      lastDraftSavedAt: site.publishSettings?.lastDraftSavedAt ?? null,
    };
  } catch (error) {
    console.error("getReadinessInputForUser failed", error);
    return null;
  }
}

export async function getTemplateSettingsForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as Prisma.WeddingSiteGetPayload<{
      select: typeof templateSettingsSelect;
    }>;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: templateSettingsSelect,
    });
  } catch (error) {
    console.error("getTemplateSettingsForUser failed", error);
    return null;
  }
}

export async function getContentEditorSiteForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as Prisma.WeddingSiteGetPayload<{
      select: typeof contentEditorSelect;
    }>;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: contentEditorSelect,
    });
  } catch (error) {
    console.error("getContentEditorSiteForUser failed", error);
    return null;
  }
}

export async function getEventsEditorSiteForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as Prisma.WeddingSiteGetPayload<{
      select: typeof eventsEditorSelect;
    }>;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: eventsEditorSelect,
    });
  } catch (error) {
    console.error("getEventsEditorSiteForUser failed", error);
    return null;
  }
}

export async function getRsvpManagerSiteForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as Prisma.WeddingSiteGetPayload<{
      select: typeof rsvpManagerSelect;
    }>;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: rsvpManagerSelect,
    });
  } catch (error) {
    console.error("getRsvpManagerSiteForUser failed", error);
    return null;
  }
}

export async function getUploadManagerSiteForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as Prisma.WeddingSiteGetPayload<{
      select: typeof uploadManagerSelect;
    }>;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: uploadManagerSelect,
    });
  } catch (error) {
    console.error("getUploadManagerSiteForUser failed", error);
    return null;
  }
}

export async function getSettingsSiteForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as Prisma.WeddingSiteGetPayload<{
      select: typeof settingsSiteSelect;
    }>;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      select: settingsSiteSelect,
    });
  } catch (error) {
    console.error("getSettingsSiteForUser failed", error);
    return null;
  }
}

export async function getWeddingSiteForUser(userId: string) {
  if (isDemoUserId(userId)) {
    return demoDashboardSite as unknown as WeddingSiteRecord;
  }

  const siteId = await ensureWeddingSiteIdForUser(userId);
  if (!siteId) {
    return null;
  }

  try {
    return await prisma.weddingSite.findUnique({
      where: { id: siteId },
      include: weddingSiteInclude,
    });
  } catch (error) {
    console.error("getWeddingSiteForUser failed", error);
    return null;
  }
}

export async function getDashboardSummary(siteId: string) {
  if (isDemoSiteId(siteId)) {
    return demoDashboardSummary;
  }

  // Settle each metric independently so a single transient query failure
  // doesn't zero out the entire dashboard and make a populated workspace look empty.
  const [rsvpCount, attendingSum, uploadCount, messageCount, pageViews] = await Promise.allSettled([
    prisma.rSVPResponse.count({ where: { weddingSiteId: siteId } }),
    prisma.rSVPResponse.aggregate({
      where: {
        weddingSiteId: siteId,
        status: "ATTENDING",
      },
      _sum: {
        attendeeCount: true,
      },
    }),
    prisma.guestUpload.count({ where: { weddingSiteId: siteId } }),
    prisma.guestMessage.count({ where: { weddingSiteId: siteId } }),
    prisma.analyticsEvent.count({
      where: {
        weddingSiteId: siteId,
        type: "PAGE_VIEW",
      },
    }),
  ]);

  const settledCount = (result: PromiseSettledResult<number>) =>
    result.status === "fulfilled" ? result.value : 0;

  if (
    [rsvpCount, attendingSum, uploadCount, messageCount, pageViews].some(
      (result) => result.status === "rejected",
    )
  ) {
    console.error("getDashboardSummary: one or more metrics failed to load", {
      rsvpCount: rsvpCount.status,
      attendingSum: attendingSum.status,
      uploadCount: uploadCount.status,
      messageCount: messageCount.status,
      pageViews: pageViews.status,
    });
  }

  return {
    rsvpCount: settledCount(rsvpCount),
    attendingCount:
      attendingSum.status === "fulfilled" ? attendingSum.value._sum.attendeeCount ?? 0 : 0,
    uploadCount: settledCount(uploadCount),
    messageCount: settledCount(messageCount),
    pageViews: settledCount(pageViews),
  };
}
