"use client";

import { useState } from "react";
import { slugify } from "@/components/content/slugify";
import { Field, Input, SubmitButton, useT } from "@/components/ui";

type AdminSiteFormProps = {
  action: (formData: FormData) => void;
};

/**
 * Create-site form. The slug field auto-follows the name until the admin
 * edits it manually, same "auto-genereras, redigerbar" pattern as
 * components/content/PostForm.tsx's title -> slug field.
 */
export function AdminSiteForm({ action }: AdminSiteFormProps) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const t = useT();

  return (
    <form action={action} className="space-y-5">
      <Field htmlFor="name" label={t("Namn", "Name")} required>
        <Input
          id="name"
          name="name"
          type="text"
          required
          value={name}
          onChange={(event) => {
            const nextName = event.target.value;
            setName(nextName);
            if (!slugTouched) {
              setSlug(slugify(nextName));
            }
          }}
          placeholder={t("T.ex. Exempel Bygg AB", "E.g. Example Building Ltd")}
        />
      </Field>

      <Field htmlFor="slug" label={t("Slug", "Slug")} hint={t("Genereras automatiskt från namnet men kan ändras här. Måste vara unik.", "Generated automatically from the name but can be changed here. Must be unique.")}>
        <Input
          id="slug"
          name="slug"
          type="text"
          value={slug}
          onChange={(event) => {
            setSlug(event.target.value);
            setSlugTouched(true);
          }}
          placeholder={t("genereras automatiskt från namnet", "generated automatically from the name")}
          className="font-mono"
        />
      </Field>

      <Field htmlFor="domain" label={t("Domän", "Domain")} hint={t("T.ex. exempel.se – kan läggas till senare.", "E.g. example.com – can be added later.")}>
        <Input id="domain" name="domain" type="text" placeholder={t("T.ex. exempel.se", "E.g. example.com")} />
      </Field>

      <SubmitButton pendingText={t("Skapar…", "Creating…")}>{t("Skapa sajt", "Create site")}</SubmitButton>
    </form>
  );
}
