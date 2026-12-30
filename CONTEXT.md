# Terms used in the code

| Term | Meaning | Where |
| --- | --- | --- |
| Item | A lock or a tool. Tools have no inventory number. | `js/data/items.js` |
| Collection | All items, including those that were sold or given away | `js/core/store.js` |
| Owned, gone | Still in the collection, or sold or given away. Gone locks stay on record and keep their number. | `js/data/items.js` |
| Half | One part of a cut euro cylinder, marked by a letter: `#012a`, `#012b` | `js/data/items.js` |
| Mastering | Ratio of driver pins to master wafers, `4:1` | `js/data/items.js` |
| Belt, dan points | Difficulty of a lock as ranked by Lock Pickers United. Dan points belong to a belt. | `js/data/fields.js` |
| LPU list | The ranking of Lock Pickers United. One entry can cover several models. | `js/data/lpu.js` |
| Sync | Fetches the LPU list and records the differences in the changelog. Never changes the collection. | `js/data/lpu.js`, `server/lpu_sync.php` |
| Proposal | What would change if a lock took over the current LPU values. It can be applied or declined. | `js/data/lpu.js` |
| Takeover | Filling in LPU values while a lock is being entered. Own entries always stay. | `js/data/lpu-takeover.js` |
| Edit session | One visit to the form. Saves only what was changed in it, so changes from another device survive. | `js/data/edit-session.js` |
| Image draft | The pictures of one opened form, including running uploads | `js/data/image-draft.js` |
| Crop | Position of an image inside a tile. The original is kept. | `js/data/crop-geometry.js` |
| Preview image | The first image of an item, cropped if a crop exists | `js/data/image-draft.js` |
