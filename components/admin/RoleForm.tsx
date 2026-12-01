import { Save } from "lucide-react";
import {
  PERMISSION_GROUP_LABELS,
  PERMISSION_INFO,
  PERMISSION_KEYS,
  PERMISSION_LIMITS,
  OWNER_CAPABILITIES,
  OWNER_CAPABILITY_LABELS,
  isScopedPermission,
  type PermissionGroup,
  type PermissionKey,
  type PermissionSet,
  type ScopedPermissionKey,
} from "@/lib/permissions";
import {
  Alert,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  Input,
  SubmitButton,
  Textarea,
} from "@/components/ui";

/**
 * Rollformuläret (server-komponent, fungerar utan JavaScript). Fältnamnen
 * läses av lib/permissions/form.ts → permissionsFromForm.
 */

export type RoleFormProps = {
  action: (formData: FormData) => Promise<void>;
  defaults: { name: string; description: string; permissions: PermissionSet };
  pages: { slug: string; title: string }[];
  collections: { key: string; label: string }[];
  /** sites.draft_mode (false tills fas 1 finns). */
  draftMode: boolean;
  submitLabel: string;
  /** Behörigheten som felet gäller (från ?key=), markeras. */
  errorKey?: string;
};

const GROUP_ORDER: PermissionGroup[] = ["content", "publishing", "inbox", "insight"];

function ScopeChooser({
  permKey,
  value,
  options,
  noun,
  emptyText,
  invalid,
}: {
  permKey: ScopedPermissionKey;
  value: PermissionSet[ScopedPermissionKey];
  options: { value: string; label: string; hint?: string }[];
  noun: { all: string; some: string };
  emptyText: string;
  invalid: boolean;
}) {
  const isList = Array.isArray(value);
  const picked = new Set(isList ? value : []);
  const radioName = `scope.${permKey}`;
  const idBase = permKey.replace(".", "-");
  return (
    <fieldset className="mt-2 ml-6.5 space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2.5">
      <legend className="sr-only">Omfattning för {PERMISSION_INFO[permKey].label.toLowerCase()}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="radio"
            name={radioName}
            value="all"
            defaultChecked={!isList}
            className="size-4 accent-brand-600"
          />
          {noun.all}
        </label>
        <label className={options.length === 0 ? "flex items-center gap-2 text-neutral-400" : "flex cursor-pointer items-center gap-2"}>
          <input
            type="radio"
            name={radioName}
            value="list"
            defaultChecked={isList}
            disabled={options.length === 0}
            className="size-4 accent-brand-600"
          />
          {noun.some}
        </label>
      </div>
      {options.length === 0 ? (
        <p className="text-xs text-neutral-500">{emptyText}</p>
      ) : (
        <div>
          <p id={`${idBase}-targets-hint`} className="mb-1.5 text-xs text-neutral-500">
            Gäller bara när &quot;{noun.some.toLowerCase()}&quot; är valt.
          </p>
          <ul
            aria-describedby={`${idBase}-targets-hint`}
            className="grid max-h-64 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2"
          >
            {options.map((o) => (
              <li key={o.value}>
                <Checkbox
                  id={`${idBase}-target-${o.value}`}
                  name={`target.${permKey}`}
                  value={o.value}
                  defaultChecked={picked.has(o.value)}
                  invalid={invalid}
                  label={o.label}
                  description={o.hint}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </fieldset>
  );
}

export function RoleForm({ action, defaults, pages, collections, draftMode, submitLabel, errorKey }: RoleFormProps) {
  const byGroup = new Map<PermissionGroup, PermissionKey[]>();
  for (const key of PERMISSION_KEYS) {
    const group = PERMISSION_INFO[key].group;
    byGroup.set(group, [...(byGroup.get(group) ?? []), key]);
  }

  return (
    <form action={action} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Namn</CardTitle>
          <CardDescription>Syns i medlemslistan, i inbjudan och i mejlet till den som bjuds in.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field htmlFor="role-name" label="Rollens namn" required hint={`T.ex. "Skribent" eller "Säljare". Högst ${PERMISSION_LIMITS.maxNameLength} tecken.`}>
            <Input
              id="role-name"
              name="name"
              required
              maxLength={PERMISSION_LIMITS.maxNameLength}
              defaultValue={defaults.name}
              autoComplete="off"
              aria-describedby="role-name-hint"
            />
          </Field>
          <Field htmlFor="role-description" label="Beskrivning" hint="Valfri. Vad rollen är till för.">
            <Textarea
              id="role-description"
              name="description"
              rows={2}
              maxLength={PERMISSION_LIMITS.maxDescriptionLength}
              defaultValue={defaults.description}
              aria-describedby="role-description-hint"
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Behörigheter</CardTitle>
          <CardDescription>Kryssa i det rollen får göra. Allt som inte är ikryssat är stängt — både i menyn och om någon försöker gå direkt till sidan.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!draftMode ? (
            <Alert tone="info" title="Sajten har inte utkastläge">
              Utan utkastläge sparas ändringar direkt på sajten. En roll som får redigera men inte publicera kan då inte
              spara något alls. Kryssa i &quot;Publicera&quot;, eller slå på utkastläge under Inställningar.
            </Alert>
          ) : null}

          {GROUP_ORDER.map((group) => (
            <fieldset key={group} className="space-y-3">
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
                {PERMISSION_GROUP_LABELS[group]}
              </legend>
              {(byGroup.get(group) ?? []).map((key) => {
                const info = PERMISSION_INFO[key];
                const value = defaults.permissions[key];
                const invalid = errorKey === key;
                return (
                  <div key={key}>
                    <Checkbox
                      id={`perm-${key.replace(".", "-")}`}
                      name={`perm.${key}`}
                      defaultChecked={value !== undefined}
                      invalid={invalid}
                      label={info.label}
                      description={info.description}
                    />
                    {isScopedPermission(key) ? (
                      key === "pages.edit" ? (
                        <ScopeChooser
                          permKey={key}
                          value={value as PermissionSet["pages.edit"]}
                          options={pages.map((p) => ({ value: p.slug, label: p.title, hint: p.slug }))}
                          noun={{ all: "Alla sidor", some: "Bara valda sidor" }}
                          emptyText="Sajten har inga sidor ännu."
                          invalid={invalid}
                        />
                      ) : (
                        <ScopeChooser
                          permKey={key}
                          value={value as PermissionSet["collections.edit"]}
                          options={collections.map((c) => ({ value: c.key, label: c.label, hint: c.key }))}
                          noun={{ all: "Alla samlingar", some: "Bara valda samlingar" }}
                          emptyText="Sajten har inga samlingar ännu. Behörigheten gäller alla samlingar som deklareras senare."
                          invalid={invalid}
                        />
                      )
                    ) : null}
                  </div>
                );
              })}
            </fieldset>
          ))}

          <div className="rounded-lg border border-neutral-200 px-4 py-3">
            <p className="text-sm font-medium text-neutral-800">Bara ägare</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              Det här kan aldrig ingå i en egen roll: {OWNER_CAPABILITIES.map((c) => OWNER_CAPABILITY_LABELS[c].toLowerCase()).join(", ")}.
              Ge personen rollen Ägare om hen behöver det.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <SubmitButton icon={<Save />} pendingText="Sparar…">
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
