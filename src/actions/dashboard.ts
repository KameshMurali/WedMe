"use server";

import { type Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { initialActionState, type ActionState } from "@/lib/action-state";
import { sectionLabels, sectionOrder } from "@/lib/constants";
import {
  dressCodeInputSchema,
  eventInputSchema,
  faqInputSchema,
  publishSettingsSchema,
  registryLinkInputSchema,
  scheduleItemInputSchema,
  siteBasicsSchema,
  storyMilestoneInputSchema,
  templateSelectionSchema,
  tidbitInputSchema,
  travelGuideInputSchema,
  youtubeVideoSchema,
} from "@/lib/validations/engagement";
import { matchEvents } from "@/lib/event-matching";
import { workspaceFeedbackSchema } from "@/lib/validations/feedback";
import { findContentPack, materialisePackEvents } from "@/lib/content-packs";
import { isPremiumTemplate } from "@/lib/template-registry";
import { hashPassword } from "@/server/auth/password";
import { requireUser } from "@/server/auth/session";
import { prisma } from "@/server/prisma";
import { getEditableWeddingSiteForUser, getWeddingSiteForUser } from "@/server/repositories/wedding-site";
import { demoWorkspaceReadOnlyMessage, isDemoSiteId } from "@/server/services/demo-site";
import {
  canUsePremiumDesign,
  effectiveEventCap,
  getEffectivePlanForUser,
  getPlanLimits,
} from "@/server/services/plan";
import { buildPublishSnapshot } from "@/server/services/site-snapshot";
import { ensureTemplatePresetByKey } from "@/server/services/template-presets";
import { extractYoutubeId, getYoutubeThumbnail } from "@/lib/youtube";

function touchSite(siteId: string) {
  return prisma.publishSettings.update({
    where: { weddingSiteId: siteId },
    data: { lastDraftSavedAt: new Date() },
  });
}

function revalidateDashboardPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/content");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/templates");
  revalidatePath("/dashboard/rsvps");
  revalidatePath("/dashboard/uploads");
  revalidatePath("/dashboard/preview");
}

// Scoped revalidation so a content edit doesn't needlessly invalidate the
// events/rsvps/uploads dashboards (and vice versa). All of these affect the
// draft preview, so it is always included.
function revalidateContentPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/content");
  revalidatePath("/dashboard/preview");
}

function revalidateEventsPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath("/dashboard/preview");
}

function revalidatePublicSitePaths(slug: string) {
  revalidatePath(`/${slug}`);
  revalidatePath(`/${slug}/story`);
  revalidatePath(`/${slug}/events`);
  revalidatePath(`/${slug}/schedule`);
  revalidatePath(`/${slug}/gallery`);
  revalidatePath(`/${slug}/experience`);
  revalidatePath(`/${slug}/rsvp`);
  revalidatePath(`/${slug}/memories`);
  revalidatePath(`/${slug}/wishes`);
  revalidatePath(`/${slug}/registry`);
}

function readOnlyDemoState(): ActionState {
  return { error: demoWorkspaceReadOnlyMessage };
}

function guardEditableSite(site: { id: string }): ActionState | null {
  return isDemoSiteId(site.id) ? readOnlyDemoState() : null;
}

