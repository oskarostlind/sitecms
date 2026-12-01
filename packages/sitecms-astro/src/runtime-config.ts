/**
 * Konfigurationen som integrationen skickar till routerna och middlewaren via
 * den virtuella modulen `virtual:sitecms-astro/config`.
 */
export type RuntimeConfig = {
  /** true när sajten renderar sidor vid bygget (`output: "static"`, default) — då behövs en deploy hook för att se ändringar. */
  staticOutput: boolean;
  /** Origins som får bädda in sajten i panelens iframe (default: sitecms-panelen). */
  panelOrigins?: string[];
  /** Deploy hook-URL från integrationens option (annars env SITECMS_DEPLOY_HOOK_URL). */
  deployHookUrl?: string;
  /** Sökvägen till preview-routen (för "Avsluta"-länken i klientskriptet). */
  previewPath: string;
};

export const DEFAULT_RUNTIME_CONFIG: RuntimeConfig = {
  staticOutput: true,
  previewPath: "/api/sitecms/preview",
};
