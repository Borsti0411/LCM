/**
 * The pictures of one opened form.
 *
 * Every form gets its own draft. If an upload finishes after its form was closed, it
 * reaches the old draft, which deletes the file, and never the form opened next.
 */

export class ImageDraft {
  #images;
  #thumbnail;
  #crop;
  #uploads = [];
  #runningCount = 0;
  #isClosed = false;
  #server;
  #onChange;

  /**
   * @param {object} item
   * @param {{upload: (blob: Blob) => Promise<string>, remove: (names: string[]) => void}} server
   * @param {() => void} onChange Called when the draft looks different or is busy or idle again
   */
  constructor(item, server, onChange) {
    this.#images = [...(item.images ?? [])];
    this.#thumbnail = item.thumbnail || '';
    this.#crop = item.crop ?? null;
    this.#server = server;
    this.#onChange = onChange;
    this.#dropOutdatedCrop();
  }

  /** Fields to store with the item */
  get values() {
    return { images: [...this.#images], thumbnail: this.#thumbnail, crop: this.#crop };
  }

  /** Files uploaded since the form was opened */
  get uploads() {
    return [...this.#uploads];
  }

  get isBusy() {
    return this.#runningCount > 0;
  }

  /** The file to show at a position. The first one may have a cropped version. */
  previewAt = (index) => (index === 0 && this.#thumbnail) || this.#images[index];

  usePreview(index) {
    this.#images.unshift(...this.#images.splice(index, 1));
    this.#changed();
  }

  remove(index) {
    this.#images.splice(index, 1);
    this.#changed();
  }

  /** Uploads a picture and adds it at the end. */
  async add(createBlob) {
    const name = await this.#upload(createBlob);
    if (!name) return;
    this.#images.push(name);
    this.#changed();
  }

  /**
   * @param {(image: string, crop: object|null, isStillWanted: () => boolean) =>
   *   Promise<{thumbnail: string, crop: object}|null>} openCropper
   */
  async cropAt(index, openCropper) {
    const image = this.#images[index];
    const isStillWanted = () => !this.#isClosed && this.#images.includes(image);
    const result = await openCropper(image, this.#crop, isStillWanted);
    if (!result) return;
    if (!isStillWanted()) {
      this.#server.remove([result.thumbnail]);
      return;
    }
    this.#uploads.push(result.thumbnail);
    this.#thumbnail = result.thumbnail;
    this.#crop = result.crop;
    // A cropped picture is always the preview image
    this.#images = [image, ...this.#images.filter((name) => name !== image)];
    this.#changed();
  }

  /** The form was saved. The caller decides which files are still needed. */
  close() {
    this.#isClosed = true;
  }

  /** The form was cancelled. */
  discard() {
    this.close();
    this.#server.remove(this.#uploads);
  }

  /** Returns the file name, or null if the form was closed in the meantime. */
  async #upload(createBlob) {
    this.#runningCount++;
    this.#onChange();
    try {
      const name = await this.#server.upload(await createBlob());
      if (this.#isClosed) {
        this.#server.remove([name]);
        return null;
      }
      this.#uploads.push(name);
      return name;
    } finally {
      this.#runningCount--;
      if (!this.#isClosed) this.#onChange();
    }
  }

  #changed() {
    this.#dropOutdatedCrop();
    this.#onChange();
  }

  #dropOutdatedCrop() {
    if (this.#crop?.image === this.#images[0]) return;
    this.#thumbnail = '';
    this.#crop = null;
  }
}
