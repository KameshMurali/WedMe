import { notFound } from "next/navigation";

import { devHarnessEnabled } from "@/lib/dev-harness";

import { DeviceWall } from "./wall";

// Several guest pages side by side at a true phone (or laptop) width, so
// sixteen designs can be compared in one look.
//   /dev/wall?view=home&keys=temple-gold,kolam-blush&w=390&h=844&y=0,844&scale=1
// view, keys and y each take a comma-separated list.
export const dynamic = "force-static";
export const metadata = { robots: { index: false, follow: false } };

export default function WallPage() {
  if (!devHarnessEnabled()) notFound();
  return <DeviceWall />;
}
