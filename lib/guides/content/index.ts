import type { Guide } from "../types";
import andraTextPaHemsidan from "./andra-text-pa-hemsidan";
import bytaBildPaHemsidan from "./byta-bild-pa-hemsidan";
import uppdateraPriserPaHemsidan from "./uppdatera-priser-pa-hemsidan";
import andraOppettiderPaHemsidan from "./andra-oppettider-pa-hemsidan";
import laggaUppNyheterPaHemsidan from "./lagga-upp-nyheter-pa-hemsidan";
import laggaTillTjanstPaHemsidan from "./lagga-till-tjanst-pa-hemsidan";
import vadKostarEnTextandring from "./vad-kostar-en-textandring";
import andraHemsidaByggdINextjs from "./andra-hemsida-byggd-i-nextjs";
import latKundenRedigeraNextjs from "./lat-kunden-redigera-nextjs";
import overlamnaHemsidaTillKund from "./overlamna-hemsida-till-kund";
import cmsForNextjs from "./cms-for-nextjs-sa-valjer-du";
import headlessCmsForSmaforetag from "./headless-cms-for-smaforetag";
import vadKostarEttCms from "./vad-kostar-ett-cms-for-en-foretagssajt";
import vadArEttHeadlessCms from "./vad-ar-ett-headless-cms";
import cmsEllerHemsidebyggare from "./cms-eller-hemsidebyggare";
import masteJagKunnaKoda from "./maste-jag-kunna-koda-for-att-andra-min-hemsida";
import flersprakigHemsida from "./flersprakig-hemsida";
import schemalaggaInlagg from "./schemalagga-inlagg-pa-hemsidan";
import lataFleraRedigera from "./lata-flera-redigera-hemsidan";
import angraAndring from "./angra-andring-pa-hemsidan";
import egnaInnehallstyper from "./egna-innehallstyper-utan-databas";
import valjaCmsAtKund from "./valja-cms-at-kund-astro-nuxt-sveltekit";

/** Våg 1 (18 oktober 2026). Ordningen styr ordningen på /guider. */
export const WAVE_1: Guide[] = [
  andraTextPaHemsidan,
  bytaBildPaHemsidan,
  uppdateraPriserPaHemsidan,
  andraOppettiderPaHemsidan,
  laggaUppNyheterPaHemsidan,
  laggaTillTjanstPaHemsidan,
  vadKostarEnTextandring,
  andraHemsidaByggdINextjs,
  latKundenRedigeraNextjs,
  overlamnaHemsidaTillKund,
];

/** Våg 2 (30 november 2026): köpintention och nybörjarspår. */
export const WAVE_2: Guide[] = [
  cmsForNextjs,
  headlessCmsForSmaforetag,
  vadKostarEttCms,
  vadArEttHeadlessCms,
  cmsEllerHemsidebyggare,
  masteJagKunnaKoda,
];

/** Våg 3 (1 december 2026): frågor som funktionerna i release 1.0 gör att sitecms kan besvara. */
export const WAVE_3: Guide[] = [
  flersprakigHemsida,
  schemalaggaInlagg,
  lataFleraRedigera,
  angraAndring,
  egnaInnehallstyper,
  valjaCmsAtKund,
];
