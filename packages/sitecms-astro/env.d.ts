/// <reference types="astro/client" />
// Lägg till i src/env.d.ts i ditt projekt:  /// <reference types="sitecms-astro/env" />
declare namespace App {
  interface Locals {
    /** Sätts av middlewaren som `sitecms()` lägger in (bara för sidor som renderas vid anropet). */
    sitecms?: {
      /** true när sidan visas i sitecms förhandsgranskning. */
      preview: boolean;
      previewToken: string | null;
    };
  }
}
