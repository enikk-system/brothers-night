/* Private host convenience gate + per-game local score handoff.
   The PIN is not a server authentication boundary. Question files are separately
   AES-256-GCM encrypted with a random key supplied only in the private host link.
   No Firebase writes or auth changes are made here. */
(()=>{
"use strict";
const src=new URL(document.currentScript.src);
const hub=new URL("../recreation.html",src);
const KEY="bn-recreation-private-key-v1",UNLOCK="bn-recreation-pin-v1",BOARD="brothers-night-scoreboard-3-v1",TEAMSET="bn-recreation-team-configured-3-v1";
const PIN_HASH="b8d3db5ee15e3be377f8cf175689348daa5818855aa07b095b9d4428d1127870";
const gameIndex={price:0,isim:1,mosaic:2,car:3,yang:4};
const HASH=/^[A-Za-z0-9_-]{43}$/;
function readSession(k){try{return sessionStorage.getItem(k)}catch{return null}}
function keyPresent(){return HASH.test(readSession(KEY)||"")}
function isUnlocked(){return keyPresent()&&readSession(UNLOCK)==="1"}
function clearHost(){try{sessionStorage.removeItem(KEY);sessionStorage.removeItem(UNLOCK)}catch{}}
function takeLinkKey(){
 const h=new URLSearchParams(location.hash.slice(1)), k=h.get("k");
 if(k===null)return false;
 // Remove the secret from the visible address immediately, even if invalid.
 history.replaceState(null,"",location.pathname+location.search);
 if(!HASH.test(k)){clearHost();throw Error("사회자 전용 링크 형식이 올바르지 않습니다.")}
 if(!keyPresent()||readSession(KEY)!==k){sessionStorage.setItem(KEY,k);sessionStorage.removeItem(UNLOCK)}
 return true;
}
const encoder=new TextEncoder();
function keyBytes(k){const str=atob(k.replace(/-/g,"+").replace(/_/g,"/")+"=");return Uint8Array.from(str,x=>x.charCodeAt(0))}
async function decrypt(game,checkOnly=false){
 if(!keyPresent()||(!checkOnly&&!isUnlocked()))throw Error("사회자 전용 링크와 입장 비밀번호가 필요합니다.");
 if(!["price","mosaic","car","check"].includes(game))throw Error("지원하지 않는 문제 데이터입니다.");
 if(!crypto.subtle||typeof DecompressionStream!=="function")throw Error("최신 Chrome 또는 Edge에서 열어 주세요.");
 const response=await fetch(new URL(game+".bin",src),{cache:"no-store",credentials:"same-origin",referrerPolicy:"no-referrer"});
 if(!response.ok)throw Error("서버에서 암호화된 문제 파일을 불러오지 못했습니다. (HTTP "+response.status+")");
 const data=new Uint8Array(await response.arrayBuffer());if(data.length<29)throw Error("암호화 파일이 손상되었습니다.");
 const k=await crypto.subtle.importKey("raw",keyBytes(readSession(KEY)),{name:"AES-GCM"},false,["decrypt"]);
 let raw;
 try{raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:data.slice(0,12),additionalData:encoder.encode("bn-recreation-v1:"+game),tagLength:128},k,data.slice(12))}
 catch{throw Error("전용 링크의 인증 키가 맞지 않거나 파일이 손상되었습니다.")}
 const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
 return JSON.parse(await new Response(stream).text());
}
async function unlock(pin){
 if(!keyPresent())throw Error("차임이 보낸 사회자 전용 링크에서 열어 주세요.");
 const arr=new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(String(pin).trim())));
 const digest=Array.from(arr,x=>x.toString(16).padStart(2,"0")).join("");
 if(digest!==PIN_HASH)throw Error("비밀번호가 일치하지 않습니다.");
 const test=await decrypt("check",true);
 if(test.magic!=="BROTHERS-NIGHT-2026"||test.version!==1)throw Error("전용 링크 또는 서버 문제 파일을 확인하세요.");
 sessionStorage.setItem(UNLOCK,"1");
}
function requireHost(){if(isUnlocked())return true;location.replace(hub.href);return false}
const scoreOK=n=>Number.isInteger(n)&&n>=0&&n<=999999;
function fresh(){return {v:3,names:{A:"A팀",B:"B팀",C:"C팀"},scores:Array.from({length:5},()=>({A:0,B:0,C:0})),game:0,final:false,timer:{duration:60,remaining:60,end:null,show:false}}}
function validBoard(s){
 return s&&s.v===3&&s.names&&["A","B","C"].every(t=>typeof s.names[t]==="string"&&s.names[t].trim()&&s.names[t].length<=30)&&Array.isArray(s.scores)&&[4,5].includes(s.scores.length)&&s.scores.every(x=>x&&scoreOK(x.A)&&scoreOK(x.B)&&scoreOK(x.C))&&Number.isInteger(s.game)&&s.game>=0&&s.game<s.scores.length&&typeof s.final==="boolean"&&s.timer&&Number.isInteger(s.timer.duration)&&s.timer.duration>=1&&s.timer.duration<=3600&&Number.isInteger(s.timer.remaining)&&s.timer.remaining>=0&&s.timer.remaining<=3600&&(s.timer.end===null||(Number.isFinite(s.timer.end)&&s.timer.end>=0))&&typeof s.timer.show==="boolean";
}
function getBoard(){const raw=localStorage.getItem(BOARD);if(!raw)return fresh();let state=JSON.parse(raw);if(!validBoard(state))throw Error("공통 점수판 저장본을 읽을 수 없습니다. 점수판에서 백업을 확인하세요.");while(state.scores.length<5)state.scores.push({A:0,B:0,C:0});return state}
function getTeamNames(){const n=getBoard().names;return {A:n.A.trim().slice(0,14)||"A팀",B:n.B.trim().slice(0,14)||"B팀",C:n.C.trim().slice(0,14)||"C팀"}}
function teamsConfigured(){try{return localStorage.getItem(TEAMSET)==="1"}catch{return false}}
function setTeamNames(a,b,c){
 if(!isUnlocked())throw Error("사회자 전용 진행실에서 팀 이름을 설정하세요.");
 const A=String(a).trim(),B=String(b).trim(),C=String(c).trim();
 if(!A||!B||!C||A.length>14||B.length>14||C.length>14)throw Error("팀 이름은 각각 1~14자로 입력하세요.");
 const state=getBoard();state.names={A,B,C};localStorage.setItem(TEAMSET,"1");localStorage.setItem(BOARD,JSON.stringify(state));return state;
}
function sendScore(id,a,b,c){
 if(!isUnlocked())throw Error("사회자 전용 진행실에서 게임을 열어 주세요.");
 const idx=gameIndex[id];if(idx===undefined||!scoreOK(a)||!scoreOK(b)||!scoreOK(c))throw Error("전송할 점수를 확인하세요.");
 const state=getBoard();state.scores[idx]={A:a,B:b,C:c};state.game=idx;state.final=false;
 localStorage.setItem(BOARD,JSON.stringify(state));
}
// Audience popups should not retain inherited host secrets. Clearing this
// per-tab sessionStorage does not log out the opener or alter Firebase.
if(["#audience","#screen"].includes(location.hash)||["player","screen"].includes(new URLSearchParams(location.search).get("view")))clearHost();
window.BNRecreation=Object.freeze({takeLinkKey,keyPresent,isUnlocked,unlock,requireHost,readData:game=>decrypt(game),sendScore,getBoard,getTeamNames,teamsConfigured,setTeamNames,lock:clearHost});
})();
