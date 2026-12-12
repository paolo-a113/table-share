// Zelle has no payment link, so we only validate the recipient and show it for copying into the bank app.
export function zelleRecipient(input:string){
 const raw=input.trim();if(!raw)return '';
 if(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw)&&raw.length<=254)return raw.toLowerCase();
 const digits=raw.replace(/[\s().-]/g,'').replace(/^\+?1(?=\d{10}$)/,'');
 if(/^\d{10}$/.test(digits))return digits;
 throw Error('Enter a Zelle email address or 10-digit US phone number.');
}
export function formatZelle(value:string){return /^\d{10}$/.test(value)?`(${value.slice(0,3)}) ${value.slice(3,6)}-${value.slice(6)}`:value}
