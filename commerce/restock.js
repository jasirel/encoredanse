// Device-local watch list. A future merchant adapter can replace this storage.
import {variants} from './catalogue.js';

const key = 'encore.restock.v1';
export function watches() {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(ids.filter(id => variants.has(id)));
  } catch { return new Set(); }
}

export function setWatch(id, enabled) {
  const item = variants.get(id);
  if (!item || (enabled && item.variant.inventory > 0)) return false;
  const ids = watches();
  if (enabled) ids.add(id);
  else ids.delete(id);
  try {
    if (ids.size) localStorage.setItem(key,JSON.stringify([...ids]));
    else localStorage.removeItem(key);
    return true;
  } catch { return false; }
}

export function nextRestock() {
  for (const id of watches()) {
    const item = variants.get(id);
    if (item.variant.inventory > 0) return item;
  }
}
