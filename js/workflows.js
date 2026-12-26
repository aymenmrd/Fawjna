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
 ${ro?"":'<div class="actions" style="margin-top:12px"><button id="attAll" class="secondary" type="button">علّم الكل حاضر</button><button id="attSave">حفظ نداء الحصة</button><button id="attUndo" class="secondary" type="button" hidden>تراجع عن آخر حفظ</button></div>'}</form></section>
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
  const group=$("#attGroup"),time=$("#attDate"),all=$("#attAll"),undo=$("#attUndo");let previous=null;
  if(attendanceGroup&&[...group.options].some(o=>o.value===attendanceGroup))group.value=attendanceGroup;
  attendanceGroup="";
  function recalc(){
   const g=d.groups.find(x=>x.id===group.value),date=time.value;
   const session=d.sessions?.[B.key(g.id,date)], locked=ro||B.closed(d,date.slice(0,7));
   const rows=B.roster(d,g);
   $("#attRows").innerHTML=rows.length?rows.map(s=>`<div class="control-row attendance-row"><label for="att-${esc(s.id)}">${esc(s.name)}</label><select ${locked?"disabled":""} name="state-${esc(s.id)}" id="att-${esc(s.id)}"><option value="unset">غير مسجّل</option>${[["present","حاضر"],["absent","غائب"]].map(([k,v])=>`<option value="${k}" ${session?.states[s.id]===k?"selected":""}>${v}</option>`).join("")}</select></div>`).join(""):"<p class='empty'>ما كاين حتى تلميذ نشط في هذا الفوج.</p>";
   const btn=$("#attSave");if(btn)btn.disabled=Boolean(locked||!rows.length||!date);
   if(all)all.disabled=Boolean(locked||!rows.length||!date);
   if(undo)undo.hidden=Boolean(locked||!previous||previous.key!==B.key(g.id,date));
  }
  group.onchange=recalc;time.onchange=recalc;recalc();
  if(all)all.onclick=()=>{if(readOnly(me()))return;$("#attRows").querySelectorAll("select:not(:disabled)").forEach(x=>x.value="present");};
  if(undo)undo.onclick=()=>{if(!previous||readOnly(me()))return;const key=B.key(group.value,time.value);if(key!==previous.key||B.closed(d,time.value.slice(0,7)))return;
   if(previous.snapshot)d.sessions[key]=previous.snapshot;else delete d.sessions[key];
   previous=null;save();recalc();notice("تم التراجع. ما تبعثت حتى رسالة.");
  };
  bind("#attendanceForm",fd=>{const g=d.groups.find(x=>x.id===fd.get("group")),date=fd.get("date");if(!g||readOnly(me()))return;
   const key=B.key(g.id,date),snapshot=d.sessions?.[key]?structuredClone(d.sessions[key]):null;
   const states=Object.fromEntries([...fd.entries()].filter(([k])=>k.startsWith("state-")).map(([k,v])=>[k.slice(6),v]));
   if(!B.record(d,g,date,states))return notice("لا يمكن تعديل هذه الحصة");previous={key,snapshot};save();recalc();notice("تم حفظ نداء الحصة");});
 }
}

function bulkPanel(d){
 return `<details class="card" style="margin-top:12px"><summary>إضافة تلاميذ بالجملة</summary>
 <p>الصق اسمًا في كل سطر، أو عمود الأسماء من Excel. لن نقرأ أعمدة أرقام الهاتف.</p>
 <form id="bulkForm">
 <label for="bulkGroup">الفوج</label><select id="bulkGroup">${d.groups.map(g=>`<option value="${esc(g.id)}">${esc(g.name)}</option>`).join("")}</select>
 <label for="bulkNames">الأسماء (لحد 150 سطر)</label><textarea id="bulkNames" rows="5" maxlength="20000" required></textarea>
 <div class="actions"><button id="bulkPreview" type="button" class="secondary">معاينة الأسماء</button><button id="bulkApply" type="submit" disabled>اعتمد الإضافة</button></div>
 <div id="bulkResult" aria-live="polite"></div></form></details>`;
}
function wireBulk(d){
 const form=$("#bulkForm");if(!form)return;
 const names=$("#bulkNames"),group=$("#bulkGroup"),result=$("#bulkResult"),apply=$("#bulkApply");
 const B=FawjnaBooks,D=FawjnaDaily;let ready=null;
 const reset=()=>{ready=null;apply.disabled=true;result.replaceChildren();};
 names.oninput=reset;group.onchange=reset;
 $("#bulkPreview").onclick=()=>{
  const g=d.groups.find(x=>x.id===group.value);if(!g||readOnly(me()))return;
  const review=D.preview(d,g,names.value);
  const good=review.filter(x=>x.status==="ready").length,waiting=Math.max(0,good-B.room(d,g));
  ready=good?{group:g.id,input:names.value}:null;apply.disabled=!ready;
  const namesStatus={ready:"جاهز",invalid:"اسم غير صالح",duplicate:"مكرر في القائمة",exists:"مسجل في الفوج"};
  result.innerHTML=`<p>${good} اسم صالح، ${review.length-good} متجاوز، ${waiting} في الانتظار.</p><ul class="bulk-results">${review.map(x=>`<li>${esc(x.name||"سطر فارغ")} · ${namesStatus[x.status]}</li>`).join("")}</ul>`;
 };
 form.onsubmit=e=>{
  e.preventDefault();if(!ready||ready.group!==group.value||ready.input!==names.value||readOnly(me()))return;
  const g=d.groups.find(x=>x.id===group.value);if(!g)return;
  const entries=D.preview(d,g,names.value).filter(x=>x.status==="ready");let waiting=0,added=0;
  for(const entry of entries){const row=D.add(d,g,entry.name,uid);if(row){added++;if(row.waiting)waiting++;}}
  if(added)save();viewDashboard("students");notice(`أُضيف ${added} تلميذ، منهم ${waiting} في الانتظار`);
 };
}

