# Skyddsrum – prototyp av en AI-stödd krisberedskapsapp

Skolprojekt. Prototypen ska vara klar **8 januari 2027**.

Appen samlar det man behöver före, under och efter en kris i en enda app. Navet är en AI-assistent som använder appens verktyg: varningar (VMA), karta med skyddsrum, vatten och sjukvård, OK-meddelanden till familjen, hemberedskap, nyheter med faktakoll, sårfoto och kommunikation utan nät.

**All data är simulerad.** Inga riktiga appar eller myndigheter är inkopplade.

## Mappar

| Mapp | Innehåll |
| --- | --- |
| `design/canvas/` | Skärmarna från designcanvasen i Claude (en fil per skärm) |
| `design/figma/` | Samma skärmar som vanliga HTML-filer, för import i Figma med tillägget html.to.design (bredd 390 px) |
| `design/dc-till-html.mjs` | Skriptet som gör om canvas-filerna till Figma-filerna |
| `app/` | Den riktiga webbappen (kommer) |

## Så jobbar vi tillsammans

1. Tryck **Pull** (hämta) innan du börjar.
2. Gör en sak i taget och spara med ett kort meddelande, till exempel "Lade till vattenfilter på kartan".
3. Tryck **Push** (skicka) när du är klar.
4. Ändra helst inte i samma fil som någon annan samtidigt. Fördela ansvaret:

| Del | Ansvarig |
| --- | --- |
| AI-assistenten och sårfoto | _namn_ |
| Karta och krisflödet | _namn_ |
| Förbered, nyheter och efter | _namn_ |

## Krav från lärarna

1. Prototypen ska ha en språkmodell-medierad funktion (AI-assistenten med verktygsanrop, sårfoto, nyhetssammanfattning, översättning av VMA).
2. Prototypen ska byggas med hjälp av en språkmodell (Claude och Claude Code).

## Säkerhet

Lägg **aldrig** API-nycklar eller lösenord i repot. De ska ligga i en `.env`-fil, som git ignorerar.
