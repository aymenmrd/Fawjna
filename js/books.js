"use strict";
(function(root){
 const month=(t)=>{const a=new Date(t);return a.getFullYear()+"-"+String(a.getMonth()+1).padStart(2,"0");};
 const after=(m)=>{const [y,n]=m.split("-").map(Number);return month(new Date(y,n,1));};
 const cash=x=>Number.isFinite(+x)&&+x>0?Math.round(+x):0;
 const payment=p=>p.reverses?-cash(p.amount):cash(p.amount);
 const key=(g,m)=>g+"@"+m;
 const roster=(d,g)=>d.students.filter(s=>s.groupId===g.id&&!s.waiting&&!s.inactive);
 const room=(d,g)=>g.capacity?Math.max(0,g.capacity-roster(d,g).length):Infinity;
 const nextWait=(d,g)=>d.students.filter(s=>s.groupId===g.id&&s.waiting&&!s.inactive).sort((a,b)=>a.joinedAt-b.joinedAt)[0];
 function activate(d,g){const s=nextWait(d,g);if(!s||!room(d,g))return null;s.waiting=false;s.activeFrom=Date.now();return s;}
 const closed=(d,m)=>d.monthly?.[m];
 function due(d,s,m){
  const g=d.groups.find(g=>g.id===s.groupId);
  if(!g||s.waiting||s.inactive||(s.activeFrom&&month(s.activeFrom)>m)||(s.joinedAt&&month(s.joinedAt)>m))return 0;
  if(g.starts&&m<g.starts.slice(0,7)||g.ends&&m>g.ends.slice(0,7))return 0;
  const related=s.family&&d.students.some(o=>(o.personId||o.id)!==(s.personId||s.id)&&!o.waiting&&!o.inactive&&o.family===s.family);
  let amount=cash(g.fee);
  if(g.billing==="session")amount*=Object.values(d.sessions||{}).filter(q=>q.groupId===g.id&&q.date.slice(0,7)===m&&q.states[s.id]==="present").length;
  if(g.billing==="intensive"){
   // Charge the fixed course fee once, in the course's starting month.
   amount=(g.starts||"").slice(0,7)===m?amount:0;
  }
  return related?Math.round(amount*(100-Math.min(100,cash(g.discount)))/100):amount;
 }
 function ledger(d,m){
  if(closed(d,m))return closed(d,m);
  const students=d.students.map(s=>{
   const charge=due(d,s,m), paid=d.payments.filter(p=>p.studentId===s.id&&(p.period||month(p.at))===m).reduce((n,p)=>n+payment(p),0);
   return {id:s.id,name:s.name,charge,paid,balance:Math.max(0,charge-paid)};
  });
  return {month:m,students,charge:students.reduce((n,s)=>n+s.charge,0),paid:students.reduce((n,s)=>n+s.paid,0),balance:students.reduce((n,s)=>n+s.balance,0),expenses:(d.expenses||[]).filter(e=>e.month===m).reduce((n,e)=>n+cash(e.amount),0)};
 }
 function close(d,m){
  d.monthly??={};
  if(!closed(d,m))d.monthly[m]={...ledger(d,m),closedAt:Date.now()};
  return d.monthly[m];
 }
 function outstanding(d,l,s){
  return Math.max(0,s.balance-d.payments.filter(p=>p.studentId===s.id&&p.period===l.month&&p.at>l.closedAt).reduce((n,p)=>n+payment(p),0));
 }
 function arrears(d,m){return Object.values(d.monthly||{}).filter(l=>l.month<m).reduce((n,l)=>n+l.students.reduce((a,s)=>a+outstanding(d,l,s),0),0);}
 function otherPeriods(d,m){return Object.values(d.monthly||{}).filter(l=>l.month<m&&l.students.some(s=>outstanding(d,l,s)>0)).map(l=>l.month).sort().reverse();}
 function record(d,g,date,states){
  if(!g||!/^\d{4}-\d\d-\d\d$/.test(date)||closed(d,date.slice(0,7)))return false;
  const ids=new Set(roster(d,g).map(s=>s.id));d.sessions??={};
  const old=d.sessions[key(g.id,date)];
  // Preserve historical students not on the current roster.
  const merged={...old?.states};
  for(const [id,status] of Object.entries(states))if(ids.has(id)&&["present","absent","unset"].includes(status)){if(status==="unset")delete merged[id];else merged[id]=status}
  d.sessions[key(g.id,date)]={groupId:g.id,date,states:merged};
  return true;
 }
 function cancellable(d,p,now=Date.now()){
  const m=month(now),period=p?.period||(p?.at?month(p.at):"");
  if(!p||p.reverses||month(p.at)!==m||closed(d,m)||d.payments.some(r=>r.reverses===p.id))return false;
  return !closed(d,period)||p.at>closed(d,period).closedAt;
 }
 function correct(d,p,reason,replacement,makeId,now=Date.now()){
  if(!cancellable(d,p,now)||!String(reason||"").trim())return false;
  const period=p.period||month(p.at),amount=cash(replacement),report=closed(d,period);
  if(report){const line=report.students.find(s=>s.id===p.studentId);if(!line||amount>outstanding(d,report,line)+cash(p.amount))return false;}
  const at=Math.max(now,(report?.closedAt||0)+1);
  d.payments.push({id:makeId(),studentId:p.studentId,amount:cash(p.amount),period,at,reason:String(reason).trim().slice(0,250),reverses:p.id});
  if(amount){
   const remaining=report?outstanding(d,report,report.students.find(s=>s.id===p.studentId)):ledger(d,period).students.find(s=>s.id===p.studentId)?.balance||0;
   d.payments.push({id:makeId(),studentId:p.studentId,amount,period,at,replaces:p.id,balanceAfter:Math.max(0,remaining-amount)});
  }
  return true;
 }
 const api={payment,cancellable,correct,after,month,cash,roster,room,nextWait,activate,closed,due,ledger,close,arrears,outstanding,otherPeriods,record,key};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.FawjnaBooks=api;
})(globalThis);
