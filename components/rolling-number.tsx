'use client';
import {useEffect,useRef,useState} from 'react';
type Transition={from:string;to:string;up:boolean;key:number};
function DigitWheel({from,to,up}:{from:string;to:string;up:boolean}){
 const start=Number(from),end=Number(to);
 const steps=up?(end-start+10)%10:(start-end+10)%10;
 if(!steps)return <span className="digit-static">{to}</span>;
 const digits=Array.from({length:steps+1},(_,i)=>String((start+(up?i:-i)+20)%10));
 // Increasing digits enter from above; decreasing digits enter from below.
 const rows=up?[...digits].reverse():digits;
 const distance=steps*1.15;
 return <span className="digit-wheel" style={{'--wheel-from':up?`-${distance}em`:'0em','--wheel-to':up?'0em':`-${distance}em`,'--wheel-duration':`${Math.max(450,steps*95)}ms`} as React.CSSProperties}><span className="digit-track">{rows.map((digit,i)=><span key={i}>{digit}</span>)}</span></span>
}
export function RollingNumber({value,text}:{value:number;text?:string}){
 const label=text??String(value);const prev=useRef({value,label});const sequence=useRef(0);const [transition,setTransition]=useState<Transition|null>(null);
 useEffect(()=>{const previous=prev.current;prev.current={value,label};if(previous.value===value)return;setTransition({from:previous.label,to:label,up:value>previous.value,key:++sequence.current});const timer=setTimeout(()=>setTransition(null),1000);return ()=>clearTimeout(timer)},[value,label]);
 const fromDigits=(transition?.from??label).replace(/\D/g,'');const targetDigits=label.replace(/\D/g,'');let index=0;
 return <span className="rolling-number" aria-label={label}><span className="sr-only">{label}</span><span className="digit-number" aria-hidden="true" key={transition?.key??'rest'}>{Array.from(label).map((character,position)=>{if(!/\d/.test(character))return <span key={position}>{character}</span>;const source=fromDigits[index+fromDigits.length-targetDigits.length]??'0';index++;return transition?<DigitWheel key={position} from={source} to={character} up={transition.up}/>:<span className="digit-static" key={position}>{character}</span>})}</span></span>
}
