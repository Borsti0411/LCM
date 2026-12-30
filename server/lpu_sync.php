<?php
declare(strict_types=1);

/**
 * Fetches the Lock Pickers United list and records what is new.
 * The user's own collection is never touched here.
 *
 * lpu-list.json:      {"date": "2026-12-30", "locks": [[brand, model, version, belt, danPoints, mechanism, id], ...]}
 * lpu-changelog.json: newest entry first,
 *                     {"date", "total", "added": [[id, name, version, belt]],
 *                      "changed": [[id, name, oldBelt, newBelt]], "removed": [[id, name, belt]]}
 *                     The very first entry has "initial": true and empty lists.
 */

const LPU_SOURCE = 'https://raw.githubusercontent.com/Lockpickers-United/lpu-belt-explorer/main/apps/web/src/data/data.json';

/** LPU belt name => [stored value, dan points] */
const LPU_BELTS = [
    'Unranked' => ['none', 0],
    'White' => ['white', 0],
    'Yellow' => ['yellow', 0],
    'Orange' => ['orange', 0],
    'Green' => ['green', 0],
    'Blue' => ['blue', 1],
    'Purple' => ['purple', 3],
    'Brown' => ['brown', 6],
    'Red' => ['red', 10],
    'Black 1' => ['black_1', 18],
    'Black 2' => ['black_2', 24],
    'Black 3' => ['black_3', 30],
    'Black 4' => ['black_4', 36],
    'Black 5' => ['black_5', 50],
];

/** Mechanisms that exist in both the LPU list and this app. All others stay empty. */
const LPU_MECHANISMS = [
    'Pin-tumbler' => 'pin_tumbler',
    'Dimple' => 'dimple',
    'Disc detainer' => 'disc_detainer',
    'Slider' => 'slider',
    'Wafer' => 'wafer',
];

// Column numbers in lpu-list.json
const LPU_BRAND = 0;
const LPU_MODEL = 1;
const LPU_VERSION = 2;
const LPU_BELT = 3;
const LPU_MECHANISM = 5;
const LPU_ID = 6;

// Limits that tell a real update from a broken or truncated source
const LPU_MIN_ROWS = 1200;
const LPU_MAX_REMOVED = 100;

function download_lpu_list(): string
{
    $url = getenv('LPU_URL') ?: LPU_SOURCE; // LPU_URL is only used for testing
    $body = false;

    if (function_exists('curl_init')) {
        $curl = curl_init($url);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_FAILONERROR => true,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => 25,
            CURLOPT_USERAGENT => 'LockCollection',
        ]);
        $body = curl_exec($curl);
        if ($body === false) {
            error_log('Lock collection, LPU list: ' . curl_error($curl));
        }
    } elseif (ini_get('allow_url_fopen')) {
        $context = stream_context_create(['http' => ['timeout' => 25, 'user_agent' => 'LockCollection']]);
        $body = @file_get_contents($url, false, $context);
    }

    if ($body === false) {
        // The page reacts to status 502 by downloading the list in the browser
        throw new AppError('server_lpu_unreachable', 502);
    }
    return $body;
}

/** @return array{added: int, changed: int, removed: int} */
function sync_lpu_list(string $sourceJson): array
{
    $rows = parse_lpu_source($sourceJson);
    $folder = data_folder();

    $lock = fopen("$folder/sync.lock", 'c');
    flock($lock, LOCK_EX);
    try {
        $previous = json_decode(file_get_contents("$folder/" . LPU_LIST_FILE), true);
        $changelog = json_decode(file_get_contents("$folder/" . LPU_CHANGELOG_FILE), true);
        if (!is_array($previous) || !is_array($changelog)) {
            throw new AppError('server_log_damaged', 500);
        }

        $entry = compare_lpu_lists(group_by_lpu_id($previous['locks']), group_by_lpu_id($rows));
        if (count($entry['removed']) > LPU_MAX_REMOVED) {
            throw new AppError('server_lpu_missing', 422);
        }
        array_unshift($changelog, $entry);

        // Changelog first: if the second step fails, the next sync repeats entries instead of losing them
        write_file("$folder/" . LPU_CHANGELOG_FILE, to_json_lines($changelog));
        write_file("$folder/" . LPU_LIST_FILE, lpu_list_json($entry['date'], $rows));
        set_meta('lastSync', (string) time());
    } finally {
        flock($lock, LOCK_UN);
    }

    return [
        'added' => count($entry['added']),
        'changed' => count($entry['changed']),
        'removed' => count($entry['removed']),
    ];
}

