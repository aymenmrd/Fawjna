"use strict";
/* فوجنا Fawjna — نسخة مستقلة (واجهة + تخزين محلي).
   ملاحظة: هذه النسخة للتشغيل المحلي/التجريبي؛ الإنتاج متعدد المستخدمين يحتاج خادمًا وقاعدة بيانات. */
const CFG = window.FAWJNA_CONFIG;
const $ = (s, el=document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = n => Number(n||0).toLocaleString("fr-DZ") + " دج";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem("fawjna_"+k)) ?? d; } catch { return d; } },
  set(k, v){ localStorage.setItem("fawjna_"+k, JSON.stringify(v)); }
};
async function hash(text){
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2,"0")).join("");
}
let teachers = store.get("teachers", []);
let session = store.get("session", null);
const me = () => demo || teachers.find(t => t.id === session);
const save = () => { if(!demo) store.set("teachers", teachers); };
function data(){ const t = me(); t.data ??= {groups:[],students:[],payments:[],absences:[]}; return t.data; }
function trialLeft(t){ return Math.ceil((t.trialEnds - Date.now()) / 86400000); }
function readOnly(t){ return trialLeft(t) <= 0 && !(t.subscriptionUntil > Date.now()); }

let demo=null, toastTimer;
function startDemo(){
 demo={id:"demo",firstName:"أستاذ",lastName:"تجريبي",trialEnds:Date.now()+86400000,data:{
 groups:[{id:"dg",name:"رياضيات · الرابعة متوسط",fee:2000,schedule:"الجمعة 09:00 · السبت 12:00"}],
 students:["نور","ياسين","مريم","آدم","سارة"].map((name,i)=>({id:"d"+i,name:name+" (وهمي)",groupId:"dg",parentPhone:""})),
 payments:[{id:"p1",studentId:"d0",amount:2000,at:Date.now()},{id:"p2",studentId:"d1",amount:2000,at:Date.now()},{id:"p3",studentId:"d2",amount:1000,at:Date.now()}],absences:[]}};
 viewDashboard("today");
}
function notice(text){const box=$("#toast");box.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.textContent="",2800);}
function monthKey(ms){const d=new Date(ms);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;}
function studentProfile(id){
 const d=data(),s=d.students.find(x=>x.id===id);if(!s)return;
 const g=d.groups.find(x=>x.id===s.groupId), panel=$("#profile");
 const payments=d.payments.filter(x=>x.studentId===id).slice().reverse();
 const absences=d.absences.filter(x=>x.studentId===id).slice().reverse();
 const day=ms=>new Date(ms).toLocaleDateString("ar-DZ");
 panel.hidden=false;panel.innerHTML=`<div class="control-row"><h3 id="profile-heading" tabindex="-1">${esc(s.name)}</h3><button class="secondary" id="closeProfile">إغلاق الملف</button></div>
 <p>${esc(g?.name||"بلا فوج")} · المدفوع هذا الشهر: ${fmt(studentPaid(d,id))}</p>
 <div class="grid"><div><h4>سجل الدفعات</h4>${payments.length?`<ul>${payments.map(x=>`<li>${day(x.at)} · ${fmt(x.amount)}</li>`).join("")}</ul>`:`<p>لا توجد دفعات.</p>`}</div>
 <div><h4>سجل الغياب</h4>${absences.length?`<ul>${absences.map(x=>`<li>${day(x.at)}</li>`).join("")}</ul>`:`<p>لا يوجد غياب مسجّل.</p>`}</div></div>`;
 $("#closeProfile").onclick=()=>{panel.hidden=true;$("#q")?.focus();};$("#profile-heading").focus();panel.scrollIntoView({block:"nearest"});
}
function dashboardToday(d){
 const g=d.groups[0];return `<div class="grid">
 <section class="card"><span class="step">أفواجك</span><h3>${g?esc(g.name):"ابدأ بفوجك الأول"}</h3><p>${g?esc(g.schedule||"ما زال ما تحددش التوقيت"):"أضف اسم الفوج والسعر والتوقيت."}</p><button style="margin-top:12px" onclick="viewDashboard('groups')">${g?"فتح الأفواج":"إضافة فوج"}</button></section>
 <section class="card"><span class="step">المتابعة اليومية</span><h3>سجّل الغياب أو الدفعة</h3><div class="actions"><button onclick="viewDashboard('absences')">الغياب</button><button class="secondary" onclick="viewDashboard('payments')">الدفعات</button></div></section></div>`;
}
function renderNav(){const t=me();$("#nav").innerHTML=demo?'<button class="secondary" onclick="logout()">خروج من الديمو</button>':t?'<span class="who">'+esc(t.firstName)+'</span> <button class="secondary" onclick="logout()">خروج</button>':'<button class="ghost" onclick="viewLogin()">دخول</button> <button onclick="startDemo()">جرّب الآن</button>';}
function viewHome(){
 renderNav();
 $("#app").innerHTML=`
 <section class="hero"><div><span class="tag">مكتب رقمي لأساتذة الدعم</span><h1>أفواجك، حضورك ودفعاتك في جيبك.</h1><p>اعرف في لحظة شكون خلّص، شكون غاب، وواش بقالك تحصّل. واجهة عربية مريحة من الهاتف.</p>
 <div class="actions"><button class="primary" onclick="startDemo()">جرّب بفوج وهمي</button><button class="secondary" onclick="viewLogin()">دخول الأستاذ</button></div>
 <small>الديمو بلا حساب، وما يحفظش ولا يرسل بيانات.</small></div>
 <div class="preview" aria-label="مثال من لوحة الأستاذ"><div class="kicker">معاينة ببيانات وهمية</div><h3>رياضيات · الرابعة متوسط</h3>
 <div class="preview-row"><p>التلاميذ</p><strong>5 تلاميذ</strong></div><div class="preview-row"><p>المقبوض هذا الشهر</p><strong>5,000 دج</strong></div>
 <div class="preview-row"><p>المتبقي تقديريًا</p><strong>5,000 دج</strong></div><div class="progress" aria-label="نصف المبلغ محصّل"><span style="width:50%"></span></div></div></section>
 <section class="section"><h2>نهار الأستاذ، خطوة بخطوة</h2><div class="grid">
 <article class="card"><span class="step">01 · نظّم</span><h3>فوج في دقيقة</h3><p>اسم الفوج، التوقيت والسعر، وبعدها أضف التلاميذ بالاسم.</p></article>
 <article class="card"><span class="step">02 · تابع</span><h3>الحضور والدفعات</h3><p>سجّل الدفعات والغياب، وافتح سجل أي تلميذ من البحث.</p></article>
 <article class="card"><span class="step">03 · تواصل</span><h3>رسالة للولي</h3><p>فوجنا يجهّز نص الغياب، وأنت تراجع الرسالة وترسلها من واتساب.</p></article></div></section>
 <section class="section"><h2>وش نزيدو من الموقع الحالي؟</h2>
 <p style="margin-bottom:12px">المزايا التالية مرجع للتطوير، وما راهيش مفعّلة في معاينة GitHub.</p>
 <div class="grid"><article class="card"><span class="step">الدفتر المالي</span><h3>الشهر الجاي وإغلاق الشهر</h3><p>توقّع التحصيل منفصل عن المقبوض والمتأخرات والمصاريف. عند الإغلاق، نحفظ التقرير ونرحّل المتأخرات بلا ما نمسحو سجل الدفعات.</p></article>
 <article class="card"><span class="step">تنظيم الأفواج</span><h3>المقاعد وقائمة الانتظار</h3><p>سعة لكل فوج، وقائمة انتظار تتحرّك كي يفرغ مكان.</p></article>
 <article class="card"><span class="step">تسعير مرن</span><h3>تخفيض الإخوة</h3><p>ربط الإخوة بولي مشترك بعد التأكيد، ودفع بالحصة أو بالشهر لكل تلميذ.</p></article>
 <article class="card"><span class="step">قبل الامتحانات</span><h3>دورات مكثّفة</h3><p>باقة بسعر وتاريخ نهاية منفصلين عن الشهرية، ومسودة إعلان جماعي للأولياء.</p></article></div></section>
 <section class="section"><h2>باقات فوجنا</h2><div class="grid"><article class="card"><h3>شهري</h3><b class="price">${fmt(CFG.pricing.monthlyDZD)}</b><p>سعر الشهر</p></article><article class="card"><h3>سنوي</h3><b class="price">${fmt(CFG.pricing.yearlyDZD)}</b><p>أوفر من 12 شهرًا بالباقة الشهرية</p></article></div>
 <p style="margin-top:10px">الموقع الحالي يعرض تجربة 7 أيام بلا بطاقة. الدفع ببريدي موب يدوي، والاشتراك يمرّ من «قيد التحقق» إلى «مفعّل». هذه المعاينة لا تستقبل مدفوعات ولا تفعّل اشتراكات.</p></section>`;
}
function viewRegister(){
  renderNav();
  $("#app").innerHTML = `<div class="card" style="max-width:480px;margin:auto"><h3>إنشاء حساب محلي للتجربة</h3><p class="notice">استعمل بيانات وهمية فقط. الحساب لا يتزامن بين الأجهزة.</p>
  <form id="f">
    <label>الاسم</label><input name="firstName" required>
    <label>اللقب</label><input name="lastName" required>
    <label>الإيميل</label><input name="email" type="email" required>
    <label>رقم الهاتف</label><input name="phone" required placeholder="05xxxxxxxx">
    <label>الولاية</label><input name="wilaya" required>
    <label>المادة</label><input name="subject">
    <label>كلمة السر</label><input name="password" type="password" required minlength="6">
    <label style="font-weight:400"><input type="checkbox" name="consent" required style="width:auto"> أؤكد أن هذه بيانات اختبار وهمية.</label>
    <label style="font-weight:400;display:block;margin:8px 0"><input type="checkbox" name="marketing" style="width:auto"> أوافق على تلقي عروض منتجات فوجنا الأخرى (اختياري).</label>
    <button style="width:100%">ابدأ التجربة المجانية</button>
  </form></div>`;
  $("#f").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = fd.get("email").trim().toLowerCase();
    if (teachers.some(t => t.email === email)) return alert("هذا الإيميل مسجل من قبل.");
    const t = { id: uid(), firstName: fd.get("firstName"), lastName: fd.get("lastName"), email,
      phone: fd.get("phone"), wilaya: fd.get("wilaya"), subject: fd.get("subject"),
      passwordHash: await hash(fd.get("password")), marketingConsent: !!fd.get("marketing"),
      createdAt: Date.now(), trialEnds: Date.now() + CFG.pricing.trialDays*86400000,
      subscriptionUntil: 0, data: {groups:[],students:[],payments:[],absences:[]} };
    teachers.push(t); save(); session = t.id; store.set("session", session);
    viewDashboard("today");
  };
}
function viewLogin(){
  renderNav();
  $("#app").innerHTML = `<div class="card" style="max-width:420px;margin:auto"><h3>دخول الأستاذ</h3><p>للحسابات التجريبية المحفوظة في هذا المتصفح.</p>
  <div class="actions" style="margin:12px 0"><button class="secondary" onclick="viewRegister()">أنشئ حساب اختبار محلي</button></div><form id="f"><label>الإيميل</label><input name="email" type="email" required>
  <label>كلمة السر</label><input name="password" type="password" required>
  <button style="width:100%">دخول</button></form></div>`;
  $("#f").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const t = teachers.find(x => x.email === fd.get("email").trim().toLowerCase());
    if (!t || t.passwordHash !== await hash(fd.get("password"))) return alert("الإيميل أو كلمة السر غير صحيحة.");
    session = t.id; store.set("session", session); viewDashboard("today");
  };
}
function logout(){ if(demo){demo=null;return session?viewDashboard("today"):viewHome();} session = null; store.set("session", null); viewHome(); }

