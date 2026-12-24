// Local test adapter. A future merchant service can quote and submit the same variant IDs.
import {variants,feed} from './catalogue.js';

export const shipping = [
  {id:'standard', cost:8},
  {id:'express', cost:18}
];
export const destinations = ['FR','PT','ES','DE','BE','IT','NL','GB'];
export function quote(lines, method) {
  const delivery = shipping.find(option => option.id === method);
  if (!delivery || !lines.length) throw new Error('checkBag');
  const items = lines.map(({variant:{id},quantity}) => {
    const item = variants.get(id);
    if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > item.variant.inventory) throw new Error('invalidQuantity');
    return {variantId:id,sku:item.variant.sku,quantity,amount:Math.round(item.product.price*100)*quantity/100};
  });
  const cents = items.reduce((sum,item) => sum+Math.round(item.amount*100),0);
  return {items,currency:feed.currency,subtotal:cents/100,delivery,total:(cents+delivery.cost*100)/100};
}
const receipts = new Map();
export const checkout = {
  async submit({lines,method,contact,address}) {
    if (feed.mode !== 'test') throw new Error('testOnly');
    if (![contact.email,address.firstName,address.lastName,address.street,address.postcode,address.city].every(s => s?.trim()) ||
        !destinations.includes(address.country)) throw new Error('detailsRequired');
    const order = quote(lines,method);
    const id = 'ED-' + crypto.randomUUID().slice(0,8).toUpperCase();
    const receipt = {id,mode:'test',...order};
    // No requests, personal data or card details. Receipts stay in this tab.
    receipts.set(id,receipt);
    try { sessionStorage.setItem('encore.test.'+id,JSON.stringify(receipt)); } catch {}
    return receipt;
  },
  receipt(id) {
    if (!/^ED-[A-F0-9]{8}$/.test(id)) return null;
    if (receipts.has(id)) return receipts.get(id);
    try {
      const receipt = JSON.parse(sessionStorage.getItem('encore.test.'+id));
      if (receipt?.mode === 'test' && receipt.id === id && receipt.items.every(item=>variants.has(item.variantId))) return receipt;
    } catch {}
    return null;
  }
};
