#!/usr/bin/env python3
"""Erzeugt aus mack/ und oase/ die GitHub-Pages-Fassung in docs/.

Die Wix-Fassung in mack/ und oase/ bleibt unverändert. Ersetzt werden:
- die Wix-Headless-Adressen durch die kostenlose GitHub-Pages-Adresse,
- die Hosting- und Cookie-Absätze der Datenschutzerklärung (Hoster ist GitHub statt Wix).
Aufruf: python3 tools/build_pages.py
"""
import pathlib, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "docs"
BASE = "https://matthiasapitzsch-web.github.io/Website/"
SITES = {
    "mack": "https://headless-ddoctcdsutp-physiotherapiemack-1412.wix-site-host.com/",
    "oase": "https://headless-fpmbysfwgdv-deinegesundheitsoa-1412.wix-site-host.com/",
}
TEXT = {".html", ".xml", ".txt", ".js", ".css", ".svg"}

HOSTING_OLD = (
    "<p>Diese Website wird bei Wix gehostet (Wix.com Ltd. und verbundene Unternehmen). Beim Aufruf der Seiten verarbeitet der Hosting-Anbieter",
    "<p>Wix kann Daten auch in Ländern außerhalb der EU verarbeiten. Nähere Informationen finden Sie in der Datenschutzerklärung von Wix: <a href=\"https://www.wix.com/about/privacy\" rel=\"noopener\">wix.com/about/privacy</a>.</p>",
)
HOSTING_NEW = (
    "<p>Diese Website wird über GitHub Pages bereitgestellt (GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Niederlande; Muttergesellschaft GitHub, Inc., USA). Beim Aufruf der Seiten verarbeitet der Hosting-Anbieter",
    "<p>GitHub kann Daten auch in den USA verarbeiten. GitHub, Inc. ist nach dem EU-US Data Privacy Framework zertifiziert. Nähere Informationen finden Sie in der <a href=\"https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement\" rel=\"noopener\">Datenschutzerklärung von GitHub</a>.</p>",
)
COOKIE_OLD_START = "<p>Diese Website wird mit der Technik von Wix betrieben. Beim Aufruf setzt Wix"
COOKIE_NEW = ("<p>Diese Website setzt keine Cookies. GitHub Pages liefert die Seiten ohne Cookies aus. "
              "Wir selbst setzen keine Analyse-, Tracking- oder Werbedienste ein. Darauf weisen wir in der Fußzeile jeder Seite hin.</p>")

FOOTER_OLD = "Diese Website setzt nur technisch notwendige Cookies, keine Statistik und keine Werbung."
FOOTER_NEW = "Diese Website setzt keine Cookies, keine Statistik und keine Werbung."


def privacy(text: str, name: str) -> str:
    for old, new in zip(HOSTING_OLD, HOSTING_NEW):
        if old not in text:
            sys.exit(f"{name}/datenschutz.html: Absatz nicht gefunden: {old[:60]}…")
        text = text.replace(old, new)
    i = text.find(COOKIE_OLD_START)
    if i < 0:
        sys.exit(f"{name}/datenschutz.html: Cookie-Absatz nicht gefunden")
    j = text.index("</p>", i) + 4
    return text[:i] + COOKIE_NEW + text[j:]


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for name, old in SITES.items():
        new = f"{BASE}{name}/"
        src, dst = ROOT / name, OUT / name
        shutil.copytree(src, dst)
        for f in dst.rglob("*"):
            if f.is_file() and f.suffix in TEXT:
                t = f.read_text(encoding="utf-8")
                t2 = t.replace(old, new).replace(FOOTER_OLD, FOOTER_NEW)
                if f.name == "datenschutz.html":
                    t2 = privacy(t2, name)
                if t2 != t:
                    f.write_text(t2, encoding="utf-8")
        (dst / "robots.txt").unlink(missing_ok=True)  # robots.txt wirkt nur im Domain-Stamm
    shutil.copy(ROOT / "tools" / "pages-index.html", OUT / "index.html")
    (OUT / ".nojekyll").write_text("")
    print(f"docs/ erzeugt: {BASE}mack/ und {BASE}oase/")


if __name__ == "__main__":
    main()
