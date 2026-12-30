<?php
declare(strict_types=1);

/**
 * Loads everything the two entry points (index.php and api.php) need.
 * None of the files in this folder produce output on their own.
 */

error_reporting(E_ALL);
ini_set('display_errors', '0'); // Errors go to the web server log, never to the page

define('APP_DIR', dirname(__DIR__));

// Used for the dates in the changelog. A time zone set in php.ini has priority.
const DEFAULT_TIME_ZONE = 'Europe/Berlin';
if (!ini_get('date.timezone')) {
    date_default_timezone_set(DEFAULT_TIME_ZONE);
}

require __DIR__ . '/languages.php';
require __DIR__ . '/AppError.php';
require __DIR__ . '/storage.php';
require __DIR__ . '/migration.php';
require __DIR__ . '/settings.php';
require __DIR__ . '/items.php';
require __DIR__ . '/images.php';
require __DIR__ . '/lpu_sync.php';
require __DIR__ . '/backup.php';

/** The number in the file VERSION, for example "2.0.4". Counted up by tools/set-version.sh. */
function app_version(): string
{
    return trim((string) @file_get_contents(APP_DIR . '/VERSION'));
}

function send_common_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: no-referrer');
    header('Cache-Control: no-store');
}
