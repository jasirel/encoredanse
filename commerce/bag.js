// The bag stores only variant IDs and quantities. Prices and stock come from the feed.
import {variants} from './catalogue.js';

const key = 'encore.bag.v1';
export function createBag(storage) {
  let items = new Map();
  function load() {
    items.clear();
    try {
      for (const [id,qty] of JSON.parse(storage.getItem(key) || '[]')) {
        const stock = variants.get(id)?.variant.inventory;
        if (stock && Number.isSafeInteger(qty) && qty > 0) items.set(id,Math.min(stock,qty));
      }
    } catch { /* Invalid or blocked storage starts an in-memory bag. */ }
  }
  load();
  const listeners = new Set();
  function notify() { for (const listener of listeners) listener(); }
  function save() {
    try { storage.setItem(key,JSON.stringify([...items])); } catch { /* Private mode. */ }
    notify();
  }
  function update(id,qty) {
    const record = variants.get(id);
    if (!record || !Number.isSafeInteger(qty) || qty < 0 || qty > record.variant.inventory) return false;
    if (qty) items.set(id,qty);
    else items.delete(id);
    save();
    return true;
  }
  return {
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    reload() { load(); notify(); },
    add(id) { return update(id,(items.get(id) || 0)+1); },
    update,
    resize(id,to) {
      if (id === to) return true;
      const next = variants.get(to);
      const total = (items.get(to) || 0) + items.get(id);
      if (!items.has(id) || !next || next.product !== variants.get(id).product || total > next.variant.inventory) return false;
      items.delete(id);
      items.set(to,total);
      save();
      return true;
    },
    clear() { items.clear(); save(); },
    snapshot() {
      const lines = [...items].map(([id,quantity]) => {
        const {variant,product} = variants.get(id);
        return {product,variant,quantity,amount:Math.round(product.price*100)*quantity/100};
      });
      return {lines, count:lines.reduce((n,l)=>n+l.quantity,0), subtotal:lines.reduce((n,l)=>n+Math.round(l.amount*100),0)/100};
    }
  };
}

let storage;
try { storage = window.localStorage; } catch { /* Browser storage disabled. */ }
export const bag = createBag(storage);
window.addEventListener('storage',e => { if (!e.key || e.key === key) bag.reload(); });
