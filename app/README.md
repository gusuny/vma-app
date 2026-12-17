# app/

Här kommer den riktiga webbappen: ett gränssnitt för mobilen och en liten Python-server som pratar med språkmodellen.

## Demosidan (steg 1)

`docs/index.html` är en fristående demo av alla skärmar i `design/canvas/`. Den fungerar i vilken mobil som helst, utan Claude. All data och AI:n är simulerade i det här steget.

Så bygger du om demon efter att skärmarna har ändrats:

```
python app/bygg_demo.py
```

- `app/bygg_demo.py` läser alla `design/canvas/*.dc.html` och skriver `docs/index.html`.
- `app/demo/motor.js` är den lilla motorn som gör skärmarna klickbara i webbläsaren. Den behöver ni normalt inte ändra.

GitHub Pages visar `docs/index.html` på https://gusuny.github.io/vma-app/ när Pages är påslaget (Settings → Pages → Deploy from a branch → `main` och `/docs`).

Det man gör i demon (OK, nattläge, bortkryssade larm) sparas i telefonens webbläsare. Vill man börja om rensar man webbplatsdata för sidan.
