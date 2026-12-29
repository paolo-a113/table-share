const SUBTOTAL=/\b(?:sub ?total|subtotale?|sous total|zwischensumme|base imponible)\b/;
const TOTAL=/\b(?:total|totale|gesamt|gesamtbetrag|summe|amount due|balance due|a pagar|a payer)\b/;
const CATEGORY=/\b(?:food|drinks?|beverages?|bar|kitchen|dessert|lunch|dinner|section)\b/;
// Keep receipt interpretation separate from OCR so it can be checked deterministically.
export function parseReceipt(text: string) {
 let items: {name:string;cents:number}[]=[];
 let tax=0,tip=0,total=0,pending='',finished=false;
 const warnings:string[]=[];
 // A stray OCR symbol must not change the currency: require an ISO code, or the symbol beside at least two amounts.
 const evidence={CHF:0,EUR:0,GBP:0,USD:0};
 for(const code of text.match(/\b(?:CHF|EUR|GBP|USD)\b/gi)||[])evidence[code.toUpperCase() as keyof typeof evidence]+=3;
 for(const [code,symbol] of [['EUR','€'],['GBP','£'],['USD','$']] as const)evidence[code]+=(text.match(new RegExp('(?:\\'+symbol+'\\s?\\d|\\d\\s?\\'+symbol+')','g'))||[]).length;
 const ranked=(Object.entries(evidence) as [keyof typeof evidence,number][]).sort((x,y)=>y[1]-x[1]);
 const currency=ranked[0][1]>=2&&ranked[0][1]>ranked[1][1]?ranked[0][0]:undefined;
 for(const raw of text.split('\n')) {
  const line=raw.trim().replace(/[|]/g,' ').replace(/\s+/g,' ');
  if(!line) {pending='';continue;}
  if(/suggested|recommended|tip guide|gratuity guide/i.test(line)){finished=true;continue;}
  // Only correct OCR letter/digit confusion inside the terminal amount.
  const match=line.match(/^(.*?)\s+([$€£]?\s*\d[\d.,]*[.,][\dOoIl]{2}|[$€£]\s*\d+)\s*(?:CHF|EUR|USD|GBP|[$€£]|[A-Z])?\s*$/);
  const alone=line.match(/^([$€£]?\s*\d[\d.,]*[.,][\dOoIl]{2})\s*[$€£]?$/);
  if(!match&&!alone){
   pending=/[a-z]/i.test(line)&&!/(receipt|invoice|server|table|date|time|thank|tel|www|address|guest|order|check|subtotal|total|tax|vat|iva|tip|service)/i.test(line)&&line.length<=100?line:'';
   continue;
  }
  const label=(match?.[1]||pending).trim();pending='';
  const token=(match?.[2]||alone?.[1]||'').replace(/[$€£\s]/g,'').replace(/[Oo]/g,'0').replace(/[Il]/g,'1');
  const split=Math.max(token.lastIndexOf('.'),token.lastIndexOf(','));
  const cents=split<0?Number(token)*100:Number(token.slice(0,split).replace(/[.,]/g,''))*100+Number(token.slice(split+1));
  if(!label||!Number.isSafeInteger(cents)||cents<0||cents>10000000)continue;
  // OCR often garbles summary labels (Sub-Total, T0TAL, Subtota1), so match a normalized form anywhere in the label.
  const key=label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[a-z0-9|]+/g,w=>/[a-z]/.test(w)?w.replace(/0/g,'o').replace(/[1|]/g,'l'):w).replace(/[^a-z\s]/g,' ').replace(/\s+/g,' ').trim();
  if(/^(?:(?:total|your|you)\s+)?(?:discount|savings?|saved)\b|\b(?:discount|coupon)\b/.test(key)){warnings.push('A discount was detected. Check the item prices against the receipt.');continue;}
  if(SUBTOTAL.test(key)||/^(?:cash|change|visa|mastercard|amex|paid|payment|tender|balance(?!\s+due))\b/.test(key))continue;
  const hasTax=/\b(?:tax|vat|iva|mwst|tva)\b/.test(key);
  if(TOTAL.test(key)&&!(hasTax&&!/\bincl/.test(key))){
   total=Math.max(total,cents);
   if(!CATEGORY.test(key))finished=true;
   continue;
  }
  if(hasTax){
   if(/included|inclusive|incl\.?/i.test(label)){warnings.push('Tax is included on this receipt; it was not added again.');continue;}
   tax+=cents;continue;
  }
  if(/^(?:tip|gratuity|service\s*(?:charge|fee))\b/i.test(label)){tip+=cents;continue;}
  if(finished||/^(?:auth|ref|card|terminal|merchant|transaction)\b/i.test(label))continue;
  // A receipt's rightmost amount is the line total, not the unit price.
  let name=label.replace(/\s+(?:CHF|EUR|USD|GBP)\s*:?$/i,'').replace(/\s+(?:[@àáa]\s*)?[$€£]?\d+[.,]\d{2}\s*$/i,'').trim();
  const quantity=name.match(/^(\d{1,2})\s*(?:x\s*|\s+)(.+)$/i);
  if(quantity){name=`${quantity[2]} × ${quantity[1]}`;}
  // OCR noise such as "|", "ee" or "— —" is not a dish: require real words, not stray marks.
  const letters=(name.match(/[a-zÀ-ž]/gi)||[]).length,visible=name.replace(/\s/g,'').length;
  if(cents>0&&letters>=3&&letters*2>=visible)items.push({name,cents});
 }
 // A subtotal or total that slipped through as a dish would inflate the bill; drop such lines only when doing so makes the receipt add up exactly.
 if(total&&items.reduce((n,i)=>n+i.cents,0)+tax+tip!==total){
  const found=new Set<number>();let running=0;
  items.forEach((item,i)=>{if((i>=2&&item.cents===running)||item.cents===total||item.cents===total-tax-tip)found.add(i);running+=item.cents});
  const candidates=[...found].slice(0,10);let best:number[]|undefined;
  for(let mask=1;mask<1<<candidates.length;mask++){
   const drop=candidates.filter((_,b)=>mask&(1<<b));
   if(best&&drop.length>=best.length)continue;
   if(items.reduce((n,item,i)=>drop.includes(i)?n:n+item.cents,0)+tax+tip===total)best=drop;
  }
  if(best){items=items.filter((_,i)=>!best!.includes(i));warnings.push('A line that looked like a subtotal or total was removed from the items.');}
 }
 const calculated=items.reduce((sum,item)=>sum+item.cents,0)+tax+tip;
 if(total&&calculated!==total)warnings.push('The detected items do not match the receipt total. Review missing items, discounts, and included tax.');
 return {items,tax,tip,total,currency,warnings:[...new Set(warnings)]};
}