function studentPaid(d, sid){ return d.payments.filter(p => p.studentId === sid && monthKey(p.at)===monthKey(Date.now())).reduce((s,p)=>s+Number(p.amount),0); }
function viewDashboard(tab){
  const t = me(); if (!t) return viewHome();
  renderNav();
  const d = data(), ro = readOnly(t);
  const expected = d.students.reduce((s,st)=>{ const g=d.groups.find(g=>g.id===st.groupId); return s+(g?Number(g.fee):0); },0);
  const collected = d.payments.filter(p=>monthKey(p.at)===monthKey(Date.now())).reduce((s,p)=>s+Number(p.amount),0);
  const tabs = [["today","اليوم"],["groups","الأفواج"],["students","التلاميذ"],["payments","الدفعات"],["absences","الغياب"],["account","حسابي"]];
  let body = tab==="today" ? dashboardToday(d) : "";
  if (tab === "groups") body = `
    ${ro?"":`<form id="gf" class="card"><h3>فوج جديد</h3>
      <label>اسم الفوج</label><input name="name" required placeholder="فوج السبت — 4 متوسط">
      <label>السعر الشهري (دج)</label><input name="fee" type="number" min="0" required>
      <label>الأوقات</label><input name="schedule" placeholder="الجمعة 9:00، السبت 12:00">
      <button>إضافة الفوج</button></form>`}
    <div class="grid" style="margin-top:16px">${d.groups.map(g=>`
      <div class="card"><h3>${esc(g.name)}</h3><p>${fmt(g.fee)} / شهر<br>${esc(g.schedule||"")}<br>
      ${d.students.filter(s=>s.groupId===g.id).length} تلميذ</p></div>`).join("") || "<p>لا أفواج بعد.</p>"}</div>`;
  if (tab === "students") body = `
    ${ro?"":!d.groups.length?`<p class="empty">أضف فوجًا قبل إضافة التلميذ.</p>`:`<form id="sf" class="card"><h3>تلميذ جديد</h3>
      <label>الاسم الكامل</label><input name="name" required>
      <label>الفوج</label><select name="groupId">${d.groups.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select>
      ${demo?"":`<label>هاتف الولي (اختياري)</label><input name="parentPhone" type="tel" placeholder="0550123456">`}
      <button>إضافة التلميذ</button></form>`}
    <input id="q" aria-label="ابحث باسم التلميذ" type="search" placeholder="ابحث عن تلميذ…" oninput="filterStudents(this.value)" style="margin-top:16px">
    <table><tr><th>التلميذ</th><th>الفوج</th><th>المستحق</th><th>المدفوع</th><th>الحالة</th></tr>
    ${d.students.map(st=>{ const g=d.groups.find(g=>g.id===st.groupId); const fee=g?Number(g.fee):0; const paid=studentPaid(d,st.id);
      const cls = paid>=fee&&fee>0?"paid":paid>0?"partial":"unpaid";
      const lbl = cls==="paid"?"خلّص":cls==="partial"?"جزئي":"مازال";
      return `<tr class="srow"><td><button type="button" class="link profile-link" data-id="${esc(st.id)}">${esc(st.name)}</button></td><td>${esc(g?.name||"")}</td><td>${fmt(fee)}</td><td>${fmt(paid)}</td><td><span class="badge ${cls}">${lbl}</span></td></tr>`;}).join("")}
    </table><section id="profile" hidden class="card detail" aria-labelledby="profile-heading"></section>`;
  if (tab === "payments") body = `
    ${ro?"":!d.students.length?`<p class="empty">أضف تلميذًا قبل تسجيل دفعة.</p>`:`<form id="pf" class="card"><h3>تسجيل دفعة</h3>
      <label>التلميذ</label><select name="studentId">${d.students.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>
      <label>المبلغ (دج)</label><input name="amount" type="number" min="1" required>
      <button>تسجيل</button></form>`}
    <table style="margin-top:16px"><tr><th>التاريخ</th><th>التلميذ</th><th>المبلغ</th></tr>
    ${[...d.payments].reverse().map(p=>`<tr><td>${new Date(p.at).toLocaleDateString("fr-DZ")}</td>
      <td>${esc(d.students.find(s=>s.id===p.studentId)?.name||"")}</td><td>${fmt(p.amount)}</td></tr>`).join("")}</table>`;
  if (tab === "absences") body = `
    ${ro?"":!d.students.length?`<p class="empty">أضف تلميذًا قبل تسجيل غياب.</p>`:`<form id="af" class="card"><h3>تسجيل غياب</h3>
      <label>التلميذ</label><select name="studentId">${d.students.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>
      <button>${demo?"تسجيل غياب تجريبي":"تسجيل الغياب وفتح رسالة واتساب"}</button></form>`}
    <table style="margin-top:16px"><tr><th>التاريخ</th><th>التلميذ</th></tr>
    ${[...d.absences].reverse().map(a=>`<tr><td>${new Date(a.at).toLocaleString("fr-DZ")}</td>
      <td>${esc(d.students.find(s=>s.id===a.studentId)?.name||"")}</td></tr>`).join("")}</table>`;
  if (tab === "account") body = demo ? `<div class="card"><h3>حساب تجريبي</h3><p>الاشتراك والتصدير غير متاحين في الديمو.</p></div>` : `<div class="card"><h3>حسابي</h3>
    <p>${esc(t.firstName)} ${esc(t.lastName)} — ${esc(t.email)} — ${esc(t.wilaya)}</p>
    <p>${t.subscriptionUntil > Date.now() ? "مفعّل حتى " + new Date(t.subscriptionUntil).toLocaleDateString("fr-DZ")
      : trialLeft(t) > 0 ? `التجربة المجانية: بقي ${trialLeft(t)} يوم` : "انتهت التجربة — الحساب للقراءة والتصدير فقط، وبياناتك محفوظة."}</p>
    <p>الاشتراك: ${fmt(CFG.pricing.monthlyDZD)}/شهر أو ${fmt(CFG.pricing.yearlyDZD)}/سنة عبر ${esc(CFG.payment.method)}${CFG.payment.rip ? " — RIP: " + esc(CFG.payment.rip) : ""}، التفعيل الخادمي ليس متاحًا في هذه النسخة التجريبية.</p>
    <button class="secondary" onclick="exportCSV()">تصدير التلاميذ CSV</button></div>`;
  $("#app").innerHTML = `
    ${demo?`<div class="notice demo-label"><strong>أنت في فوج وهمي</strong>التغييرات مؤقتة، لا تُحفظ ولا تُرسل.</div>`:""}
    <header class="page-head"><p class="step">مكتب الأستاذ</p><h1>${tabs.find(x=>x[0]===tab)?.[1]||"اليوم"}</h1><p>${new Date().toLocaleDateString("ar-DZ",{weekday:"long",month:"long",day:"numeric"})}</p></header>
    ${ro?`<div class="notice">انتهت التجربة المجانية. يمكنك الاطلاع والتصدير، وبياناتك لا تُحذف.</div>`:""}
    <div class="stats">
      <div class="stat">مستحقات الشهر التقديرية<b>${fmt(expected)}</b></div>
      <div class="stat">المقبوض هذا الشهر<b>${fmt(collected)}</b></div>
      <div class="stat">متبقّي الشهر تقديريًا<b>${fmt(d.students.reduce((sum,s)=>sum+Math.max(Number(d.groups.find(g=>g.id===s.groupId)?.fee||0)-studentPaid(d,s.id),0),0))}</b></div>
      <div class="stat">التلاميذ<b>${d.students.length}</b></div>
    </div>
    <div class="tabs">${tabs.map(([k,l])=>`<button class="${k===tab?"active":""}" onclick="viewDashboard('${k}')">${l}</button>`).join("")}</div>
    ${body}`;
  $("#app").querySelectorAll("table").forEach(table=>{const box=document.createElement("div");box.className="tablebox";table.before(box);box.append(table);});
  $("#app").querySelectorAll(".profile-link").forEach(btn=>btn.onclick=()=>studentProfile(btn.dataset.id));
  const bind = (id, fn) => { const f = $(id); if (f) f.onsubmit = e => { e.preventDefault(); fn(new FormData(e.target)); }; };
  bind("#gf", fd => { d.groups.push({id:uid(),name:fd.get("name"),fee:+fd.get("fee"),schedule:fd.get("schedule")}); save(); viewDashboard("groups"); notice("تمت إضافة الفوج"); });
  bind("#sf", fd => { d.students.push({id:uid(),name:fd.get("name"),groupId:fd.get("groupId"),parentPhone:fd.get("parentPhone"),joinedAt:Date.now()}); save(); viewDashboard("students"); notice("تمت إضافة التلميذ"); });
  bind("#pf", fd => { d.payments.push({id:uid(),studentId:fd.get("studentId"),amount:+fd.get("amount"),at:Date.now()}); save(); viewDashboard("payments"); notice("تم تسجيل الدفعة"); });
  bind("#af", fd => {
    const st = d.students.find(s=>s.id===fd.get("studentId"));
    if(!st)return;
    d.absences.push({id:uid(),studentId:st.id,at:Date.now()}); save();
    let invalidPhone=false;
    if (!demo && st.parentPhone) {
      const phone = st.parentPhone.replace(/\D/g,"").replace(/^0/,"213");
      const msg = encodeURIComponent(`السلام عليكم، نعلمكم أن ${st.name} غاب(ت) عن حصة الدعم اليوم. — عبر فوجنا`);
      if (/^213[567]\d{8}$/.test(phone)) window.open(`https://wa.me/${phone}?text=${msg}`, "_blank", "noopener,noreferrer");
      else invalidPhone=true;
    }
    viewDashboard("absences"); notice(demo?"سُجّل غياب وهمي، لم تُرسل رسالة":invalidPhone?"سُجّل الغياب. رقم الولي غير صالح.":"سُجّل الغياب");
  });
}
function filterStudents(q){ document.querySelectorAll(".srow").forEach(r => r.style.display = r.textContent.includes(q) ? "" : "none"); }
function downloadCSV(name, rows){
  const csv = "﻿" + rows.map(r => r.map(c => `"${String(c??"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
function exportCSV(){
  const d = data();
  downloadCSV("fawjna-students.csv", [["التلميذ","الفوج","هاتف الولي","المستحق","المدفوع"],
    ...d.students.map(st => { const g=d.groups.find(g=>g.id===st.groupId);
      return [st.name, g?.name||"", st.parentPhone||"", g?.fee||0, studentPaid(d,st.id)]; })]);
}

me() ? viewDashboard("today") : viewHome();
