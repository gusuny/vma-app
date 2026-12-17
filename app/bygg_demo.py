"""Bygger demosidan docs/index.html av skärmarna i design/canvas.

Kör så här från repots mapp:   python app/bygg_demo.py

GitHub Pages visar sedan docs/index.html på en vanlig webbadress
som alla kan öppna i mobilen, utan Claude.
"""
import json
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SKARMAR = REPO / "design" / "canvas"
MOTOR = REPO / "app" / "demo" / "motor.js"
UT = REPO / "docs" / "index.html"

# Läs alla skärmar. Tomma testskärmar ("Artboard-...") hoppar vi över.
skarmar = {}
for fil in sorted(SKARMAR.glob("*.dc.html")):
    namn = fil.name.removesuffix(".dc.html")
    if namn.startswith("Artboard"):
        continue
    skarmar[namn] = fil.read_text(encoding="utf-8")

# "</" får inte stå rakt i en <script>, så vi skriver "<\/" i stället.
data = json.dumps(skarmar, ensure_ascii=False).replace("</", "<\\/")
motor = MOTOR.read_text(encoding="utf-8")

sida = f"""<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#0b1f3a">
<title>REDO – demo (simulerad)</title>
<style>
html, body {{ margin: 0; height: 100%; background: #0b1f3a; overflow: hidden; overscroll-behavior: none; touch-action: manipulation; -webkit-text-size-adjust: 100%; }}
#stage {{ position: fixed; left: 0; top: 0; width: 390px; height: 844px; transform-origin: 0 0; overflow: hidden; background: #ffffff; }}
@media (min-width: 701px) {{ #stage {{ border-radius: 40px; box-shadow: 0 20px 60px rgba(0,0,0,.5); }} }}
</style>
</head>
<body>
<div id="stage"></div>
<script>window.DEMO_SRC = {data};</script>
<script>
{motor}
</script>
</body>
</html>
"""
UT.parent.mkdir(exist_ok=True)
UT.write_text(sida, encoding="utf-8")
print(f"Klar: {UT.relative_to(REPO)} med {len(skarmar)} skärmar")
