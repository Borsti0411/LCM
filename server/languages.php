<?php
declare(strict_types=1);

/**
 * Every file languages/<code>.json is one language. See languages/README.md.
 */

const DEFAULT_LANGUAGE = 'en';
const LANGUAGE_COOKIE = 'language';
const LEGACY_LANGUAGE_COOKIE = 'sprache'; // Version 1

/**
 * Reads all language files. Texts missing in a file are filled in from English.
 *
 * @return array{languages: array<string, array>, errors: array<array{file: string, reason: string}>}
 */
function load_languages(): array
{
    static $result = null;
    if ($result !== null) {
        return $result;
    }

    $textsByCode = [];
    $errors = [];
    foreach (glob(APP_DIR . '/languages/*.json') ?: [] as $path) {
        $code = basename($path, '.json');
        if (!preg_match('/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/D', $code)) {
            $errors[] = ['file' => "$code.json", 'reason' => 'file name, use e.g. fr.json or pt-BR.json'];
            continue;
        }
        $entries = read_language_file($path);
        if ($entries === null) {
            $errors[] = ['file' => "$code.json", 'reason' => json_last_error_msg()];
            continue;
        }
        $textsByCode[$code] = clean_texts($entries);
    }

    $english = $textsByCode[DEFAULT_LANGUAGE] ?? [];
    $languages = [];
    foreach ($textsByCode as $code => $texts) {
        $missing = missing_texts($english, $texts);
        $languages[$code] = [
            'code' => $code,
            'name' => $texts['_name'] ?? $code,
            'locale' => $texts['_locale'] ?? $code,
            'missing' => count($missing),
            'texts' => $missing + $texts,
        ];
    }

    return $result = ['languages' => $languages, 'errors' => $errors];
}

/** Returns null if the file is not valid JSON. */
function read_language_file(string $path): ?array
{
    $json = preg_replace('/^\xEF\xBB\xBF/', '', (string) file_get_contents($path)); // Remove a byte order mark
    $entries = json_decode($json, true);
    return is_array($entries) ? $entries : null;
}

/**
 * Texts are inserted into HTML by the page. Replacing these three characters
 * makes sure that a language file can never inject markup.
 */
function clean_texts(array $entries): array
{
    $texts = [];
    foreach ($entries as $key => $text) {
        if (is_string($text) && trim($text) !== '' && preg_match('/^\w{1,80}$/D', (string) $key)) {
            $texts[$key] = strtr($text, ['<' => '‹', '>' => '›', '"' => '”']);
        }
    }
    return $texts;
}

/** A language without a singular form only needs the _other variant, so a missing _one is fine then. */
function missing_texts(array $english, array $texts): array
{
    $missing = array_diff_key($english, $texts);
    foreach (array_keys($missing) as $key) {
        if (substr($key, -4) === '_one' && isset($texts[substr($key, 0, -4) . '_other'])) {
            unset($missing[$key]);
        }
    }
    return $missing;
}

/** The language chosen in this browser, otherwise English, otherwise whatever exists. */
function current_language(): array
{
    $languages = load_languages()['languages'];
    $chosen = $_COOKIE[LANGUAGE_COOKIE] ?? $_COOKIE[LEGACY_LANGUAGE_COOKIE] ?? '';

    return $languages[$chosen]
        ?? $languages[DEFAULT_LANGUAGE]
        ?? (reset($languages) ?: ['code' => 'en', 'name' => 'English', 'locale' => 'en', 'missing' => 0, 'texts' => []]);
}

/** Looks up a text and replaces placeholders such as {folder}. */
function text(string $key, array $values = []): string
{
    $text = current_language()['texts'][$key] ?? $key;
    foreach ($values as $name => $value) {
        $text = str_replace('{' . $name . '}', $value, $text);
    }
    return $text;
}
