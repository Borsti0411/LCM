<?php
declare(strict_types=1);

/** Pictures are stored under a random name. The browser has already scaled them down. */

const IMAGE_NAME_PATTERN = '/^[0-9a-f]{32}\.(jpg|png|webp)$/D';
const IMAGE_TYPES = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'];

function save_image(string $bytes): string
{
    $extension = detect_image_type($bytes);
    if ($extension === null) {
        throw new AppError('server_image_types', 415);
    }
    $name = bin2hex(random_bytes(16)) . ".$extension";
    write_file(data_folder() . "/images/$name", $bytes);
    return $name;
}

/** Looks at the first bytes instead of trusting the file name or the browser. */
function detect_image_type(string $bytes): ?string
{
    if (strncmp($bytes, "\xFF\xD8\xFF", 3) === 0) {
        return 'jpg';
    }
    if (strncmp($bytes, "\x89PNG\r\n\x1A\n", 8) === 0) {
        return 'png';
    }
    if (substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP') {
        return 'webp';
    }
    return null;
}

/** @return array{string, string} path and MIME type */
function find_image(string $name): array
{
    if (!preg_match(IMAGE_NAME_PATTERN, $name, $match)) {
        throw new AppError('server_not_found', 404);
    }
    return [data_folder() . "/images/$name", IMAGE_TYPES[$match[1]]];
}

function delete_image(string $name): void
{
    if (preg_match(IMAGE_NAME_PATTERN, $name)) {
        @unlink(data_folder() . "/images/$name");
    }
}
