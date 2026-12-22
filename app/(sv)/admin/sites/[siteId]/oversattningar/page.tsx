import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Languages } from "lucide-react";
import { requireAnyPermission } from "@/lib/permissions/guard";
import { filterTranslationOverview } from "@/lib/permissions/content-guard";
import { CONTENT_EDIT_KEYS } from "@/lib/permissions";
import { localeLabel, normalizeLocale } from "@/lib/i18n/locales";
import { translationLocales } from "@/lib/i18n/locale-key";
import { editorHref } from "@/lib/content/links";
import { progressText, sumProgress, type TranslationProgress } from "@/lib/i18n/fields";
import { getSiteLocaleSettings } from "@/lib/i18n/store";
import { loadTranslationOverview, type OverviewItem } from "@/lib/i18n/entities";
import { cn } from "@/lib/cn";
import { getT } from "@/lib/ui-lang-server";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@/components/ui";

const ERROR_MESSAGES: Record<string, UiText> = {
  locale: tx("Språket finns inte (längre) på sajten. Välj ett annat språk.", "The site doesn’t have that language (any more). Choose another language."),
  "not-found": tx("Det du ville översätta finns inte längre.", "What you wanted to translate no longer exists."),
};

function progressTone(progress: TranslationProgress): "success" | "warning" | "neutral" {
  if (progress.total === 0) return "neutral";
  return progress.translated >= progress.total ? "success" : "warning";
}

/** Översättningen redigeras i enhetens egen redigeringsvy med språkväljaren (`?locale=`). */
function editHref(siteId: string, locale: string, item: OverviewItem): string {
  return (
    editorHref(siteId, item.entityType, item.entityId, { seoId: item.seoId, collectionKey: item.collectionKey, locale }) ??
    `/admin/sites/${siteId}/oversattningar?locale=${encodeURIComponent(locale)}`
  );
}

/**
 * Översättningar (docs/RELEASE-1.0.md Fas 3): välj språk → se hur mycket av
 * sidor, inlägg, tjänster och SEO som är översatt → öppna en enhet och
 * översätt fält för fält. Redaktörer och ägare. "Översätt" leder in i
 * enhetens redigeringsvy med språkväljaren (`?locale=`), där utkast,
 * publicering och historik gäller det valda språket.
 */
