const fs=require("node:fs"),assert=require('node:assert/strict'),game=require('./build.cjs');
const ctx=new Proxy({getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})},{get(o,k){return o[k]||(()=>ctx)}});
const stub=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},getContext:()=>ctx,replaceChildren(){},querySelectorAll(){return [stub(),stub(),stub(),stub(),stub(),stub()]},querySelector(){return stub()},remove(){},addEventListener(){},appendChild(){}});
const dom={getElementById:stub,createElement:stub,body:stub()};
const saves=new Map();
new Function('document','assert','localStorage','return '+game.replace("/*CHECKS*/",()=>fs.readFileSync(__dirname+"/checks.txt","utf8"))+'return hustle(true)})();')(dom,assert,{getItem:key=>saves.get(key),setItem:(k,v)=>saves.set(k,v)}).catch(e=>{console.error(e);process.exitCode=1})
