<?php
declare(strict_types=1);

/**
 * Locks and tools. Both are stored as one JSON document per item,
 * tools carry "kind": "tool". The fields are described in js/data/fields.js.
 * The page adds thumbnail, crop, lpuAccepted, createdAt and updatedAt.
 */

/** Increases with every change. Open pages poll it to find out whether they are up to date. */
function current_revision(): int
{
    return (int) get_meta('revision');
}

function all_items(): array
{
    database()->exec('BEGIN'); // Revision and items must belong together
    $revision = current_revision();
    $items = [];
    foreach (run_sql('SELECT id, data FROM items ORDER BY id') as [$id, $data]) {
        $items[] = ['id' => $id] + json_decode($data, true);
    }
    database()->exec('COMMIT');
    return ['revision' => $revision, 'items' => $items];
}

/** Creates the item or replaces it completely. */
function save_item(string $id, array $fields): void
{
    unset($fields['id']);
    change_items(function () use ($id, $fields) {
        run_sql('INSERT OR REPLACE INTO items VALUES(?, ?)', [$id, to_json($fields)]);
    });
}

/** Changes only the given fields of an existing item. */
function update_item(string $id, array $fields): void
{
    unset($fields['id']);
    change_items(function () use ($id, $fields) {
        $data = run_sql('SELECT data FROM items WHERE id = ?', [$id])->fetchColumn();
        if ($data === false) {
            throw new AppError('server_not_found', 404);
        }
        $merged = array_replace(json_decode($data, true), $fields);
        run_sql('UPDATE items SET data = ? WHERE id = ?', [to_json($merged), $id]);
    });
}

function delete_item(string $id): void
{
    change_items(function () use ($id) {
        run_sql('DELETE FROM items WHERE id = ?', [$id]);
    });
}

/** Runs $change and raises the revision, both or neither. */
function change_items(callable $change): void
{
    database()->exec('BEGIN IMMEDIATE');
    try {
        $change();
        set_meta('revision', (string) (current_revision() + 1));
        database()->exec('COMMIT');
    } catch (Throwable $error) {
        database()->exec('ROLLBACK');
        throw $error;
    }
}