export async function updateSiteBasicsAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const site = await getEditableWeddingSiteForUser(user.id);
  if (!site) return { error: "No wedding site was found for this account." };
  const readOnlyState = guardEditableSite(site);
  if (readOnlyState) return readOnlyState;

  const parsed = siteBasicsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please review the site basics form." };
  }

  const currentDefaultHeadline = `${site.couple.partnerOneName} & ${site.couple.partnerTwoName} are getting married`;
  const nextDefaultHeadline = `${parsed.data.partnerOneName} & ${parsed.data.partnerTwoName} are getting married`;
  const resolvedHeadline =
    parsed.data.headline === currentDefaultHeadline ? nextDefaultHeadline : parsed.data.headline;

  // Same shape as the headline above, for the same reason. The website name is
  // optional now, so blank falls back to the couple's names — and a name that
  // still matches the OLD default follows a partner rename instead of being
  // left stale, while anything the couple actually chose is left alone.
  const currentDefaultBrand = `${site.couple.partnerOneName} & ${site.couple.partnerTwoName}`;
  const nextDefaultBrand = `${parsed.data.partnerOneName} & ${parsed.data.partnerTwoName}`;
  const typedBrand = parsed.data.brandName.trim();
  const resolvedBrandName =
    !typedBrand || typedBrand === currentDefaultBrand ? nextDefaultBrand : typedBrand;

  await prisma.$transaction([
    prisma.couple.update({
      where: { id: site.couple.id },
      data: {
        partnerOneName: parsed.data.partnerOneName,
        partnerTwoName: parsed.data.partnerTwoName,
        brandName: resolvedBrandName,
        weddingDate: new Date(parsed.data.weddingDate),
      },
    }),
    prisma.weddingSite.update({
      where: { id: site.id },
      data: {
        brandName: resolvedBrandName,
        headline: resolvedHeadline,
        subtitle: parsed.data.subtitle || null,
        tagline: parsed.data.tagline || null,
        weddingDate: new Date(parsed.data.weddingDate),
        locationSummary: parsed.data.locationSummary || null,
        heroImageUrl: parsed.data.heroImageUrl || null,
        heroVideoUrl: parsed.data.heroVideoUrl || null,
        seoTitle: parsed.data.seoTitle || null,
        seoDescription: parsed.data.seoDescription || null,
        ogImageUrl: parsed.data.ogImageUrl || null,
        canonicalUrl: parsed.data.canonicalUrl || null,
        slug: parsed.data.slug,
      },
    }),
    touchSite(site.id),
  ]);

  revalidateDashboardPaths();
  return { success: "Site basics saved to draft." };
}

export async function updateTemplateThemeAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const parsed = templateSelectionSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Please review the template settings." };
    }

    const { templateKey, ...themeData } = parsed.data;

    // Premium templates are paid-only. Authoritative — the UI lock is
    // convenience, and this action is reachable directly with any key.
    if (isPremiumTemplate(templateKey)) {
      const planKey = await getEffectivePlanForUser(user, site.id);
      if (!canUsePremiumDesign(planKey)) {
        return {
          error: "That design is part of Together and Forever. Upgrade to unlock it.",
        };
      }
    }

    const template = await ensureTemplatePresetByKey(templateKey, prisma);

    await prisma.$transaction([
      prisma.weddingSite.update({
        where: { id: site.id },
        data: { templatePresetId: template.id },
      }),
      prisma.siteTheme.upsert({
        where: { weddingSiteId: site.id },
        update: themeData,
        create: {
          weddingSiteId: site.id,
          ...themeData,
        },
      }),
      touchSite(site.id),
    ]);

    revalidateDashboardPaths();
    return { success: "Template and theme settings saved." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save template settings.") };
  }
}

