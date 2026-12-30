# Lock collection

A small web app for lockpickers to manage their locks and tools. It runs on your own web server, in your own network,
without accounts, cloud or tracking.

![The collection as tiles, with a coloured belt under each lock](docs/collection.png)

*Deutsche Kurzanleitung: [LIESMICH.md](LIESMICH.md)*

> [!NOTE]
> **Built with AI.** Idea, requirements and decisions by [Borsti0411](https://github.com/Borsti0411). Code, texts and
> drawings were written by Claude, an AI by Anthropic, following these requirements. There are automated tests, but the
> code has not been fully reviewed by a human.

## Features

- **Locks** with inventory number, brand, model, mechanism, housing, elements, mastering, condition, keys, photos,
  video link and notes. Cut locks get a number per half, such as `#012a` and `#012b`.
- **Belts and dan points**, with progress per belt
- **Lock Pickers United:** brands and models are suggested from the [LPU list](https://lpubelts.com). Belt, dan points
  and link are filled in. Your locks are compared with the list, and every sync is recorded in a changelog.
- **Open tasks:** what still has to be picked, inspected, labelled, photographed or filmed
- **Tools** without inventory numbers, grouped by type
- **Finances:** purchases, sales, balance and profit per lock
- **Sold locks** stay on record and still count for your belts
- **Photos** are scaled down in the browser and can be cropped to the tile
- **Import and export** as CSV and JSON, backup with all photos as ZIP
- **English and German.** Further languages are a single file, see [languages/README.md](languages/README.md).
- Works on phones and in dark mode. Changes appear on your other devices by themselves.

| Belts | On the phone |
| --- | --- |
| ![Number of picked locks per belt](docs/belts.png) | ![The collection on a phone](docs/phone.png) |

The locks and prices in the pictures are examples.

## Requirements

- a web server with PHP 7.4 or newer and `pdo_sqlite` (Debian: `apt install php-sqlite3`)
- optional: `curl` for the LPU sync, `zip` for the backup with photos
- a current browser

There is no build step and nothing else to install. Tested with Apache and PHP 8.3. nginx and older PHP versions
should work, but have not been tested.

## Installation

1. Download this repository and copy it to a folder of your web server.
2. Allow the web server to write to `data/`, for example `chown -R www-data data`.
3. Open the folder in the browser.

`tests/`, `tools/`, `docs/`, `.github/`, `package.json` and `CONTEXT.md` are only needed for development and can be left out.

> [!WARNING]
> **There is no login.** Everyone who can open the page can change and delete everything. Only use it in your own
> network, or protect the folder with the password function of your web server.

On nginx the `.htaccess` files have no effect. The data is still hard to reach from outside, because its folder has a
random name. If you want to block it as well:

```nginx
location ~ /(data|daten|server|views|tools|tests|seed)/ { deny all; }
```

## Updating

1. Make a backup.
2. Replace everything **except the folder with your data**. That is `data/`, or `daten/` if you started with version 1.

The first visit after an update from version 1 converts the data. The old database `schloesser.sqlite` stays next to
the new one untouched. If both folders contain data, `daten/` is used.

## Backup and restore

"Data", "Back up everything with images" saves a ZIP file. To restore it:

1. Open the page once, so that a folder `d_…` exists in your data folder.
2. Delete the content of `d_…` and unpack the ZIP file there.
3. Give the files back to the web server, for example `chown -R www-data data`.

ZIP files from version 1 can be restored in the same way. They are converted at the next visit.

## How the code is organized

```
index.php        delivers the page
api.php          answers all requests of the page, lists every action
server/          PHP functions, one file per subject
  bootstrap.php    loads the others
  storage.php      data folder, database and files
  items.php        locks and tools
  images.php       uploaded pictures
  settings.php     currency
  languages.php    language files
  lpu_sync.php     LPU list and changelog
  backup.php       ZIP file
  migration.php    converts the data of version 1
views/           HTML skeleton, icons and error page
css/             base, layout (header and navigation), items (tiles and list), pages, dialogs, fonts
js/
  main.js          starts everything
  core/            foundations: server requests, texts, money and dates, the loaded collection
  data/            rules without any HTML: fields, inventory numbers, saving, LPU comparison, finances, import
  ui/              reusable parts: messages, drawings, badges
  pages/           one file per page, plus the router
  dialogs/         detail view, form, suggestions, cropper, settings, export and import
languages/       one JSON file per language, see languages/README.md
seed/            LPU list for a new installation
tools/           check-languages.php finds missing translations, set-version.sh counts the version up
VERSION          current version number
docs/            pictures for this file
tests/           tests for the rules in js/data and the calculations in server
data/            the collection, created on first use
```

[CONTEXT.md](CONTEXT.md) explains the terms used in the code.

Modules only use folders that come earlier in the order `core`, `data`, `ui`, `pages` and `dialogs`. There is one
exception: `core/store.js` asks `data/items.js` whether something is a tool.

### What happens when something is changed

1. The page sends the change to `api.php`. The form only sends fields that were changed in it, so that it does not
   undo what another device has changed in the meantime (`js/data/edit-session.js`). The server stores it and counts up a revision number.
2. `js/core/store.js` loads the collection again and tells `main.js`, which redraws the current page.
3. Other devices ask for the revision number every five seconds and load the collection when it has changed.
   Currency and LPU list are read when the page is opened, so other devices show changes to them after a reload.

### Where to change what

| Task | File |
| --- | --- |
| Add a field to locks or tools | `js/data/fields.js`, plus its label in `languages/*.json`. If duplicating a lock should not copy it, also `INDIVIDUAL_FIELDS` in `js/dialogs/form.js` |
| Add an entry to a selection list | `js/data/fields.js`, plus `value_…` in `languages/*.json` |
| Add a belt | as above, plus `LPU_BELTS` in `server/lpu_sync.php`, `BELT_COLORS` in `js/ui/drawings.js` and `BELT_SQUARES` in `js/ui/item-parts.js` |
| Add a page | a module in `js/pages/`, registered in `js/main.js`, plus its section and menu entry in `views/app.php` |
| Add a badge | `BADGES` in `js/ui/item-parts.js` |
| Add a filter or a sort order | `js/data/lock-query.js` |
| Add a step on the page "To do" | `STEPS` in `js/pages/todo.js` |
| Change colours | the variables at the top of `css/base.css`, belts in `js/ui/drawings.js` |
| Add a language | `languages/README.md` |

Two rules keep the page safe: values entered by users go through `esc()` before they become HTML, and every request
that changes something carries the header `X-Lock-Collection`, which other websites cannot send.

### Tests

`npm test` checks everything in `js/data`, the conversion of version 1 and the language files. It needs Node.js 20 or newer and PHP on the command line, but no further packages.

### Versions

After every push to `main`, GitHub runs the tests and counts the last digit up: 2.0.4 becomes 2.0.5. The number is
stored in the file `VERSION`, which the page shows at the bottom, and as a tag. Changes to descriptions do not count.

For a bigger step, write the new number into `VERSION` yourself, for example `2.1.0`. It is used as it is.

GitHub adds a commit of its own when counting up. Run `git pull` before you continue working.

## Contributing

Translations and improvements are welcome. Please report problems and ideas under
[Issues](https://github.com/Borsti0411/LCM/issues).

Please run `npm test` before a pull request. Contributions are published under the same license. Never commit your own
collection: `.gitignore` already leaves out `data/` and `daten/`.

## License

Copyright © 2026 [Borsti0411](https://github.com/Borsti0411)

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General
Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any
later version. It comes without any warranty. See [LICENSE](LICENSE) for the full text.

In short: if you offer a modified version to others, even only as a website, you have to give them its source code.
In that case, change `SOURCE_URL` in `views/app.php` to the address of your version.

The following parts have their own terms:

- Font Barlow by Jeremy Tribby, SIL Open Font License, see `fonts/OFL.txt`
- LPU list from [lpu-belt-explorer](https://github.com/Lockpickers-United/lpu-belt-explorer), public domain

This project is not an official project of Lock Pickers United.
