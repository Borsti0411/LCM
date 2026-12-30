<?php
declare(strict_types=1);

/** Settings shared by all devices. The language is not one of them, it is a cookie per browser. */

/** @return array{currencySymbol: string, currencyPosition: string} position is '', 'before' or 'after' */
function load_settings(): array
{
    $stored = json_decode(get_meta('settings'), true) ?: [];
    return [
        'currencySymbol' => $stored['currencySymbol'] ?? '€',
        'currencyPosition' => $stored['currencyPosition'] ?? '',
    ];
}

function save_settings(array $input): void
{
    set_meta('settings', to_json(clean_settings($input)));
}

function clean_settings(array $input): array
{
    // The symbol is shown next to numbers and inside HTML, so digits and markup characters are removed
    $symbol = trim(preg_replace('/[<>"&\x00-\x1F\d]/', '', (string) ($input['currencySymbol'] ?? '')));
    if (!preg_match('/^.{0,8}$/Du', $symbol)) {
        $symbol = '€';
    }
    $position = $input['currencyPosition'] ?? '';
    if (!in_array($position, ['before', 'after'], true)) {
        $position = '';
    }
    return ['currencySymbol' => $symbol, 'currencyPosition' => $position];
}
