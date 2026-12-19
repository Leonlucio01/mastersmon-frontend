import assert from 'node:assert/strict';
import {THEMES,walkable,nodeAllowed,nearestWalkable,worldPoint} from '../js/maps-v2-scene.js';
for(const theme of Object.values(THEMES)){
 const start=nearestWalkable(theme.kind,'gf_8_8'), queue=[start], visited=new Set(queue);
 while(queue.length){const [,r,c]=queue.shift().split('_').map(Number);for(const [a,b] of [[r+1,c],[r-1,c],[r,c+1],[r,c-1]]){const id='gf_'+a+'_'+b;if(!visited.has(id)&&walkable(theme.kind,a,b)){visited.add(id);queue.push(id)}}}
 let total=0;for(let r=0;r<19;r++)for(let c=0;c<19;c++)if(walkable(theme.kind,r,c))total++;
 assert.equal(visited.size,total,theme.kind+' has disconnected nodes');
 assert(nodeAllowed(theme.kind,start));assert(!nodeAllowed(theme.kind,'gf_0_0'));assert(!nodeAllowed(theme.kind,'bad'));assert(Number.isFinite(worldPoint(start).x));
 console.log(theme.kind+': '+total+' connected nodes, spawn '+start);
}