function showReceipt(d,p){
 const box=$("#paymentDetail");if(!box||!p||p.reverses||d.payments.some(r=>r.reverses===p.id))return;
 const B=FawjnaBooks,s=d.students.find(x=>x.id===p.studentId),g=d.groups.find(x=>x.id===s?.groupId);
 const text=["وصل دفع · فوجنا","التلميذ: "+(s?.name||"—"),"الفوج: "+(g?.name||"—"),"الشهر: "+(p.period||B.month(p.at)),"المدفوع: "+fmt(B.payment(p)),p.balanceAfter===undefined?"الباقي وقت الدفع: غير محفوظ للدفعة القديمة":"الباقي وقت الدفع: "+fmt(p.balanceAfter),"مرجع: "+p.id].join("\n");
 box.hidden=false;box.innerHTML=`<div class="control-row"><h3>وصل الدفع</h3><button class="secondary" id="receiptClose">إغلاق</button></div><p>راجع بيانات الوصل قبل مشاركته مع الولي.</p><textarea id="receiptContent" aria-label="محتوى الوصل" readonly rows="7">${esc(text)}</textarea><button type="button" id="receiptCopy">نسخ الوصل</button>`;
 $("#receiptClose").onclick=()=>box.hidden=true;
 $("#receiptCopy").onclick=async()=>{try{await navigator.clipboard.writeText(text);notice("نُسخ الوصل. لم يُرسل لأي أحد.");}catch{$("#receiptContent").select();notice("حددت الوصل لتنسخه يدويًا");}};
 box.scrollIntoView({block:"nearest"});
}
function wireReceipts(d,ro){
 const B=FawjnaBooks;
 $("#app").querySelectorAll(".receipt-btn").forEach(btn=>btn.onclick=()=>showReceipt(d,d.payments.find(p=>p.id===btn.dataset.id)));
 if(ro)return;
 $("#app").querySelectorAll(".correct-btn").forEach(btn=>btn.onclick=()=>{
  const p=d.payments.find(x=>x.id===btn.dataset.id),box=$("#paymentDetail");
  if(readOnly(me())||!B.cancellable(d,p))return;
  box.hidden=false;box.innerHTML=`<h3>تصحيح دفعة ${fmt(p.amount)}</h3><p>تُحفظ الدفعة الأصلية ويضاف قيد عكسي. اكتب 0 إذا كانت الدفعة بالكامل بالخطأ.</p>
  <form id="correctForm"><label for="correctAmount">المبلغ الصحيح (دج)</label><input id="correctAmount" type="number" required min="0" max="100000000"><label for="correctReason">السبب</label><input id="correctReason" required maxlength="250"><div class="actions"><button>تأكيد التصحيح</button><button type="button" class="secondary" id="abortCorrection">رجوع</button></div></form>`;
  $("#abortCorrection").onclick=()=>box.hidden=true;
  $("#correctForm").onsubmit=e=>{e.preventDefault();if(readOnly(me()))return;if(!B.correct(d,p,$("#correctReason").value,$("#correctAmount").value,uid))return notice("تعذّر التصحيح. راجع المبلغ والسجل.");save();viewDashboard("payments");notice("حُفظ التصحيح وبقيت الدفعة الأصلية في السجل.");};
  box.scrollIntoView({block:"nearest"});
 });
}

async function ownerQueue(){
 const box=$("#ownerQueue");if(!box)return;
 try{
  const {proofs}=await api("owner/proofs");if(!box.isConnected)return;
  box.innerHTML=`<h3>طلبات التفعيل قيد التحقق</h3><p>راجع التحويل خارج فوجنا أولًا. هذه الشاشة لا تتحقق تلقائيًا ولا تحوّل أموالًا.</p>
  ${proofs.length?proofs.map(p=>`<form class="card owner-proof" data-id="${esc(p.id)}" style="margin-top:12px"><h4>${esc(p.email)} · ${p.plan==="year"?"سنوية":"شهرية"}</h4><p>رقم العملية: <b dir="ltr">${esc(p.reference)}</b></p>
  <label>سبب القرار<input name="reason" maxlength="250" required></label><div class="actions"><button name="decision" value="approved">قبول وتفعيل</button><button name="decision" value="rejected" class="secondary">رفض</button></div></form>`).join(""):"<p>لا توجد طلبات معلّقة.</p>"}`;
  box.querySelectorAll(".owner-proof").forEach(form=>form.onsubmit=async e=>{
   e.preventDefault();const decision=e.submitter?.value,reason=new FormData(form).get("reason").trim();
   if(!reason||!["approved","rejected"].includes(decision))return;
   if(!confirm(decision==="approved"?"هل تحققت من التحويل وتريد تفعيل الاشتراك؟":"هل تريد رفض الطلب وإظهار السبب للأستاذ؟"))return;
   form.querySelectorAll("button").forEach(b=>b.disabled=true);
   try{await api("owner/review","POST",{id:form.dataset.id,decision,reason});notice(decision==="approved"?"تم تفعيل الاشتراك":"تم توثيق الرفض");await ownerQueue();}
   catch(err){notice(err.message);form.querySelectorAll("button").forEach(b=>b.disabled=false);}
  });
 }catch(e){if(box.isConnected)box.textContent=e.message;}
}
