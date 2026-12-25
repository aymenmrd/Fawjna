"use strict";
function financialPanel(d,ro){
 const B=FawjnaBooks,m=B.month(Date.now()),l=B.ledger(d,m),next=B.ledger(d,B.after(m)),closed=Object.values(d.monthly||{}).sort((a,b)=>b.month.localeCompare(a.month));
 return `<div class="stack"><section class="card"><h3>دفتر التحصيل</h3><p>المستحقات تقديرية حتى إغلاق الشهر. الدورات والدفع بالحصة يُحسبان منفصلين عن الشهرية.</p><div class="grid" style="margin-top:12px">
 <div class="stat">متوقع الشهر القادم، دون الحصص غير المسجلة<b>${fmt(next.charge)}</b></div><div class="stat">متأخرات الشهور المغلقة<b>${fmt(B.arrears(d,m))}</b></div><div class="stat">مصاريف هذا الشهر<b>${fmt(l.expenses)}</b></div></div></section>
 ${ro?"":`<section class="card"><h3>سجّل مصروفًا</h3><form id="expenseForm"><label for="expenseName">المصروف</label><input id="expenseName" name="name" required maxlength="120"><label for="expenseAmount">المبلغ (دج)</label><input id="expenseAmount" name="amount" type="number" min="1" max="100000000" required><button>حفظ المصروف</button></form></section>
 <section class="card"><h3>إغلاق شهر سابق</h3><p>تُحفَظ لقطة ثابتة للدفتر. لا تُحذف الدفعات كما هي، ولا يُغلق شهر قبل نهايته.</p><form id="closeMonth"><label for="closePeriod">الشهر</label><input id="closePeriod" name="period" type="month" required max="${B.month(new Date(new Date().getFullYear(),new Date().getMonth()-1,1))}"><label><input name="agree" type="checkbox" required> راجعت سجلات الشهر</label><button style="margin-top:8px">أغلق الشهر</button></form></section>`}
 <section class="card"><h3>تقارير الشهور المغلقة</h3>${closed.length?closed.map(x=>`<details><summary>${esc(x.month)} · المتبقي عند الإغلاق ${fmt(x.balance)}</summary><p>مستحق ${fmt(x.charge)} · مدفوع ${fmt(x.paid)} · مصاريف ${fmt(x.expenses)}</p></details>`).join(""):'<p>مازال ما تسكّر حتى شهر.</p>'}</section>
 <section class="card"><h3>نسخة احتياطية</h3><p>تصدير بيانات أفواجك دون كلمات السر. احفظه في مكان آمن؛ قد يتضمن معلومات شخصية.</p><button class="secondary" id="backupData">تحميل بياناتي JSON</button></section></div>`;
}
function attendancePanel(d,ro){
 const today=new Date();const date=FawjnaBooks.month(today)+"-"+String(today.getDate()).padStart(2,"0");
 if(!d.groups.length)return '<p class="empty">أضف فوجًا وتلاميذ باش تسجل الحصة.</p>';
 return `<section class="card"><h3>نداء الحصة</h3><p>اختار الفوج واليوم. الرجوع لنفس الحصة يفتح نفس السجل للتصحيح.</p>
 <form id="attendanceForm"><label for="attGroup">الفوج</label><select id="attGroup" name="group">${d.groups.map(g=>`<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select>
 <label for="attDate">تاريخ الحصة</label><input type="date" id="attDate" name="date" value="${date}" required><div id="attRows"></div>
 ${ro?"":'<button id="attSave" style="margin-top:12px">حفظ نداء الحصة</button>'}</form></section>
 <section class="card" style="margin-top:12px"><h3>غياب فردي ورسالة واتساب</h3><p>لا تُرسل رسالة تلقائيًا. إذا فتحت واتساب، راجعها قبل الإرسال.</p></section>`;
}
function wireWorkflows(tab,d,ro){
 const B=FawjnaBooks,m=B.month(Date.now());
 function bind(id,cb){const f=$(id);if(f)f.onsubmit=e=>{e.preventDefault();if(!ro)cb(new FormData(e.currentTarget));};}
 if(tab==="finance"){
  bind("#expenseForm",fd=>{const name=fd.get("name").trim(),amount=B.cash(fd.get("amount"));if(!name||!amount||B.closed(d,m))return;d.expenses??=[];d.expenses.push({id:uid(),month:m,name,amount});save();viewDashboard("finance");notice("تم حفظ المصروف");});
  bind("#closeMonth",fd=>{const period=fd.get("period");if(!fd.get("agree")||!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)||period>=m)return;if(!d.payments.some(p=>(p.period||B.month(p.at))===period)&&!d.students.some(s=>B.due(d,s,period)>0))return notice("ما كاين حتى حركة في هذا الشهر");B.close(d,period);save();viewDashboard("finance");notice("تم حفظ التقرير دون حذف الدفعات");});
  $("#backupData").onclick=()=>{const a=document.createElement("a");const url=URL.createObjectURL(new Blob([JSON.stringify({format:"fawjna-backup-v1",createdAt:new Date().toISOString(),data:d},null,2)],{type:"application/json"}));a.href=url;a.download="fawjna-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 }
 if(tab==="absences"&&$("#attendanceForm")){
  const group=$("#attGroup"),time=$("#attDate");
  function recalc(){
   const g=d.groups.find(x=>x.id===group.value),date=time.value;
   const session=d.sessions?.[B.key(g.id,date)], locked=ro||B.closed(d,date.slice(0,7));
   const rows=B.roster(d,g);
   $("#attRows").innerHTML=rows.length?rows.map(s=>`<div class="control-row attendance-row"><label for="att-${esc(s.id)}">${esc(s.name)}</label><select ${locked?"disabled":""} name="state-${esc(s.id)}" id="att-${esc(s.id)}"><option value="unset">غير مسجّل</option>${[["present","حاضر"],["absent","غائب"]].map(([k,v])=>`<option value="${k}" ${session?.states[s.id]===k?"selected":""}>${v}</option>`).join("")}</select></div>`).join(""):"<p class='empty'>ما كاين حتى تلميذ نشط في هذا الفوج.</p>";
   const btn=$("#attSave");if(btn)btn.disabled=Boolean(locked||!rows.length||!date);
  }
  group.onchange=recalc;time.onchange=recalc;recalc();
  bind("#attendanceForm",fd=>{const g=d.groups.find(x=>x.id===fd.get("group"));const date=fd.get("date");const states=Object.fromEntries([...fd.entries()].filter(([k])=>k.startsWith("state-")).map(([k,v])=>[k.slice(6),v]));if(!B.record(d,g,date,states))return notice("لا يمكن تعديل هذه الحصة");save();notice("تم حفظ نداء الحصة");});
 }
}