export async function updatePublishSettingsAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const site = await getEditableWeddingSiteForUser(user.id);
  if (!site) return { error: "No wedding site was found for this account." };
  const readOnlyState = guardEditableSite(site);
  if (readOnlyState) return readOnlyState;

  const parsed = publishSettingsSchema.safeParse({
    visibility: formData.get("visibility"),
    status: formData.get("status"),
    noIndex: formData.get("noIndex") === "on",
    isRsvpOpen: formData.get("isRsvpOpen") === "on",
    isUploadsOpen: formData.get("isUploadsOpen") === "on",
    isMessagesOpen: formData.get("isMessagesOpen") === "on",
    sitePassword: formData.get("sitePassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please review the publish settings." };
  }

  // Password protection + invite codes are a paid (Together/Forever) promise.
  // Only gate the *change into* a protected visibility — a site whose stored
  // visibility is already protected keeps working (grandfathered) so a plan
  // expiry never bricks an existing settings save.
  // Setting a password is also a change INTO protection, so it is gated on the
  // same terms. Previously only the visibility dropdown was checked while the
  // password write sat outside this block entirely, so a free account could
  // still set one.
  const isProtecting = parsed.data.visibility !== "PUBLIC" || Boolean(parsed.data.sitePassword);

  if (isProtecting) {
    const [planKey, currentSettings] = await Promise.all([
      getEffectivePlanForUser(user, site.id),
      prisma.publishSettings.findUnique({
        where: { weddingSiteId: site.id },
        select: { visibility: true, sitePasswordHash: true },
      }),
    ]);
    const changingVisibility = currentSettings?.visibility !== parsed.data.visibility;
    if (planKey === "hello" && (changingVisibility || parsed.data.sitePassword)) {
      return {
        error:
          "Password protection and invite-only access are part of the Together plan. Upgrade to protect your site.",
      };
    }
    // Without a password nobody can be let in, the couple's guests included.
    if (
      parsed.data.visibility === "PASSWORD_PROTECTED" &&
      !parsed.data.sitePassword &&
      !currentSettings?.sitePasswordHash
    ) {
      return { error: "Choose a site password first, so your guests can open the page." };
    }
  }

  await prisma.publishSettings.update({
    where: { weddingSiteId: site.id },
    data: {
      visibility: parsed.data.visibility,
      status: parsed.data.status,
      noIndex: parsed.data.noIndex,
      isRsvpOpen: parsed.data.isRsvpOpen,
      isUploadsOpen: parsed.data.isUploadsOpen,
      isMessagesOpen: parsed.data.isMessagesOpen,
      // Three cases, and the middle one used to be missing.
      //
      //   a password was typed        -> hash and store it
      //   blank, site not protected   -> CLEAR it
      //   blank, site still protected -> leave it alone
      //
      // This was previously `... : undefined` in every blank case, and Prisma
      // treats undefined as "don't touch", so once a password was set there was
      // no way for a couple to remove it: switching back to Public left the
      // hash sitting in the row forever. Leaving it alone while the site is
      // still protected is deliberate, so that saving an unrelated setting can
      // never silently unlock a site.
      sitePasswordHash: parsed.data.sitePassword
        ? await hashPassword(parsed.data.sitePassword)
        : parsed.data.visibility === "PASSWORD_PROTECTED"
          ? undefined
          : null,
      lastDraftSavedAt: new Date(),
    },
  });

  revalidateDashboardPaths();
  revalidatePublicSitePaths(site.slug);
  return { success: "Publish settings saved." };
}

export async function publishSiteAction() {
  const user = await requireUser();
  const site = await getWeddingSiteForUser(user.id);
  if (!site) return { error: "No wedding site was found for this account." };
  const readOnlyState = guardEditableSite(site);
  if (readOnlyState) return readOnlyState;

  const snapshot = buildPublishSnapshot(site);

  await prisma.publishSettings.update({
    where: { weddingSiteId: site.id },
    data: {
      status: "PUBLISHED",
      publishedSnapshot: snapshot,
      publishedAt: new Date(),
      lastDraftSavedAt: new Date(),
    },
  });

  revalidateDashboardPaths();
  revalidatePublicSitePaths(site.slug);
  return { success: "Your wedding site is now published." };
}

async function replaceCollection<T>(
  siteId: string,
  slug: string,
  items: T[],
  replace: (tx: Prisma.TransactionClient, items: T[]) => Promise<unknown>,
  revalidate: () => void = revalidateContentPaths,
) {
  await prisma.$transaction(async (transaction: Prisma.TransactionClient) => {
    await replace(transaction, items);
    await transaction.publishSettings.update({
      where: { weddingSiteId: siteId },
      data: { lastDraftSavedAt: new Date() },
    });
  });

  revalidate();
}

function parseJsonArray<T>(formData: FormData, key: string) {
  const raw = formData.get(key);
  if (typeof raw !== "string") {
    throw new Error("The submitted data payload was missing.");
  }

  return JSON.parse(raw) as T[];
}

function formatFieldLabel(pathSegment: PropertyKey | undefined) {
  if (typeof pathSegment !== "string") {
    return "Field";
  }

  return pathSegment
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
}

