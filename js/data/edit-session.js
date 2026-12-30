/**
 * One visit to the form, from opening to saving.
 *
 * Another device may change the same item while the form is open. Therefore only the
 * fields that were changed in this form are saved, and pictures added on the other
 * device are kept. If both devices change the same field, the last one saving wins.
 */

import { randomId } from '../core/dom.js';
import { imageFilesOf } from './items.js';

const PICTURE_FIELDS = ['images', 'thumbnail', 'crop'];

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class EditSession {
  /**
   * @param {object} item The item to edit. Without an id a new one is created.
   * @param {object} openedValues What the form contains right after opening. Stored values
   *   cannot be used for comparison, because older items may lack fields.
   */
  constructor(item, openedValues) {
    this.isNew = !item.id;
    /** Stays the same if saving has to be repeated, so that nothing is created twice */
    this.id = item.id ?? randomId();
    this.openedValues = openedValues;
  }

  isChanged(values) {
    return this.#changedFields(values).length > 0;
  }

  /**
   * What has to be stored.
   *
   * @param {object} values Content of the form
   * @param {object} [latest] The item as it is stored now
   */
  changes(values, latest) {
    if (this.isNew) return { ...values };
    const changed = this.#changedFields(values);
    const result = {};
    for (const name of changed) {
      if (!PICTURE_FIELDS.includes(name)) result[name] = values[name];
    }
    if (changed.some((name) => PICTURE_FIELDS.includes(name))) {
      Object.assign(result, this.#mergePictures(values, latest));
    }
    return result;
  }

  /**
   * Image files that nobody needs after saving.
   *
   * @param {string[]} uploads Files uploaded in this form
   */
  unusedFiles(uploads, changes, latest = {}) {
    const used = new Set(imageFilesOf({ ...latest, ...changes }));
    const candidates = new Set([...imageFilesOf(latest), ...uploads]);
    return [...candidates].filter((name) => !used.has(name));
  }

  #changedFields(values) {
    return Object.keys(values).filter((name) => !isSame(values[name], this.openedValues[name]));
  }

  #mergePictures(values, latest) {
    const opened = this.openedValues.images;
    const stored = latest.images ?? [];
    const removedElsewhere = opened.filter((name) => !stored.includes(name));
    const addedElsewhere = stored.filter((name) => !opened.includes(name) && !values.images.includes(name));
    const images = [...values.images.filter((name) => !removedElsewhere.includes(name)), ...addedElsewhere];

    const isCropChanged = !isSame(values.crop, this.openedValues.crop);
    const { thumbnail, crop } = isCropChanged ? values : latest;
    // A crop only makes sense as long as its image is the preview image
    const isCropValid = Boolean(crop) && crop.image === images[0];
    return { images, thumbnail: isCropValid ? thumbnail : '', crop: isCropValid ? crop : null };
  }
}
