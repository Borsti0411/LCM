<?php
declare(strict_types=1);

/**
 * An expected problem that the user should read about.
 * It is created with a key from the language files. getMessage() returns the text
 * in the language of the user, getCode() the HTTP status.
 */
final class AppError extends Exception
{
    public function __construct(string $textKey, int $httpStatus, array $values = [])
    {
        parent::__construct(text($textKey, $values), $httpStatus);
    }
}
