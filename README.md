# Gymlog

Persoonlijke fitness-app voor de iPhone (PWA). Werkt offline, alle gegevens blijven op de telefoon (IndexedDB).

## Wat zit waar

| Wat | Bestand |
|---|---|
| Het trainingsschema (sets, reps, RIR, rust, supersets, wissels) | `src/data/program.ts` |
| Alle oefeningen en techniektips | `src/data/exercises.ts` |
| Startgewichten | `src/data/program.ts` (onderaan) of in de app bij Meer → Oefeningen |
| Regels voor het progressie-advies | `src/lib/progression.ts` |
| De 8-weekse cyclus (instap, volume, overload, deload) | `src/lib/cycle.ts` |
| Back-up export/import | `src/lib/backup.ts` |
| Schermen | `src/screens/` |

## Groep met vrienden

- Online database: Supabase-project (gratis). Instellingen in `src/cloud-config.ts` (publishable key: mag publiek).
- Tabellen en beveiligingsregels: `supabase/schema.sql` (uit te voeren in Supabase → SQL Editor).
- Anoniem inloggen moet aan staan (Authentication → Sign In / Providers).
- Gedeeld wordt alleen: soort training, sets, duur, week en records. Nooit gewicht, taille, foto's, notities of pijn.
- Punten: `src/lib/points.ts`.

## Later iets laten aanpassen

1. Open Claude Code in deze map (`Gym app` op je bureaublad).
2. Zeg in gewone taal wat je wil, bijvoorbeeld:
   - "Vervang in Pull de hammer curl door een cable hammer curl, 3 x 10–12."
   - "Maak de rusttijd van de leg press 4 minuten."
   - "Voeg een oefening toe aan Lower: walking lunges, 2 x 10 per been."
3. Vraag daarna: "Test het en zet het online." Claude bewaart de wijziging in git en zet ze op GitHub. Na 1 à 2 minuten staat de nieuwe versie online.
4. Op je iPhone: sluit de app helemaal af en open hem opnieuw (eventueel twee keer). Dan haalt hij de nieuwe versie op. Je gegevens blijven gewoon staan.

Tip: maak vóór een grote wijziging een back-up (Meer → Exporteer back-up).

## Voor ontwikkelaars

```
npm install
npm run dev      # lokaal testen
npm test         # rekenregels testen
npm run build    # productieversie in dist/
```

Online zetten gebeurt automatisch via GitHub Actions (`.github/workflows/deploy.yml`) bij elke push naar `main`.
