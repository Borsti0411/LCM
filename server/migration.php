<?php
declare(strict_types=1);

/**
 * Converts the data of version 1, which used German names, to the current format.
 * The old database file is left untouched, so it doubles as a backup.
 *
 * The same conversion is used when a JSON backup of version 1 is imported.
 * server/legacy-names.json lists the old and new names.
 */

const LEGACY_DATABASE = 'schloesser.sqlite';

function migrate_from_version_1(string $folder): void
{
    if (is_file("$folder/collection.sqlite") || !is_file("$folder/" . LEGACY_DATABASE)) {
        return;
    }

    // Build the new database under a temporary name. It only counts once it is complete.
    $temporary = "$folder/collection.tmp.sqlite";
    @unlink($temporary);
    $old = new PDO("sqlite:$folder/" . LEGACY_DATABASE, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $new = open_database($temporary);
    $new->exec('BEGIN');
    $insertItem = $new->prepare('INSERT INTO items VALUES(?, ?)');
    foreach ($old->query('SELECT id, daten FROM schloss', PDO::FETCH_NUM) as [$id, $data]) {
        $insertItem->execute([$id, to_json(convert_legacy_item(json_decode($data, true)))]);
    }
    $insertMeta = $new->prepare('INSERT INTO meta VALUES(?, ?)');
    foreach ($old->query('SELECT k, v FROM meta', PDO::FETCH_NUM) as [$key, $value]) {
        $converted = convert_legacy_meta($key, $value);
        if ($converted) {
            $insertMeta->execute($converted);
        }
    }
    $new->exec('COMMIT');
    $old = $new = $insertItem = $insertMeta = null; // Closes both files

    migrate_legacy_lpu_files($folder);
    if (is_dir("$folder/bilder") && !is_dir("$folder/images")) {
        rename("$folder/bilder", "$folder/images");
    }
    rename($temporary, "$folder/collection.sqlite");
}

function legacy_names(): array
{
    static $names = null;
    return $names ??= json_decode(file_get_contents(__DIR__ . '/legacy-names.json'), true);
}

function convert_legacy_item(array $item): array
{
    $names = legacy_names();
    $result = [];
    foreach ($item as $oldName => $value) {
        $name = $names['fields'][$oldName] ?? $oldName;
        if (in_array($name, $names['listFields'], true)) {
            $value = convert_legacy_value((string) $value);
        } elseif ($name === 'lpuAccepted' && is_string($value)) {
            // "<lpu id>|<belt>|<dan points>"
            $parts = explode('|', $value);
            if (count($parts) === 3) {
                $parts[1] = convert_legacy_value($parts[1]);
            }
            $value = implode('|', $parts);
        } elseif ($name === 'crop' && is_array($value)) {
            $value = [
                'image' => $value['b'] ?? '',
                'rotation' => $value['r'] ?? 0,
                'x' => $value['x'] ?? 0.5,
                'y' => $value['y'] ?? 0.5,
                'scale' => $value['s'] ?? 0,
            ];
        } elseif ($value === '' && in_array($name, $names['numberFields'], true)) {
            $value = null; // Version 1 could leave an empty text behind after an undo
        }
        $result[$name] = $value;
    }
    if (isset($result['mastering'])) {
        $result['mastering'] = convert_legacy_mastering($result['mastering']);
    }
    if (isset($result['inventoryNumber'])) { // The # was not stored from the beginning
        $number = ltrim((string) $result['inventoryNumber'], "# \t");
        $result['inventoryNumber'] = $number === '' ? '' : "#$number";
    }
    return $result;
}

/** true or "Ja" => "yes", "Nein" => "", "4 / 1" and "04:01:00" (Excel) => "4:1" */
function convert_legacy_mastering($value): string
{
    if ($value === true || $value === 'Ja') {
        return 'yes';
    }
    if (in_array($value, [false, 'Nein', '-', '0'], true)) {
        return '';
    }
    if (preg_match('~^(\d{1,2})\s*[:/]\s*(\d{1,2})(:00)?$~D', trim((string) $value), $match)) {
        return (int) $match[1] . ':' . (int) $match[2];
    }
    return trim((string) $value);
}

/** Converts a JSON backup saved with version 1. */
function convert_legacy_backup(array $backup): array
{
    return [
        'locks' => array_map('convert_legacy_item', $backup['schloesser'] ?? []),
        'tools' => array_map('convert_legacy_item', $backup['werkzeuge'] ?? []),
    ];
}

/** "Schwarz1" => "black_1", "Pin-Tumbler" => "pin_tumbler" */
function convert_legacy_value(string $value): string
{
    if ($value === '') {
        return '';
    }
    return legacy_names()['values'][$value] ?? trim(preg_replace('/[^a-z0-9]+/', '_', strtolower($value)), '_');
}

/** @return array{string, string}|null */
function convert_legacy_meta(string $key, string $value): ?array
{
    switch ($key) {
        case 'rev':
            return ['revision', $value];
        case 'sync':
            return ['lastSync', $value];
        case 'einstellung':
            $settings = json_decode($value, true) ?: [];
            $positions = ['vor' => 'before', 'nach' => 'after'];
            return ['settings', to_json(clean_settings([
                'currencySymbol' => $settings['symbol'] ?? '€',
                'currencyPosition' => $positions[$settings['stellung'] ?? ''] ?? '',
            ]))];
        default:
            return null;
    }
}

function migrate_legacy_lpu_files(string $folder): void
{
    if (is_file("$folder/lpu.json")) {
        $list = json_decode(file_get_contents("$folder/lpu.json"), true);
        $rows = array_map(function (array $row): array {
            $row[LPU_BELT] = convert_legacy_value($row[LPU_BELT]);
            $row[LPU_MECHANISM] = convert_legacy_value($row[LPU_MECHANISM]);
            return $row;
        }, $list['liste']);
        write_file("$folder/" . LPU_LIST_FILE, lpu_list_json($list['stand'], $rows));
    }

    if (is_file("$folder/changelog.json")) {
        $entries = json_decode(file_get_contents("$folder/changelog.json"), true);
        $belt = function (array $row, int ...$columns): array {
            foreach ($columns as $column) {
                $row[$column] = convert_legacy_value($row[$column]);
            }
            return $row;
        };
        write_file("$folder/" . LPU_CHANGELOG_FILE, to_json_lines(array_map(fn(array $entry): array => array_filter([
            'date' => $entry['datum'],
            'total' => $entry['gesamt'],
            'initial' => $entry['start'] ?? null,
            'added' => array_map(fn($row) => $belt($row, 3), $entry['neu']),
            'changed' => array_map(fn($row) => $belt($row, 2, 3), $entry['gurt']),
            'removed' => array_map(fn($row) => $belt($row, 2), $entry['weg']),
        ], fn($value) => $value !== null), $entries)));
    }
}
