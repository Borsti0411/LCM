<?php
/** Line icons on a 24 × 24 grid. */
const ICONS = [
    'lock' => '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    'todo' => '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12 3 3 5-6"/>',
    'belt' => '<path d="M2 9h7m6 0h7M2 13h7m6 0h7M9 8h6v6H9zM10 14l-3 7m7-7 3 7"/>',
    'sync' => '<path d="M20 11a8 8 0 0 0-14.5-3.5L4 9m0-5v5h5M4 13a8 8 0 0 0 14.5 3.5L20 15m0 5v-5h-5"/>',
    'tool' => '<path d="M13.5 6.5a4.5 4.5 0 0 1 6-3l-3 3 .5 2 2 .5 3-3a4.5 4.5 0 0 1-6 6L7 21a2.1 2.1 0 0 1-3-3l9.5-9z"/>',
    'money' => '<path d="M18 6.5A7 7 0 1 0 18 17.5M3 10.5h10M3 13.5h9"/>',
    'settings' => '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    'filter' => '<path d="M4 6h16M7 12h10M10 18h4"/>',
    'data' => '<path d="M7 4v14m-4-4 4 4 4-4M17 20V6m-4 4 4-4 4 4"/>',
    'plus' => '<path d="M12 5v14M5 12h14"/>',
    'tiles' => '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
    'list' => '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    'close' => '<path d="M5 5l14 14M19 5 5 19"/>',
];

function icon(string $name): string
{
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' . ICONS[$name] . '</svg>';
}
