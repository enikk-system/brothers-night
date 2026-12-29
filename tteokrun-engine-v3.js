/* Tteokguk Run v3 deterministic shield engine. Legacy v2 remains unchanged. */
window.TteokRunEngineV3=(function engineFactory(){
  "use strict";
  const G=244,PX=112,STEP=1000/60,MAX_LOG=200000;
  const foods=[["떡","#fff0d3"],["계란","#f8cf65"],["당근","#f59a54"],["파","#9bd68a"],["버섯","#d7b59c"],["고기","#e5a18b"]];
  const speed=t=>5.8+12.2*Math.min(1,t/10800);
  const level=t=>Math.min(10,1+Math.floor(t/1200));
  function rng(s){s.rand^=s.rand<<13;s.rand^=s.rand>>>17;s.rand^=s.rand<<5;return (s.rand>>>0)/4294967296}
  const SHIELD_TICKS=120;
  function shieldRng(s){s.shieldRand^=s.shieldRand<<13;s.shieldRand^=s.shieldRand>>>17;s.shieldRand^=s.shieldRand<<5;return (s.shieldRand>>>0)/4294967296}
  function make(seed){const s={rand:seed|0,t:0,y:G,vy:0,prev:0,hp:3,items:0,score:0,inv:0,objs:[],dead:false,next:45,last:"food",drop:false,world:0,shieldRand:(seed^0x9e3779b9)||1,shield:0,shields:0,blockedHits:0,nextShield:0};s.nextShield=1200+Math.floor(shieldRng(s)*901);return s}
  function overlap(x,y,w,h,X,Y,W,H){return x<X+W&&x+w>X&&y<Y+H&&y+h>Y}
  function step(s,mask){
    if(s.dead)return;
    s.t++;const jump=!!(mask&1),slide=!!(mask&2),ground=s.y>=G-.1;
    if(jump&&!(s.prev&1)&&ground&&!slide){s.vy=-13.8;s.y=G-.1}
    if(slide&&s.y<G-.1){s.vy=Math.max(15,s.vy+2.5);s.drop=true}
    s.prev=mask;s.vy+=.64;s.y+=s.vy;if(s.y>=G){s.y=G;s.vy=0;s.drop=false}
    if(s.inv>0)s.inv--;if(s.shield>0)s.shield--;const v=speed(s.t),lv=level(s.t);s.world+=v;
    if(s.t>=s.next){
      const a=rng(s),b=rng(s),f=Math.floor(rng(s)*foods.length),hazard=s.t>200&&a<Math.min(.91,.45+lv*.055);
      let type="food";if(hazard)type=s.last==="pot"&&b<.76?"ladle":s.last==="ladle"&&b<.76?"pot":b<.5?"pot":"ladle";
      const x=790;
      if(type==="food"){
        const shield=s.t>=s.nextShield;
        s.objs.push({x,y:G-(b<.35?108:35),w:29,h:28,type:shield?"shield":"food",f});
        if(shield)s.nextShield=s.t+2100+Math.floor(shieldRng(s)*1201);
      }
      else if(type==="pot"){const w=lv>=5&&b<.28?64:48;s.objs.push({x,y:G-45,w,h:45,type,f:0})}
      else s.objs.push({x,y:G-98,w:52,h:68,type,f:0});
      s.last=type;
      const gap=Math.max(32,Math.round(82-lv*5+rng(s)*14));
      s.next=s.t+gap;
    }
    const ph=slide&&s.y>=G-.1?24:60,py=s.y-ph;
    for(const o of s.objs){o.x-=v;if(o.gone)continue;
      if(overlap(PX+5,py+3,29,ph-5,o.x,o.y,o.w,o.h)){
        o.gone=true;
        if(o.type==="food")s.items++;
        else if(o.type==="shield"){s.shield=SHIELD_TICKS;s.shields++}
        else if(s.shield>0){s.blockedHits++}
        else if(s.inv===0){s.hp--;s.inv=65;if(s.hp<=0){s.dead=true;break}}
      }
    }
    s.objs=s.objs.filter(o=>o.x+o.w>-20&&!o.gone);
    s.score=Math.floor(s.t/6)+s.items*50;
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
  return Object.freeze({G,PX,STEP,MAX_LOG,SHIELD_TICKS,foods,speed,level,make,step,encode,verify});
})();

/* A UUID v8 identifies the shield ruleset without changing Firestore's document schema. Legacy UUID v4 and migrated records use v2. */
window.TteokRunReplay=Object.freeze({
  version(record){if(record?.source==="V2")return 2;const id=record?.runId||record?.id||"";return typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)?3:2},
  engine(record){return this.version(record)===3?window.TteokRunEngineV3:window.TteokRunEngine},
  verify(record){return this.engine(record).verify(record)}
});