function formatIssueMessage(issue: z.ZodIssue) {
  if (issue.code === "too_small" && issue.origin === "string") {
    if (issue.minimum === 1) {
      return `${formatFieldLabel(issue.path[1])} is required.`;
    }

    return `${formatFieldLabel(issue.path[1])} must be at least ${issue.minimum} characters.`;
  }

  if (issue.code === "too_big" && issue.origin === "string") {
    return `${formatFieldLabel(issue.path[1])} must be ${issue.maximum} characters or fewer.`;
  }

  if (issue.code === "invalid_format") {
    if (issue.format === "url") {
      return `${formatFieldLabel(issue.path[1])} must be a valid URL.`;
    }

    if (issue.format === "datetime") {
      return `${formatFieldLabel(issue.path[1])} must be a valid date and time.`;
    }
  }

  return issue.message;
}

// `redirect()` and `notFound()` are control flow, not failure: Next signals
// both by THROWING an Error it tags with a `digest` string. Such a throw has to
// reach Next's own handler untouched.
//
// Eleven actions in this file call `requireUser()` *inside* their `try`, and
// `requireUser()` redirects to /login by throwing. Without this guard the catch
// swallowed it and the branch below returned `error.message` — the literal
// string "NEXT_REDIRECT" — as `ActionState.error`, which the UI renders
// verbatim (`toast.error(result.error)` in template-customizer.tsx). The couple
// saw the text "NEXT_REDIRECT" and was never sent to the login page.
//
// Normally unreachable: a cookie that cannot verify also cannot render the
// dashboard, so there is no way to reach a Save button. The exception is a tab
// already open when AUTH_SECRET is rotated — rendered under the old secret,
// now holding a dead cookie. Rotation turns this from unreachable into the
// default experience for everyone mid-edit, which is why it is fixed here
// rather than noted.
//
// Matching on the digest prefix rather than importing Next's `isRedirectError`
// keeps this off `next/dist/...` private internals; the digest is Next's own
// wire format and is what its handler matches on too.
const NEXT_CONTROL_FLOW_DIGESTS = ["NEXT_REDIRECT", "NEXT_HTTP_ERROR_FALLBACK"];

function isNextControlFlowError(error: unknown) {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return false;
  }

  const digest = (error as { digest?: unknown }).digest;

  return (
    typeof digest === "string" &&
    NEXT_CONTROL_FLOW_DIGESTS.includes(digest.split(";")[0])
  );
}

function formatDashboardActionError(error: unknown, fallback: string) {
  if (isNextControlFlowError(error)) {
    throw error;
  }

  if (error instanceof z.ZodError) {
    const messages = error.issues.map((issue) => {
      const itemPrefix = typeof issue.path[0] === "number" ? `Item ${issue.path[0] + 1}: ` : "";
      return `${itemPrefix}${formatIssueMessage(issue)}`;
    });

    return Array.from(new Set(messages)).join(" ");
  }

  return error instanceof Error ? error.message : fallback;
}

export async function replaceStoryMilestonesAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = storyMilestoneInputSchema.array().parse(parseJsonArray(formData, "items"));

    await replaceCollection(site.id, site.slug, items, async (transaction, milestones) => {
      await transaction.storyMilestone.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.storyMilestone.createMany({
        data: milestones.map((item, index) => ({
          weddingSiteId: site.id,
          title: item.title,
          shortLabel: item.shortLabel || null,
          eventDateLabel: item.eventDateLabel,
          description: item.description,
          imageUrl: item.imageUrl || null,
          sortOrder: index,
        })),
      });
    });

    return { success: "Story timeline saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save story milestones.") };
  }
}

