import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";

import { env } from "@/lib/env";
import {
  guestMediaMimeTypes,
  imageMimeTypes,
  maxGuestVideoBytes,
  maxImageBytes,
  maxSiteImageBytes,
  maxSiteVideoBytes,
  siteImageMimeTypes,
  siteVideoMimeTypes,
  uploadTokenPayloadSchema,
} from "@/lib/validations/upload";
import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/prisma";
import { getEditableWeddingSiteForUser } from "@/server/repositories/wedding-site";
import { consumeRateLimit } from "@/server/security/rate-limit";
import { demoWorkspaceReadOnlyMessage, isDemoSiteId } from "@/server/services/demo-site";
import { isSiteLocked, lockedSiteMessage } from "@/server/services/site-access";

function isSafeUploadPath(pathname: string, expectedFolder: string) {
  return pathname.startsWith(`${expectedFolder}/`) && !pathname.includes("..");
}

function parseClientPayload(payload: string | null) {
  const parsedJson = payload ? JSON.parse(payload) : {};
  return uploadTokenPayloadSchema.parse(parsedJson);
}

export async function POST(request: Request) {
  if (env.STORAGE_DRIVER !== "blob" || !env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "Signed uploads are not enabled in this environment." },
      { status: 400 },
    );
  }

  try {
    const body = (await request.json()) as HandleUploadBody;

    if (body.type === "blob.generate-client-token") {
      const payload = parseClientPayload(body.payload.clientPayload);
        const rateLimit = await consumeRateLimit({
          action:
            payload.scope === "admin"
              ? "admin_upload_token"
              : payload.scope === "site_asset"
                ? "site_asset_upload_token"
                : "guest_upload_token",
          source: request,
          limit: payload.scope === "guest" ? 6 : 30,
          windowMs: 15 * 60 * 1000,
          keyParts:
            payload.scope === "admin"
              ? [payload.category]
              : payload.scope === "site_asset"
                ? [payload.field]
                : [payload.slug],
        });

      if (!rateLimit.ok) {
        return NextResponse.json(
          { error: "Too many upload attempts were started from this connection. Please try again shortly." },
          {
            status: 429,
            headers: {
              "Retry-After": String(rateLimit.retryAfterSeconds),
            },
          },
        );
      }
    }

    const response = await handleUpload({
      body,
      request,
      token: env.BLOB_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const payload = parseClientPayload(clientPayload);

        if (payload.scope === "admin" || payload.scope === "site_asset") {
          const user = await getCurrentUser();
          if (!user) {
            throw new Error("Please sign in to upload media.");
          }

          const site = await getEditableWeddingSiteForUser(user.id);
          if (!site) {
            throw new Error("No wedding site was found for this account.");
          }
          if (isDemoSiteId(site.id)) {
            throw new Error(demoWorkspaceReadOnlyMessage);
          }

          if (!isSafeUploadPath(pathname, site.slug)) {
            throw new Error("Upload destination is invalid for this workspace.");
          }

          const isSiteVideoField = payload.scope === "site_asset" && payload.field === "heroVideoUrl";

          return {
            allowedContentTypes: isSiteVideoField ? [...siteVideoMimeTypes] : payload.scope === "site_asset" ? [...siteImageMimeTypes] : [...imageMimeTypes],
            maximumSizeInBytes: isSiteVideoField
              ? maxSiteVideoBytes
              : payload.scope === "site_asset"
                ? maxSiteImageBytes
                : maxImageBytes,
            addRandomSuffix: true,
            validUntil: Date.now() + 5 * 60 * 1000,
            tokenPayload: JSON.stringify({
              scope: payload.scope,
              siteId: site.id,
              slug: site.slug,
              ...(payload.scope === "admin" ? { category: payload.category } : { field: payload.field }),
            }),
          };
        }

        const site = await prisma.weddingSite.findUnique({
          where: { slug: payload.slug },
          include: { publishSettings: true },
        });

        // PUBLISHED required as well as the open flag. This issues a signed
        // upload URL into the site's storage folder, so an unpublished draft
        // must not be a valid target.
        if (
          !site ||
          site.publishSettings?.status !== "PUBLISHED" ||
          !site.publishSettings?.isUploadsOpen
        ) {
          throw new Error("Guest uploads are currently closed.");
        }

        // A locked wedding takes nothing from someone who has not unlocked it.
        if (await isSiteLocked(site.slug)) {
          throw new Error(lockedSiteMessage);
        }

        if (!isSafeUploadPath(pathname, payload.slug)) {
          throw new Error("Upload destination is invalid for this wedding.");
        }

        return {
          allowedContentTypes: [...guestMediaMimeTypes],
          maximumSizeInBytes: maxGuestVideoBytes,
          addRandomSuffix: true,
          validUntil: Date.now() + 5 * 60 * 1000,
          tokenPayload: JSON.stringify({
            scope: "guest",
            slug: payload.slug,
          }),
        };
      },
    });

    return NextResponse.json(response);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to prepare signed upload." },
      { status: 400 },
    );
  }
}
