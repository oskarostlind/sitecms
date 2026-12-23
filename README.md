![sitecms](docs/readme/banner.webp)

# sitecms

A headless CMS for developers who build websites for small businesses. You connect the site with one command. Your customer edits text, images and news in a simple panel.

[sitecms.se](https://sitecms.se/en) · [Documentation](https://sitecms.se/docs) · [OpenAPI](https://sitecms.se/openapi.json)

## Connect a site

| Framework | Package | Command |
|---|---|---|
| Next.js | [`sitecms-next`](packages/sitecms-next) | `npx sitecms-next init <api-key>` |
| Astro | [`sitecms-astro`](packages/sitecms-astro) | `npx sitecms-astro init <api-key>` |
| Nuxt | [`sitecms-nuxt`](packages/sitecms-nuxt) | `npx sitecms-nuxt init <api-key>` |
| SvelteKit | [`sitecms-sveltekit`](packages/sitecms-sveltekit) | `npx sitecms-sveltekit init <api-key>` |
| Plain JavaScript | [`sitecms-js`](packages/sitecms-js) | `npx sitecms-js init <api-key>` |

Or start from a template:

```bash
npx degit oskarostlind/sitecms/templates/next my-site
```

There are templates for `next`, `astro` and `sveltekit`.

## What it does

- **Content model in code.** Fields and collections are defined in the site's own config file and synced to the panel.
- **Live preview.** Click a text in the preview to edit it.
- **Drafts, scheduled publishing and version history.**
- **Up to 10 languages per site.**
- **Custom roles** with 11 separate permissions.
- **Signed webhooks**, so the site updates when content is published.
- **Cookie-free traffic statistics** and an SEO score for each site.

## Stack

| | |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS |
| Data | PostgreSQL on Neon, Drizzle ORM, Vercel Blob |
| Auth | Auth.js v5 |
| Editor | Tiptap |
| Scheduling | Upstash QStash |
| Payments | Stripe |

## Tests

```bash
npm run e2e
```

The end-to-end suite starts a real PostgreSQL server, runs the CMS and connects fixture sites to it. There are 23 scenarios. Smaller suites for billing, webhooks, permissions and more run with `npm run test:<name>`.

## Where things are

```
app/        website, admin panel and API
lib/        content, permissions, billing, webhooks
packages/   the five npm packages
templates/  starter sites
e2e/        end-to-end tests
docs/       specs and notes (in Swedish)
```

Setup, billing, scheduling and operations are described in [docs/UTVECKLING.md](docs/UTVECKLING.md) (in Swedish).

## Licence

The packages and templates are MIT. The CMS itself is proprietary: you can read the source, but not host it yourself. See [LICENSE](LICENSE).
