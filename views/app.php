<?php
/**
 * The page skeleton. Lists and dialogs are filled by the modules in js/.
 * Expects $language, $config and $nonce from index.php.
 */
if (!defined('APP_DIR')) {
    exit; // Opened directly instead of through index.php
}
require __DIR__ . '/icons.php';

$pages = [
    'locks' => ['lock', 'locks'],
    'todo' => ['todo', 'nav_todo'],
    'belts' => ['belt', 'belts'],
    'lpu' => ['sync', 'lpu'],
    'tools' => ['tool', 'tools'],
    'finances' => ['money', 'finances'],
];
const AUTHOR_URL = 'https://github.com/Borsti0411'; // These are shown at the end of every page
const SOURCE_URL = 'https://github.com/Borsti0411/LCM'; // The license requires a link to the source code
const ISSUES_URL = 'https://github.com/Borsti0411/LCM/issues';
$stylesheets = ['fonts', 'base', 'layout', 'items', 'pages', 'dialogs'];

/** Switch between tiles and list. Used on two pages, handled in js/ui/layout-switch.js. */
$layoutSwitch = '<div class="segmented" role="group" aria-label="' . ht('layout') . '">'
    . '<button data-layout="tiles">' . icon('tiles') . ht('tiles') . '</button>'
    . '<button data-layout="list">' . icon('list') . ht('list') . '</button></div>';
?>
<!DOCTYPE html>
<html lang="<?= h($language['code']) ?>">
<head>
  <meta charset="utf-8">
  <title><?= ht('app_title') ?></title>
  <meta name="robots" content="noindex">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="icon.svg" type="image/svg+xml">
  <?php foreach ($stylesheets as $name): ?>
  <link rel="stylesheet" href="<?= versioned("css/$name.css") ?>">
  <?php endforeach ?>
  <script type="application/json" id="config"><?= script_json($config) ?></script>
  <script type="importmap" nonce="<?= $nonce ?>"><?= script_json(module_versions()) ?></script>
  <script type="module" src="<?= versioned('js/main.js') ?>"></script>
</head>
<body>

<header class="app-header">
  <div class="page-width">
    <div class="app-title">
      <h1><?= ht('app_title') ?></h1>
      <p id="summary"><?= ht('loading_collection') ?></p>
    </div>
    <nav aria-label="<?= ht('views') ?>">
      <?php foreach ($pages as $page => [$icon, $label]): ?>
      <a href="#<?= $page ?>" data-page-link="<?= $page ?>"><?= icon($icon) . ht($label) ?></a>
      <?php endforeach ?>
    </nav>
    <button id="open-settings" aria-label="<?= ht('settings') ?>" title="<?= ht('settings') ?>"><?= icon('settings') ?></button>
  </div>
  <div id="belt-strip" aria-hidden="true"></div>
</header>

