import type { CollectionRow } from "@/lib/collections/queries";
import { visibleFields } from "@/lib/collections/validate";
import type { EntryFormCollection } from "./EntryForm";

/** Det klienten får veta om samlingen (inga dolda fält, ingen data utöver formuläret). */
export function entryFormCollection(collection: CollectionRow): EntryFormCollection {
  return {
    key: collection.key,
    label: collection.label,
    singular: collection.singular,
    titleField: collection.titleField,
    hasSlug: collection.hasSlug,
    fields: visibleFields(collection.fields),
  };
}
