# Schlosssammlung

**Mit KI erstellt.** Idee, Anforderungen und Entscheidungen stammen von [Borsti0411](https://github.com/Borsti0411).
Den Code, die Texte und die Zeichnungen hat Claude, eine KI von Anthropic, nach diesen Vorgaben geschrieben. Es gibt
automatische Tests, der Code wurde aber nicht vollständig von einem Menschen geprüft.

Ausführliche Beschreibung auf Englisch: [README.md](README.md)

## Neu installieren

1. Ordner auf den Webserver kopieren (PHP ab 7.4 mit `pdo_sqlite`, unter Debian `apt install php-sqlite3`).
2. Dem Webserver Schreibrechte auf `data/` geben, z. B. `chown -R www-data data`.
3. Den Ordner im Browser öffnen. Die Sprache stellst du über den Knopf oben rechts um.

**Es gibt keine Anmeldung.** Wer die Seite öffnen kann, kann alles ändern und löschen. Nutze sie nur im eigenen Netz.

## Aktualisieren

1. Eine Sicherung machen.
2. Alles ersetzen **außer dem Ordner mit deinen Daten**. Das ist `data/`, oder `daten/`, wenn du mit Version 1
   angefangen hast.

Beim ersten Aufruf nach einem Umstieg von Version 1 werden die Daten umgewandelt. Die alte Datenbank
`schloesser.sqlite` bleibt unverändert daneben liegen. Enthalten beide Ordner Daten, gilt `daten/`.

## Sicherung zurückspielen

1. Die Seite einmal öffnen, damit es im Datenordner einen Ordner `d_…` gibt.
2. Den Inhalt von `d_…` löschen und die ZIP-Datei dort entpacken.
3. Die Dateien wieder dem Webserver geben, z. B. `chown -R www-data data`.

## Lizenz

© 2026 Borsti0411, GNU Affero General Public License ab Version 3, siehe [LICENSE](LICENSE). Ohne Gewährleistung.
