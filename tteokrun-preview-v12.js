/* V12 administrator-only R10: continuous route edges, safe pit transitions, proportionate boards. */
window.TteokRunEngineV12=(function(){
"use strict";
const G=244,PX=112,STEP=1000/60,MAX_LOG=200000,SHIELD_TICKS=120,MAGNET_TICKS=300,DOUBLE_TICKS=300,MAX_GROUP=7,FOOD_POINTS=100,FEVER_GOAL=70000,FEVER_TICKS=480,FEVER_G=218,FEVER_RECOVERY=240,FEVER_COOLDOWN=0;
const foods=Object.freeze([["떡","#fff0d3",100],["파","#9bd68a",150],["계란","#f8cf65",200],["고기","#e5a18b",300]].map(Object.freeze));
const speed=t=>5.8*(1+2*Math.min(1,t/10800)),level=t=>Math.min(10,1+Math.floor(t/1200)),velocity=s=>Math.min(speed(10800),speed(s.levelTicks)*(s.fever?1.65:1));
function rng(s){s.rand^=s.rand<<13;s.rand^=s.rand>>>17;s.rand^=s.rand<<5;return(s.rand>>>0)/4294967296}
function make(seed){return {rand:seed|0,t:0,levelTicks:0,sincePot:0,sinceLadle:0,gasCooldown:0,y:G,vy:0,prev:0,hp:3,items:0,bonusItems:0,ingredientScore:0,bonusScore:0,score:0,inv:0,objs:[],dead:false,world:0,drop:false,shield:0,shields:0,blockedHits:0,magnet:0,magnets:0,double:0,doubles:0,heals:0,healed:0,magnetItems:0,nextSpecial:780,bag:[],gauge:0,fever:0,fevers:0,feverItems:0,feverScore:0,feverRoundScore:0,cursor:330,feverCursor:0,ground:G,pickups:[],gasHits:0,recovery:0,feverCooldown:0,falling:false,fell:false}}
function special(s){if(!s.bag.length){s.bag=["shield","heal","magnet","double"];for(let i=s.bag.length-1;i>0;i--){const j=Math.floor(rng(s)*(i+1));[s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]]}}return s.bag.pop()}
function ingredient(s){const r=rng(s);return r<.70?0:r<.86?1:r<.96?2:3}
const collectible=o=>o.type==="food"||["shield","heal","magnet","double"].includes(o.type);
function clearFood(s,x,y,size,fever=false,slideLane=false){const pad=fever?5:9,top=y-size/2;for(const o of s.objs){if(o.gone||o.x+o.w+pad<x||o.x-pad>x+size)continue;if(o.type==="pit"){if(top+size>G-12)return false;continue}if(collectible(o)){if(overlap(x-pad,top-pad,size+2*pad,size+2*pad,o.x,o.y,o.w,o.h))return false;continue}if(o.type==="surf"){if(top+size>o.y+(slideLane?1:-5))return false;continue}if(o.type==="ladle"||o.type==="shelf"||o.type==="gasSpoon"){if(top<(o.type==="gasSpoon"?o.floorY-30:o.y+o.h)+(slideLane?-1:3))return false;continue}if(overlap(x-13,top-5,size+26,size+10,o.x,o.y-22,o.w,o.h+22))return false}return true}
function food(s,x,y,fever=false,rare=false,small=false,route=false){const f=rare?1+Math.floor(rng(s)*3):ingredient(s),eligible=!route&&!fever&&!small&&s.t>=s.nextSpecial&&y>=G-110&&clearFood(s,x-7,y,44);let type="food",size=eligible?44:30,xx=x+(30-size)/2;if(!clearFood(s,xx,y,size,fever,small)){if(size!==44||!clearFood(s,x,y,30,fever))return;size=30;xx=x}if(size===44){type=special(s);s.nextSpecial=s.t+840+Math.floor(rng(s)*420)}s.objs.push({x:xx,y:y-size/2,w:size,h:size,type,f,fever})}
const foodPitch=v=>Math.max(46,Math.min(56,Math.round(v*3.5)));
function lane(s,from,to,y,spacing,small=false){
 if(to<=from)return;
 const pitch=Math.max(46,spacing),first=Math.ceil((s.world+from-1e-6)/pitch)*pitch-s.world;
 if(first>=to){if(to-from>=25)food(s,(from+to)/2,y,false,false,small);return}
 for(let x=first;x<to;x+=pitch)food(s,x,y,false,false,small)
}
const overhead=t=>t==="ladle"||t==="shelf";
function dimensions(type,v,lv){
 if(type==="pot")return [lv>=5?62:48,45,G-45];
 if(type==="dropBoard"||type==="board")return [Math.round(Math.max(165,Math.min(260,v*18))),34,G-34];
 if(type==="ladle")return [52,G-30,0];
 if(type==="shelf")return [Math.round(Math.min(340,Math.max(205,v*18))),G-30,0];
 return [Math.round(v*(lv>=7?27:24)),56,G];
}
function putObstacle(s,type,x,v,lv,combo=false,chain=0){
 const [w,h,y]=dimensions(type,v,lv),o={x,y,w,h,type:type==="dropBoard"?"board":type,combo,chain,spawnLevel:lv,diveGate:type==="dropBoard"};s.objs.push(o);return o
}
function bridgeFood(s,o,v,spacing){
 const x=o.x,w=o.w;
 if(o.type==="pit"){
   const center=x+w/2,flight=42,n=Math.max(6,Math.round(v*flight/spacing));
   for(let i=0;i<=n;i++){const k=flight*i/n,rise=Math.max(0,13.8*k-.32*k*(k+1));food(s,center+(k-flight/2)*v-15,G-24-rise,false,false,false,true)}
 }else if(o.type==="pot"||(o.type==="board"&&!o.diveGate)){
   // A single readable arch for normal jump obstacles.
   const center=x+w/2,flight=42,k0=0,k1=42;
   const n=Math.max(4,Math.floor((k1-k0)*v/spacing));
   for(let i=0;i<=n;i++){const k=k0+(k1-k0)*i/n,rise=Math.max(0,13.8*k-.32*k*(k+1));food(s,center+(k-flight/2)*v-15,G-24-rise,false,false,false,true)}
 }else if(overhead(o.type)){
   const pitch=Math.max(39,Math.min(46,Math.round(v*2.7)));lane(s,x-42,x+w+27,G-15,pitch,true)
 }else if(o.diveGate){
   // Ascending and upper arc only. Leave the forced dive/slide exit unobstructed.
   const takeoff=x-v*10,k0=0,k1=Math.min(29,10+w/v+2),n=Math.max(4,Math.floor((k1-k0)*v/spacing));
   for(let i=0;i<=n;i++){const k=k0+(k1-k0)*i/n,rise=Math.max(0,13.8*k-.32*k*(k+1));food(s,takeoff+v*k-15,G-24-rise,false,false,false,true)}
 }
}
function courseGap(prev,next,v){
 if(prev==="dropBoard"&&overhead(next))return Math.round(29+v*7);
 if(overhead(prev)&&next==="pit")return Math.round(29+v*22);
 if(prev==="pit"&&overhead(next))return Math.round(29+v*22);
 if(prev==="pot"||prev==="board")return Math.round(29+v*(overhead(next)?28:37));
 if(next==="pot"||next==="board")return Math.round(29+v*(overhead(prev)?20:36));
 if(overhead(prev)&&overhead(next))return Math.round(Math.max(48,v*5));
 if(overhead(prev))return Math.round(29+v*11);
 if(overhead(next))return Math.round(29+v*17);
 return Math.round(29+v*28)
}
function gasCourse(s,start,v,lv){
 const spacing=foodPitch(v),first=start+Math.max(150,v*18),tops=lv>=9?[G-112,G-86,G-60,G-34]:[G-100,G-70,G-40],segs=[];
 let x=first;
 for(let i=0;i<tops.length;i++){
   const w=Math.round(v*(lv>=9?(i%2===0?60:47):40)),o={type:"surf",x,y:tops[i],w,h:22,spawnLevel:lv,stair:true};s.objs.push(o);segs.push(o);
   if(lv>=9&&i%2===0){const sx=x+Math.round(v*42),floorY=tops[i];s.objs.push({type:"gasSpoon",x:sx,y:0,w:54,h:floorY-78,floorY,spawnLevel:lv,stair:true})}
   x+=w
 }
 lane(s,start,first-35,G-24,spacing);
 for(const o of segs){
   const spoon=s.objs.find(q=>q.type==="gasSpoon"&&q.x>=o.x&&q.x<o.x+o.w);
   if(spoon){
     lane(s,o.x+24,spoon.x-35,o.y-27,spacing);
     lane(s,spoon.x-37,spoon.x+spoon.w+24,o.y-15,46,true);
     lane(s,spoon.x+spoon.w+24,o.x+o.w-28,o.y-27,spacing);
   }else lane(s,o.x+24,o.x+o.w-28,o.y-27,spacing)
 }
 const finish=x+Math.max(130,v*22);lane(s,x+25,finish,G-24,spacing);stitchEdges(s,start,finish,spacing);return finish
}
function generate(s,v){
 const lv=level(s.levelTicks),start=s.cursor,a=rng(s),b=rng(s),spacing=foodPitch(v);let type="food";
 const probability=[0,.36,.44,.52,.60,.66,.70,.74,.78,.82,.86][lv];
 if(s.levelTicks>240&&!s.recovery&&a<probability){
   const pool=["pot","ladle","pot"];if(lv>=2)pool.push("pit","pit");if(lv>=3)pool.push("board","shelf","board");
   if(lv>=5)pool.push("combo","combo","combo","combo","combo");
   if(lv>=7){pool.push("pot","pot","ladle","ladle","ladle");if(!s.gasCooldown)pool.push("surf","surf")}
   type=pool[Math.floor(b*pool.length)];
   if(lv>=7&&s.sincePot>=4&&s.sincePot>=s.sinceLadle)type="pot";
   else if(lv>=7&&s.sinceLadle>=4)type="ladle";
 }
 if(type==="food"){const w=Math.max(150,v*(lv<=2?30:lv<=4?24:lv<=6?18:14));lane(s,start,start+w,G-24,spacing);s.cursor=start+w;return}
 if(type==="surf"){s.sincePot++;s.sinceLadle++;s.gasCooldown=2;s.cursor=gasCourse(s,start,v,lv);return}
 let types=[type];
 if(type==="combo"){
   const patterns=[
    ["dropBoard","ladle"],["pot","ladle"],["board","shelf"],["pit","board"],["shelf","pit"],
    ["ladle","dropBoard","shelf"],["pot","shelf","pit"],["pit","ladle","pot"],["board","pot","shelf"],["dropBoard","ladle","pit"],
    ["pit","dropBoard","ladle","pot"],["dropBoard","ladle","pit","shelf"],["pot","ladle","board","shelf"],["shelf","pit","dropBoard","ladle"],["ladle","board","pit","shelf"]
   ];
   const pick=lv>=7&&rng(s)<.48?10+Math.floor(rng(s)*5):Math.floor(rng(s)*patterns.length);types=patterns[pick];
 }
 s.sincePot=types.includes("pot")?0:s.sincePot+1;s.sinceLadle=types.includes("ladle")?0:s.sinceLadle+1;s.gasCooldown=Math.max(0,s.gasCooldown-1);
 const group=[];let x=start+Math.max(82,(types[0]==="pot"||types[0]==="board")?v*18+32:types[0]==="dropBoard"?v*10+32:v*(types[0]==="pit"?18:9)+(types[0]==="pit"?32:0));
 for(let i=0;i<types.length;i++){
   const o=putObstacle(s,types[i],x,v,lv,types.length>1,types.length);group.push(o);x=o.x+o.w;
   if(i+1<types.length)x+=courseGap(types[i],types[i+1],v)
 }
 const first=group[0],last=group[group.length-1];
 const normalJump=o=>o.type==="pot"||(o.type==="board"&&!o.diveGate)||o.type==="pit";
 const arcMargin=o=>Math.max(10,Math.ceil(v*21-o.w/2+15));
 const before=o=>normalJump(o)?arcMargin(o):o.diveGate?Math.round(v*10)+15:overhead(o.type)?42:38;
 const after=o=>normalJump(o)?arcMargin(o):overhead(o.type)?27:34;
 // Place the reserved obstacle paths first so grid endpoints cannot erase them.
 for(const o of group)bridgeFood(s,o,v,spacing);
 lane(s,start,first.x-before(first),G-24,spacing);
 for(let i=0;i+1<group.length;i++){
   const o=group[i],next=group[i+1];lane(s,o.x+o.w+after(o),next.x-before(next),G-24,spacing)
 }
 const rest=[0,68,57,47,38,31,27,24,22,20,18][lv];
 const finish=last.x+last.w+Math.max(after(last)+spacing,Math.round(v*rest));
 lane(s,last.x+last.w+after(last),finish,G-24,spacing);
 stitchEdges(s,start,finish,spacing);
 s.cursor=finish;
}
function stitchEdges(s,start,end,spacing){
 const row=s.objs.filter(o=>collectible(o)&&!o.gone&&o.x+o.w/2>=start-spacing&&o.x+o.w/2<=end+spacing).sort((a,b)=>a.x+a.w/2-b.x-b.w/2);
 for(let i=1;i<row.length;i++){
   const a=row[i-1],b=row[i],ax=a.x+a.w/2,bx=b.x+b.w/2,ay=a.y+a.h/2,by=b.y+b.h/2,gap=bx-ax;
   if(gap<=spacing*1.42||gap>spacing*3.2||Math.abs(ay-by)>42)continue;
   // Do not bridge the air gap under a reserved arc or through a hazard.
   const n=Math.ceil(gap/spacing);
   for(let j=1;j<n;j++){const q=j/n,y=ay+(by-ay)*q;food(s,ax+gap*q-15,y,false,false,y>=G-16,true)}
 }
}
function overlap(x,y,w,h,X,Y,W,H){return x<X+W&&x+w>X&&y<Y+H&&y+h>Y}
function fillFever(s,v){const spacing=Math.max(66,Math.round(v*3.1));while(s.feverCursor<950){const x=s.feverCursor,i=Math.round((s.world+x)/spacing);for(let row=0;row<3;row++)food(s,x+(row===1?spacing*.5:0),FEVER_G-25-row*55,true,(i+row*3)%7===0);s.feverCursor+=spacing}}
function step(s,mask){if(s.dead)return;const oldScore=s.score,wasFever=s.fever>0;s.pickups=[];s.t++;if(!wasFever)s.levelTicks++;const v=velocity(s),jump=!!(mask&1),slide=!!(mask&2),base=s.fever?FEVER_G:G;s.world+=v;s.cursor-=v;s.feverCursor-=v;for(const o of s.objs){o.x-=v;if(o.type==="gasSpoon"){const d=Math.abs(o.x+o.w/2-(PX+19));const lift=48*Math.max(0,Math.min(1,(d-v*6)/(v*16)));o.h=o.floorY-30-lift;}}
let floor=base;for(const o of s.objs)if(o.type==="surf"&&PX+30>o.x&&PX+5<o.x+o.w&&s.y<=o.y+.2)floor=Math.min(floor,o.y);
const overPit=!s.fever&&s.objs.some(o=>o.type==="pit"&&PX+19>=o.x&&PX+19<o.x+o.w);const grounded=!overPit&&!s.falling&&s.y>=floor-.1&&s.y<=floor+.2;if(jump&&!(s.prev&1)&&grounded&&!slide){s.vy=-13.8;s.y=floor-.1}if(slide&&s.y<floor-.1){s.vy=Math.max(15,s.vy+2.5);s.drop=true}const oldY=s.y;s.prev=mask;s.vy+=.64;s.y+=s.vy;
for(const o of s.objs)if(o.type==="surf"&&PX+30>o.x&&PX+5<o.x+o.w&&oldY<=o.y+.2&&s.y>=o.y&&s.vy>=0){s.y=o.y;s.vy=0;s.drop=false;floor=o.y;break}
if(s.y>=base){if(overPit||s.falling){s.falling=true;if(s.y>=G+14){s.hp=0;s.fell=true;s.dead=true}}else{s.y=base;s.vy=0;s.drop=false;floor=base}}s.ground=floor;
if(s.inv>0)s.inv--;if(s.shield>0)s.shield--;if(s.magnet>0)s.magnet--;if(s.double>0)s.double--;
if(s.fever>0)fillFever(s,v);else{if(s.recovery>0)s.recovery--;while(s.cursor<960)generate(s,v)}
const ph=slide&&Math.abs(s.y-floor)<.2?24:60,py=s.y-ph;
for(const o of s.objs){if(s.dead)break;if(o.gone||o.type==="pit")continue;let contact=overlap(PX+5,py+3,29,ph-5,o.x,o.y,o.w,o.h);if(o.type==="surf"){contact=!o.hit&&PX+34>o.x&&PX+5<o.x+o.w&&s.y>o.y+4;if(!contact)continue;o.hit=true;if(s.shield>0)s.blockedHits++;else if(s.inv===0){s.hp--;s.gasHits++;s.inv=65;if(s.hp<=0){s.dead=true;break}}continue}
const attract=o.type==="food"&&!s.fever&&s.magnet>0&&Math.abs(o.x+o.w/2-(PX+19))<=150&&Math.abs(o.y+o.h/2-(py+ph/2))<=160;if(!contact&&!attract)continue;o.gone=true;
if(o.type==="food"){const pts=foods[o.f][2],bonus=s.double>0?pts:0;s.items++;s.ingredientScore+=pts;if(bonus){s.bonusItems++;s.bonusScore+=bonus}if(attract&&!contact&&s.magnet>0&&!s.fever)s.magnetItems++;s.pickups.push({f:o.f,points:pts+bonus});if(s.fever){s.feverItems++;s.feverScore+=pts+bonus;s.feverRoundScore+=pts+bonus}}
else if(o.type==="shield"){s.shield=SHIELD_TICKS;s.shields++}else if(o.type==="heal"){s.heals++;if(s.hp<3){s.hp++;s.healed++}}else if(o.type==="magnet"){s.magnet=MAGNET_TICKS;s.magnets++}else if(o.type==="double"){s.double=DOUBLE_TICKS;s.doubles++}else if(s.shield>0)s.blockedHits++;else if(s.inv===0){s.hp--;s.inv=65;if(s.hp<=0){s.dead=true;break}}}
s.objs=s.objs.filter(o=>o.x+o.w>-30&&!o.gone);
 s.score=Math.floor(s.t/6)+s.ingredientScore+s.bonusScore;
 if(!wasFever)s.gauge=Math.min(FEVER_GOAL,s.gauge+Math.max(0,s.score-oldScore));
 if(s.fever){s.fever--;if(!s.fever){s.objs=[];s.cursor=PX+105;s.recovery=FEVER_RECOVERY;s.y=Math.min(s.y,G);s.ground=G}}
 else if(!s.dead&&!s.falling&&s.gauge>=FEVER_GOAL){s.fever=FEVER_TICKS;s.fevers++;s.gauge=0;s.feverRoundScore=0;s.objs=[];s.feverCursor=PX+105;s.y=Math.min(s.y,FEVER_G);s.ground=FEVER_G;s.vy=0;fillFever(s,velocity(s))}

}
  function encode(actions){let last=0;return actions.map(n=>{const d=n-last;last=n;return d.toString(36)}).join(".")}
  function verify(res){
    if(!res||!Number.isSafeInteger(res.ticks)||res.ticks<1||!Number.isInteger(res.seed)||res.seed<1||res.seed>4294967295||typeof res.actions!=="string"||res.actions.length>MAX_LOG||!Number.isSafeInteger(res.score)||!Number.isSafeInteger(res.items)||res.distance!==Math.floor(res.ticks/6))return false;
    // Guard the manual replay against pathological records, not live play.
    if(res.ticks>10000000)return false;
    if(res.actions&&!/^[0-9a-z]+(?:\.[0-9a-z]+)*$/.test(res.actions))return false;
    const tokens=res.actions?res.actions.split("."):[],events=[];let packed=0,prevTick=-1,prevMask=0;
    for(const tok of tokens){const d=parseInt(tok,36);if(!Number.isSafeInteger(d)||d<0||d.toString(36)!==tok)return false;packed+=d;const t=Math.floor(packed/4),mask=packed%4;if(!Number.isSafeInteger(packed)||t<=prevTick||t>=res.ticks||mask===prevMask)return false;events.push([t,mask]);prevTick=t;prevMask=mask}
    const s=make(res.seed);let k=0,mask=0;
    while(s.t<res.ticks&&!s.dead){if(k<events.length&&events[k][0]===s.t)mask=events[k++][1];step(s,mask)}
    return s.dead&&s.t===res.ticks&&k===events.length&&s.score===res.score&&s.items===res.items;
  }
  return Object.freeze({G,PX,STEP,MAX_LOG,SHIELD_TICKS,MAGNET_TICKS,DOUBLE_TICKS,MAX_GROUP,FOOD_POINTS,FEVER_GOAL,FEVER_TICKS,FEVER_G,FEVER_RECOVERY,FEVER_COOLDOWN,foods,speed,velocity,level,make,step,encode,verify});
})();


/* V12 records retain prior replay compatibility. */
(function(){const prior=window.TteokRunReplay,pattern=/^74746f6b-0012-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;window.TteokRunReplay=Object.freeze({version(record){if(record?.source==="V2")return 2;return pattern.test(record?.runId||record?.id||"")?12:prior.version(record)},engine(record){return this.version(record)===12?window.TteokRunEngineV12:prior.engine(record)},verify(record){return this.engine(record).verify(record)},newId(uuid){return "74746f6b-0012-8"+uuid.slice(15)}})})();
