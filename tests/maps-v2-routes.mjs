import assert from 'node:assert/strict';
import {THEMES,walkable,nodeAllowed,nearestWalkable,worldPoint,stepAllowed} from '../js/maps-v2-scene.js';
for(const theme of Object.values(THEMES)){
 const start=nearestWalkable(theme.kind,theme.kind==='forest'?'gf_15_9':'gf_8_8'), queue=[start], visited=new Set(queue);
 while(queue.length){const [,r,c]=queue.shift().split('_').map(Number);for(const [a,b] of [[r+1,c],[r-1,c],[r,c+1],[r,c-1]]){const id='gf_'+a+'_'+b;if(!visited.has(id)&&stepAllowed(theme.kind,'gf_'+r+'_'+c,id)){visited.add(id);queue.push(id)}}}
 let total=0;for(let r=0;r<19;r++)for(let c=0;c<19;c++)if(walkable(theme.kind,r,c))total++;
 assert.equal(visited.size,total,theme.kind+' has disconnected nodes');
 assert(nodeAllowed(theme.kind,start));assert(!nodeAllowed(theme.kind,'gf_0_0'));assert(!nodeAllowed(theme.kind,'bad'));assert(Number.isFinite(worldPoint(start,theme.kind).x));
 console.log(theme.kind+': '+total+' connected nodes, spawn '+start);
}

// Forest edges are bidirectional; a movement can never jump a cell.
import {forestNodes,forestEdges} from '../js/maps-v2-forest-nav.js';
for(const [id,neighbors] of Object.entries(forestEdges)){for(const n of neighbors){assert(forestNodes[n]);assert(forestEdges[n].includes(id));const a=forestNodes[id],b=forestNodes[n];assert.equal(Math.abs(a.r-b.r)+Math.abs(a.c-b.c),1);assert(Math.abs(a.y-b.y)<.3)}}
console.log('Forest edge contract verified');
