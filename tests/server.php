<?php
declare(strict_types=1);

/**
 * Tests the parts of the server that calculate something:
 *
 *     php tests/server.php
 */

if (PHP_SAPI !== 'cli') {
    exit; // Not meant to be opened in a browser
}

require __DIR__ . '/../server/bootstrap.php';

$failureCount = 0;

function check(string $description, $expected, $actual): void
{
    global $failureCount;
    if ($expected === $actual) {
        echo "ok      $description\n";
        return;
    }
    $failureCount++;
    echo "FAILED  $description\n  expected: " . to_json($expected) . "\n  actual:   " . to_json($actual) . "\n";
}

// ---------- Conversion of version 1 ----------

check('names and values are translated', [
    'inventoryNumber' => '#001', 'belt' => 'black_3', 'mechanism' => 'pin_tumbler', 'housing' => 'euro_double_cut',
    'condition' => 'new_inspected', 'ownership' => 'sold', 'mastering' => 'yes', 'purchasePrice' => null,
], convert_legacy_item([
    'inv' => '#001', 'guertel' => 'Schwarz3', 'mech' => 'Pin-Tumbler', 'geh' => 'Euro-Double-Cut',
    'zustand' => 'New & Inspected', 'bestand' => 'Verkauft', 'mastering' => 'Ja', 'kauf' => '',
]));

check('tools are recognized', ['kind' => 'tool', 'type' => 'tension_tool', 'condition' => 'tool_used'],
    convert_legacy_item(['art' => 'werkzeug', 'kat' => 'Spanner', 'zustand' => 'Gebraucht']));

check('the crop and a declined LPU proposal are kept', [
    'crop' => ['image' => 'a.jpg', 'rotation' => 1, 'x' => 0.4, 'y' => 0.6, 'scale' => 2],
    'lpuAccepted' => '0123abcd|green|0',
], convert_legacy_item([
    'schnitt' => ['b' => 'a.jpg', 'r' => 1, 'x' => 0.4, 'y' => 0.6, 's' => 2],
    'lpuOk' => '0123abcd|Grün|0',
]));

check('old spellings of number and mastering are unified', ['inventoryNumber' => '#012', 'mastering' => '4:1'],
    convert_legacy_item(['inv' => '012', 'mastering' => '4 / 1']));

check('a backup contains locks and tools', ['locks' => [['belt' => 'none']], 'tools' => []],
    convert_legacy_backup(['schloesser' => [['guertel' => 'Ohne']]]));

// ---------- Comparing LPU lists ----------

$row = fn(string $model, string $belt, string $id): array => ['ABUS', $model, '', $belt, 0, '', $id];
$changes = compare_lpu_lists(
    group_by_lpu_id([$row('A', 'white', '12345678'), $row('B', 'green', 'aaaaaaaa'), $row('C', 'blue', 'bbbbbbbb')]),
    group_by_lpu_id([$row('A', 'yellow', '12345678'), $row('B', 'green', 'aaaaaaaa'), $row('D', 'red', 'cccccccc')])
);
check('new locks', [['cccccccc', 'ABUS D', '', 'red']], $changes['added']);
check('changed belts, also for ids that look like numbers', [['12345678', 'ABUS A', 'white', 'yellow']], $changes['changed']);
check('removed locks', [['bbbbbbbb', 'ABUS C', 'blue']], $changes['removed']);

exit($failureCount ? 1 : 0);