export default async function TranslationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ locale?: string; error?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: någon innehållsbehörighet; listan visar bara enheter rollen får redigera.
  const access = await requireAnyPermission(siteId, CONTENT_EDIT_KEYS);
  const { locale: requested, error } = await searchParams;
  const t = await getT();

  const settings = await getSiteLocaleSettings(siteId);
  if (!settings) notFound();
  const otherLocales = translationLocales(settings);

  if (otherLocales.length === 0) {
    return (
      <div className="max-w-5xl" data-testid="translations-page">
        <PageHeader title={t("Översättningar", "Translations")} description={t("Översätt sajtens innehåll till fler språk.", "Translate the site’s content into more languages.")} />
        <EmptyState
          icon={<Languages />}
          title={t("Sajten har bara ett språk", "The site has only one language")}
          description={
            access.isOwner
              ? t(
                  "Lägg till ett språk under Inställningar → Språk, så kan du översätta sidor, inlägg, tjänster och SEO här.",
                  "Add a language under Settings → Languages, and you can translate pages, posts, services and SEO here.",
                )
              : t(
                  "Be sajtens ägare lägga till ett språk under Inställningar, så kan du översätta innehållet här.",
                  "Ask the site owner to add a language under Settings, and you can translate the content here.",
                )
          }
          action={
            access.isOwner ? (
              <ButtonLink href={`/admin/sites/${siteId}/installningar#sprak`} variant="secondary">
                {t("Till Inställningar", "Go to Settings")}
              </ButtonLink>
            ) : undefined
          }
          data-testid="translations-single-locale"
        />
      </div>
    );
  }

  const normalized = normalizeLocale(requested);
  const locale = normalized && otherLocales.includes(normalized) ? normalized : otherLocales[0];
  // Fas 4: bara enheter (och samlingar) rollen får redigera.
  const overview = await filterTranslationOverview(siteId, access, await loadTranslationOverview(siteId, locale, t));
  const all = [...overview.pages, ...overview.posts, ...(overview.services ? [overview.services] : []), ...overview.seo, ...overview.entries];
  // Poster grupperade per samling, i samlingarnas ordning.
  const entryGroups = new Map<string, { label: string; items: typeof overview.entries }>();
  for (const entry of overview.entries) {
    const group = entryGroups.get(entry.collectionKey) ?? { label: entry.collectionLabel, items: [] };
    group.items.push(entry);
    entryGroups.set(entry.collectionKey, group);
  }
  const total = sumProgress(all.map((item) => item.progress));
  // Språknamnet mitt i en mening: gemener på svenska, versal på engelska.
  const sourceName =
    t.lang === "en" ? localeLabel(settings.defaultLocale, "en") : localeLabel(settings.defaultLocale).toLowerCase();

  return (
    <div className="max-w-5xl" data-testid="translations-page">
      <PageHeader
        title={t("Översättningar", "Translations")}
        description={t(
          `Översätt innehållet från ${sourceName}. Fält som inte är översatta visar ${sourceName} på sajten.`,
          `Translate the content from ${sourceName}. Fields that aren’t translated show ${sourceName} on the site.`,
        )}
      />

      {error && ERROR_MESSAGES[error] ? (
        <Alert tone="danger" className="mb-6">
          {t(ERROR_MESSAGES[error])}
        </Alert>
      ) : null}

      <nav aria-label={t("Språk", "Languages")} className="mb-6 flex flex-wrap items-center gap-2" data-testid="translations-locale-picker">
        {otherLocales.map((code) => {
          const active = code === locale;
          return (
            <Link
              key={code}
              href={`/admin/sites/${siteId}/oversattningar?locale=${encodeURIComponent(code)}`}
              aria-current={active ? "page" : undefined}
              data-testid={`translations-locale-${code}`}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2",
                active
                  ? "border-brand-200 bg-brand-50 font-medium text-brand-700"
                  : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100",
              )}
            >
              {localeLabel(code, t.lang)} <span className="font-mono text-xs opacity-70">{code}</span>
            </Link>
          );
        })}
        <span className="ml-auto text-sm text-neutral-500" data-testid="translations-total">
          {t("Totalt:", "Total:")} {progressText(total, t)}
        </span>
      </nav>

      <div className="space-y-6">
        <OverviewCard
          siteId={siteId}
          locale={locale}
          t={t}
          title={t("Sidor", "Pages")}
          description={t("Texter och bildbeskrivningar på sajtens sidor.", "Text and image descriptions on the site’s pages.")}
          items={overview.pages}
          empty={t("Sajten har inga sidor ännu.", "The site has no pages yet.")}
          testId="translations-pages"
        />
        <OverviewCard
          siteId={siteId}
          locale={locale}
          t={t}
          title={t("Inlägg", "Posts")}
          description={t(
            "Rubrik, utdrag, brödtext och omslagsbildens beskrivning. Adressen (slug) är densamma på alla språk.",
            "Heading, excerpt, body text and cover image description. The address (slug) is the same in all languages.",
          )}
          items={overview.posts}
          empty={t("Inga inlägg ännu.", "No posts yet.")}
          testId="translations-posts"
        />
        <OverviewCard
          siteId={siteId}
          locale={locale}
          t={t}
          title={t("Tjänster & priser", "Services & prices")}
          description={t("Titel, beskrivning och pris för alla tjänster.", "Title, description and price for all services.")}
          items={overview.services ? [overview.services] : []}
          empty={t("Inga tjänster ännu.", "No services yet.")}
          testId="translations-services"
        />
        <OverviewCard
          siteId={siteId}
          locale={locale}
          t={t}
          title="SEO"
          description={t("Sidtitel och beskrivning i sökresultaten, per sida.", "Page title and description in search results, per page.")}
          items={overview.seo}
          empty={t("Inga SEO-inställningar ännu.", "No SEO settings yet.")}
          testId="translations-seo"
        />
        {[...entryGroups.entries()].map(([key, group]) => (
          <OverviewCard
            key={key}
            siteId={siteId}
            locale={locale}
            t={t}
            title={group.label}
            description={t(
              "Text- och formaterade textfält i posterna. Bilder, nummer, datum, ja/nej, val och ordning delas mellan språken.",
              "Text and formatted text fields in the entries. Images, numbers, dates, yes/no, choices and order are shared between languages.",
            )}
            items={group.items}
            empty={t("Inga poster ännu.", "No entries yet.")}
            testId={`translations-collection-${key}`}
          />
        ))}
      </div>
    </div>
  );
}

function OverviewCard({
  t,
  siteId,
  locale,
  title,
  description,
  items,
  empty,
  testId,
}: {
  t: T;
  siteId: string;
  locale: string;
  title: string;
  description: string;
  items: OverviewItem[];
  empty: string;
  testId: string;
}) {
  return (
    <Card data-testid={testId}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-neutral-500">{empty}</p>
        ) : (
          <Table>
            <Thead>
              <Tr hover={false}>
                <Th>{t("Namn", "Name")}</Th>
                <Th>{t("Översatt", "Translated")}</Th>
                <Th />
              </Tr>
            </Thead>
            <Tbody>
              {items.map((item) => (
                <Tr key={`${item.entityType}:${item.entityId}`} data-testid={`translation-item-${item.entityType}-${item.entityId}`}>
                  <Td className="max-w-[280px]">
                    <span className="block truncate font-medium text-neutral-900" title={item.title}>
                      {item.title || t("Namnlös", "Untitled")}
                    </span>
                    {item.hint ? <span className="text-xs text-neutral-500">{item.hint}</span> : null}
                  </Td>
                  <Td>
                    <Badge tone={progressTone(item.progress)} data-testid="translation-progress">
                      {progressText(item.progress, t)}
                    </Badge>
                  </Td>
                  <Td className="text-right">
                    <ButtonLink
                      href={editHref(siteId, locale, item)}
                      variant="ghost"
                      size="sm"
                      icon={<ArrowRight />}
                      aria-label={t(`Översätt ${item.title || "Namnlös"}`, `Translate ${item.title || "Untitled"}`)} // ui-lang-ok: båda språken finns
                    >
                      {t("Översätt", "Translate")}
                    </ButtonLink>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
