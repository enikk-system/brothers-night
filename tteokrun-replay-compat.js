/* Lazy legacy replay compatibility. Current engine stays isolated in the main page. */
(function(){
 "use strict";
 const currentVersion=window.TteokRunEngineV26?26:window.TteokRunEngineV25?25:0;
 const currentEngine=currentVersion===26?window.TteokRunEngineV26:window.TteokRunEngineV25;
 const currentReplay=window.TteokRunReplay;
 if(!currentVersion||!currentEngine||!currentReplay||typeof currentReplay.newId!=="function")throw new Error("현재 떡국런 엔진 또는 리플레이 초기화 실패");
 const prefix="74746f6b-00"+currentVersion+"-8";
 const currentPattern=new RegExp("^"+prefix+"[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$","i");
 const paths=["tteokrun-engine-v2.js","tteokrun-engine-v3.js","tteokrun-engine-v4.js"];
 for(let v=5;v<currentVersion;v++)paths.push("tteokrun-preview-v"+v+".js");
 let legacyFrame=null,legacyReplay=null,legacyPromise=null,legacyFailure=null;
 const recordId=record=>typeof record?.runId==="string"?record.runId:typeof record?.id==="string"?record.id:"";
 const isCurrent=record=>currentPattern.test(recordId(record));
 function versionOf(record){
  if(record?.source==="V2")return 2;
  const id=recordId(record),tag=/^74746f6b-(\d{4})-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.exec(id);
  if(tag){const v=Number(tag[1]);if(v>=4&&v<=26)return v}
  if(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return 3;
  return 2;
 }
 async function ensureLegacy(){
  if(legacyReplay)return legacyReplay;
  if(legacyFailure)throw legacyFailure;
  if(legacyPromise)return legacyPromise;
  legacyPromise=(async()=>{
   const frame=document.createElement("iframe");
   frame.hidden=true;frame.tabIndex=-1;frame.setAttribute("aria-hidden","true");
   frame.style.cssText="display:none!important;width:0;height:0;border:0";
   const ready=new Promise((resolve,reject)=>{
    frame.addEventListener("load",resolve,{once:true});
    frame.addEventListener("error",()=>reject(new Error("구버전 리플레이 호환 프레임 생성 실패")),{once:true});
   });
   frame.src="about:blank";document.body.appendChild(frame);await ready;
   const doc=frame.contentDocument,base=doc.createElement("base");
   base.href=new URL(".",document.baseURI).href;doc.head.appendChild(base);
   const loadOne=path=>new Promise((resolve,reject)=>{
    const script=doc.createElement("script");script.async=false;script.src=path;
    script.onload=resolve;script.onerror=()=>reject(new Error("구버전 리플레이 엔진 로드 실패: "+path));
    doc.head.appendChild(script);
   });
   const results=await Promise.allSettled(paths.map(loadOne));
   const failed=results.find(result=>result.status==="rejected");
   if(failed){frame.remove();throw failed.reason}
   const replay=frame.contentWindow.TteokRunReplay;
   if(!replay||typeof replay.engine!=="function"||typeof replay.verify!=="function"){frame.remove();throw new Error("구버전 리플레이 호환 엔진 초기화 실패")}
   legacyFrame=frame;legacyReplay=replay;return replay;
  })().catch(error=>{legacyFailure=error;legacyPromise=null;throw error});
  return legacyPromise;
 }
 async function engineAsync(record){
  if(isCurrent(record))return currentEngine;
  if(versionOf(record)>currentVersion)throw new Error("이 페이지의 현재 엔진보다 새로운 기록입니다.");
  const replay=await ensureLegacy();return replay.engine(record);
 }
 const registry={
  version:versionOf,
  engine(record){if(isCurrent(record))return currentEngine;if(!legacyReplay)throw new Error("구버전 기록은 engineAsync() 또는 verifyAsync()로 확인해야 합니다.");return legacyReplay.engine(record)},
  engineAsync,
  verify(record){const engine=this.engine(record);return engine.verify(record)},
  newId(uuid){return currentReplay.newId(uuid)},
  async verifyAsync(record){const engine=await engineAsync(record);return engine.verify(record)},
  async loadLegacy(){await ensureLegacy();return true}
 };
 window.TteokRunReplay=Object.freeze(registry);
})();