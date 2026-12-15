# Instruktioner för Claude i det här repot

Det här är ett skolprojekt av tre studenter som är nybörjare på programmering och kan lite Python. Svara och skriv på **svenska**, enkelt och utan facktermer. Förklara kort vad du har gjort och varför.

## Projektet

Prototyp av en AI-stödd krisberedskapsapp ("Skyddsrum") som hjälper människor att bedöma fara, söka skydd och hjälpa drabbade vid väpnad konflikt. Den ska vara klar **8 januari 2027**. All data är **simulerad**: inga riktiga appar, myndigheter eller tjänster kopplas in, och appen ska inte efterlikna myndigheters logotyper eller varumärken.

Lärarnas två krav:
1. Prototypen ska ha en **språkmodell-medierad funktion** (AI-assistent med verktygsanrop över simulerad data, sårfoto, nyhetssammanfattning, översättning av VMA).
2. Prototypen ska **byggas med hjälp av en språkmodell**.

## Mappar

- `design/canvas/*.dc.html` är skärmarna från gruppens designcanvas i Claude. Formatet är speciellt (mallar med `{{ }}`, `<sc-if>`, `<sc-for>`, `<dc-import>` och en klass `extends DCLogic`). Ändra dem bara om någon ber om det, och behåll formatet. Canvasen i Claude uppdateras inte automatiskt från repot: skriv i din pull request att ändringen behöver föras in i canvasen.
- `design/figma/*.html` är samma skärmar som vanliga HTML-filer (390 px breda). Öppna dem i en webbläsare för att se hur appen ser ut. De skapas med `node design/dc-till-html.mjs`, så ändra dem inte för hand.
- `app/` är den riktiga webbappen i Python som ska byggas. Håll den enkel: en liten Python-webbserver och en mobilanpassad sida. Skriv kod som nybörjare kan läsa, med korta kommentarer på svenska.

## Arbetssätt (viktigt)

- **Pusha aldrig direkt till `main`.** Gör varje ändring i en egen gren (till exempel `robin/kartfilter`) och öppna en **pull request** mot `main` med en kort beskrivning på svenska av vad som ändrats och hur man testar det. Någon annan i gruppen godkänner och slår ihop den.
- Hämta senaste `main` innan du börjar, så att du inte jobbar på gammal kod.
- Gör en sak per pull request.
- Lägg **aldrig** API-nycklar eller lösenord i repot. De ska ligga i en `.env`-fil, som git ignorerar.
