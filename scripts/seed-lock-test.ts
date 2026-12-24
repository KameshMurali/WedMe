import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client/default";
import bcrypt from "bcryptjs";

// Made-up weddings for tests/locked-site.spec.ts, for a throwaway database only.
//
//   lock-test-open      public, so the test can prove its search words work
//   lock-test-locked    published behind a password
//   lock-test-draft     behind a password and not published yet
//   lock-test-settings  public at first; the test locks it from the dashboard
const url = new URL(process.env.DATABASE_URL ?? "");
if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
  throw new Error("seed-lock-test only writes to a database on this machine.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });

async function main() {
  const preset = await prisma.templatePreset.create({
    data: {
      key: "classic-elegant",
      name: "Classic Elegant",
      description: "Test",
      mood: "Test",
      previewGradient: "none",
      supportedSections: [],
      themeDefaults: {},
    },
  });
  const secret = await bcrypt.hash("open sesame", 4);

  const weddings = [
    { slug: "lock-test-open", visibility: "PUBLIC", status: "PUBLISHED" },
    { slug: "lock-test-locked", visibility: "PASSWORD_PROTECTED", status: "PUBLISHED" },
    { slug: "lock-test-draft", visibility: "PASSWORD_PROTECTED", status: "DRAFT" },
    { slug: "lock-test-settings", visibility: "PUBLIC", status: "PUBLISHED" },
  ] as const;

  for (const { slug, visibility, status } of weddings) {
    const user = await prisma.user.create({
      data: { email: `${slug}@example.com`, passwordHash: secret, emailVerifiedAt: new Date() },
    });
    const couple = await prisma.couple.create({
      data: {
        primaryUserId: user.id,
        partnerOneName: "Anvika",
        partnerTwoName: "Dhruvan",
        brandName: "Anvika & Dhruvan",
        planKey: "together",
      },
    });
    const start = new Date("2031-03-14T17:30:00.000Z");
    const end = new Date("2031-03-14T21:30:00.000Z");
    await prisma.weddingSite.create({
      data: {
        slug,
        coupleId: couple.id,
        templatePresetId: preset.id,
        brandName: "Anvika & Dhruvan",
        headline: "Anvika weds Dhruvan",
        weddingDate: start,
        locationSummary: "Lanternville",
        heroImageUrl: "https://example.com/anvika-hero.jpg",
        publishSettings: {
          create: {
            status,
            visibility,
            sitePasswordHash: visibility === "PUBLIC" ? null : secret,
            publishedAt: new Date(),
          },
        },
        events: {
          create: {
            title: "Sangeet",
            description: "Music with Anvika",
            startDateTime: start,
            endDateTime: end,
            dayLabel: "Friday",
            locationName: "Marigold Courtyard",
            fullAddress: "14 Lantern Lane",
            contactName: "Uncle Dhruvan",
            contactPhone: "+971500009876",
            sortOrder: 0,
          },
        },
        scheduleItems: {
          create: {
            title: "Doors at Marigold Courtyard",
            category: "Timeline",
            startDateTime: start,
            dayLabel: "Friday",
            locationName: "Marigold Courtyard",
            sortOrder: 0,
          },
        },
        storyMilestones: {
          create: { title: "Lanternville, 2026", eventDateLabel: "2026", description: "Anvika met Dhruvan", sortOrder: 0 },
        },
        faqItems: {
          create: { question: "Where is Lanternville?", answer: "Near 14 Lantern Lane", category: "General", sortOrder: 0 },
        },
        mediaAssets: {
          create: { category: "GALLERY", altText: "Anvika laughing", url: "https://example.com/anvika-gallery.jpg" },
        },
        registryLinks: {
          create: { label: "Anvika's list", url: "https://example.com/anvika-list", category: "REGISTRY", sortOrder: 0 },
        },
        guestMessages: {
          create: { authorName: "Aunt Lantern", message: "Bless you Anvika", visibility: "PUBLIC", status: "APPROVED" },
        },
        guestUploads: {
          create: {
            type: "IMAGE",
            submitterName: "Cousin Lantern",
            caption: "Dhruvan dancing",
            url: "https://example.com/cousin-photo.jpg",
            status: "APPROVED",
          },
        },
      },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
