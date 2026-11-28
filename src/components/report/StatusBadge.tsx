import type { IntentionStatus } from "../../lib/aggregate";
import { Badge } from "@/components/ui/badge";

export function StatusBadge({ status }: { status: IntentionStatus }) {
  const variant =
    status === "met" || status === "on-track"
      ? "default"
      : status === "missed"
        ? "destructive"
        : status === "at-risk"
          ? "secondary"
          : "outline";
  return <Badge variant={variant}>{status}</Badge>;
}
