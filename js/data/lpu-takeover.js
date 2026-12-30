/**
 * Which values of an LPU lock are taken over into the form.
 *
 * What the user has entered always stays. Values that came from an earlier LPU lock are
 * replaced, because they belong to that lock. All values are texts as in the form fields.
 */

import { lower } from '../core/dom.js';
import { t, valueText } from '../core/i18n.js';
import { beltText } from './items.js';
import { findLpuEntry, isLpuUrl, lpuUrl } from './lpu.js';

const isFree = (field, value) => value === '' || (field === 'belt' && value === 'none');

/** The form values without what an earlier takeover has filled in. */
export function withoutTakeover(current, filledIn = {}) {
  const values = { ...current };
  for (const [field, value] of Object.entries(filledIn)) {
    if (values[field] === value) values[field] = field === 'belt' ? 'none' : '';
  }
  return values;
}

/**
 * What a saved lock has from the LPU entry it is linked to. If another entry is chosen,
 * these values have to be replaced as well, although they were filled in long ago.
 */
export function filledInByLink(current) {
  if (!isLpuUrl(current.lpuUrl)) return {};
  const filledIn = { lpuUrl: current.lpuUrl };
  const linked = findLpuEntry(current);
  if (!linked) return filledIn;
  if (current.belt === linked.belt) filledIn.belt = current.belt;
  if (current.danPoints === String(linked.danPoints)) filledIn.danPoints = current.danPoints;
  if (current.mechanism === linked.mechanism) filledIn.mechanism = current.mechanism;
  return filledIn;
}

/**
 * @param {object} current Form values of belt, danPoints, mechanism and lpuUrl
 * @param {object} previouslyFilledIn "filledIn" of the last takeover in this form
 * @param {import('./lpu.js').LpuLock} lock
 * @returns {{values: object, filledIn: object, takenTexts: string[], keptTexts: string[]}}
 *   keptTexts names LPU values that were not taken over because of an own entry
 */
export function takeOver(current, previouslyFilledIn, lock) {
  const values = withoutTakeover(current, previouslyFilledIn);
  const filledIn = {};
  const takenTexts = [];
  const keptTexts = [];
  const offer = (field, value, text) => {
    if (isFree(field, values[field])) {
      values[field] = value;
      filledIn[field] = value;
      if (value) takenTexts.push(text);
    } else if (value && values[field] !== value) {
      keptTexts.push(text);
    }
  };

  offer('belt', lock.belt, beltText(lock.belt));
  // Dan points belong to the belt. Those of the LPU do not fit a belt chosen by the user.
  if (values.belt === lock.belt) {
    offer('danPoints', String(lock.danPoints), t('n_dan_points', { n: lock.danPoints }));
  }
  offer('mechanism', lock.mechanism, `${t('mechanism')} ${valueText(lock.mechanism)}`);
  offer('lpuUrl', lpuUrl(lock.id), t('lpu_link'));
  return { values, filledIn, takenTexts, keptTexts };
}

/** Whether the name still describes the lock. Additions such as "55/40 (red)" are fine. */
export const isStillNamedLike = (lock, brand, model) =>
  lower(brand) === lower(lock.brand) && lower(model).includes(lower(lock.model));
