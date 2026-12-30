<?php
declare(strict_types=1);

/** The backup is a ZIP file with the content of the data folder. */

function backup_available(): bool
{
    return class_exists('ZipArchive');
}

/** Creates the ZIP file and returns its path. It is deleted when the request ends. */
function create_backup(): string
{
    set_time_limit(0);
    $folder = data_folder();
    $base = "$folder/backup_" . bin2hex(random_bytes(8));
    register_shutdown_function(function () use ($base) {
        @unlink("$base.zip");
        @unlink("$base.sqlite");
    });

    // A plain file copy could catch the database in the middle of a change
    database()->exec('VACUUM INTO ' . database()->quote("$base.sqlite"));

    $zip = new ZipArchive();
    if ($zip->open("$base.zip", ZipArchive::CREATE) !== true) {
        throw new AppError('server_no_backup', 507);
    }
    $zip->addFile("$base.sqlite", 'collection.sqlite');
    $zip->addFile("$folder/" . LPU_LIST_FILE, LPU_LIST_FILE);
    $zip->addFile("$folder/" . LPU_CHANGELOG_FILE, LPU_CHANGELOG_FILE);
    foreach (scandir("$folder/images") as $name) {
        if (preg_match(IMAGE_NAME_PATTERN, $name)) {
            $zip->addFile("$folder/images/$name", "images/$name");
            $zip->setCompressionName("images/$name", ZipArchive::CM_STORE); // Pictures are already compressed
        }
    }
    if (!$zip->close()) {
        throw new AppError('server_no_backup', 507);
    }
    return "$base.zip";
}
