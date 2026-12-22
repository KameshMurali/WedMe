// The /dev routes are a review harness: every template, every guest page, on
// demo content. They 404 on the live site. A preview deployment has no
// database, so it is the one deployed place where they are useful.
export function devHarnessEnabled() {
  return process.env.TEMPLATE_GALLERY === "1" || process.env.VERCEL_ENV === "preview";
}
