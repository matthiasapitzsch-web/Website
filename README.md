# Websites Physiotherapie Mack und Deine Gesundheitsoase

Statische Dateien der beiden Wix-Headless-Websites.

- `mack/`: Physiotherapie Mack, Göttingen-Grone
- `oase/`: Deine Gesundheitsoase, Witzenhausen

Veröffentlicht wird über Wix (Headless, statische Dateien). Gestaltung: `design.css` (Schichten, neueste unten), Verhalten: `design.js`, Chatbot: `chatbot.js` und `chatbot-config.js`, Zuzahlungsrechner: `zuzahlungsrechner.js`.

## Kostenlose Fassung auf GitHub Pages

`docs/` ist eine Kopie beider Seiten für GitHub Pages (kostenlos, ohne Werbung):

- https://matthiasapitzsch-web.github.io/Website/ (Auswahlseite)
- https://matthiasapitzsch-web.github.io/Website/mack/
- https://matthiasapitzsch-web.github.io/Website/oase/

`docs/` nicht von Hand bearbeiten. Nach Änderungen in `mack/` oder `oase/` neu erzeugen:
`python3 tools/build_pages.py`. Das Skript ersetzt die Wix-Adressen und passt in der
Datenschutzerklärung Hosting- und Cookie-Absatz an (Hoster GitHub statt Wix).

Einmalig einschalten: GitHub → Repository → Settings → Pages → Source „Deploy from a branch“,
Branch `main`, Ordner `/docs`.