<main class="page-width">
  <p id="notice" role="status" hidden></p>

  <section id="page-locks">
    <div class="toolbar">
      <input type="search" id="lock-search" placeholder="<?= ht('brand_model_number') ?>" aria-label="<?= ht('search_locks') ?>">
      <button class="button" id="toggle-filters" aria-expanded="false" aria-controls="filters"><?= icon('filter') ?><span class="button-label"><?= ht('filter') ?></span><span id="filter-count"></span></button>
      <button class="button" data-action="open-data"><?= icon('data') ?><span class="button-label"><?= ht('data') ?></span></button>
      <button class="button primary" data-action="add-lock"><?= icon('plus') ?><span class="button-label"><?= ht('add_lock') ?></span></button>
    </div>
    <div id="filters" hidden></div>
    <p id="result-count" role="status"></p>
    <div class="list-header">
      <div class="legend" id="legend" aria-hidden="true"></div>
      <?= $layoutSwitch ?>
    </div>
    <div id="lock-list"></div>
    <button class="button" id="show-more" hidden><?= ht('show_more') ?></button>
  </section>

  <section id="page-todo" hidden>
    <h2><?= ht('what_is_left_to_do') ?></h2>
    <div id="todo-steps"></div>
    <div id="todo-list"></div>
  </section>

  <section id="page-belts" hidden>
    <h2 id="belt-summary"></h2>
    <div id="belt-list"></div>
    <p class="note"><?= ht('belts_legend') ?><span id="belt-gone-note"></span></p>
  </section>

  <section id="page-lpu" hidden>
    <h2><?= ht('new_in_the_lpu_list') ?></h2>
    <p id="lpu-state"></p>
    <p><button class="button primary" id="lpu-sync"><?= ht('sync_with_lpu') ?></button> <span id="lpu-sync-status" role="status"></span></p>
    <p id="lpu-differences" hidden></p>
    <div id="lpu-changelog"></div>
  </section>

  <section id="page-tools" hidden>
    <div class="page-heading">
      <h2 id="tool-count"></h2>
      <button class="button primary" data-action="add-tool"><?= icon('plus') . ht('add_tool') ?></button>
    </div>
    <div class="choices">
      <label><?= ht('search') ?><input type="search" id="tool-search" placeholder="<?= ht('tool_search_placeholder') ?>"></label>
      <label><?= ht('type') ?><select id="tool-type"></select></label>
      <label><?= ht('ownership') ?>
        <select id="tool-ownership">
          <option value=""><?= ht('in_the_collection') ?></option>
          <option value="gone"><?= ht('sold_or_given_away') ?></option>
          <option value="all"><?= ht('all') ?></option>
        </select>
      </label>
    </div>
    <div class="list-header"><?= $layoutSwitch ?></div>
    <div id="tool-list"></div>
  </section>

  <section id="page-finances" hidden>
    <div class="page-heading">
      <h2><?= ht('income_and_expenses') ?></h2>
      <button class="button" id="finances-csv"><?= ht('save_csv') ?></button>
    </div>
    <div class="choices">
      <label><?= ht('period') ?><select id="finances-year"></select></label>
      <label><?= ht('category') ?>
        <select id="finances-kind">
          <option value=""><?= ht('locks_and_tools') ?></option>
          <option value="lock"><?= ht('locks_only') ?></option>
          <option value="tool"><?= ht('tools_only') ?></option>
        </select>
      </label>
    </div>
    <div id="finances-report"></div>
  </section>

  <footer>
    <span><?= ht('project_by') ?> <a href="<?= AUTHOR_URL ?>" target="_blank" rel="noopener"><?= h(preg_replace('~^https://~', '', AUTHOR_URL)) ?></a>, <?= ht('built_with_ai') ?></span>
    <a href="<?= SOURCE_URL ?>" target="_blank" rel="noopener"><?= h(text('version_and_source', ['version' => app_version()])) ?></a>
    <a href="<?= ISSUES_URL ?>" target="_blank" rel="noopener"><?= ht('report_issue') ?></a>
  </footer>
</main>

<!-- One lock or tool: js/dialogs/detail.js -->
<dialog id="detail-dialog" aria-labelledby="detail-title">
  <div class="sheet">
    <div class="sheet-header">
      <h2 id="detail-title"></h2>
      <button class="close-button" data-close aria-label="<?= ht('close') ?>"><?= icon('close') ?></button>
    </div>
    <div class="sheet-body" id="detail-body" tabindex="-1"></div>
    <div class="sheet-footer">
      <button class="button danger" id="detail-delete"><?= ht('delete') ?></button>
      <span class="spacer"></span>
      <button class="button" id="detail-duplicate"><?= ht('duplicate') ?></button>
      <button class="button primary" id="detail-edit"><?= ht('edit') ?></button>
    </div>
  </div>
</dialog>

<!-- Add or edit a lock or tool: js/dialogs/form.js -->
<dialog id="form-dialog" aria-labelledby="form-title">
  <form class="sheet" id="item-form" novalidate autocomplete="off">
    <div class="sheet-header">
      <h2 id="form-title"></h2>
      <button type="button" class="close-button" id="form-close" aria-label="<?= ht('close') ?>"><?= icon('close') ?></button>
    </div>
    <div class="sheet-body" id="form-body"></div>
    <div class="sheet-footer">
      <span class="error spacer" id="form-error" role="alert"></span>
      <button type="button" class="button" id="form-cancel"><?= ht('cancel') ?></button>
      <button class="button primary" id="form-save"><?= ht('save') ?></button>
    </div>
  </form>
</dialog>

