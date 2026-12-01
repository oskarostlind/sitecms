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

const ERROR_MESSAGES: Record<string, string> = {
  locale: "Språket finns inte (längre) på sajten. Välj ett annat språk.",
  "not-found": "Det du ville översätta finns inte längre.",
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

  const settings = await getSiteLocaleSettings(siteId);
  if (!settings) notFound();
  const otherLocales = translationLocales(settings);

  if (otherLocales.length === 0) {
    return (
      <div className="max-w-5xl" data-testid="translations-page">
        <PageHeader title="Översättningar" description="Översätt sajtens innehåll till fler språk." />
        <EmptyState
          icon={<Languages />}
          title="Sajten har bara ett språk"
          description={
            access.isOwner
              ? "Lägg till ett språk under Inställningar → Språk, så kan du översätta sidor, inlägg, tjänster och SEO här."
              : "Be sajtens ägare lägga till ett språk under Inställningar, så kan du översätta innehållet här."
          }
          action={
            access.isOwner ? (
              <ButtonLink href={`/admin/sites/${siteId}/installningar#sprak`} variant="secondary">
                Till Inställningar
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
  const overview = await filterTranslationOverview(siteId, access, await loadTranslationOverview(siteId, locale));
  const all = [...overview.pages, ...overview.posts, ...(overview.services ? [overview.services] : []), ...overview.seo, ...overview.entries];
  // Poster grupperade per samling, i samlingarnas ordning.
  const entryGroups = new Map<string, { label: string; items: typeof overview.entries }>();
  for (const entry of overview.entries) {
    const group = entryGroups.get(entry.collectionKey) ?? { label: entry.collectionLabel, items: [] };
    group.items.push(entry);
    entryGroups.set(entry.collectionKey, group);
  }
  const total = sumProgress(all.map((item) => item.progress));

  return (
    <div className="max-w-5xl" data-testid="translations-page">
      <PageHeader
        title="Översättningar"
        description={`Översätt innehållet från ${localeLabel(settings.defaultLocale).toLowerCase()}. Fält som inte är översatta visar ${localeLabel(settings.defaultLocale).toLowerCase()} på sajten.`}
      />

      {error && ERROR_MESSAGES[error] ? (
        <Alert tone="danger" className="mb-6">
          {ERROR_MESSAGES[error]}
        </Alert>
      ) : null}

      <nav aria-label="Språk" className="mb-6 flex flex-wrap items-center gap-2" data-testid="translations-locale-picker">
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
              {localeLabel(code)} <span className="font-mono text-xs opacity-70">{code}</span>
            </Link>
          );
        })}
        <span className="ml-auto text-sm text-neutral-500" data-testid="translations-total">
          Totalt: {progressText(total)}
        </span>
      </nav>

      <div className="space-y-6">
        <OverviewCard
          siteId={siteId}
          locale={locale}
          title="Sidor"
          description="Texter och bildbeskrivningar på sajtens sidor."
          items={overview.pages}
          empty="Sajten har inga sidor ännu."
          testId="translations-pages"
        />
        <OverviewCard
          siteId={siteId}
          locale={locale}
          title="Inlägg"
          description="Rubrik, utdrag, brödtext och omslagsbildens beskrivning. Adressen (slug) är densamma på alla språk."
          items={overview.posts}
          empty="Inga inlägg ännu."
          testId="translations-posts"
        />
        <OverviewCard
          siteId={siteId}
          locale={locale}
          title="Tjänster & priser"
          description="Titel, beskrivning och pris för alla tjänster."
          items={overview.services ? [overview.services] : []}
          empty="Inga tjänster ännu."
          testId="translations-services"
        />
        <OverviewCard
          siteId={siteId}
          locale={locale}
          title="SEO"
          description="Sidtitel och beskrivning i sökresultaten, per sida."
          items={overview.seo}
          empty="Inga SEO-inställningar ännu."
          testId="translations-seo"
        />
        {[...entryGroups.entries()].map(([key, group]) => (
          <OverviewCard
            key={key}
            siteId={siteId}
            locale={locale}
            title={group.label}
            description="Text- och formaterade textfält i posterna. Bilder, nummer, datum, ja/nej, val och ordning delas mellan språken."
            items={group.items}
            empty="Inga poster ännu."
            testId={`translations-collection-${key}`}
          />
        ))}
      </div>
    </div>
  );
}

function OverviewCard({
  siteId,
  locale,
  title,
  description,
  items,
  empty,
  testId,
}: {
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
                <Th>Namn</Th>
                <Th>Översatt</Th>
                <Th />
              </Tr>
            </Thead>
            <Tbody>
              {items.map((item) => (
                <Tr key={`${item.entityType}:${item.entityId}`} data-testid={`translation-item-${item.entityType}-${item.entityId}`}>
                  <Td className="max-w-[280px]">
                    <span className="block truncate font-medium text-neutral-900" title={item.title}>
                      {item.title || "Namnlös"}
                    </span>
                    {item.hint ? <span className="text-xs text-neutral-500">{item.hint}</span> : null}
                  </Td>
                  <Td>
                    <Badge tone={progressTone(item.progress)} data-testid="translation-progress">
                      {progressText(item.progress)}
                    </Badge>
                  </Td>
                  <Td className="text-right">
                    <ButtonLink
                      href={editHref(siteId, locale, item)}
                      variant="ghost"
                      size="sm"
                      icon={<ArrowRight />}
                      aria-label={`Översätt ${item.title || "Namnlös"}`}
                    >
                      Översätt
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
