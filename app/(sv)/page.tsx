import { hreflangAlternates } from "@/lib/seo";
import { DEFAULT_OG_IMAGE } from "../_root/document";
import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import PlanetScene from "@/components/landing/PlanetScene";
import SmoothScroll from "@/components/landing/SmoothScroll";
import "./landing.css";
import { JsonLd } from "@/components/JsonLd";
import { faqJsonLd, organizationJsonLd, personJsonLd, softwareJsonLd, websiteJsonLd } from "@/lib/seo";
import { LogoMark } from "@/components/ui/Logo";
import { formatKr, HOBBY, INCLUDED_FEATURES, PLANS, TRIAL_DAYS } from "@/lib/billing/plans";
import { AFTER_TRIAL, ENTITY_DESCRIPTION, FRAMEWORKS, frameworkList, LIMITS, TRIAL_PHRASE } from "@/lib/site-facts";
import { plainText } from "@/lib/guides/text";

export const metadata: Metadata = {
  title: { absolute: "sitecms – låt kunden redigera hemsidan själv" },
  description:
    "Svenskt CMS för småföretag: kunden ändrar texter, bilder och priser själv. Paket för Next.js, Astro, Nuxt, SvelteKit och JavaScript. 30 dagar gratis.",
  alternates: { canonical: "/", languages: hreflangAlternates("/", "/en") },
  openGraph: {
    title: "sitecms – låt kunden redigera hemsidan själv",
    description:
      "Kunden ändrar texter, bilder, nyheter och priser själv. Utvecklaren kopplar sajten med ett npm-paket. 30 dagar gratis, inget kort.",
    url: "/",
    // Startsidan ligger i route group (sv) och ärver inte längre app/opengraph-image
    // automatiskt — samma bild anges här (övriga sidor ärver den som förut).
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
};

/* ---------------------------------------------------------------------------
   Ikoner – 24×24 inline-SVG enligt specen (stroke 1.6, pilen 2).
--------------------------------------------------------------------------- */

function Svg({ children, className = "icon" }: { children: ReactNode; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

const Icons = {
  workflow: (
    <Svg>
      <rect x="3" y="3" width="6" height="6" rx="1.5" />
      <rect x="15" y="15" width="6" height="6" rx="1.5" />
      <path d="M6 9v3a3 3 0 0 0 3 3h3" />
    </Svg>
  ),
  analytics: (
    <Svg>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 16v-4" />
      <path d="M13 16V8" />
      <path d="M18 16v-7" />
    </Svg>
  ),
  leads: (
    <Svg>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </Svg>
  ),
  shield: (
    <Svg>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </Svg>
  ),
  bolt: (
    <Svg>
      <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" />
    </Svg>
  ),
  globe: (
    <Svg>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20Z" />
    </Svg>
  ),
  draft: (
    <Svg>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6" />
      <path d="M9 17h4" />
    </Svg>
  ),
  history: (
    <Svg>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
      <path d="M12 8v4l3 2" />
    </Svg>
  ),
  layers: (
    <Svg>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </Svg>
  ),
  key: (
    <Svg>
      <circle cx="8" cy="15" r="4" />
      <path d="m11 12 9-9" />
      <path d="m16 7 3 3" />
    </Svg>
  ),
  code: (
    <Svg>
      <path d="m8 8-5 4 5 4" />
      <path d="m16 8 5 4-5 4" />
      <path d="m14 5-4 14" />
    </Svg>
  ),
  arrow: (
    <Svg className="icon icon-arrow">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </Svg>
  ),
};

/** Inline reveal-fördröjning: style={rd(60)} → --rd: 60ms */
const rd = (ms: number) => ({ "--rd": `${ms}ms` }) as CSSProperties;

/* ---------------------------------------------------------------------------
   Innehåll
--------------------------------------------------------------------------- */

const NAV_LINKS = [
  { label: "Funktioner", href: "#features" },
  { label: "För utvecklare", href: "#solutions" },
  { label: "Priser", href: "/priser" },
  { label: "Jämför", href: "/jamfor" },
  { label: "Guider", href: "/guider" },
  { label: "Dokumentation", href: "/docs" },
  { label: "Logga in", href: "/login" },
];

const LOGOS = ["JJ Bygg", "Swea Enterprise", "Kundnytt", "ReceptAPI"];

/** Live-case – bara fakta som går att verifiera på kundens sajt och i integrationen. */
const FEATURED_CASES = [
  {
    name: "JJ Bygg & Entreprenad",
    meta: "Bygg & entreprenad · Boden och Luleå",
    href: "https://www.jjbyggboden.se",
    domain: "jjbyggboden.se",
    steps: [
      {
        label: "Utmaningen",
        text: "Varje ny tjänst, ändrad text eller utbytt bild krävde att en utvecklare gick in i koden. Små ändringar blev liggande.",
      },
      {
        label: "Lösningen",
        text: "Sajten hämtar sidtexter, bilder, tjänster och SEO från sitecms via API. Fälten är låsta till det som får ändras – layouten går inte att ha sönder.",
      },
      {
        label: "Resultatet",
        text: "JJ Bygg uppdaterar rubriker, tjänstebeskrivningar och bilder själva i panelen, och ändringen syns på jjbyggboden.se inom en minut.",
      },
    ],
    tags: ["Sidtexter & bilder", "Tjänster", "SEO per sida", "Live inom 60 s"],
  },
  {
    name: "ReceptAPI",
    meta: "API med svenska recept · för appar och tjänster",
    href: "https://receptapi.se",
    domain: "receptapi.se",
    steps: [
      {
        label: "Utmaningen",
        text: "Texterna på startsidan, prissidan och i sidfoten låg direkt i koden. Att justera en formulering eller ett paket krävde en ny deploy.",
      },
      {
        label: "Lösningen",
        text: "Sajtens fält deklareras i en config-fil och synkas till sitecms – fyra sidor och 38 fält på en gång. Texterna i filen fungerar som standardvärden, så sajten ser likadan ut även om CMS:et inte svarar.",
      },
      {
        label: "Resultatet",
        text: "Startsidan, priserna, sidfoten och en ny nyhetssida redigeras i panelen. När något sparas uppdateras receptapi.se direkt, utan en ny deploy.",
      },
    ],
    tags: ["Config-fil → 38 fält", "Priser", "Nyheter", "Standardtexter som skydd"],
  },
  {
    name: "Kundnytt",
    meta: "Omvärldsbevakning · morgonsammanfattning om bevakade bolag",
    href: "https://www.kundnytt.se",
    domain: "kundnytt.se",
    steps: [
      {
        label: "Utmaningen",
        text: "Startsidans och prissidans texter låg i koden, så varje ny formulering krävde en deploy. Samtidigt får priserna på sajten aldrig skilja sig från det kassan tar.",
      },
      {
        label: "Lösningen",
        text: "Hjältetexten, exemplen, prissidans texter och SEO per sida är fält i sitecms – tre sidor och 24 fält. Priserna skrivs som platshållare som fylls i från samma prislista som kassan, och svarar inte sitecms visas standardtexterna.",
      },
      {
        label: "Resultatet",
        text: "Texter, SEO och nyhetsinlägg uppdateras i panelen. Inläggen visas under /nyheter och i sitemapen, och sajten hämtar nytt innehåll så fort något sparas.",
      },
    ],
    tags: ["24 fält", "Prisplatshållare", "Nyheter + sitemap", "Standardtexter som skydd"],
  },
];

/** Kunder som är på väg in – inga resultat påstås innan de finns. */
const UPCOMING_CASES = [
  {
    name: "Swea Enterprise",
    meta: "Mellerud",
    text: "Ny hemsida som byggs direkt på sitecms, så att företaget kan uppdatera sitt innehåll själva från första dagen.",
    href: null,
    domain: "sweaenterprise.se",
  },
];

type FeatureCard = {
  icon: ReactNode;
  title: string;
  description: string;
  links?: { href: string; label: string }[];
};

const FEATURES: FeatureCard[] = [
  {
    icon: Icons.workflow,
    title: "Texter & bilder",
    description:
      "Redigera rubriker, brödtext och bilder på dina sidor direkt i panelen — inget kodande, inga utvecklare inblandade.",
  },
  {
    icon: Icons.analytics,
    title: "Inlägg & nyheter",
    description:
      "Skriv, publicera och avpublicera nyheter och inlägg som visas på din sajt. Utan utkastläge syns de så fort du sparar.",
  },
  {
    icon: Icons.leads,
    title: "Tjänster & priser",
    description:
      "Håll din tjänstelista och dina priser uppdaterade så att kunder alltid ser rätt information.",
  },
  {
    icon: Icons.bolt,
    title: "SEO per sida",
    description:
      "Sätt titel, beskrivning och delningsbild för varje sida så att din sajt syns bättre i sökresultat.",
  },
  {
    icon: Icons.shield,
    title: "Mediabibliotek",
    description:
      "Ladda upp, organisera och återanvänd bilder från ett gemensamt bibliotek för hela sajten.",
  },
  {
    icon: Icons.globe,
    title: "Flera sajter – en inloggning",
    description:
      "Driver du fler än en sajt? Hantera dem alla från samma panel, med full koll på vad som ändrats och när.",
  },
  {
    icon: Icons.draft,
    title: "Utkast & schemalagd publicering",
    description:
      "Med utkastläge sparas ändringar som utkast och syns först när någon publicerar dem. Ett utkast kan också publiceras vid vald tid.",
    links: [
      { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering" },
      { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering" },
    ],
  },
  {
    icon: Icons.history,
    title: "Versionshistorik",
    description: `Varje publicering sparas som en version som går att jämföra och återställa. De ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna finns kvar.`,
    links: [{ href: "/funktioner/versionshistorik", label: "Versionshistorik" }],
  },
  {
    icon: Icons.globe,
    title: "Flera språk",
    description: `Upp till ${LIMITS.locales} språk per sajt. Texter översätts fält för fält, och där en översättning saknas visas standardspråket.`,
    links: [{ href: "/funktioner/flera-sprak", label: "Flera språk" }],
  },
  {
    icon: Icons.layers,
    title: "Egna innehållstyper",
    description: `Utvecklaren deklarerar egna samlingar, till exempel medarbetare eller referenser, med upp till ${LIMITS.fields} fält var. Kunden redigerar dem som allt annat.`,
    links: [{ href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper" }],
  },
  {
    icon: Icons.key,
    title: "Roller & behörigheter",
    description: `Utöver ägare och redaktör skapar ägaren upp till ${LIMITS.roles} egna roller, till exempel en som bara får skriva inlägg och spara utkast.`,
    links: [{ href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter" }],
  },
  {
    icon: Icons.code,
    title: "Fem sätt att koppla sajten",
    description: `Egna npm-paket för Next.js, Astro, Nuxt och SvelteKit, och sitecms-js för ren JavaScript. Ett kommando kopplar sajten.`,
    links: [{ href: "/funktioner/ramverk", label: "Ramverk och paket" }],
  },
];

const BARS = [62, 88, 47, 95, 71, 80, 58];

const ROWS = [
  { label: "Sidor", value: 90 },
  { label: "Inlägg", value: 72 },
  { label: "Tjänster", value: 48 },
  { label: "SEO", value: 34 },
];

const STATS = [
  { value: "1 klick", label: "för att publicera en ändring" },
  { value: "0", label: "rader kod för kunden" },
  { value: "10 min", label: "att koppla en sajt" },
  { value: "100 %", label: "självbetjäning" },
];

const FOOTER_COLS = [
  {
    title: "Produkt",
    links: [
      { label: "Funktioner", href: "/funktioner" },
      { label: "Priser", href: "/priser" },
      { label: "Jämför CMS", href: "/jamfor" },
      { label: "Dokumentation", href: "/docs" },
    ],
  },
  {
    title: "Konto",
    links: [
      { label: "Skapa konto", href: "/signup" },
      { label: "Logga in", href: "/login" },
      { label: "Glömt lösenord", href: "/forgot" },
    ],
  },
  {
    title: "Övrigt",
    links: [
      { label: "Guider", href: "/guider" },
      { label: "Branscher", href: "/for" },
      { label: "Vad är ett CMS?", href: "/vad-ar-ett-cms" },
      { label: "Fakta", href: "/fakta" },
      { label: "Om sitecms", href: "/om" },
      { label: "Integritet", href: "/integritet" },
      { label: "Kontakt", href: "mailto:info@oskarostlind.se" },
      { label: "Digitalt visitkort", href: "https://avyracards.se/u/sitecms" },
    ],
  },
];

/** Samma fakta som /priser och /fakta; belopp från plans.ts. */
const LANDING_FAQ = [
  {
    q: "Vad är sitecms?",
    a: ENTITY_DESCRIPTION,
  },
  {
    q: "Vad kostar sitecms?",
    a: `${PLANS.map((p) => `${p.name} ${formatKr(p.monthly)} i månaden för ${p.maxSites} ${p.maxSites === 1 ? "sajt" : "sajter"}`).join(", ")}, ingen moms tillkommer. Provperioden är ${TRIAL_DAYS} dagar gratis utan kort, och därefter är ${HOBBY.name} gratis för en sajt där du är ensam. Alla funktioner ingår i alla planer.`,
  },
  {
    q: "Vad händer när gratisperioden är slut?",
    a: AFTER_TRIAL,
  },
  {
    q: "Fungerar sitecms för WordPress, Wix eller Squarespace?",
    a: `Nej. sitecms är ett headless CMS för sajter som utvecklaren kan koppla med ett npm-paket: ${frameworkList()}. Har du en sajt i WordPress, Wix eller Squarespace redigerar du redan i det systemets egen panel.`,
  },
  {
    q: "Vilka ramverk fungerar med sitecms?",
    a: `${FRAMEWORKS.filter((f) => f.key !== "js").map((f) => `${f.name} (${f.pkg}, ${f.requires})`).join(", ")} och ren JavaScript (sitecms-js, Node ${FRAMEWORKS.find((f) => f.key === "js")?.node} eller senare). Varje paket kopplas med ett kommando, till exempel \`${FRAMEWORKS[0].init}\`. Allt hämtas också via ett öppet REST-API.`,
  },
  {
    q: "Kan kunden spara utkast och schemalägga publicering?",
    a: "Ja. Med utkastläge sparas ändringar som utkast och syns på sajten först när någon publicerar dem. Utkastläget väljs per sajt: nya sajter har det på, befintliga av. Ett utkast kan schemaläggas till en vald tid, upp till ett år fram, och publiceras då vid den tiden. Tidigare versioner går att jämföra och återställa.",
  },
  {
    q: "Stöder sitecms flera språk?",
    a: `Ja, upp till ${LIMITS.locales} språk per sajt. Texter översätts fält för fält i panelen, och API:t lämnar ut ett språk med ?locale= och faller tillbaka på standardspråket där en översättning saknas. Panelen finns på svenska och engelska, och hur sajten väljer språk i adressen avgör utvecklaren.`,
  },
  {
    q: "Går sitecms att köra på egen server?",
    a: "Nej. sitecms erbjuds som tjänst och går inte att köra på egen server.",
  },
  {
    q: "Måste jag kunna koda för att använda sitecms?",
    a: "Nej. Du som redaktör fyller i färdiga fält i en panel. Det är utvecklaren som kopplar sajten, ett kommando som tar ungefär tio minuter.",
  },
  {
    q: "Vem betalar, utvecklaren eller kunden?",
    a: "Den som äger kontot betalar. Det är oftast utvecklaren eller byrån. Redaktörer och egna roller kostar inget extra.",
  },
];

/** Interna sidor via next/link, ankare och mailto som vanliga <a>. */
function NavLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

function Brand() {
  return (
    <a href="#top" className="brand" aria-label="sitecms – till toppen">
      <LogoMark size={22} className="brand-mark" />
      sitecms
    </a>
  );
}

/* ---------------------------------------------------------------------------
   Sidan
--------------------------------------------------------------------------- */

export default function Home() {
  const year = new Date().getFullYear();

  return (
    <div className="landing">
      <JsonLd nodes={[organizationJsonLd, personJsonLd, websiteJsonLd, softwareJsonLd, faqJsonLd("/", LANDING_FAQ, plainText)]} />
      <PlanetScene />
      <SmoothScroll />

      <div className="page" id="top">
        {/* SECTION 1 · HERO */}
        <header className="hero">
          <nav className="nav" aria-label="Huvudmeny">
            <Brand />
            <div className="nav-links">
              {NAV_LINKS.map((l) => (
                <NavLink key={l.label} href={l.href}>
                  {l.label}
                </NavLink>
              ))}
            </div>
            <Link href="/signup" className="btn btn-ghost">
              Skapa konto
            </Link>
          </nav>

          <div className="hero-inner">
            <h1 className="hero-title" data-reveal style={rd(60)}>
              Din hemsida,
              <br />
              utan <em>handpåläggning</em>
            </h1>
            <p className="hero-sub" data-reveal style={rd(180)}>
              Ett CMS där kunden redigerar texter, bilder, inlägg och priser själv — och
              utvecklaren kopplar sajten på tio minuter. Ingen väntan på någon annan.
            </p>
            <div className="hero-actions" data-reveal style={rd(300)}>
              <Link href="/signup" className="btn btn-primary">
                Prova 30 dagar gratis
                {Icons.arrow}
              </Link>
              <Link href="/docs" className="btn btn-outline">
                Läs dokumentationen
              </Link>
            </div>
          </div>
        </header>

        <div className="logos" data-reveal style={rd(420)}>
          <p className="logos-label">Byggt för små företag och de som bygger åt dem</p>
          <div className="logos-row">
            {LOGOS.map((name) => (
              <a key={name} href="#kundcase" className="logo">
                {name}
              </a>
            ))}
          </div>
        </div>

        {/* SECTION · NY PÅ CMS? */}
        <section className="section intro" id="ny-pa-cms">
          <div className="section-head">
            <span className="eyebrow" data-reveal>
              Ny på CMS?
            </span>
            <h2 data-reveal style={rd(80)}>
              Vad är sitecms, och vad är ett CMS?
            </h2>
            <p data-reveal style={rd(160)}>
              {ENTITY_DESCRIPTION} Ett CMS är verktyget där du ändrar innehållet på hemsidan utan att röra koden.{" "}
              <Link href="/vad-ar-ett-cms" className="text-link">
                Läs vad ett CMS är
              </Link>
              .
            </p>
          </div>
          <div className="entry-grid">
            <Link href="/for-foretag" className="card entry-card" data-reveal style={rd(0)}>
              <h3>Jag har ett företag</h3>
              <p>Se hur du ändrar texter, bilder, nyheter och priser på din hemsida själv, och om det passar din sajt.</p>
              <span className="entry-more">Så fungerar det för dig {Icons.arrow}</span>
            </Link>
            <Link href="/for-utvecklare" className="card entry-card" data-reveal style={rd(90)}>
              <h3>Jag bygger sajter åt kunder</h3>
              <p>Koppla en sajt i Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript med ett kommando och låt kunden redigera själv. Pris per sajt, inget per redaktör.</p>
              <span className="entry-more">Så kopplar du en sajt {Icons.arrow}</span>
            </Link>
          </div>
        </section>

        {/* SECTION · KUNDCASE */}
        <section className="section cases" id="kundcase">
          <div className="section-head">
            <span className="eyebrow" data-reveal>
              Kundcase
            </span>
            <h2 data-reveal style={rd(80)}>
              Så använder kunderna sitecms
            </h2>
            <p data-reveal style={rd(160)}>
              Riktiga sajter, riktiga ändringar – gjorda av kunden själv.
            </p>
          </div>

          <div className="case-list">
            {FEATURED_CASES.map((c) => (
            <article key={c.name} className="case-featured" data-reveal style={rd(120)}>
              <div className="case-head">
                <div>
                  <span className="case-status case-status-live">
                    <span className="dash-dot" />
                    Live
                  </span>
                  <h3>{c.name}</h3>
                  <p className="case-meta">{c.meta}</p>
                </div>
                <a
                  href={c.href}
                  className="btn btn-outline case-link"
                  target="_blank"
                  rel="noopener"
                >
                  Besök {c.domain}
                  {Icons.arrow}
                </a>
              </div>
              <div className="case-steps">
                {c.steps.map((s) => (
                  <div key={s.label} className="case-step">
                    <h4>{s.label}</h4>
                    <p>{s.text}</p>
                  </div>
                ))}
              </div>
              <ul className="case-tags" aria-label="Används för">
                {c.tags.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </article>
            ))}
          </div>

          <div className="case-grid">
            {UPCOMING_CASES.map((c, i) => (
              <article key={c.name} className="card case-card" data-reveal style={rd(i * 90)}>
                <span className="case-status">Kommer snart</span>
                <h3>{c.name}</h3>
                <p className="case-meta">{c.meta}</p>
                <p>{c.text}</p>
                {c.href ? (
                  <a href={c.href} className="case-domain" target="_blank" rel="noopener">
                    {c.domain} ↗
                  </a>
                ) : (
                  <span className="case-domain case-domain-muted">{c.domain} · lanseras snart</span>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 2 · FEATURES */}
        <section className="section features" id="features">
          <div className="section-head">
            <span className="eyebrow" data-reveal>
              Allt på ett ställe
            </span>
            <h2 data-reveal style={rd(80)}>
              Ett CMS som kunden faktiskt vågar använda
            </h2>
            <p data-reveal style={rd(160)}>
              Strukturerade fält i stället för fri sidbyggare: kunden kan ändra allt som ska
              ändras — och inget som kan gå sönder.{" "}
              <Link href="/funktioner" className="text-link">
                Se alla funktioner
              </Link>
              .
            </p>
          </div>

          <div className="feature-grid">
            {FEATURES.map((f, i) => (
              <article key={f.title} className="card" data-reveal style={rd(i * 90)}>
                <div className="card-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.description}</p>
                {f.links ? (
                  <p>
                    {f.links.map((l, j) => (
                      <span key={l.href}>
                        {j > 0 ? " · " : null}
                        <Link href={l.href} className="text-link">
                          {l.label}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        </section>

        {/* SECTION 3 · SHOWCASE + STATS */}
        <section className="section showcase" id="solutions">
          <div className="showcase-grid">
            <div className="showcase-copy">
              <span className="eyebrow" data-reveal>
                För utvecklare
              </span>
              <h2 data-reveal style={rd(90)}>
                Koppla kundens sajt på tio minuter
              </h2>
              <p data-reveal style={rd(180)}>
                Skapa konto, skapa sajt, deklarera sajtens fält i en config-fil och hämta
                innehållet via ett API, med paket för Next.js, Astro, Nuxt, SvelteKit eller ren
                JavaScript. När kunden sparar, eller publicerar om sajten har utkastläge,
                uppdateras sajten inom sekunder.
              </p>
              <div data-reveal style={rd(270)}>
                <Link href="/docs" className="btn btn-primary">
                  Så fungerar integrationen
                  {Icons.arrow}
                </Link>
              </div>
            </div>

            <div className="dashboard" data-reveal style={rd(160)} aria-hidden="true">
              <div className="dash-top">
                <span className="dash-title">Publicering · idag</span>
                <span className="dash-live">
                  <span className="dash-dot" />
                  Live
                </span>
              </div>
              <div className="dash-bars">
                {BARS.map((h, i) => (
                  <span
                    key={i}
                    className="dash-bar"
                    style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
                  />
                ))}
              </div>
              <div className="dash-rows">
                {ROWS.map((r) => (
                  <div key={r.label} className="dash-row">
                    <span>
                      {r.label} {r.value}%
                    </span>
                    <span className="dash-track">
                      <span className="dash-fill" style={{ "--w": `${r.value}%` } as CSSProperties} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="stats">
            {STATS.map((s, i) => (
              <div key={s.label} className="stat" data-reveal style={rd(i * 80)}>
                <div className="stat-value">{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION · PRISER */}
        <section className="section pricing" id="priser">
          <div className="section-head">
            <span className="eyebrow" data-reveal>
              Priser
            </span>
            <h2 data-reveal style={rd(80)}>
              {TRIAL_DAYS} dagar gratis, inget kort
            </h2>
            <p data-reveal style={rd(160)}>
              Tre planer efter antal sajter. Alla funktioner ingår i alla planer, och redaktörer kostar inget extra.
            </p>
          </div>
          <div className="price-grid">
            {PLANS.map((p, i) => (
              <article key={p.id} className={`card plan${p.highlighted ? " plan-hl" : ""}`} data-reveal style={rd(i * 90)}>
                <h3>{p.name}</h3>
                <p className="plan-tag">{p.tagline}</p>
                <p className="plan-price">
                  <strong>{formatKr(p.monthly)}</strong> <span>i månaden</span>
                </p>
                <p className="plan-sub">
                  {p.maxSites} {p.maxSites === 1 ? "sajt" : "sajter"} · eller {formatKr(p.yearly)} per år
                </p>
              </article>
            ))}
          </div>
          <p className="price-note" data-reveal>
            Allt ingår: {INCLUDED_FEATURES.join("; ")}.{" "}
            <Link href="/priser" className="text-link">
              Se alla priser och vanliga frågor
            </Link>
          </p>
        </section>

        {/* SECTION · FAQ */}
        <section className="section faq-section" id="vanliga-fragor">
          <div className="section-head">
            <span className="eyebrow" data-reveal>
              Vanliga frågor
            </span>
            <h2 data-reveal style={rd(80)}>
              Frågor och svar
            </h2>
          </div>
          <div className="faq-list">
            {LANDING_FAQ.map((f) => (
              <details key={f.q} className="faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* SECTION 4 · CTA + FOOTER */}
        <section className="section cta" id="cta">
          <div className="cta-card">
            <span className="eyebrow" data-reveal style={rd(60)}>
              Redo när du är
            </span>
            <h2 data-reveal style={rd(140)}>
              Ge kunden nycklarna till sin egen hemsida
            </h2>
            <p data-reveal style={rd(220)}>
              Skapa ett konto, bjud in kunden och sluta vara flaskhalsen. 30 dagar gratis, inget kort.
            </p>
            <div className="hero-actions" data-reveal style={rd(300)}>
              <Link href="/signup" className="btn btn-primary">
                Prova 30 dagar gratis
                {Icons.arrow}
              </Link>
              <Link href="/login" className="btn btn-outline">
                Logga in
              </Link>
            </div>
          </div>

          <footer className="footer">
            <div className="footer-brand">
              <Brand />
              <p>Innehållshantering för små företag och deras utvecklare.</p>
            </div>
            <div className="footer-cols">
              {FOOTER_COLS.map((col) => (
                <div key={col.title} className="footer-col">
                  <h4>{col.title}</h4>
                  <ul>
                    {col.links.map((l) => (
                      <li key={l.label}>
                        <NavLink href={l.href}>{l.label}</NavLink>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </footer>
          <p className="copyright">© {year} sitecms — byggt i Norrland.</p>
        </section>
      </div>
    </div>
  );
}
