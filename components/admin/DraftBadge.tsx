import { Badge } from "@/components/ui";
import type { DraftStatus } from "@/lib/content/model";

const TONES = { draft: "warning", scheduled: "brand", "waiting-locked": "danger" } as const;

/** Märket för ett opublicerat utkast i listor och översikten (fas 1). */
export function DraftBadge({ status }: { status: DraftStatus | undefined | null }) {
  if (!status) return null;
  return (
    <Badge tone={TONES[status.kind]} dot data-testid="draft-badge" data-draft-state={status.kind}>
      {status.label}
    </Badge>
  );
}
