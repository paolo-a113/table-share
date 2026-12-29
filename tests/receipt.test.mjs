import assert from 'node:assert/strict';
import {parseReceipt} from '../lib/receipt.ts';
const receipt=`Berghotel
Grosse Scheidegg
3818 Grindelwald
Familie R. Müller
Rech.Nr. 4572 30.07.2007/13:29:17
Bar Tisch 7/01
2xLatte Macchiato à 4.50 CHF 9.00
1xGloki à 5.00 CHF 5.00
1xSchweinschnitzel à 22.00 CHF 22.00
1xChässpätzli à 18.50 CHF 18.50
Total : CHF 54.50
Incl. 7.6% MwSt 54.50 CHF: 3.85
Entspricht in Euro 36.33 EUR
Es bediente Sie: Ursula`;
const result=parseReceipt(receipt);
assert.deepEqual(result.items,[{name:'Latte Macchiato × 2',cents:900},{name:'Gloki × 1',cents:500},{name:'Schweinschnitzel × 1',cents:2200},{name:'Chässpätzli × 1',cents:1850}]);
assert.equal(result.total,5450);assert.equal(result.tax,0);assert.equal(result.tip,0);assert.equal(result.currency,'CHF');
assert.equal(result.items.reduce((n,i)=>n+i.cents,0),result.total);
const simple=parseReceipt('2 Burger 12.00 24.00\nSoup\n5.00\nTax 2.90\nTOTAL 31.90\nSuggested tip 6.00');
assert.equal(simple.items.length,2);assert.equal(simple.tax,290);assert.equal(simple.tip,0);assert.equal(simple.total,3190);
for(const label of ['Subtotal','Sub Total','Sub-Total','SUB TOTAL:','Sub.Total','Subtota1','Food Subtotal','Order Total','Check Total','Total Due','TOTAL:','Total (USD)','T0TAL','Amount Due','- Subtotal','Base imponible','Total a pagar','Net Total','Grand Total']){
 const r=parseReceipt(`Burger 10.00\nFries 5.00\n${label} 15.00\nTax 1.00`);
 assert.deepEqual(r.items.map(i=>i.name),['Burger','Fries'],label);assert.equal(r.tax,100,label);
}
const triple=parseReceipt('Burger 10.00\nFries 5.00\nWine 20.00\nSubtotal 35.00\nTax 3.00\nTip 7.00\nTotal 45.00');
assert.equal(triple.items.reduce((n,i)=>n+i.cents,0)+triple.tax+triple.tip,triple.total);assert.equal(triple.items.length,3);
const unknown=parseReceipt('Burger 10.00\nFries 5.00\nWine 20.00\nZwischenbetrag 35.00\nTax 3.00\nTotal 38.00');
assert.deepEqual(unknown.items.map(i=>i.name),['Burger','Fries','Wine']);assert.ok(unknown.warnings.some(w=>/removed/i.test(w)));
const same=parseReceipt('Beer 5.00\nBeer 5.00\nWine 10.00\nTax 2.00\nTotal 22.00');
assert.equal(same.items.length,3);assert.deepEqual(same.warnings,[]);
const savings=parseReceipt('Burger 10.00\nFries 5.00\nTotal savings 2.00\nTotal 15.00');
assert.equal(savings.total,1500);assert.equal(savings.items.length,2);
assert.equal(parseReceipt('Burger $10.00\nFries $5.00\nCafé €1.00\nTotal $16.00').currency,'USD');
assert.equal(parseReceipt('Burger 10.00\nFries 5.00\nTotal 15.00 €').currency,undefined);
assert.equal(parseReceipt('Burger € 10,00\nFries € 5,00\nTotal € 15,00').currency,'EUR');
assert.equal(parseReceipt('Burger 10.00\nFries 5.00\nTotal GBP 15.00').currency,'GBP');
assert.equal(parseReceipt('Burger 10.00\nFries 5.00').currency,undefined);
// OCR noise must not become dishes.
const noisy=parseReceipt(['Burger 10.00','| 1.00','ee 2.00','— — 3.00','. 4.00','Fries 5.00','x1 6.00','Pho 9.00','Total 24.00'].join('\n'));
assert.deepEqual(noisy.items.map(i=>i.name),['Burger','Fries','Pho'],'junk lines are ignored, short real names are kept');
const many=parseReceipt(Array.from({length:200},()=>'|| 0.00').concat(['Salad 8.00','Total 8.00']).join('\n'));
assert.deepEqual(many.items.map(i=>i.name),['Salad'],'200 junk lines produce no dishes');
console.log('Receipt regression checks passed');
