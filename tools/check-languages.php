<?php
declare(strict_types=1);

/**
 * Checks the language files. Run it on the command line:
 *
 *     php tools/check-languages.php
 *
 * It reports
 *   - texts that a language does not have yet,
 *   - texts that English does not know (usually a typing error in the key),
 *   - placeholders such as {n} that differ from the English text.
 */

if (PHP_SAPI !== 'cli') {
    exit; // Not meant to be opened in a browser
}

require __DIR__ . '/../server/bootstrap.php';

/** Placeholders that may be exchanged for each other */
const LOWERCASE_VARIANTS = ['belt_lower' => 'belt', 'old_lower' => 'old', 'new_lower' => 'new'];

/** @return string[] sorted names of the placeholders in a text */
function placeholders(string $text): array
{
    preg_match_all('/\{(\w+)\}/', $text, $matches);
    $names = array_map(fn($name) => LOWERCASE_VARIANTS[$name] ?? $name, $matches[1]);
    $names = array_unique($names);
    sort($names);
    return $names;
}

$english = clean_texts(read_language_file(APP_DIR . '/languages/en.json') ?? []);
$problemCount = 0;

foreach (load_languages()['errors'] as ['file' => $file, 'reason' => $reason]) {
    echo "$file cannot be read: $reason\n";
    $problemCount++;
}

foreach (array_keys(load_languages()['languages']) as $code) {
    $texts = clean_texts(read_language_file(APP_DIR . "/languages/$code.json"));
    $problems = [];

    foreach (array_keys(missing_texts($english, $texts)) as $key) {
        $problems[] = "missing: $key";
    }
    foreach ($texts as $key => $text) {
        // Other languages may have plural forms that English does not need
        $englishKey = isset($english[$key]) ? $key : preg_replace('/_(zero|two|few|many)$/', '_other', $key);
        if (!isset($english[$englishKey])) {
            $problems[] = "unknown: $key";
        } elseif (placeholders($text) !== placeholders($english[$englishKey]) && !preg_match('/_(zero|one|two)$/', $key)) {
            $problems[] = "different placeholders: $key";
        }
    }

    echo "$code.json: " . ($problems ? count($problems) . " problem(s)\n  " . implode("\n  ", $problems) : 'ok') . "\n";
    $problemCount += count($problems);
}

exit($problemCount ? 1 : 0);
