<?php
declare(strict_types=1);

/**
 * JSON interface used by js/core/api.js: api.php?action=<name>&id=<id>
 * GET reads, POST changes something.
 */

require __DIR__ . '/server/bootstrap.php';

const MAX_REQUEST_BYTES = 32 * 1024 * 1024;

send_common_headers();
try {
    $action = (string) ($_GET['action'] ?? '');
    $id = (string) ($_GET['id'] ?? '');
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        handle_get($action, $id);
    } elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
        handle_post($action, $id);
    }
    throw new AppError('server_not_found', 404);
} catch (AppError $error) {
    send_json(['error' => $error->getMessage()], $error->getCode());
} catch (Throwable $error) {
    error_log('Lock collection: ' . $error);
    $diskFull = stripos($error->getMessage(), 'disk is full') !== false;
    send_json(['error' => text($diskFull ? 'server_storage_full' : 'server_internal')], $diskFull ? 507 : 500);
}

function handle_get(string $action, string $id): void
{
    // Every send_…() call ends the request, so no case falls through to the next
    switch ($action) {
        case 'revision':
            send_json(['revision' => current_revision()]);
        case 'items':
            send_json(all_items());
        case 'status':
            send_json(['lastSync' => (int) get_meta('lastSync'), 'backupAvailable' => backup_available()]);
        case 'languages':
            $loaded = load_languages();
            send_json(['languages' => array_values($loaded['languages']), 'errors' => $loaded['errors']]);
        case 'lpu-list':
            send_file(data_folder() . '/' . LPU_LIST_FILE, 'application/json; charset=utf-8');
        case 'lpu-changelog':
            send_file(data_folder() . '/' . LPU_CHANGELOG_FILE, 'application/json; charset=utf-8');
        case 'image':
            [$path, $type] = find_image($id);
            header('Cache-Control: private, max-age=31536000, immutable'); // Names are never reused
            send_file($path, $type);
        case 'backup':
            $path = create_backup();
            $name = preg_replace('/[^A-Za-z0-9-]+/', '-', text('file_collection')) . '-' . date('Y-m-d') . '.zip';
            while (ob_get_level()) {
                ob_end_clean(); // Otherwise the whole file would be buffered in memory
            }
            header("Content-Disposition: attachment; filename=\"$name\"");
            send_file($path, 'application/zip');
    }
}

function handle_post(string $action, string $id): void
{
    // Other websites cannot send this header, which protects against cross-site requests
    if (($_SERVER['HTTP_X_LOCK_COLLECTION'] ?? '') !== '1') {
        throw new AppError('server_not_allowed', 403);
    }

    switch ($action) {
        case 'save-item':
            save_item(checked_item_id($id), read_json_object());
            break;
        case 'update-item':
            update_item(checked_item_id($id), read_json_object());
            break;
        case 'delete-item':
            delete_item(checked_item_id($id));
            break;
        case 'upload-image':
            send_json(['name' => save_image(read_body())]);
        case 'delete-image':
            delete_image($id);
            break;
        case 'save-settings':
            save_settings(read_json_object());
            break;
        case 'convert-legacy-backup':
            // Only converts, nothing is stored
            send_json(convert_legacy_backup(read_json_object()));
        case 'sync-lpu':
            // The body is empty, or the list itself if the browser had to download it
            $body = read_body();
            send_json(sync_lpu_list($body !== '' ? $body : download_lpu_list()));
        default:
            return;
    }
    send_json(['ok' => true]);
}

function checked_item_id(string $id): string
{
    if (!preg_match('/^[A-Za-z0-9-]{1,64}$/D', $id)) {
        throw new AppError('server_bad_id', 400);
    }
    return $id;
}

function read_body(): string
{
    $body = file_get_contents('php://input', false, null, 0, MAX_REQUEST_BYTES + 1);
    if ($body === false || strlen($body) > MAX_REQUEST_BYTES) {
        throw new AppError('server_too_large', 413);
    }
    // PHP parks larger uploads in its temp folder. If that is full or locked, the body arrives incomplete.
    if (strlen($body) < (int) ($_SERVER['CONTENT_LENGTH'] ?? 0)) {
        throw new AppError('server_no_buffer', 500);
    }
    return $body;
}

function read_json_object(): array
{
    $value = json_decode(read_body(), true);
    $isList = is_array($value) && $value !== [] && array_keys($value) === range(0, count($value) - 1);
    if (!is_array($value) || $isList) {
        throw new AppError('server_object_expected', 400);
    }
    return $value;
}

/** Sends the answer and ends the request. */
function send_json($value, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo to_json($value);
    exit;
}

/** Sends the file and ends the request. */
function send_file(string $path, string $type): void
{
    if (!is_file($path)) {
        throw new AppError('server_not_found', 404);
    }
    header("Content-Type: $type");
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}