function lpu_list_json(string $date, array $rows): string
{
    return '{"date":' . to_json($date) . ',"locks":' . to_json_lines($rows) . '}';
}

/** Turns the LPU source into one row per brand and model. An LPU entry can cover several models. */
function parse_lpu_source(string $json): array
{
    $entries = json_decode($json, true);
    if (!is_array($entries)) {
        throw new AppError('server_lpu_format', 422);
    }

    $rows = [];
    foreach ($entries as $entry) {
        if (!is_valid_lpu_entry($entry)) {
            throw new AppError('server_lpu_format', 422);
        }
        [$belt, $danPoints] = LPU_BELTS[$entry['belt']];
        $mechanisms = $entry['lockingMechanisms'] ?? [];
        $mechanism = count($mechanisms) === 1 ? (LPU_MECHANISMS[$mechanisms[0]] ?? '') : '';

        foreach ($entry['makeModels'] as $makeModel) {
            $brand = trim((string) ($makeModel['make'] ?? '')); // Some models are plain numbers
            $model = trim((string) ($makeModel['model'] ?? ''));
            if ($brand === '') { // Some entries only carry a brand, listed as the model
                [$brand, $model] = [$model, ''];
            }
            $rows[] = [$brand, $model, trim((string) ($entry['version'] ?? '')), $belt, $danPoints, $mechanism, $entry['id']];
        }
    }

    if (count($rows) < LPU_MIN_ROWS) {
        throw new AppError('server_lpu_short', 422);
    }
    usort($rows, fn($a, $b) => lpu_sort_key($a) <=> lpu_sort_key($b));
    return $rows;
}

function is_valid_lpu_entry($entry): bool
{
    return is_array($entry)
        && isset(LPU_BELTS[$entry['belt'] ?? ''])
        && preg_match('/^[0-9a-f]{8}$/D', $entry['id'] ?? '')
        && is_array($entry['makeModels'] ?? null);
}

function lpu_sort_key(array $row): array
{
    return [strtolower($row[LPU_BRAND]), strtolower($row[LPU_MODEL]), strtolower($row[LPU_VERSION])];
}

/** @return array<string, array{name: string, version: string, belt: string}> */
function group_by_lpu_id(array $rows): array
{
    $locks = [];
    foreach ($rows as $row) {
        $name = trim($row[LPU_BRAND] . ' ' . $row[LPU_MODEL]);
        $id = $row[LPU_ID];
        if (isset($locks[$id])) {
            $locks[$id]['name'] .= " / $name";
        } else {
            $locks[$id] = ['name' => $name, 'version' => $row[LPU_VERSION], 'belt' => $row[LPU_BELT]];
        }
    }
    return $locks;
}

function compare_lpu_lists(array $before, array $after): array
{
    $added = $changed = $removed = [];
    foreach ($after as $id => $lock) {
        $id = (string) $id; // PHP turns array keys such as "12345678" into integers
        if (!isset($before[$id])) {
            $added[] = [$id, $lock['name'], $lock['version'], $lock['belt']];
        } elseif ($before[$id]['belt'] !== $lock['belt']) {
            $changed[] = [$id, $lock['name'], $before[$id]['belt'], $lock['belt']];
        }
    }
    foreach ($before as $id => $lock) {
        if (!isset($after[$id])) {
            $removed[] = [(string) $id, $lock['name'], $lock['belt']];
        }
    }

    $byName = fn($a, $b) => strcasecmp($a[1], $b[1]);
    usort($added, $byName);
    usort($changed, $byName);
    usort($removed, $byName);

    return [
        'date' => date('Y-m-d'),
        'total' => count($after),
        'added' => $added,
        'changed' => $changed,
        'removed' => $removed,
    ];
}