export async function replaceEventsAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = eventInputSchema.array().parse(parseJsonArray(formData, "items"));

    // Enforce the plan's event quota (authoritative — the UI guard is
    // convenience only). Grandfathered: sites already over the limit keep
    // their current count and can edit/reduce, but can't add beyond it.
    const planKey = await getEffectivePlanForUser(user, site.id);
    const currentCount = await prisma.event.count({ where: { weddingSiteId: site.id } });
    const cap = effectiveEventCap(planKey, currentCount);
    if (cap !== null && items.length > cap) {
      const baseLimit = getPlanLimits(planKey).maxEvents;
      return {
        error:
          currentCount > (baseLimit ?? 0)
            ? `You're at your current event limit (${cap}). Upgrade to Together to add more events.`
            : `Your plan includes up to ${cap} events. Upgrade to Together for unlimited events.`,
      };
    }

    const savedIds: string[] = [];
    await replaceCollection(site.id, site.slug, items, async (transaction, events) => {
      // Updated in place, never deleted and re-created: guests' per-event
      // replies cascade from the event's id. See lib/event-matching.ts.
      const saved = await transaction.event.findMany({
        where: { weddingSiteId: site.id },
        select: { id: true, title: true, startDateTime: true },
      });
      const ids = matchEvents(saved, events);
      const kept = ids.filter((id): id is string => id !== null);
      await transaction.event.deleteMany({ where: { weddingSiteId: site.id, id: { notIn: kept } } });

      for (const [index, item] of events.entries()) {
        const data = {
          title: item.title,
          subtitle: item.subtitle || null,
          description: item.description,
          startDateTime: new Date(item.startDateTime),
          endDateTime: new Date(item.endDateTime),
          dayLabel: item.dayLabel,
          locationName: item.locationName,
          fullAddress: item.fullAddress,
          googleMapsUrl: item.googleMapsUrl || null,
          dressCode: item.dressCode || null,
          notes: item.notes || null,
          imageUrl: item.imageUrl || null,
          rsvpRequired: item.rsvpRequired,
          audience: item.audience,
          contactName: item.contactName || null,
          contactPhone: item.contactPhone || null,
          sortOrder: index,
        };
        const id = ids[index];
        const row = id
          ? await transaction.event.update({ where: { id }, data, select: { id: true } })
          : await transaction.event.create({ data: { ...data, weddingSiteId: site.id }, select: { id: true } });
        savedIds.push(row.id);
      }
    }, revalidateEventsPaths);

    return { success: "Events saved to draft.", ids: savedIds };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save events.") };
  }
}

export async function replaceScheduleItemsAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = scheduleItemInputSchema.array().parse(parseJsonArray(formData, "items"));

    await replaceCollection(site.id, site.slug, items, async (transaction, scheduleItems) => {
      await transaction.scheduleItem.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.scheduleItem.createMany({
        data: scheduleItems.map((item, index) => ({
          weddingSiteId: site.id,
          title: item.title,
          category: item.category,
          description: item.description || null,
          startDateTime: new Date(item.startDateTime),
          endDateTime: item.endDateTime ? new Date(item.endDateTime) : null,
          dayLabel: item.dayLabel,
          locationName: item.locationName || null,
          sortOrder: index,
        })),
      });
    }, revalidateEventsPaths);

    return { success: "Schedule items saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save schedule items.") };
  }
}

export async function replaceTidbitsAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = tidbitInputSchema.array().parse(parseJsonArray(formData, "items"));

    await replaceCollection(site.id, site.slug, items, async (transaction, tidbits) => {
      await transaction.tidbit.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.tidbit.createMany({
        data: tidbits.map((item, index) => ({
          weddingSiteId: site.id,
          title: item.title,
          body: item.body,
          category: item.category,
          iconKey: item.iconKey || null,
          sortOrder: index,
        })),
      });
    });

    return { success: "Tidbits saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save tidbits.") };
  }
}

