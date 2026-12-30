# Adding a language

1. Copy `en.json` and name the copy after the language code, e.g. `fr.json`, `nl.json` or `pt-BR.json`.
2. Set `_name` to the language's own name (`Français`) and `_locale` to its locale (`fr-FR`). The locale controls dates, number format, plural rules and the usual position of the currency symbol.
3. Translate the texts on the right. Leave the keys on the left unchanged.
4. Put the file into the `languages` folder on the server and reload the page. The language appears under Settings. No other file has to be changed.

## Rules

- Keep placeholders such as `{n}`, `{name}` or `{currency}` exactly as they are. You can move them within the sentence. `{belt}` is the belt name as written, `{belt_lower}` the same in lower case. Use whichever fits. `{old_lower}` and `{new_lower}` work the same way.
- Plurals: `n_locks_one` and `n_locks_other` are the forms for one and many. Languages with more forms can add `n_locks_two`, `n_locks_few` and `n_locks_many`. The categories are those of Unicode CLDR. Languages without plurals only need `_other`.
- Texts are plain text, HTML does not work.
- `value_…` are the entries of the selection lists (belts, mechanisms, housings, tools).
- Missing texts appear in English. The settings window shows how many are missing and reports files that cannot be read.
- `php tools/check-languages.php` lists missing texts, unknown keys and changed placeholders.
- Save the file as UTF-8. No comma after the last line.

Right-to-left languages can be translated, but the layout is not mirrored.

---

# Sprache hinzufügen

1. `en.json` oder `de.json` kopieren und nach dem Sprachkürzel benennen, z. B. `fr.json`.
2. `_name` (Name der Sprache) und `_locale` (z. B. `fr-FR`) anpassen.
3. Die Texte rechts übersetzen, die Schlüssel links und Platzhalter wie `{n}` unverändert lassen.
4. Datei in den Ordner `languages` legen und die Seite neu laden. Die Sprache steht dann in den Einstellungen.
