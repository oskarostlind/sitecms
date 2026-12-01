import { ArrowDown, ArrowUp, History, Plus, Tags, Trash2 } from "lucide-react";
import { requirePermission } from "@/lib/permissions/guard";
import { draftAccessFor } from "@/lib/permissions/content-guard";
import { getEditorState, loadLive, publishDueLazily } from "@/lib/content/store";
import { servicesEntityId } from "@/lib/content/model";
import { historyHref } from "@/lib/content/links";
import { isSiteLocked } from "@/lib/billing/guard";
import { resolveEditorLocale } from "@/lib/i18n/editor";
import { LocaleSwitcher, withLocaleParam } from "@/components/admin/LocaleSwitcher";
import { TranslationPanel } from "@/components/admin/TranslationPanel";
import { DraftBar } from "@/components/admin/DraftBar";
import { createService, updateService, deleteService, moveService } from "@/lib/actions/services";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardContent,
  Checkbox,
  EmptyState,
  Input,
  PageHeader,
  SubmitButton,
  buttonClassName,
} from "@/components/ui";

const labelClass = "mb-1 flex items-center gap-2 text-xs font-medium text-neutral-600";

export default async function ServicesPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ locale?: string; error?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: services.edit — samma behörighet på alla språk (språkväljaren har ingen egen).
  const permission = await requirePermission(siteId, "services.edit");
  await publishDueLazily(siteId);
  const { locale: requestedLocale, error } = await searchParams;

  // Språkväljaren (integrationen D).
  const editorLocale = await resolveEditorLocale(siteId, requestedLocale);
  const basePath = `/admin/sites/${siteId}/services`;
  const switcher = editorLocale.multiple ? (
    <LocaleSwitcher settings={editorLocale.settings} current={editorLocale.code} hrefFor={(code) => withLocaleParam(basePath, code)} />
  ) : null;
  if (editorLocale.translation) {
    return (
      <div>
        <PageHeader title="Tjänster & priser" description="Titel, beskrivning och pris översätts per tjänst. Ordning och synlighet delas mellan språken." />
        {switcher}
        <TranslationPanel
          siteId={siteId}
          entityType="services"
          entityId={servicesEntityId(siteId)}
          locale={editorLocale}
          returnTo={withLocaleParam(basePath, editorLocale.code)}
          error={error}
          permission={permission}
        />
      </div>
    );
  }

  // Hela listan är en enhet (fas 1): i utkastläge visas och redigeras utkastet.
  const ref = { siteId, type: "services" as const, entityId: servicesEntityId(siteId) };
  const [live, { state, draftData }] = await Promise.all([loadLive(ref), getEditorState(ref)]);
  const rows = (draftData ?? live?.data)?.items ?? [];
  const locked = state.draftMode || state.draft ? await isSiteLocked(siteId) : false;
  const history = historyHref(siteId, "services", servicesEntityId(siteId));
  const draftAccess = await draftAccessFor(siteId, permission, ref, state.draftMode);

  const addServiceForm = (
    <form action={createService.bind(null, siteId)}>
      <SubmitButton icon={<Plus />} pendingText="Lägger till…">
        Lägg till tjänst
      </SubmitButton>
    </form>
  );

  return (
    <div>
      <PageHeader
        title="Tjänster & priser"
        description={
          state.draftMode
            ? "Ordningen nedan styr hur tjänsterna visas på sajten. Ändringar sparas som utkast och syns först när du publicerar."
            : "Ordningen nedan styr hur tjänsterna visas på sajten. Dolda tjänster syns inte publikt."
        }
        actions={
          <>
            <ButtonLink href={history} variant="ghost" icon={<History />} data-testid="history-link">
              Historik
            </ButtonLink>
            {rows.length > 0 ? addServiceForm : null}
          </>
        }
      />

      {switcher}
      {state.draftMode || state.draft ? (
        <Card className="mb-6">
          <CardContent className="pt-5 sm:pt-6">
            <DraftBar siteId={siteId} type="services" entityId={servicesEntityId(siteId)} draft={state.draft} locked={locked} access={draftAccess} />
          </CardContent>
        </Card>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState
          icon={<Tags />}
          title="Inga tjänster ännu"
          description="Lägg till det du erbjuder, gärna med ett ungefärligt pris, så att kunderna ser det på sajten."
          action={addServiceForm}
        />
      ) : (
        <Card className="overflow-hidden" key={state.draft?.updatedAt ?? "live"}>
          <ul className="divide-y divide-neutral-200">
            {rows.map((service, index) => {
              const fieldId = (field: string) => `service-${service.id}-${field}`;
              return (
                <li key={service.id} className="px-4 py-4 sm:px-5">
                  {/* Radhuvud: ordningsnummer + status till vänster, flytta/ta bort till höger. */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm text-neutral-500">
                      <span className="tabular-nums">Tjänst {index + 1}</span>
                      {!service.visible ? <Badge tone="warning">Dold</Badge> : null}
                    </div>
                    <div className="flex items-center gap-1">
                      <form action={moveService.bind(null, siteId, service.id, "up")}>
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          className="px-2"
                          disabled={index === 0}
                          aria-label="Flytta upp"
                          title="Flytta upp"
                          icon={<ArrowUp />}
                        />
                      </form>
                      <form action={moveService.bind(null, siteId, service.id, "down")}>
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          className="px-2"
                          disabled={index === rows.length - 1}
                          aria-label="Flytta ner"
                          title="Flytta ner"
                          icon={<ArrowDown />}
                        />
                      </form>
                      <form action={deleteService.bind(null, siteId, service.id)} className="ml-1">
                        <ConfirmButton
                          confirmText="Ta bort tjänsten? Detta går inte att ångra."
                          className={buttonClassName({ variant: "danger", size: "sm" })}
                        >
                          <Trash2 aria-hidden className="size-4" />
                          Ta bort
                        </ConfirmButton>
                      </form>
                    </div>
                  </div>

                  {/* Spar-formuläret: ett eget <form> per tjänst med title/description/price/visible + Spara. */}
                  <form
                    action={updateService.bind(null, siteId, service.id)}
                    aria-label={`Tjänst ${index + 1}: ${service.title}`}
                    className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,11rem)]"
                  >
                    <div className="min-w-0">
                      <label htmlFor={fieldId("title")} className={labelClass}>
                        Titel
                      </label>
                      <Input id={fieldId("title")} name="title" type="text" defaultValue={service.title} />
                    </div>
                    <div className="min-w-0">
                      <label htmlFor={fieldId("description")} className={labelClass}>
                        Beskrivning
                      </label>
                      <Input
                        id={fieldId("description")}
                        name="description"
                        type="text"
                        defaultValue={service.description ?? ""}
                        placeholder="Kort om tjänsten"
                      />
                    </div>
                    <div className="min-w-0">
                      <label htmlFor={fieldId("price")} className={labelClass}>
                        Pris
                      </label>
                      <Input
                        id={fieldId("price")}
                        name="price"
                        type="text"
                        defaultValue={service.price ?? ""}
                        placeholder="T.ex. Från 15 000 kr"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-3">
                      <Checkbox
                        id={fieldId("visible")}
                        name="visible"
                        defaultChecked={service.visible}
                        label="Synlig på sajten"
                      />
                      <SubmitButton size="sm">
                        Spara
                      </SubmitButton>
                    </div>
                  </form>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
