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
const me = () => teachers.find(t => t.id === session);
const save = () => store.set("teachers", teachers);
function data(){ const t = me(); t.data ??= {groups:[],students:[],payments:[],absences:[]}; return t.data; }
function trialLeft(t){ return Math.ceil((t.trialEnds - Date.now()) / 86400000); }
function readOnly(t){ return trialLeft(t) <= 0 && !(t.subscriptionUntil > Date.now()); }

function renderNav(){
  const t = me();
  $("#nav").innerHTML = t
    ? `<span>${esc(t.firstName)} ${esc(t.lastName)}</span> <button class="ghost" onclick="logout()">خروج</button>`
    : `<button class="ghost" onclick="viewLogin()">دخول</button> <button onclick="viewRegister()">ابدأ مجانًا</button>`;
}
function viewHome(){
  renderNav();
  $("#app").innerHTML = `
  <section class="hero"><h1>فوجنا… أفواجك كاملة في جيبك</h1>
  <p>تطبيق جزائري لأساتذة الدعم: الأفواج والتلاميذ، الدفعات والغياب، والمبالغ المتوقّع تحصيلها.</p>
  <button onclick="viewRegister()">جرّب ${CFG.pricing.trialDays} أيام مجانًا</button></section>
  <div class="grid">
    <div class="card"><h3>الأفواج والتلاميذ</h3><p>أفواج بأسماء وأوقات مختلفة، وإضافة تلميذ في أي يوم.</p></div>
    <div class="card"><h3>الدفعات والمتأخرات</h3><p>من خلّص، من خلّص جزئيًا، ومن مازال — بلا دفتر وبلا نسيان.</p></div>
    <div class="card"><h3>الغياب وواتساب</h3><p>رسالة غياب جاهزة تُفتح في واتساب، والأستاذ يضغط إرسال.</p></div>
  </div>
  <h2 style="text-align:center;margin-top:40px">الأسعار</h2>
  <div class="grid">
    <div class="card"><h3>شهري</h3><div class="price">${fmt(CFG.pricing.monthlyDZD)}</div><p>في الشهر، بعد تجربة ${CFG.pricing.trialDays} أيام مجانية.</p></div>
    <div class="card"><h3>سنوي</h3><div class="price">${fmt(CFG.pricing.yearlyDZD)}</div><p>في السنة — شهران مجانًا مقارنة بالشهري.</p></div>
  </div>
  <p style="text-align:center;margin-top:28px"><button class="secondary" onclick="viewOwner()">دخول المالك</button></p>`;
}
function viewRegister(){
  renderNav();
  $("#app").innerHTML = `<div class="card" style="max-width:480px;margin:auto"><h3>إنشاء حساب أستاذ دعم</h3>
  <form id="f">
    <label>الاسم</label><input name="firstName" required>
    <label>اللقب</label><input name="lastName" required>
    <label>الإيميل</label><input name="email" type="email" required>
    <label>رقم الهاتف</label><input name="phone" required placeholder="05xxxxxxxx">
    <label>الولاية</label><input name="wilaya" required>
    <label>المادة</label><input name="subject">
    <label>كلمة السر</label><input name="password" type="password" required minlength="6">
    <label style="font-weight:400"><input type="checkbox" name="consent" required style="width:auto"> أوافق على شروط الاستعمال وسياسة الخصوصية.</label>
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
    viewDashboard("groups");
  };
}
function viewLogin(){
  renderNav();
  $("#app").innerHTML = `<div class="card" style="max-width:420px;margin:auto"><h3>تسجيل الدخول</h3>
  <form id="f"><label>الإيميل</label><input name="email" type="email" required>
  <label>كلمة السر</label><input name="password" type="password" required>
  <button style="width:100%">دخول</button></form></div>`;
  $("#f").onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const t = teachers.find(x => x.email === fd.get("email").trim().toLowerCase());
    if (!t || t.passwordHash !== await hash(fd.get("password"))) return alert("الإيميل أو كلمة السر غير صحيحة.");
    session = t.id; store.set("session", session); viewDashboard("groups");
  };
}
function logout(){ session = null; store.set("session", null); viewHome(); }

function studentPaid(d, sid){ return d.payments.filter(p => p.studentId === sid).reduce((s,p)=>s+Number(p.amount),0); }
function viewDashboard(tab){
  const t = me(); if (!t) return viewHome();
  renderNav();
  const d = data(), ro = readOnly(t);
  const expected = d.students.reduce((s,st)=>{ const g=d.groups.find(g=>g.id===st.groupId); return s+(g?Number(g.fee):0); },0);
  const collected = d.payments.reduce((s,p)=>s+Number(p.amount),0);
  const tabs = [["groups","الأفواج"],["students","التلاميذ"],["payments","الدفعات"],["absences","الغياب"],["account","حسابي"]];
  let body = "";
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
    ${ro?"":`<form id="sf" class="card"><h3>تلميذ جديد</h3>
      <label>الاسم الكامل</label><input name="name" required>
      <label>الفوج</label><select name="groupId">${d.groups.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select>
      <label>هاتف الولي (واتساب)</label><input name="parentPhone" placeholder="0550123456">
      <button>إضافة التلميذ</button></form>`}
    <input id="q" placeholder="ابحث عن تلميذ…" oninput="filterStudents(this.value)" style="margin-top:16px">
    <table><tr><th>التلميذ</th><th>الفوج</th><th>المستحق</th><th>المدفوع</th><th>الحالة</th></tr>
    ${d.students.map(st=>{ const g=d.groups.find(g=>g.id===st.groupId); const fee=g?Number(g.fee):0; const paid=studentPaid(d,st.id);
      const cls = paid>=fee&&fee>0?"paid":paid>0?"partial":"unpaid";
      const lbl = cls==="paid"?"خلّص":cls==="partial"?"جزئي":"مازال";
      return `<tr class="srow"><td>${esc(st.name)}</td><td>${esc(g?.name||"")}</td><td>${fmt(fee)}</td><td>${fmt(paid)}</td><td><span class="badge ${cls}">${lbl}</span></td></tr>`;}).join("")}
    </table>`;
  if (tab === "payments") body = `
    ${ro?"":`<form id="pf" class="card"><h3>تسجيل دفعة</h3>
      <label>التلميذ</label><select name="studentId">${d.students.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>
      <label>المبلغ (دج)</label><input name="amount" type="number" min="1" required>
      <button>تسجيل</button></form>`}
    <table style="margin-top:16px"><tr><th>التاريخ</th><th>التلميذ</th><th>المبلغ</th></tr>
    ${[...d.payments].reverse().map(p=>`<tr><td>${new Date(p.at).toLocaleDateString("fr-DZ")}</td>
      <td>${esc(d.students.find(s=>s.id===p.studentId)?.name||"")}</td><td>${fmt(p.amount)}</td></tr>`).join("")}</table>`;
  if (tab === "absences") body = `
    ${ro?"":`<form id="af" class="card"><h3>تسجيل غياب</h3>
      <label>التلميذ</label><select name="studentId">${d.students.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("")}</select>
      <button>تسجيل الغياب وفتح واتساب</button></form>`}
    <table style="margin-top:16px"><tr><th>التاريخ</th><th>التلميذ</th></tr>
    ${[...d.absences].reverse().map(a=>`<tr><td>${new Date(a.at).toLocaleString("fr-DZ")}</td>
      <td>${esc(d.students.find(s=>s.id===a.studentId)?.name||"")}</td></tr>`).join("")}</table>`;
  if (tab === "account") body = `<div class="card"><h3>حسابي</h3>
    <p>${esc(t.firstName)} ${esc(t.lastName)} — ${esc(t.email)} — ${esc(t.wilaya)}</p>
    <p>${t.subscriptionUntil > Date.now() ? "مفعّل حتى " + new Date(t.subscriptionUntil).toLocaleDateString("fr-DZ")
      : trialLeft(t) > 0 ? `التجربة المجانية: بقي ${trialLeft(t)} يوم` : "انتهت التجربة — الحساب للقراءة والتصدير فقط، وبياناتك محفوظة."}</p>
    <p>الاشتراك: ${fmt(CFG.pricing.monthlyDZD)}/شهر أو ${fmt(CFG.pricing.yearlyDZD)}/سنة عبر ${esc(CFG.payment.method)}${CFG.payment.rip ? " — RIP: " + esc(CFG.payment.rip) : ""}، ثم يُفعَّل بعد التحقق (عادة في نفس اليوم، بحد أقصى 24 ساعة).</p>
    <button class="secondary" onclick="exportCSV()">تصدير التلاميذ CSV</button></div>`;
  $("#app").innerHTML = `
    ${ro?`<div class="notice">انتهت التجربة المجانية. يمكنك الاطلاع والتصدير، وبياناتك لا تُحذف.</div>`:""}
    <div class="stats">
      <div class="stat">المبالغ المتوقّع تحصيلها<b>${fmt(expected)}</b></div>
      <div class="stat">المقبوض<b>${fmt(collected)}</b></div>
      <div class="stat">المتأخرات<b>${fmt(Math.max(expected-collected,0))}</b></div>
      <div class="stat">التلاميذ<b>${d.students.length}</b></div>
    </div>
    <div class="tabs">${tabs.map(([k,l])=>`<button class="${k===tab?"active":""}" onclick="viewDashboard('${k}')">${l}</button>`).join("")}</div>
    ${body}`;
  const bind = (id, fn) => { const f = $(id); if (f) f.onsubmit = e => { e.preventDefault(); fn(new FormData(e.target)); }; };
  bind("#gf", fd => { d.groups.push({id:uid(),name:fd.get("name"),fee:+fd.get("fee"),schedule:fd.get("schedule")}); save(); viewDashboard("groups"); });
  bind("#sf", fd => { d.students.push({id:uid(),name:fd.get("name"),groupId:fd.get("groupId"),parentPhone:fd.get("parentPhone"),joinedAt:Date.now()}); save(); viewDashboard("students"); });
  bind("#pf", fd => { d.payments.push({id:uid(),studentId:fd.get("studentId"),amount:+fd.get("amount"),at:Date.now()}); save(); viewDashboard("payments"); });
  bind("#af", fd => {
    const st = d.students.find(s=>s.id===fd.get("studentId"));
    d.absences.push({id:uid(),studentId:st.id,at:Date.now()}); save();
    if (st.parentPhone) {
      const phone = st.parentPhone.replace(/\D/g,"").replace(/^0/,"213");
      const msg = encodeURIComponent(`السلام عليكم، نعلمكم أن ${st.name} غاب(ت) عن حصة الدعم اليوم. — عبر فوجنا`);
      window.open(`https://wa.me/${phone}?text=${msg}`, "_blank");
    }
    viewDashboard("absences");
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
/* لوحة المالك — محمية برمز المالك في config.js */
function viewOwner(){
  renderNav();
  $("#app").innerHTML = `<div class="card" style="max-width:420px;margin:auto"><h3>دخول المالك</h3>
  <form id="of"><label>رمز المالك</label><input name="code" type="password" required>
  <button style="width:100%">دخول</button></form></div>`;
  $("#of").onsubmit = e => {
    e.preventDefault();
    if (new FormData(e.target).get("code") !== CFG.ownerCode) return alert("رمز المالك غير صحيح.");
    ownerPanel();
  };
}
function ownerPanel(){
  const rows = teachers.map((t,i)=>`<tr><td>${i+1}</td><td>${esc(t.firstName)}</td><td>${esc(t.lastName)}</td>
    <td>${esc(t.email)}</td><td>${esc(t.phone)}</td><td>${esc(t.wilaya)}</td>
    <td>${new Date(t.createdAt).toLocaleDateString("fr-DZ")}</td>
    <td>${t.subscriptionUntil>Date.now()?"مفعّل":trialLeft(t)>0?"تجربة":"منتهية"}</td>
    <td><button class="secondary" onclick="activate('${t.id}',30)">تفعيل شهر</button>
        <button class="secondary" onclick="activate('${t.id}',365)">تفعيل سنة</button></td></tr>`).join("");
  $("#app").innerHTML = `<h2>لوحة المالك</h2>
    <div class="stats"><div class="stat">الأساتذة المسجلون<b>${teachers.length}</b></div></div>
    <p><button onclick="exportTeachers()">تحميل قائمة الأساتذة CSV</button>
       <button class="secondary" onclick="viewHome()">رجوع</button></p>
    <table><tr><th>#</th><th>الاسم</th><th>اللقب</th><th>الإيميل</th><th>الرقم</th><th>الولاية</th><th>التسجيل</th><th>الحالة</th><th>تفعيل</th></tr>${rows}</table>`;
}
function activate(id, days){
  const t = teachers.find(x=>x.id===id);
  t.subscriptionUntil = Math.max(Date.now(), t.subscriptionUntil||0) + days*86400000;
  save(); ownerPanel();
}
function exportTeachers(){
  downloadCSV("fawjna-teachers.csv", [["الرقم","الاسم","اللقب","الإيميل","رقم الهاتف","الولاية","المادة","تاريخ التسجيل","موافقة التسويق"],
    ...teachers.map((t,i)=>[i+1,t.firstName,t.lastName,t.email,t.phone,t.wilaya,t.subject||"",
      new Date(t.createdAt).toISOString().slice(0,10), t.marketingConsent?"نعم":"لا"])]);
}
me() ? viewDashboard("groups") : viewHome();
