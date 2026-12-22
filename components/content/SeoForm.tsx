"use client";

import { useState } from "react";
import { CharCounterField } from "./CharCounterField";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  SubmitButton,
  fieldIds,
  useT,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { SiteFavicon } from "@/components/admin/SiteFavicon";

type SeoFormProps = {
  /** Server action, redan bunden till (siteId, seoId). */
  action: (formData: FormData) => void;
  pageSlug: string;
  /** Visningsdomän, t.ex. "firma.se". Tom sträng om ingen domän satts. */
  domain: string;
  siteName: string;
  initialTitle: string;
  initialDescription: string;
  initialOgImage: string;
  /** Extra dolda fält som skickas med formuläret (t.ex. baseRevisionId i utkastläge). */
  hiddenFields?: Record<string, string>;
};

const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

function clip(text: string, limit: number) {
  return text.length > limit ? `${text.slice(0, limit).trimEnd()} …` : text;
}

/**
 * SEO-formuläret för en sida: titel/beskrivning med räknare och en live
 * "Så syns sidan i Google"-förhandsvisning. Renderar ett vanligt server
 * action-formulär med fälten `title`, `description`, `ogImage` och en enda
 * submit-knapp ("Spara").
 */
export function SeoForm({
  action,
  pageSlug,
  domain,
  siteName,
  initialTitle,
  initialDescription,
  initialOgImage,
  hiddenFields,
}: SeoFormProps) {
  const t = useT();
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [ogImage, setOgImage] = useState(initialOgImage);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);

  const host = domain || t("din-sajt.se", "your-site.com");
  const path = pageSlug.replace(/^\/+/, "");
  const initial = (siteName.trim()[0] ?? host[0] ?? "?").toUpperCase();
  const showImage = /^https?:\/\//i.test(ogImage.trim()) && brokenImage !== ogImage;

  return (
    <form action={action} className="space-y-6">
      {Object.entries(hiddenFields ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Card>
        <CardHeader>
          <CardTitle>{t("Sökresultat", "Search result")}</CardTitle>
          <CardDescription>{t("Det här visas när någon hittar sidan i Google.", "This is shown when someone finds the page in Google.")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <CharCounterField
            id="title"
            name="title"
            label={t("Titel", "Title")}
            limit={TITLE_LIMIT}
            value={title}
            onValueChange={setTitle}
            placeholder={t("T.ex. Takläggning i Umeå – Firma AB", "E.g. Roofing in Leeds – Company AB")}
            hint={t("Kort och tydligt. Nämn gärna vad du gör och var.", "Short and clear. Mention what you do and where.")}
          />
          <CharCounterField
            id="description"
            name="description"
            label={t("Beskrivning", "Description")}
            limit={DESCRIPTION_LIMIT}
            multiline
            value={description}
            onValueChange={setDescription}
            placeholder={t("Kort beskrivning som visas under titeln i sökresultat", "Short description shown below the title in search results")}
            hint={t("En eller två meningar som får folk att vilja klicka.", "One or two sentences that make people want to click.")}
          />

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-500">
              {t("Så syns sidan i Google", "How the page appears in Google")}
            </p>
            <div className="rounded-lg border border-neutral-200 bg-white p-4">
              <div className="flex items-center gap-3">
                <SiteFavicon host={host} fallback={initial} />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm text-neutral-800">{siteName || host}</p>
                  <p className="truncate text-xs text-neutral-500">
                    {"https://"}
                    {host}
                    {path ? ` › ${path}` : ""}
                  </p>
                </div>
              </div>
              <p
                className={cn(
                  "mt-2 text-lg leading-snug",
                  title.trim() ? "text-brand-700" : "italic text-neutral-400",
                )}
              >
                {title.trim() ? clip(title, TITLE_LIMIT) : t("Ingen titel ännu", "No title yet")}
              </p>
              <p
                className={cn(
                  "mt-1 line-clamp-2 text-sm",
                  description.trim() ? "text-neutral-600" : "italic text-neutral-400",
                )}
              >
                {description.trim()
                  ? clip(description, DESCRIPTION_LIMIT)
                  : t("Ingen beskrivning ännu – då väljer Google själv en textbit från sidan.", "No description yet – Google then picks a snippet from the page itself.")}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("Delning i sociala medier", "Social media sharing")}</CardTitle>
          <CardDescription>{t("Bilden som visas när någon delar sidan på t.ex. Facebook eller LinkedIn.", "The image shown when someone shares the page on, for example, Facebook or LinkedIn.")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field
            htmlFor="ogImage"
            label={t("Delningsbild (webbadress)", "Sharing image (URL)")}
            hint={t("Klistra in en länk till bilden, t.ex. från mediabiblioteket.", "Paste a link to the image, e.g. from the media library.")}
          >
            <Input
              id="ogImage"
              name="ogImage"
              type="text"
              value={ogImage}
              onChange={(event) => setOgImage(event.target.value)}
              placeholder="https://..." // ui-lang-ok: adressprefix
              aria-describedby={fieldIds("ogImage").hintId}
            />
          </Field>
          {showImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ogImage}
              alt=""
              onError={() => setBrokenImage(ogImage)}
              className="aspect-[1.91/1] w-full max-w-sm rounded-lg border border-neutral-200 bg-neutral-100 object-cover"
            />
          ) : null}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <SubmitButton pendingText={t("Sparar…", "Saving…")}>{t("Spara", "Save")}</SubmitButton>
      </div>
    </form>
  );
}