<!-- Crop the preview image: js/dialogs/cropper.js -->
<dialog id="crop-dialog" class="small" aria-labelledby="crop-title">
  <h2 id="crop-title"><?= ht('crop_preview_image') ?></h2>
  <p><?= ht('crop_help') ?></p>
  <canvas id="crop-canvas" width="800" height="600" tabindex="0" role="img" aria-label="<?= ht('crop_area_label') ?>"></canvas>
  <label for="crop-zoom"><?= ht('zoom') ?></label>
  <input type="range" id="crop-zoom" min="0" max="100" step="0.5">
  <div class="buttons">
    <button type="button" class="button" id="crop-fit"><?= ht('whole_image') ?></button>
    <button type="button" class="button" id="crop-fill"><?= ht('fill_tile') ?></button>
    <button type="button" class="button" id="crop-rotate"><?= ht('rotate') ?></button>
  </div>
  <span class="error" id="crop-error" role="alert"></span>
  <div class="buttons">
    <button type="button" class="button" id="crop-cancel"><?= ht('cancel') ?></button>
    <button type="button" class="button primary" id="crop-apply"><?= ht('apply') ?></button>
  </div>
</dialog>

<!-- Mark as sold or given away: js/dialogs/removal.js -->
<dialog id="removal-dialog" class="small" aria-labelledby="removal-title">
  <h2 id="removal-title"><?= ht('remove_from_collection') ?></h2>
  <p id="removal-note"></p>
  <label class="field" for="removal-date"><?= ht('left_collection_on') ?><input type="date" id="removal-date"></label>
  <label class="field" for="removal-price"><span id="removal-price-label"></span><input type="text" inputmode="decimal" id="removal-price"></label>
  <span class="error" id="removal-error" role="alert"></span>
  <div class="buttons">
    <button class="button primary" data-removal="sold"><?= ht('value_sold') ?></button>
    <button class="button primary" data-removal="given_away"><?= ht('value_given_away') ?></button>
    <button class="button" data-close><?= ht('cancel') ?></button>
  </div>
</dialog>

<!-- Export and import: js/dialogs/data.js -->
<dialog id="data-dialog" class="small" aria-labelledby="data-title">
  <h2 id="data-title"><?= ht('back_up_and_import_data') ?></h2>
  <p><?= ht('export_help') ?></p>
  <p id="data-lpu-note"></p>
  <div class="buttons">
    <button class="button" id="export-csv"><?= ht('save_csv') ?></button>
    <button class="button" id="export-json"><?= ht('save_backup') ?></button>
    <a class="button" id="export-zip" href="api.php?action=backup" download hidden><?= ht('back_up_everything') ?></a>
  </div>
  <p><?= ht('import_help') ?></p>
  <div class="buttons">
    <label class="button file-button"><?= ht('import_file') ?><input type="file" id="import-file" accept=".csv,.json,text/csv,application/json"></label>
  </div>
  <div class="buttons">
    <button class="button primary" data-close><?= ht('finished') ?></button>
  </div>
</dialog>

<!-- Language and currency: js/dialogs/settings.js -->
<dialog id="settings-dialog" class="small" aria-labelledby="settings-title">
  <h2 id="settings-title"><?= ht('settings') ?></h2>
  <label class="field" for="settings-language"><?= ht('language') ?><select id="settings-language"></select></label>
  <p class="hint" id="settings-language-note"></p>
  <label class="field" for="settings-symbol"><?= ht('currency_symbol') ?><input type="text" id="settings-symbol" maxlength="8" autocomplete="off"></label>
  <label class="field" for="settings-position"><?= ht('currency_position') ?>
    <select id="settings-position">
      <option value=""><?= ht('position_auto') ?></option>
      <option value="before"><?= ht('position_before') ?></option>
      <option value="after"><?= ht('position_after') ?></option>
    </select>
  </label>
  <p class="hint"><?= ht('example_label') ?> <span id="settings-example"></span>. <?= ht('currency_note') ?></p>
  <span class="error" id="settings-error" role="alert"></span>
  <div class="buttons">
    <button class="button" data-close><?= ht('cancel') ?></button>
    <button class="button primary" id="settings-save"><?= ht('save') ?></button>
  </div>
</dialog>

<!-- Yes or no question: js/ui/confirm.js -->
<dialog id="confirm-dialog" class="small" aria-labelledby="confirm-title">
  <h2 id="confirm-title"></h2>
  <p id="confirm-text"></p>
  <div class="buttons">
    <button class="button" id="confirm-no"><?= ht('cancel') ?></button>
    <button class="button primary" id="confirm-yes"></button>
  </div>
</dialog>

<!-- Short message at the bottom: js/ui/toast.js -->
<div id="toast" popover="manual" role="status">
  <span id="toast-text"></span>
  <button id="toast-undo"><?= ht('undo') ?></button>
</div>

</body>
</html>
