"use client";

import { Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button, useT } from "@/components/ui";

/**
 * Radera-knappen på redigeringssidan. Ligger i ett eget <form> kopplat till
 * deleteEntryAction och frågar först (window.confirm) — en raderad post går
 * inte att få tillbaka från aktivitetsloggen.
 */
export function DeleteEntryButton({ title }: { title: string }) {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <Button
      type="submit"
      variant="danger"
      icon={<Trash2 />}
      loading={pending}
      data-testid="entry-delete"
      onClick={(event) => {
        const name = title ? `"${title}"` : t("posten", "the entry");
        if (!window.confirm(t(`Ta bort ${name}? Det går inte att ångra.`, `Delete ${name}? This can’t be undone.`))) event.preventDefault();
      }}
    >
      {t("Ta bort", "Delete")}
    </Button>
  );
}