export async function replaceRegistryLinksAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = registryLinkInputSchema.array().parse(parseJsonArray(formData, "items"));

    // Plan quota (authoritative — the editor's maxItems is a convenience only).
    const planKey = await getEffectivePlanForUser(user, site.id);
    const maxRegistryLinks = getPlanLimits(planKey).maxRegistryLinks;
    if (maxRegistryLinks !== null && items.length > maxRegistryLinks) {
      return {
        error: `Your plan includes up to ${maxRegistryLinks} registry links. Upgrade to Together for unlimited links.`,
      };
    }

    await replaceCollection(site.id, site.slug, items, async (transaction, links) => {
      await transaction.registryLink.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.registryLink.createMany({
        data: links.map((item, index) => ({
          weddingSiteId: site.id,
          label: item.label,
          url: item.url,
          category: item.category,
          note: item.note || null,
          sortOrder: index,
        })),
      });

      // Sites created before the registry feature existed have no REGISTRY
      // SectionConfig row (they were bootstrapped from an older sectionOrder).
      // Upsert it lazily on first save instead of backfilling every site — the
      // @@unique([weddingSiteId, type]) constraint makes this safe, and nav
      // stays hidden until the couple actually saves links and republishes.
      await transaction.sectionConfig.upsert({
        where: {
          weddingSiteId_type: { weddingSiteId: site.id, type: "REGISTRY" },
        },
        update: {},
        create: {
          weddingSiteId: site.id,
          type: "REGISTRY",
          enabled: true,
          position: sectionOrder.indexOf("REGISTRY"),
          label: sectionLabels.REGISTRY,
        },
      });
    });

    return { success: "Registry links saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save registry links.") };
  }
}

export async function replaceFaqItemsAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = faqInputSchema.array().parse(parseJsonArray(formData, "items"));

    await replaceCollection(site.id, site.slug, items, async (transaction, faqItems) => {
      await transaction.faqItem.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.faqItem.createMany({
        data: faqItems.map((item, index) => ({
          weddingSiteId: site.id,
          question: item.question,
          answer: item.answer,
          category: item.category,
          sortOrder: index,
        })),
      });
    });

    return { success: "FAQ items saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save FAQ items.") };
  }
}

export async function replaceTravelGuideItemsAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = travelGuideInputSchema.array().parse(parseJsonArray(formData, "items"));

    await replaceCollection(site.id, site.slug, items, async (transaction, guideItems) => {
      await transaction.travelGuideItem.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.travelGuideItem.createMany({
        data: guideItems.map((item, index) => ({
          weddingSiteId: site.id,
          category: item.category,
          title: item.title,
          description: item.description,
          url: item.url || null,
          sortOrder: index,
        })),
      });
    });

    return { success: "Guest experience items saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save guest experience items.") };
  }
}

export async function replaceDressCodesAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = dressCodeInputSchema.array().parse(parseJsonArray(formData, "items"));

    await replaceCollection(site.id, site.slug, items, async (transaction, guides) => {
      await transaction.dressCodeGuide.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.dressCodeGuide.createMany({
        data: guides.map((item, index) => ({
          weddingSiteId: site.id,
          eventId: item.eventId || null,
          title: item.title,
          guidance: item.guidance,
          inspirationImage: item.inspirationImage || null,
          palette: item.palette,
          sortOrder: index,
        })),
      });
    });

    return { success: "Dress code guidance saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save dress code guidance.") };
  }
}

export async function replaceVideosAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    const items = youtubeVideoSchema.array().parse(parseJsonArray(formData, "items"));

    await replaceCollection(site.id, site.slug, items, async (transaction, videos) => {
      await transaction.embeddedVideo.deleteMany({ where: { weddingSiteId: site.id } });
      await transaction.embeddedVideo.createMany({
        data: videos.map((item, index) => {
          const youtubeId = extractYoutubeId(item.youtubeUrl)!;
          return {
            weddingSiteId: site.id,
            title: item.title,
            typeLabel: item.typeLabel,
            youtubeUrl: item.youtubeUrl,
            youtubeId,
            thumbnailUrl: getYoutubeThumbnail(youtubeId),
            sortOrder: index,
          };
        }),
      });
    });

    return { success: "Videos saved to draft." };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to save videos.") };
  }
}

