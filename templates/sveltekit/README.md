# Startmall: SvelteKit + sitecms

En liten sajt med startsida och inlägg som du redigerar i [sitecms](https://sitecms.se). Gratis för en sajt
så länge du är den enda medlemmen.

*A small SvelteKit starter where the content is edited in sitecms, a hosted headless CMS. The panel is in Swedish or English.*

## Kom igång

Kräver Node 22 eller senare.

```bash
npx degit oskarostlind/sitecms/templates/sveltekit min-sajt
cd min-sajt
npm install
```

1. [Skapa ett konto](https://sitecms.se/signup) och en sajt. Kopiera API-nyckeln.
2. Koppla sajten. Kommandot sparar nyckeln i `.env.local` och skapar fälten i panelen:

   ```bash
   npx sitecms-sveltekit init <din-nyckel>
   ```

3. Starta med `npm run dev` och öppna http://localhost:5173.

Ändra rubriken i panelen och ladda om sidan.

## Lägg till ett fält

1. Lägg till fältet i `sitecms.config.ts`.
2. Kör `npx sitecms-sveltekit sync`.
3. Läs det i sidan, till exempel `text(content, "home", "om.title")`.

## Publicera

Lägg `CMS_API_KEY` som miljövariabel hos ditt webbhotell och deploya. Testa produktionsbygget lokalt med
`npm run build && npm run preview`.

Guide: <https://sitecms.se/docs/lagga-till-cms-i-sveltekit>
