"use client";

import { useRouter } from "next/navigation";
import { SegmentedControl } from "@wideset/react";

export function TagQueue({ queue }: { queue: "untagged" | "review" }) {
  const router = useRouter();
  return (
    <SegmentedControl
      aria-label="Queue"
      size="sm"
      value={queue}
      onValueChange={(value) => router.push(value === "review" ? "/tag?queue=review" : "/tag")}
    >
      <SegmentedControl.Item value="untagged">Untagged</SegmentedControl.Item>
      <SegmentedControl.Item value="review">Needs review</SegmentedControl.Item>
    </SegmentedControl>
  );
}
