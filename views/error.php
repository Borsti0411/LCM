<?php
/** Shown when the app cannot start. Expects $message. */
if (!defined('APP_DIR')) {
    exit; // Opened directly instead of through index.php
}
?>
<!DOCTYPE html>
<html lang="<?= h(current_language()['code']) ?>">
<head>
  <meta charset="utf-8">
  <title><?= ht('app_title') ?></title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="<?= versioned('css/base.css') ?>">
</head>
<body>
  <main class="page-width start-error">
    <h1><?= ht('app_title') ?></h1>
    <p role="alert"><?= h($message) ?></p>
  </main>
</body>
</html>
