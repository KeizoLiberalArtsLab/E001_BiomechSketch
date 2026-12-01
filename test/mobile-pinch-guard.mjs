import assert from 'node:assert/strict';
import {installBrowserPinchGuard} from '../dist/pinch-zoom.js';
let handler;
installBrowserPinchGuard({addEventListener(type,fn,options){assert.equal(type,'touchmove');assert.equal(options.passive,false);handler=fn;}});
for(const count of [1,2,3]){const e={touches:Array(count).fill({}),cancelable:true,preventDefault(){this.prevented=true}};handler(e);assert.equal(!!e.prevented,count>1);}
console.log('Native pinch guard cancels multitouch without cancelling single-finger actions.');
