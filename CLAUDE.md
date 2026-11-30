# Projektregeln für Claude

## Sicherheitsprüfung mit NVIDIA SkillSpector (Pflicht)

Alles Neue, das von außen kommt, wird **vor** Installation oder Nutzung mit dem
Skill `skill-inspector` (`.claude/skills/skill-inspector/SKILL.md`) und dem
`skillspector`-CLI geprüft. Das gilt für:

- neue Skills, Plugins, Slash-Commands, Hooks und Agent-Definitionen
- neue MCP-Server / Connectoren und deren Konfiguration
- heruntergeladene Repos, Skripte oder Archive, die ausgeführt oder eingebunden werden sollen
- neue Abhängigkeiten (npm, pip usw.), die dem Projekt hinzugefügt werden

Ablauf:

1. Ist `skillspector` nicht verfügbar, zuerst installieren (gepinnt):
   `uv tool install --python 3.13 'git+https://github.com/NVIDIA/SkillSpector.git@aadffa3c4284877924df1b63e559ec3e8318281c'`
   und `export PATH="$HOME/.local/bin:$PATH"`.
2. Scan: `skillspector scan "<ziel>" --no-llm --format json --output <scratchpad>/report.json`
3. Quellcode selbst lesen und den Bericht nach dem Schema des Skills erstellen
   (Verdict `APPROVE` / `CAUTION` / `REJECT`, Bericht auf Deutsch).
4. Bei `REJECT` nichts installieren; bei `CAUTION` erst nach Rückfrage beim Nutzer.
