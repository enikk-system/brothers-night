/* Tteokguk Run v4 runner: hanging ladles occupy the full overhead passage. Prior engines remain immutable. */
window.TteokRunEngineV4=(function engineFactory(){
  "use strict";
  const G=244,PX=112,STEP=1000/60,MAX_LOG=200000;
  const foods=[["떡","#fff0d3"],["계란","#f8cf65"],["당근","#f59a54"],["파","#9bd68a"],["버섯","#d7b59c"],["고기","#e5a18b"]];
  const speed=t=>5.8+12.2*Math.min(1,t/10800);
  const level=t=>Math.min(10,1+Math.floor(t/1200));
  function rng(s){s.rand^=s.rand<<13;s.rand^=s.rand>>>17;s.rand^=s.rand<<5;return (s.rand>>>0)/4294967296}
  const SHIELD_TICKS=120,MAGNET_TICKS=300,DOUBLE_TICKS=300,MAX_GROUP=7;
  function shieldRng(s){s.shieldRand^=s.shieldRand<<13;s.shieldRand^=s.shieldRand>>>17;s.shieldRand^=s.shieldRand<<5;return (s.shieldRand>>>0)/4294967296}
  function make(seed){const s={rand:seed|0,t:0,y:G,vy:0,prev:0,hp:3,items:0,bonusItems:0,score:0,inv:0,objs:[],dead:false,next:45,last:"food",drop:false,world:0,shieldRand:(seed^0x9e3779b9)||1,shield:0,shields:0,blockedHits:0,magnet:0,magnets:0,double:0,doubles:0,heals:0,healed:0,magnetItems:0,nextSpecial:0,bag:[]};s.nextSpecial=720+Math.floor(shieldRng(s)*481);return s}
  function special(s){if(!s.bag.length){s.bag=["shield","heal","magnet","double"];for(let i=s.bag.length-1;i>0;i--){const j=Math.floor(shieldRng(s)*(i+1));[s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]]}}return s.bag.pop()}
  function trail(s,type,b,f,v){
    const spacing=Math.max(44,Math.round(v*4.0)),x=790;
    let offsets,heights;
    if(type==="pot"){offsets=[-2,-1,0,1,2];heights=[65,116,140,116,65]}
    else if(type==="ladle"){offsets=[-2,-1,0,1,2];heights=[24,24,24,24,24]}
    else{const count=5+Math.floor(shieldRng(s)*3);offsets=Array.from({length:count},(_,i)=>i-2);heights=offsets.map((_,i)=>b<.30?Math.round(30+100*Math.sin(Math.PI*i/(count-1))):35)}
    // Keep groups within their own spatial slot at high speed.
    const gapPixels=spacing;const due=s.t>=s.nextSpecial;const specialIndex=type==="pot"?0:Math.floor(offsets.length/2);
    for(let i=0;i<offsets.length;i++){const kind=due&&i===specialIndex?special(s):"food";s.objs.push({x:x+offsets[i]*gapPixels,y:G-heights[i],w:29,h:28,type:kind,f:(f+i)%foods.length});if(kind!=="food")s.nextSpecial=s.t+840+Math.floor(shieldRng(s)*481)}
  }
  function overlap(x,y,w,h,X,Y,W,H){return x<X+W&&x+w>X&&y<Y+H&&y+h>Y}
  function step(s,mask){
    if(s.dead)return;
    s.t++;const jump=!!(mask&1),slide=!!(mask&2),ground=s.y>=G-.1;
    if(jump&&!(s.prev&1)&&ground&&!slide){s.vy=-13.8;s.y=G-.1}
    if(slide&&s.y<G-.1){s.vy=Math.max(15,s.vy+2.5);s.drop=true}
    s.prev=mask;s.vy+=.64;s.y+=s.vy;if(s.y>=G){s.y=G;s.vy=0;s.drop=false}
    if(s.inv>0)s.inv--;if(s.shield>0)s.shield--;if(s.magnet>0)s.magnet--;if(s.double>0)s.double--;const v=speed(s.t),lv=level(s.t);s.world+=v;
    if(s.t>=s.next){
      const a=rng(s),b=rng(s),f=Math.floor(rng(s)*foods.length),hazard=s.t>200&&a<Math.min(.91,.45+lv*.055);
      let type="food";if(hazard)type=s.last==="pot"&&b<.76?"ladle":s.last==="ladle"&&b<.76?"pot":b<.5?"pot":"ladle";
      const x=790;
      if(type==="pot"){const w=lv>=5&&b<.28?64:48;s.objs.push({x,y:G-45,w,h:45,type,f:0})}
      else if(type==="ladle")s.objs.push({x,y:0,w:52,h:G-30,type,f:0});
      trail(s,type,b,f,v);
      s.last=type;
      const gap=Math.max(32,Math.round(82-lv*5+rng(s)*14));
      s.next=s.t+gap;
    }
    const ph=slide&&s.y>=G-.1?24:60,py=s.y-ph;
    for(const o of s.objs){o.x-=v;if(o.gone)continue;
      const contact=overlap(PX+5,py+3,29,ph-5,o.x,o.y,o.w,o.h);
      const attract=o.type==="food"&&s.magnet>0&&Math.abs(o.x+o.w/2-(PX+19))<=150&&Math.abs(o.y+o.h/2-(py+ph/2))<=160;
      if(contact||attract){
        o.gone=true;
        if(o.type==="food"){s.items++;if(s.double>0)s.bonusItems++;if(attract&&!contact)s.magnetItems++}
        else if(o.type==="shield"){s.shield=SHIELD_TICKS;s.shields++}
        else if(o.type==="heal"){s.heals++;if(s.hp<3){s.hp++;s.healed++}}
        else if(o.type==="magnet"){s.magnet=MAGNET_TICKS;s.magnets++}
        else if(o.type==="double"){s.double=DOUBLE_TICKS;s.doubles++}
        else if(s.shield>0){s.blockedHits++}
        else if(s.inv===0){s.hp--;s.inv=65;if(s.hp<=0){s.dead=true;break}}
      }
    }
    s.objs=s.objs.filter(o=>o.x+o.w>-20&&!o.gone);
    s.score=Math.floor(s.t/6)+(s.items+s.bonusItems)*50;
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
  return Object.freeze({G,PX,STEP,MAX_LOG,SHIELD_TICKS,MAGNET_TICKS,DOUBLE_TICKS,MAX_GROUP,foods,speed,level,make,step,encode,verify});
})();


/* Distinct application-defined v8 UUID namespace; existing Firestore rules already admit v8. */
(function(){
  const prior=window.TteokRunReplay;
  const pattern=/^74746f6b-0004-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  window.TteokRunReplay=Object.freeze({
    version(record){if(record?.source==="V2")return 2;return pattern.test(record?.runId||record?.id||"")?4:prior.version(record)},
    engine(record){return this.version(record)===4?window.TteokRunEngineV4:prior.engine(record)},
    verify(record){return this.engine(record).verify(record)},
    newId(uuid){return "74746f6b-0004-8"+uuid.slice(15)}
  });
})();
