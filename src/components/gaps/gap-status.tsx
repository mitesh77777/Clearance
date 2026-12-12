import type { GapDecision, GapStatus } from "@/gap-contract";

export function gapStatusLabel(
  status: GapStatus,
  viewer: "submitter" | "recipient",
  decision: GapDecision | null,
) {
  if (status === "submitted")
    return viewer === "recipient" ? "New" : "Awaiting owner review";
  if (status === "in_review") {
    if (decision === "rejected")
      return viewer === "recipient"
        ? "Returned by submitter"
        : "Returned to owner";
    if (decision === "stale") return "Returned: access changed";
    return viewer === "recipient" ? "In review" : "Owner is reviewing";
  }
  if (status === "awaiting_submitter")
    return viewer === "recipient" ? "Awaiting submitter" : "Your review needed";
  return "Resolved";
}

export function GapStatusChip({
  status,
  label,
}: {
  status: GapStatus;
  label: string;
}) {
  return (
    <span className="gap-status" data-status={status}>
      {label}
    </span>
  );
}
