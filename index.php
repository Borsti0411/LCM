<?php
declare(strict_types=1);

/** Delivers the page: views/app.php with the texts of the chosen language. */

require __DIR__ . '/server/bootstrap.php';

send_common_headers();
header('Content-Type: text/html; charset=utf-8');
$nonce = base64_encode(random_bytes(16));
header(
    "Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-$nonce'; style-src 'self' 'unsafe-inline'; "
    . "img-src 'self' blob: data:; connect-src 'self' https://raw.githubusercontent.com; form-action 'self'; frame-ancestors 'self'"
);

/** Escapes a value for HTML. */
function h(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
}

/** Looks up a text and escapes it for HTML. */
function ht(string $key): string
{
    return h(text($key));
}

/** Appends the time of the last change, so that browsers load a new version after an update. */
function versioned(string $file): string
{
    return $file . '?v=' . filemtime(__DIR__ . "/$file");
}

/** Makes imports between JavaScript modules use versioned addresses, too. */
function module_versions(): array
{
    $imports = [];
    foreach (array_merge(glob(__DIR__ . '/js/*.js'), glob(__DIR__ . '/js/*/*.js')) as $path) {
        $file = 'js/' . str_replace('\\', '/', substr($path, strlen(__DIR__ . '/js/')));
        $imports["./$file"] = './' . versioned($file);
    }
    return ['imports' => $imports];
}

/** JSON that is safe inside a <script> element. */
function script_json($value): string
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_THROW_ON_ERROR);
}

try {
    $language = current_language();
    $config = ['language' => $language, 'settings' => load_settings(), 'lpuSource' => LPU_SOURCE];
    require __DIR__ . '/views/app.php';
} catch (Throwable $error) {
    error_log('Lock collection: ' . $error);
    http_response_code(500);
    $message = $error instanceof AppError ? $error->getMessage() : text('server_no_database');
    require __DIR__ . '/views/error.php';
}
