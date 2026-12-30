<?php
declare(strict_types=1);

/**
 * Where the collection lives on disk.
 *
 *   data/d_<random>/collection.sqlite    locks, tools and settings
 *   data/d_<random>/images/              uploaded pictures and cropped previews
 *   data/d_<random>/lpu-list.json        the LPU list used for suggestions
 *   data/d_<random>/lpu-changelog.json   what changed with each sync
 *
 * The random folder name keeps the files unreachable from outside even on
 * servers that ignore .htaccess, such as nginx.
 */

/** Folder name of version 1. An existing installation keeps using it. */
const LEGACY_DATA_FOLDER = 'daten';

const LPU_LIST_FILE = 'lpu-list.json';
const LPU_CHANGELOG_FILE = 'lpu-changelog.json';

/** Returns the private data folder and creates or upgrades it on first use. */
function data_folder(): string
{
    static $folder = null;
    if ($folder !== null) {
        return $folder;
    }

    $root = data_root();
    if (!is_dir($root)) {
        @mkdir($root, 0770);
    }
    if (!is_dir($root) || !is_writable($root)) {
        throw new AppError('server_not_writable', 500, ['folder' => $root]);
    }

    // Only one request at a time may create or upgrade the folder
    $lock = fopen("$root/setup.lock", 'c');
    flock($lock, LOCK_EX);
    try {
        $existing = glob("$root/d_*", GLOB_ONLYDIR);
        $path = $existing ? $existing[0] : create_data_folder($root);
        migrate_from_version_1($path); // Before the next step, which would create an empty images folder
        add_missing_files($path);
    } finally {
        flock($lock, LOCK_UN);
    }

    return $folder = $path;
}

function data_root(): string
{
    $legacy = APP_DIR . '/' . LEGACY_DATA_FOLDER;
    return glob("$legacy/d_*", GLOB_ONLYDIR) ? $legacy : APP_DIR . '/data';
}

function create_data_folder(string $root): string
{
    file_put_contents("$root/.htaccess", "Require all denied\n");
    file_put_contents("$root/index.html", ''); // Prevents a directory listing
    $path = "$root/d_" . bin2hex(random_bytes(16));
    mkdir($path, 0770);
    return $path;
}

/** The LPU list ships with the app so that suggestions work before the first sync. */
function add_missing_files(string $path): void
{
    if (!is_dir("$path/images")) {
        mkdir("$path/images", 0770);
    }
    foreach ([LPU_LIST_FILE, LPU_CHANGELOG_FILE] as $name) {
        if (!is_file("$path/$name")) {
            write_file("$path/$name", file_get_contents(APP_DIR . "/seed/$name"));
        }
    }
}

/** Writes to a temporary file first, so that a full disk never leaves a half-written file behind. */
function write_file(string $path, string $content): void
{
    $temporary = $path . '.' . bin2hex(random_bytes(6)) . '.tmp';
    $written = @file_put_contents($temporary, $content);
    if ($written !== strlen($content) || !@rename($temporary, $path)) {
        @unlink($temporary);
        throw new AppError('server_storage_full', 507);
    }
}

// ---------- Database ----------

function database(): PDO
{
    static $pdo = null;
    return $pdo ??= open_database(data_folder() . '/collection.sqlite');
}

function open_database(string $path): PDO
{
    if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) {
        throw new AppError('server_no_sqlite', 500);
    }
    $pdo = new PDO("sqlite:$path", null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_NUM,
    ]);
    $pdo->exec('PRAGMA busy_timeout = 8000');
    $pdo->exec('CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY, data TEXT NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    return $pdo;
}

function run_sql(string $sql, array $values = []): PDOStatement
{
    $statement = database()->prepare($sql);
    $statement->execute($values);
    return $statement;
}

function get_meta(string $key): string
{
    return (string) (run_sql('SELECT value FROM meta WHERE key = ?', [$key])->fetchColumn() ?: '');
}

function set_meta(string $key, string $value): void
{
    run_sql('INSERT OR REPLACE INTO meta VALUES(?, ?)', [$key, $value]);
}

// ---------- JSON ----------

function to_json($value): string
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}

/** One entry per line keeps large lists readable and easy to compare. */
function to_json_lines(array $rows): string
{
    return "[\n" . implode(",\n", array_map('to_json', $rows)) . "\n]";
}