export async function moderateUploadAction(uploadId: string, status: "APPROVED" | "REJECTED") {
  const user = await requireUser();
  const site = await getEditableWeddingSiteForUser(user.id);
  if (!site) return { error: "No wedding site was found for this account." };
  const readOnlyState = guardEditableSite(site);
  if (readOnlyState) return readOnlyState;

  await prisma.guestUpload.updateMany({
    where: {
      id: uploadId,
      weddingSiteId: site.id,
    },
    data: {
      status,
      moderatedAt: new Date(),
    },
  });

  revalidateDashboardPaths();
  revalidatePublicSitePaths(site.slug);
  return { success: `Upload ${status.toLowerCase()}.` };
}

export async function moderateMessageAction(messageId: string, status: "APPROVED" | "REJECTED") {
  const user = await requireUser();
  const site = await getEditableWeddingSiteForUser(user.id);
  if (!site) return { error: "No wedding site was found for this account." };
  const readOnlyState = guardEditableSite(site);
  if (readOnlyState) return readOnlyState;

  await prisma.guestMessage.updateMany({
    where: {
      id: messageId,
      weddingSiteId: site.id,
    },
    data: {
      status,
      moderatedAt: new Date(),
    },
  });

  revalidateDashboardPaths();
  revalidatePublicSitePaths(site.slug);
  return { success: `Message ${status.toLowerCase()}.` };
}

export async function submitWorkspaceFeedbackAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const site = await getEditableWeddingSiteForUser(user.id);
  if (!site) return { error: "No wedding site was found for this account." };
  const readOnlyState = guardEditableSite(site);
  if (readOnlyState) return readOnlyState;

  const parsed = workspaceFeedbackSchema.safeParse({
    category: formData.get("category"),
    rating: formData.get("rating") ?? "",
    message: formData.get("message"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please review your feedback." };
  }

  await prisma.workspaceFeedback.create({
    data: {
      userId: user.id,
      userEmail: user.email,
      siteSlug: site.slug,
      category: parsed.data.category,
      rating: typeof parsed.data.rating === "number" ? parsed.data.rating : null,
      message: parsed.data.message,
    },
  });

  return { success: "Thank you! Your feedback went straight to the team." };
}

// Applies a starter content pack's events to the site.
//
// Deliberately ADDITIVE: pack events are appended after whatever the couple
// already has, never replacing it. Applying a pack should never be the reason
// someone loses hours of entered detail, so there is no destructive path here
// at all — a couple who applies the wrong pack deletes the extra rows.
export async function applyContentPackAction(
  _previousState: ActionState = initialActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const site = await getEditableWeddingSiteForUser(user.id);
    if (!site) return { error: "No wedding site was found for this account." };
    const readOnlyState = guardEditableSite(site);
    if (readOnlyState) return readOnlyState;

    // Paid-only, enforced here rather than in the UI — this action is reachable
    // directly with any pack key.
    const planKey = await getEffectivePlanForUser(user, site.id);
    if (!canUsePremiumDesign(planKey)) {
      return {
        error: "Starter content packs are part of Together and Forever. Upgrade to unlock them.",
      };
    }

    const packKey = String(formData.get("packKey") ?? "");
    const pack = findContentPack(packKey);
    if (!pack) return { error: "That starter pack is no longer available." };

    // Pack timings are relative to the wedding date, so it has to exist first.
    const record = await prisma.weddingSite.findUnique({
      where: { id: site.id },
      select: { weddingDate: true },
    });
    if (!record?.weddingDate) {
      return { error: "Set your wedding date first. Pack timings are built around it." };
    }

    const existingCount = await prisma.event.count({ where: { weddingSiteId: site.id } });
    const events = materialisePackEvents(pack, record.weddingDate);

    await prisma.$transaction([
      prisma.event.createMany({
        data: events.map((event, index) => ({
          ...event,
          weddingSiteId: site.id,
          sortOrder: existingCount + index,
        })),
      }),
      touchSite(site.id),
    ]);

    revalidateDashboardPaths();
    return {
      success: `Added ${events.length} events from ${pack.name}. Venues and timings are placeholders, so edit them to match your plans.`,
    };
  } catch (error) {
    return { error: formatDashboardActionError(error, "Unable to apply that starter pack.") };
  }
}
