import assert from 'node:assert/strict';
import {installBrowserPinchGuard} from '../dist/pinch-zoom.js';
const handlers={},area={contains:target=>target==='pdf'};
const root={addEventListener(type,fn,options){assert.equal(options.passive,false);assert.equal(options.capture,true);handlers[type]=fn;}};
installBrowserPinchGuard(root,area);
function fire(type,extra={}){const e={cancelable:true,preventDefault(){this.prevented=true},...extra};handlers[type](e);return e;}
for(const type of ['touchstart','touchmove']){
 assert.equal(fire(type,{touches:[{},{}]}).prevented,true);
 assert.equal(fire(type,{touches:[{}]}).prevented,undefined);
 assert.equal(fire(type,{touches:[{},{}],cancelable:false}).prevented,undefined);
}
for(const type of ['gesturestart','gesturechange'])assert.equal(fire(type).prevented,true);
assert.equal(fire('wheel',{ctrlKey:true,target:'menu'}).prevented,true);
assert.equal(fire('wheel',{ctrlKey:true,target:'pdf'}).prevented,undefined);
assert.equal(fire('wheel',{ctrlKey:false,target:'menu'}).prevented,undefined);
console.log('Mobile viewport guard: multitouch and Safari gestures intercepted; single touch and PDF trackpad events preserved.');
