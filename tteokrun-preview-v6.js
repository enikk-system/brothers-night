/* V6 administrator-only R4: score-triggered fever, route lanes, lethal gaps and capped speed. */
window.TteokRunEngineV6=(function(){
"use strict";
const G=244,PX=112,STEP=1000/60,MAX_LOG=200000,SHIELD_TICKS=120,MAGNET_TICKS=300,DOUBLE_TICKS=300,MAX_GROUP=7,FOOD_POINTS=100,FEVER_GOAL=70000,FEVER_TICKS=480,FEVER_G=218,FEVER_RECOVERY=240,FEVER_COOLDOWN=0;
const foods=Object.freeze([["떡","#fff0d3",100],["파","#9bd68a",150],["계란","#f8cf65",200],["고기","#e5a18b",300]].map(Object.freeze));
const speed=t=>5.8*(1+2*Math.min(1,t/10800)),level=t=>Math.min(10,1+Math.floor(t/1200)),velocity=s=>Math.min(speed(10800),speed(s.t)*(s.fever?1.65:1));
function rng(s){s.rand^=s.rand<<13;s.rand^=s.rand>>>17;s.rand^=s.rand<<5;return(s.rand>>>0)/4294967296}
function make(seed){return {rand:seed|0,t:0,y:G,vy:0,prev:0,hp:3,items:0,bonusItems:0,ingredientScore:0,bonusScore:0,score:0,inv:0,objs:[],dead:false,world:0,drop:false,shield:0,shields:0,blockedHits:0,magnet:0,magnets:0,double:0,doubles:0,heals:0,healed:0,magnetItems:0,nextSpecial:780,bag:[],gauge:0,fever:0,fevers:0,feverItems:0,feverScore:0,feverRoundScore:0,cursor:330,feverCursor:0,ground:G,pickups:[],gasHits:0,recovery:0,feverCooldown:0,falling:false,fell:false}}
function special(s){if(!s.bag.length){s.bag=["shield","heal","magnet","double"];for(let i=s.bag.length-1;i>0;i--){const j=Math.floor(rng(s)*(i+1));[s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]]}}return s.bag.pop()}
function ingredient(s){const r=rng(s);return r<.70?0:r<.86?1:r<.96?2:3}
const collectible=o=>o.type==="food"||["shield","heal","magnet","double"].includes(o.type);
function clearFood(s,x,y,size,fever=false){const pad=fever?5:9,top=y-size/2;for(const o of s.objs){if(o.gone||o.type==="pit"||o.x+o.w+pad<x||o.x-pad>x+size)continue;if(collectible(o)){if(overlap(x-pad,top-pad,size+2*pad,size+2*pad,o.x,o.y,o.w,o.h))return false;continue}if(o.type==="surf"){if(top+size>o.y-5)return false;continue}if(o.type==="ladle"||o.type==="shelf"){if(top<o.y+o.h+3)return false;continue}if(overlap(x-13,top-5,size+26,size+10,o.x,o.y-22,o.w,o.h+22))return false}return true}
function food(s,x,y,fever=false,rare=false,small=false){const f=rare?1+Math.floor(rng(s)*3):ingredient(s),eligible=!fever&&!small&&s.t>=s.nextSpecial&&y>=G-110&&clearFood(s,x,y,44);let type="food";const size=small?24:eligible?44:30;if(!clearFood(s,x,y,size,fever))return;if(eligible){type=special(s);s.nextSpecial=s.t+840+Math.floor(rng(s)*420)}s.objs.push({x,y:y-size/2,w:size,h:size,type,f,fever})}
function lane(s,from,to,y,spacing,small=false){for(let x=from;x<to;x+=spacing)food(s,x,y,false,false,small)}
function dimensions(type,v,lv){if(type==="pot")return [lv>=5?62:48,45,G-45];if(type==="board")return [Math.round(Math.min(220,Math.max(150,v*13))),34,G-34];if(type==="ladle")return [52,G-30,0];if(type==="shelf")return [Math.round(Math.min(340,Math.max(205,v*18))),G-30,0];if(type==="pit")return [Math.round(v*(lv>=7?25:22)),56,G];return [Math.round(Math.max(250,v*23)),22,G-92]}
function course(s,type,start,v,lv,combo=false){
 const spacing=Math.max(46,Math.round(v*4.2)),[w,h,y]=dimensions(type,v,lv);
 const low=type==="pot"||type==="board"||type==="pit",slide=type==="ladle"||type==="shelf";
 const flight=42,span=v*flight,lead=low?Math.max(60,(span-w)/2+20):slide?48:v*15+20;
 const x=start+lead,o={x,y,w,h,type,combo,spawnLevel:lv};s.objs.push(o);
 if(slide){
   // Continuous low lane through the obstacle, with enough headroom for sliding.
   const pitch=Math.max(39,Math.round(v*2.65)),last=x+w+38;
   lane(s,start,last,G-14,pitch,true);return last+12;
 }
 if(low){
   // One reserved route: never place a separate floor lane beneath the jump.
   const first=x+(w-span)/2,last=first+span,count=Math.max(5,Math.round(span/spacing));
   lane(s,start,first-spacing*.75,G-24,spacing);
   for(let i=0;i<=count;i++){const k=flight*i/count,rise=Math.max(0,13.8*k-.32*k*(k+1));food(s,first+v*k-15,G-27-rise*(type==="pit"?1:.94))}
   return last+spacing*.58;
 }
 // Gas platform: jump onto it, traverse its top, then allow a clean descent.
 const first=x-v*15,count=Math.max(3,Math.round(v*32/spacing));
 for(let i=0;i<=count;i++){const k=32*i/count,q=first+v*k-15,rise=Math.max(0,13.8*k-.32*k*(k+1));if(q<x+w-20)food(s,q,G-29-rise)}
 lane(s,x+v*19,x+w-16,y-28,spacing);return x+w+Math.max(72,v*17);
}
function generate(s,v){
 const lv=level(s.t),x=s.cursor,a=rng(s),b=rng(s),spacing=Math.max(46,Math.round(v*4.2));let type="food";
 if(s.t>180&&!s.recovery&&a<.76){const pool=["pot","ladle"];if(lv>=2)pool.push("pit");if(lv>=3)pool.push("board","shelf");if(lv>=5)pool.push("combo","combo");if(lv>=7)pool.push("surf");type=pool[Math.floor(b*pool.length)]}
 if(type==="food"){const w=Math.max(200,v*24);lane(s,x,x+w,G-24,spacing);s.cursor=x+w;return}
 let end=x;
 if(type==="combo"){
   const patterns=[["pot","ladle"],["board","shelf"],["shelf","pot"],["ladle","board"],["pot","board"],["shelf","ladle"],["board","ladle","pot"],["pot","shelf","board"],["pit","ladle"],["pot","pit"],["shelf","pit"],["pit","board"],["pit","ladle","pot"]];
   const pattern=patterns[Math.floor(rng(s)*patterns.length)];
   for(let j=0;j<pattern.length;j++){end=course(s,pattern[j],end,v,lv,true);if(j+1<pattern.length){const gap=Math.max(80,v*12);lane(s,end+8,end+gap-18,G-24,spacing);end+=gap}}
 }else end=course(s,type,end,v,lv);
 const recovery=Math.max(110,v*13);lane(s,end+12,end+recovery,G-24,spacing);s.cursor=end+recovery;
}
function overlap(x,y,w,h,X,Y,W,H){return x<X+W&&x+w>X&&y<Y+H&&y+h>Y}
function fillFever(s,v){const spacing=Math.max(66,Math.round(v*3.1));while(s.feverCursor<950){const x=s.feverCursor,i=Math.round((s.world+x)/spacing);for(let row=0;row<3;row++)food(s,x+(row===1?spacing*.5:0),FEVER_G-25-row*55,true,(i+row*3)%7===0);s.feverCursor+=spacing}}
function step(s,mask){if(s.dead)return;s.pickups=[];s.t++;const v=velocity(s),jump=!!(mask&1),slide=!!(mask&2),base=s.fever?FEVER_G:G;s.world+=v;s.cursor-=v;s.feverCursor-=v;for(const o of s.objs)o.x-=v;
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
 s.gauge=Math.max(0,Math.min(FEVER_GOAL,s.score-s.fevers*FEVER_GOAL));
 if(s.fever){s.fever--;if(!s.fever){s.objs=[];s.cursor=PX+105;s.recovery=FEVER_RECOVERY;s.y=Math.min(s.y,G);s.ground=G}}
 else if(!s.dead&&!s.falling&&s.gauge>=FEVER_GOAL){s.fever=FEVER_TICKS;s.fevers++;s.gauge=Math.max(0,Math.min(FEVER_GOAL,s.score-s.fevers*FEVER_GOAL));s.feverRoundScore=0;s.objs=[];s.feverCursor=PX+105;s.y=Math.min(s.y,FEVER_G);s.ground=FEVER_G;s.vy=0;fillFever(s,velocity(s))}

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


/* V6 records retain prior replay compatibility. */
(function(){const prior=window.TteokRunReplay,pattern=/^74746f6b-0006-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;window.TteokRunReplay=Object.freeze({version(record){if(record?.source==="V2")return 2;return pattern.test(record?.runId||record?.id||"")?6:prior.version(record)},engine(record){return this.version(record)===6?window.TteokRunEngineV6:prior.engine(record)},verify(record){return this.engine(record).verify(record)},newId(uuid){return "74746f6b-0006-8"+uuid.slice(15)}})})();
