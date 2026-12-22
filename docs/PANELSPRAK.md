# Panelens språk

Panelen och kontosidorna finns på svenska och engelska. Svenska är standard.

- Valet görs i kontomenyn, på kontosidorna eller med `?lang=en` i en länk till `/signup`, `/login` eller `/admin`.
- Det sparas i kakan `sitecms_lang` och på kontot (`users.ui_lang`), som även styr språket i mejlen.
- Det är skilt från språken för sajtens innehåll (`lib/i18n`).

## Skriva texter

Båda språken står bredvid varandra i koden:

```tsx
const t = await getT();              // serverkomponent eller server action (lib/ui-lang-server.ts)
const t = useT();                    // klientkomponent (@/components/ui)
<Button>{t("Spara", "Save")}</Button>
t(`${n} sajter`, `${n} sites`)
```

Konstanter på modulnivå skrivs med `tx("Spara", "Save")` (typen `UiText`) och översätts där de visas: `t(LABELS[key])`.
Rena funktioner i `lib/` tar emot `t` som argument. Datum och tal formateras med `lib/format.ts`, som tar `t.lang` sist.

`npm run test:ui-lang` hittar texter som saknar engelska. sitecms egna adminvyer (Användare, All aktivitet, Tillväxt)
finns bara på svenska.

## Ordlista

| Svenska | Engelska |
|---|---|
| sajt | site |
| sida / fält | page / field |
| inlägg | post |
| tjänster & priser | services & prices |
| samling / post i samling | collection / entry |
| förfrågningar, offertförfrågan | quote requests, quote request |
| utkast / publicera / avpublicera | draft / publish / unpublish |
| schemalägg | schedule |
| historik / återställ | history / restore |
| förhandsgranskning | preview |
| medlem / ägare / redaktör | member / owner / editor |
| egen roll / behörighet | custom role / permission |
| abonnemang / plan / provperiod | subscription / plan / trial |
| låst | locked |
| inställningar / konto | settings / account |
| nyckel / hemlighet | key / secret |
| översättning / standardspråk | translation / default language |
