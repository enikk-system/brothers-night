/* V26 admin-preview engine: A18 character balance + R3 fever pacing; V24 replay compatibility retained. */
window.TteokRunEngineV26=(function(){
"use strict";
const G=244,PX=112,STEP=1000/60,MAX_LOG=200000,SHIELD_TICKS=120,MAGNET_TICKS=300,DOUBLE_TICKS=300,MAX_GROUP=7,FOOD_POINTS=100,FEVER_GOAL=70000,FEVER_TICKS=480,FEVER_G=218,FEVER_RECOVERY=360,FEVER_COOLDOWN=2700;
const foods=Object.freeze([["떡","#fff0d3",100],["파","#9bd68a",150],["계란","#f8cf65",200],["고기","#e5a18b",300]].map(Object.freeze));
const REVIVE_PAUSE=60,REVIVE_INV=120,REVIVE_PERCENT=45;
const HP_SCALE=100,DRAIN=2,DRAIN_SCALE=10,MANDU_DRAIN_RATE=16,DAMAGE=1500,HEAL_SMALL=800,HEAL_BIG=2000,BIG_INTERVAL=2700,SMALL_INTERVAL=1320;
const characters=Object.freeze(Object.fromEntries([["tteok","떡국이"],["mandu","만두리"],["jidan","지다니"]].map(([id,name])=>[id,Object.freeze({name,shield:120,magnet:300,double:300})])));
const validLevel=l=>Number.isInteger(l)&&l>=1&&l<=30;
const maxHp=(id,l)=>Math.floor((100+(l-1)*2)*(id==="jidan"?1.5:1))*HP_SCALE;
const upgradeCost=l=>l>=30?0:40+(l-1)*10;
const reward=score=>Math.floor(Math.max(0,score)/1000);
const characterId=id=>Object.prototype.hasOwnProperty.call(characters,id)?id:'tteok';
const speed=t=>5.8*(1+2*Math.min(1,t/10800)),level=t=>Math.min(10,1+Math.floor(t/1200)),velocity=s=>Math.min(speed(10800),speed(s.levelTicks)*(s.fever?1.65:1));
function rng(s){s.rand^=s.rand<<13;s.rand^=s.rand>>>17;s.rand^=s.rand<<5;return(s.rand>>>0)/4294967296}
function make(seed,character='tteok',upgrade=1){character=characterId(character);upgrade=validLevel(upgrade)?upgrade:1;const cap=maxHp(character,upgrade);return {character,upgrade,maxHp:cap,hp:cap,revives:character==='tteok'?1:0,guards:character==='mandu'?2:0,revived:0,revivePause:0,reviveInv:0,pausedTicks:0,deathCause:'',guarded:0,damageTaken:0,drainCarry:0,rawScore:0,nextBigTick:BIG_INTERVAL,nextSmallTick:0,bigHeals:0,smallHeals:0,breaks:[],rand:seed|0,t:0,levelTicks:0,sincePot:0,sinceLadle:0,gasCooldown:0,routeLastX:null,routeLastY:G-24,y:G,vy:0,prev:0,items:0,bonusItems:0,ingredientScore:0,bonusScore:0,score:0,inv:0,objs:[],dead:false,world:0,drop:false,shield:0,shields:0,blockedHits:0,magnet:0,magnets:0,double:0,doubles:0,heals:0,healed:0,magnetItems:0,nextSpecialWorld:PX+19+5.8*360,bag:[],gauge:0,fever:0,fevers:0,feverItems:0,feverScore:0,feverRoundScore:0,cursor:330,feverCursor:0,ground:G,pickups:[],gasHits:0,recovery:0,feverCooldown:0,falling:false,fell:false}}
function special(s){if(!s.bag.length){s.bag=["shield","healSmall","magnet","double"];for(let i=s.bag.length-1;i>0;i--){const j=Math.floor(rng(s)*(i+1));[s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]]}}return s.bag.pop()}
function ingredient(s){const r=rng(s);return r<.70?0:r<.86?1:r<.96?2:3}
const collectible=o=>o.type==="food"||["shield","healSmall","healBig","magnet","double"].includes(o.type);
function clearFood(s,x,y,size,fever=false,slideLane=false,ignore=null){const pad=fever?5:14,top=y-size/2;for(const o of s.objs){if(o===ignore||o.gone||o.x+o.w+pad<x||o.x-pad>x+size)continue;if(o.type==="pit"){if(top+size>G-18)return false;continue}if(collectible(o)){if(overlap(x-pad,top-pad,size+2*pad,size+2*pad,o.x,o.y,o.w,o.h))return false;continue}if(o.type==="surf"){if(top+size>o.y+(slideLane?1:-12))return false;continue}if(o.type==="ladle"||o.type==="shelf"||o.type==="gasSpoon"){if(top<(o.type==="gasSpoon"?o.floorY-30:o.y+o.h)+(slideLane?-1:12))return false;continue}if(overlap(x-20,top-10,size+40,size+20,o.x,o.y-30,o.w,o.h+30))return false}return true}
function food(s,x,y,fever=false,rare=false,small=false,route=false){
 const f=rare?1+Math.floor(rng(s)*3):ingredient(s),big=!fever&&!small&&!route&&s.levelTicks>=s.nextBigTick&&y>=G-28&&clearFood(s,x-7,y,44);
 const eligible=!fever&&!small&&s.world+x+15>=s.nextSpecialWorld&&y>=G-110&&clearFood(s,x-7,y,44);
 let type="food",size=big||eligible?44:30,xx=x+(30-size)/2;
 if(!clearFood(s,xx,y,size,fever,small)){if(size!==44||!clearFood(s,x,y,30,fever))return;size=30;xx=x}
 if(size===44){
   if(big){type="healBig";s.nextBigTick=s.levelTicks+BIG_INTERVAL}
   else{
     // The small charge retains its shuffled slot but has a hard minimum interval.
     // This guarantees finite total healing even at the highest running speed.
     if(s.bag[s.bag.length-1]==="healSmall"&&s.levelTicks<s.nextSmallTick){size=30;xx=x}
     else{type=special(s);if(type==="healSmall")s.nextSmallTick=s.levelTicks+SMALL_INTERVAL;s.nextSpecialWorld=s.world+x+15+speed(s.levelTicks)*(420+Math.floor(rng(s)*181))}
   }
 }
 const o={x:xx,y:y-size/2,w:size,h:size,type,f,fever,slideLane:small};s.objs.push(o);return o
}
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
 if(type==="dropBoard"||type==="board")return [Math.round(Math.max(195,Math.min(430,v*25))),34,G-34];
 if(type==="ladle")return [52,G-30,0];
 if(type==="shelf")return [Math.round(Math.min(340,Math.max(205,v*18))),G-30,0];
 return [Math.round(v*(lv>=7?27:24)),56,G];
}
function putObstacle(s,type,x,v,lv,combo=false,chain=0){
 const [w,h,y]=dimensions(type,v,lv),o={x,y,w,h,type:type==="dropBoard"?"board":type,combo,chain,spawnLevel:lv,diveGate:type==="dropBoard"};s.objs.push(o);return o
}
const clamp=(x,l,r)=>Math.max(l,Math.min(r,x));
const arcRise=k=>Math.max(0,13.8*k-.32*k*(k+1));
const flat=G-24;
function routeFood(s,start,end,fn){
 // One sampler across ALL normal courses. Carry the last successful world-space center.
 // Arc-length spacing also covers steep ascending/descending sections.
 const pitch=Math.max(62,Math.round(speed(s.levelTicks)*3.8));
 for(let x=start;x<end;x+=5){
   const p=fn(x),y=p.y,wx=s.world+x;
   if(s.routeLastX!==null&&(wx<=s.routeLastX||Math.hypot(wx-s.routeLastX,y-s.routeLastY)<pitch))continue;
   const o=food(s,x-15,y,false,false,!!p.slide,!!p.route);
   if(o){s.routeLastX=s.world+o.x+o.w/2;s.routeLastY=o.y+o.h/2}
 }
}
function normalPath(o,v){
 const center=o.x+o.w/2,left=center-v*21,right=center+v*21;
 return {left,right,at:x=>({y:flat-arcRise(clamp((x-left)/v,0,42)),route:true})}
}
function slidePath(o){
 const left=o.x-47,right=o.x+o.w+47;
 return {left,right,at:x=>({y:flat+9*clamp(Math.min(x-left,right-x)/8,0,1),slide:true,route:true})}
}
function divePath(o,next,v){
 const left=o.x+o.w/2-21*v,right=next.x+next.w+47,d=21+o.w/(2*v)+15/v,dropRise=arcRise(d);
 return {left,right,at:x=>{
   const k=(x-left)/v;let y;
   if(k<=d)y=flat-arcRise(k);
   else{const q=k-d;y=flat-Math.max(0,dropRise-15*q-.32*q*(q+1))}
   const low=clamp((x-(next.x-38))/12,0,1)*clamp((right-x)/8,0,1);
   return {y:Math.min(G-15,y+9*low),slide:low>0,route:true};
 }}
}
function groupPaths(group,v){
 const paths=[];
 for(let i=0;i<group.length;i++){
   const o=group[i];
   if(o.diveGate&&group[i+1]&&overhead(group[i+1].type)){paths.push(divePath(o,group[++i],v));continue}
   paths.push(overhead(o.type)?slidePath(o):normalPath(o,v))
 }
 return paths
}
function courseGap(prev,next,v,lv,s){
 // Mandatory descent is a deliberately close pair; all other transitions reserve
 // each complete action's run-up/landing plus a short, randomized recovery strip.
 if(prev==="dropBoard"&&overhead(next))return Math.round(29+v*7);
 const margin=t=>overhead(t)?47:Math.max(10,v*21-dimensions(t,v,lv)[0]/2);
 return Math.ceil(margin(prev)+margin(next)+Math.max(40,v*(5+Math.floor(rng(s)*5))));
}
function gasCourse(s,start,v,lv){
 const first=start+Math.max(180,v*17+24),tops=lv>=9?[G-112,G-86,G-60,G-34]:[G-100,G-70,G-40],segs=[],spoons=[];
 let x=first;
 for(let i=0;i<tops.length;i++){
   const w=Math.round(v*(lv>=9?(i%2===0?60:47):40)),o={type:"surf",x,y:tops[i],w,h:22,spawnLevel:lv,stair:true};s.objs.push(o);segs.push(o);
   if(lv>=9){for(const at of (i%2===0?[28,48]:[29])){const sx=x+Math.round(v*at),floorY=tops[i],sp={type:"gasSpoon",x:sx,y:0,w:54,h:floorY-78,floorY,spawnLevel:lv,stair:true};s.objs.push(sp);spoons.push(sp)}}
   x+=w
 }
 const finish=x+Math.max(150,v*23),takeoff=first-v*15;
 routeFood(s,start,finish,q=>{
   if(q<takeoff)return {y:flat};
   if(q<first+v*15){const k=(q-takeoff)/v,r=arcRise(k);return {y:flat-Math.max(q>=first&&k>=21?G-tops[0]:0,r),route:true}}
   let y=flat,slide=false;
   for(let i=0;i<segs.length;i++){
     const o=segs[i],end=o.x+o.w;
     if(q<end+24){y=o.y-24;break}
     const next=i+1<segs.length?segs[i+1].y:G;
     if(q<end+24+v*10){const f=clamp((q-end-24)/(v*10),0,1);y=o.y-24+(next-o.y)*f*f;break}
   }
   for(const sp of spoons)if(q>=sp.x-46&&q<=sp.x+sp.w+46){y=sp.floorY-15;slide=true;break}
   return {y,slide,route:y<flat||slide};
 });
 return finish
}
function mixedPattern(s,lv){
 const r=rng(s),n=lv>=7?(r<.25?2:r<.56?3:4):(r<.45?2:r<.8?3:4),mandatory=rng(s)<.40;
 const pool=["pot","ladle","board","shelf","pit","pot","ladle"],types=[];
 if(mandatory){
   const at=Math.floor(rng(s)*(n-1));
   for(let i=0;i<n;i++){
     if(i===at){types.push("dropBoard",rng(s)<.55?"ladle":"shelf");i++;continue}
     const choices=pool.filter(t=>t!==types[types.length-1]&&!(t==="pit"&&types.includes("pit")));
     types.push(choices[Math.floor(rng(s)*choices.length)])
   }
 }else for(let i=0;i<n;i++){
   const choices=pool.filter(t=>t!==types[types.length-1]&&!(t==="pit"&&types.includes("pit")));
   types.push(choices[Math.floor(rng(s)*choices.length)])
 }
 return types;
}
function generate(s,v){
 const lv=level(s.levelTicks),start=s.cursor,a=rng(s),b=rng(s);let type="food";
 const probability=[0,.36,.44,.52,.60,.66,.70,.74,.78,.82,.86][lv];
 if(s.levelTicks>240&&!s.recovery&&a<probability){
   const pool=["pot","ladle","pot"];if(lv>=2)pool.push("pit","pit");if(lv>=3)pool.push("board","shelf","board");
   if(lv>=5)pool.push("combo","combo","combo","combo","combo");
   if(lv>=7){pool.push("pot","pot","ladle","ladle","ladle");if(!s.gasCooldown)pool.push("surf","surf")}
   type=pool[Math.floor(b*pool.length)];
   if(lv>=7&&s.sincePot>=4&&s.sincePot>=s.sinceLadle)type="pot";
   else if(lv>=7&&s.sinceLadle>=4)type="ladle";
 }
 if(type==="food"){const w=Math.max(150,v*(lv<=2?30:lv<=4?24:lv<=6?18:14));routeFood(s,start,start+w,()=>({y:flat}));s.cursor=start+w;return}
 if(type==="surf"){s.sincePot++;s.sinceLadle++;s.gasCooldown=2;s.cursor=gasCourse(s,start,v,lv);return}
 const types=type==="combo"?mixedPattern(s,lv):[type];
 s.sincePot=types.includes("pot")?0:s.sincePot+1;s.sinceLadle=types.includes("ladle")?0:s.sinceLadle+1;s.gasCooldown=Math.max(0,s.gasCooldown-1);
 const group=[],firstMargin=overhead(types[0])?47:Math.max(10,v*21-dimensions(types[0],v,lv)[0]/2);
 let x=start+firstMargin+Math.max(45,v*5);
 for(let i=0;i<types.length;i++){
   const o=putObstacle(s,types[i],x,v,lv,types.length>1,types.length);o.courseSpeed=v;group.push(o);x=o.x+o.w;
   if(i+1<types.length)x+=courseGap(types[i],types[i+1],v,lv,s)
 }
 const paths=groupPaths(group,v),last=group[group.length-1];
 const rest=[0,68,57,47,38,31,27,24,22,20,18][lv];
 const finish=Math.max(paths[paths.length-1].right+60,last.x+last.w+v*rest);
 routeFood(s,start,finish,q=>{
   for(const p of paths)if(q>=p.left&&q<=p.right)return p.at(q);
   return {y:flat}
 });
 s.cursor=finish;
}
function overlap(x,y,w,h,X,Y,W,H){return x<X+W&&x+w>X&&y<Y+H&&y+h>Y}
function fillFever(s,v){const spacing=Math.max(44,Math.round(v*1.9)),size=28;while(s.feverCursor<950){const x=s.feverCursor,i=Math.round((s.world+x)/spacing);for(let row=0;row<5;row++){const rare=(i+row*3)%7===0,f=rare?1+Math.floor(rng(s)*3):ingredient(s),xx=x+(row%2?spacing*.5:0),centerY=24+row*42;s.objs.push({x:xx,y:centerY-size/2,w:size,h:size,type:"food",f,fever:true,slideLane:false})}s.feverCursor+=spacing}}
function hurt(s){if(s.inv>0||s.reviveInv>0)return;if(s.guards>0){s.guards--;s.guarded++;s.inv=65;return}const d=Math.min(s.hp,DAMAGE);s.hp-=d;s.damageTaken+=d;s.inv=65;if(s.hp===0){s.dead=true;s.deathCause='collision'}}
function reviveOrFinish(s){if(!s.dead||s.revives<=0)return;s.revives--;s.dead=false;s.revivePause=REVIVE_PAUSE;s.hp=0;s.prev=0;s.vy=0;s.drop=false;}
function step(s,mask){if(s.dead)return;if(s.revivePause>0){s.pickups=[];s.breaks=[];s.t++;s.pausedTicks++;s.revivePause--;if(s.revivePause===0){s.revived++;s.hp=Math.floor(s.maxHp*REVIVE_PERCENT/100);s.reviveInv=REVIVE_INV;s.inv=0;s.prev=0;s.drop=false;s.falling=false;s.fell=false;s.deathCause='';s.vy=0;s.y=Math.min(s.y,s.fever?FEVER_G:G);s.ground=s.fever?FEVER_G:G;for(const o of s.objs)if(o.type==='pit'&&o.x<=PX+34&&o.x+o.w>PX+5)o.bridged=true;}return;}const oldScore=s.rawScore,wasFever=s.fever>0,ability=characters[s.character];s.pickups=[];s.breaks=[];s.t++;if(s.feverCooldown>0)s.feverCooldown--;if(!wasFever)s.levelTicks++;const v=velocity(s),jump=!!(mask&1),slide=!!(mask&2),base=s.fever?FEVER_G:G;s.world+=v;s.cursor-=v;s.feverCursor-=v;for(const o of s.objs){o.x-=v;if(o.type==="gasSpoon"){const d=Math.abs(o.x+o.w/2-(PX+19));const lift=48*Math.max(0,Math.min(1,(d-v*6)/(v*16)));o.h=o.floorY-30-lift;}}
let floor=base;for(const o of s.objs)if(o.type==="surf"&&PX+30>o.x&&PX+5<o.x+o.w&&s.y<=o.y+.2)floor=Math.min(floor,o.y);
if(s.reviveInv>0)for(const o of s.objs)if(o.type==='pit'&&o.x<=PX+34&&o.x+o.w>PX+5)o.bridged=true;
const overPit=!s.fever&&s.objs.some(o=>o.type==="pit"&&!o.bridged&&PX+19>=o.x&&PX+19<o.x+o.w);const grounded=!overPit&&!s.falling&&s.y>=floor-.1&&s.y<=floor+.2;if(jump&&!(s.prev&1)&&grounded&&!slide){s.vy=-13.8;s.y=floor-.1}if(slide&&s.y<floor-.1){const hold=s.objs.some(o=>o.diveGate&&o.x<PX+34&&o.x+o.w>PX+5&&s.y<=o.y+1&&s.vy>=0);if(!hold){s.vy=Math.max(15,s.vy+2.5);s.drop=true}}const oldY=s.y;s.prev=mask;s.vy+=.64;s.y+=s.vy;
for(const o of s.objs)if(o.type==="surf"&&PX+30>o.x&&PX+5<o.x+o.w&&oldY<=o.y+.2&&s.y>=o.y&&s.vy>=0){s.y=o.y;s.vy=0;s.drop=false;floor=o.y;break}
if(s.y>=base){if(overPit||s.falling){s.falling=true;if(s.y>=G+14){s.hp=0;s.fell=true;s.dead=true;s.deathCause='pit'}}else{s.y=base;s.vy=0;s.drop=false;floor=base}}s.ground=floor;
if(s.inv>0)s.inv--;if(s.shield>0)s.shield--;if(s.magnet>0)s.magnet--;if(s.double>0)s.double--;
if(s.fever>0)fillFever(s,v);else{if(s.recovery>0)s.recovery--;while(s.cursor<960)generate(s,v)}
const ph=slide&&Math.abs(s.y-floor)<.2?24:60,py=s.y-ph;
if(s.magnet>0&&!s.fever){const targetX=PX+19,targetY=py+ph/2;for(const o of s.objs){if(o.gone||o.type!=="food")continue;const cx=o.x+o.w/2,cy=o.y+o.h/2,dx=cx-targetX,dy=cy-targetY;if(cx>760||dx< -25)continue;const pullX=dx>15?Math.min(dx-15,v+12):0,pullY=Math.sign(dy)*Math.min(18,Math.abs(dy)*.22);if(pullX>0||Math.abs(pullY)>.5){const candidates=[[o.x-pullX,o.y-pullY],[o.x-pullX,o.y],[o.x,o.y-pullY]];for(const [nx,ny] of candidates){if(nx===o.x&&ny===o.y)continue;if(clearFood(s,nx,ny+o.h/2,o.w,!!o.fever,!!o.slideLane,o)){o.x=nx;o.y=ny;o.magnetized=true;break}}}}}
for(const o of s.objs){if(s.dead)break;if(o.gone||o.type==="pit")continue;let contact=overlap(PX+5,py+3,29,ph-5,o.x,o.y,o.w,o.h);if(s.fever&&o.fever&&o.type==="food")contact=o.x+o.w>PX-12&&o.x<PX+58;if(o.type==="surf"){contact=!o.hit&&PX+34>o.x&&PX+5<o.x+o.w&&s.y>o.y+4;if(!contact)continue;o.hit=true;if(s.shield>0){s.blockedHits++;o.extinguished=true;s.breaks.push({type:"surf",x:Math.max(PX+20,o.x),y:G-18,w:52,h:22})}else if(s.inv===0&&s.reviveInv===0){hurt(s);s.gasHits++}continue}
if(!contact)continue;o.gone=true;
if(o.type==="food"){const pts=foods[o.f][2],bonus=s.double>0?pts:0;s.items++;s.ingredientScore+=pts;if(bonus){s.bonusItems++;s.bonusScore+=bonus}if(o.magnetized)s.magnetItems++;s.pickups.push({f:o.f,points:pts+bonus});if(s.fever){s.feverItems++;s.feverScore+=pts+bonus;s.feverRoundScore+=pts+bonus}}
else if(o.type==="shield"){s.shield=ability.shield;s.shields++}else if(o.type==="healSmall"||o.type==="healBig"){s.heals++;if(o.type==="healBig")s.bigHeals++;else s.smallHeals++;const gain=Math.min(s.maxHp-s.hp,o.type==="healBig"?HEAL_BIG:HEAL_SMALL);s.hp+=gain;s.healed+=gain}else if(o.type==="magnet"){s.magnet=ability.magnet;s.magnets++}else if(o.type==="double"){s.double=ability.double;s.doubles++}else if(s.shield>0){s.blockedHits++;s.breaks.push({type:o.type,x:Math.max(PX+20,Math.min(PX+70,o.x+o.w/2)),y:Math.max(24,Math.min(G-10,py+ph/2)),w:o.w,h:o.h})}else if(s.inv===0&&s.reviveInv===0){hurt(s)}}
s.objs=s.objs.filter(o=>o.x+o.w>-30&&!o.gone);
 s.rawScore=Math.floor((s.t-s.pausedTicks)/6)+s.ingredientScore+s.bonusScore;
 s.score=Math.floor(s.rawScore*(99+s.upgrade)/100);
 if(!s.dead&&s.reviveInv===0){const drainRate=s.character==='mandu'?MANDU_DRAIN_RATE:DRAIN*DRAIN_SCALE;s.drainCarry+=drainRate;const drain=Math.floor(s.drainCarry/DRAIN_SCALE);s.drainCarry%=DRAIN_SCALE;s.hp=Math.max(0,s.hp-drain);if(s.hp===0){s.dead=true;s.deathCause='drain'}}
 if(s.reviveInv>0)s.reviveInv--;
 if(s.dead){reviveOrFinish(s);return}
 if(!wasFever)s.gauge=Math.min(FEVER_GOAL,s.gauge+Math.max(0,s.rawScore-oldScore));
 if(s.fever){s.fever--;if(!s.fever){s.objs=[];s.routeLastX=null;s.routeLastY=G-24;s.nextSpecialWorld=Math.max(s.world+PX+19+speed(s.levelTicks)*120,Math.min(s.nextSpecialWorld,s.world+PX+19+speed(s.levelTicks)*420));s.cursor=PX+105;s.recovery=FEVER_RECOVERY;s.feverCooldown=FEVER_COOLDOWN;s.y=Math.min(s.y,G);s.ground=G}}
 else if(!s.dead&&!s.falling&&!s.feverCooldown&&s.gauge>=FEVER_GOAL){s.fever=FEVER_TICKS;s.fevers++;s.gauge=0;s.feverRoundScore=0;s.objs=[];s.feverCursor=PX+105;s.y=Math.min(s.y,FEVER_G);s.ground=FEVER_G;s.vy=0;fillFever(s,velocity(s))}

}
  function encode(actions){let last=0;return actions.map(n=>{const d=n-last;last=n;return d.toString(36)}).join(".")}
  function verify(res){
    if(!res||!Number.isSafeInteger(res.ticks)||res.ticks<1||!Number.isInteger(res.seed)||res.seed<1||res.seed>4294967295||typeof res.actions!=="string"||res.actions.length>MAX_LOG||!Number.isSafeInteger(res.score)||!Number.isSafeInteger(res.items)||!Number.isSafeInteger(res.distance)||res.distance<0)return false;
    // Guard the manual replay against pathological records, not live play.
    if(res.ticks>10000000)return false;
    if(res.actions&&!/^[0-9a-z]+(?:\.[0-9a-z]+)*$/.test(res.actions))return false;
    const tokens=res.actions?res.actions.split("."):[],events=[];let packed=0,prevTick=-1,prevMask=0;
    for(const tok of tokens){const d=parseInt(tok,36);if(!Number.isSafeInteger(d)||d<0||d.toString(36)!==tok)return false;packed+=d;const t=Math.floor(packed/4),mask=packed%4;if(!Number.isSafeInteger(packed)||t<=prevTick||t>=res.ticks||mask===prevMask)return false;events.push([t,mask]);prevTick=t;prevMask=mask}
    if(!Object.prototype.hasOwnProperty.call(characters,res.character))return false;
    if(!validLevel(res.upgrade))return false;
    const s=make(res.seed,res.character,res.upgrade);let k=0,mask=0;
    while(s.t<res.ticks&&!s.dead){if(k<events.length&&events[k][0]===s.t)mask=events[k++][1];step(s,mask)}
    return s.dead&&s.t===res.ticks&&k===events.length&&s.score===res.score&&s.items===res.items&&res.distance===Math.floor((s.t-s.pausedTicks)/6);
  }
  return Object.freeze({G,PX,STEP,MAX_LOG,SHIELD_TICKS,MAGNET_TICKS,DOUBLE_TICKS,MAX_GROUP,FOOD_POINTS,FEVER_GOAL,FEVER_TICKS,FEVER_G,FEVER_RECOVERY,FEVER_COOLDOWN,HP_SCALE,DRAIN,DRAIN_SCALE,MANDU_DRAIN_RATE,DAMAGE,HEAL_SMALL,HEAL_BIG,BIG_INTERVAL,REVIVE_PAUSE,REVIVE_INV,REVIVE_PERCENT,foods,characters,maxHp,upgradeCost,reward,speed,velocity,level,make,step,encode,verify});
})();


/* V26 records retain V25 and earlier replay compatibility. */
(function(){const prior=window.TteokRunReplay,pattern=/^74746f6b-0026-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;window.TteokRunReplay=Object.freeze({version(record){if(record?.source==="V2")return 2;return pattern.test(record?.runId||record?.id||"")?25:prior.version(record)},engine(record){return this.version(record)===25?window.TteokRunEngineV26:prior.engine(record)},verify(record){return this.engine(record).verify(record)},newId(uuid){return "74746f6b-0026-8"+uuid.slice(15)}})})();
