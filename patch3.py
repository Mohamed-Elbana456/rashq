# -*- coding: utf-8 -*-
p='assets/js/app.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert old in s, old[:90]
    s=s.replace(old,new,1)

NEW = r"""
/* ===========================================================
   الإشعارات
   =========================================================== */
async function viewNotifications() {
  if (!S.user) return '<div class="empty">لازم تسجّل دخول.<br><br><a class="btn btn-gold" href="#/login">تسجيل الدخول</a></div>';
  var r = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(60);
  var list = r.data || [];
  var body = list.length ? list.map(function (n) {
    return '<div class="card"' + (n.is_read ? '' : ' style="border-color:var(--gold-3);background:linear-gradient(160deg,#fffdf7,#fff)"') + '>' +
      '<div class="row-between"><b>' + esc(n.title) + '</b><span class="small muted">' + esc(dt(n.created_at)) + '</span></div>' +
      (n.body ? '<div class="small" style="margin-top:6px;color:var(--ink-2)">' + esc(n.body) + '</div>' : '') + '</div>';
  }).join('') : '<div class="empty">مفيش إشعارات لسا.</div>';
  return '<div class="row-between" style="margin-top:16px"><h2 class="section-title" style="margin:0">الإشعارات</h2>' +
    '<button class="btn btn-ghost btn-sm" id="markReadBtn">تعليم الكل كمقروء</button></div>' + body;
}
async function markAllRead() {
  var r = await sb.rpc('mark_notifications_read');
  if (r.error) { toast(errText(r.error), 'err'); return; }
  S.unread = 0; renderHeader(); toast('تم تعليم الكل كمقروء ✅', 'ok'); router();
}

/* ===========================================================
   كيف يعمل + الأسئلة الشائعة
   =========================================================== */
function viewHow() {
  var st = S.settings || {};
  var steps = [
    ['اعمل حساب', 'التسجيل بالبريد وكلمة سر. مفيش استخدام من غير حساب.'],
    ['اشحن رصيدك', 'حوّل على فودافون كاش ' + (st.vodafone_number || '') + ' أو انستاباي ' + (st.instapay_number || '') + '، وبعدها ابعت طلب إيداع من صفحة «ايداع». الإدارة توافق والرصيد يزيد.'],
    ['اختار الخدمة', 'من الرئيسية اختار المنصة، بعدها الخدمة (متابعين/لايكات/مشاهدات/ريبوست)، حدد الكمية وحط اللينك.'],
    ['تابع الطلب', 'السعر بيتخصم من رصيدك فورًا، والطلب بيظهر في «طلباتي» بحالته. لو اترفض أو اتلغى بيرجع المبلغ.'],
    ['محتاج مساعدة؟', 'شات AI بيرد على أسئلتك، ولو محتاج حد من الفريق اضغط «كلّم خدمة العملاء» على واتساب.']
  ];
  return '<section style="margin-top:16px"><h1 style="font-size:24px;margin:0 0 6px">كيف يعمل الموقع</h1>' +
    '<div class="small muted" style="margin-bottom:16px">5 خطوات من التسجيل لحد تنفيذ الطلب.</div>' +
    '<div class="stack">' + steps.map(function (s, i) {
      return '<div class="card row" style="align-items:flex-start"><span class="pill gold">' + (i + 1) + '</span>' +
        '<div><b>' + esc(s[0]) + '</b><div class="small muted" style="margin-top:3px">' + esc(s[1]) + '</div></div></div>';
    }).join('') + '</div></section>' +
    '<section class="section"><h2 class="section-title">الأسئلة الشائعة</h2>' +
    '<div class="stack">' + (S.faq.length ? S.faq.map(function (f) {
      return '<details class="card faq"><summary>' + esc(f.question) + '</summary>' +
        '<div class="small muted" style="margin-top:8px;line-height:1.9">' + esc(f.answer) + '</div></details>';
    }).join('') : '<div class="empty">مفيش أسئلة مضافة.</div>') + '</div></section>' +
    '<div class="card" style="margin-top:16px"><b>لسه عندك سؤال؟</b>' +
      '<div class="small muted">كلّم خدمة العملاء على واتساب أو اسأل الشات.</div>' +
      '<div class="row" style="margin-top:10px"><a class="btn btn-gold btn-sm" href="' + esc(waLink(supportWa(), 'مرحبًا، عندي سؤال')) + '" target="_blank" rel="noopener">واتساب</a>' +
      '<a class="btn btn-ghost btn-sm" href="#/support">شات AI</a></div></div>';
}

/* ===========================================================
   إدارة: كوبونات / تقييمات / أسئلة
   =========================================================== */
async function addCoupon() {
  var code = ($('#cpCode').value || '').trim().toUpperCase();
  var percent = parseInt($('#cpPercent').value, 10);
  var maxUses = parseInt($('#cpMax').value, 10);
  if (!code || !(percent > 0 && percent <= 100)) { toast('اكتب كود ونسبة من 1 لـ 100', 'err'); return; }
  var r = await sb.from('coupons').insert({ code: code, percent: percent, max_uses: isNaN(maxUses) ? null : maxUses });
  if (r.error) { toast(errText(r.error) + ' — ممكن الكود موجود قبل كده', 'err'); return; }
  toast('تمت إضافة الكوبون ✅', 'ok'); router();
}
async function toggleCoupon(id, active) {
  var r = await sb.from('coupons').update({ is_active: active === '1' }).eq('id', id);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تم التحديث ✅', 'ok'); router();
}
async function deleteCoupon(id) {
  if (!confirm('متأكد تحذف الكوبون؟')) return;
  var r = await sb.from('coupons').delete().eq('id', id);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تم الحذف', 'ok'); router();
}
async function addReview() {
  var name = ($('#rvName').value || '').trim();
  var rating = parseInt($('#rvRating').value, 10) || 5;
  var body = ($('#rvBody').value || '').trim();
  if (!name || !body) { toast('اكتب الاسم والتعليق', 'err'); return; }
  var r = await sb.from('reviews').insert({ name: name, rating: rating, body: body, is_published: true });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadExtras(); toast('تمت إضافة التقييم ✅', 'ok'); router();
}
async function toggleReview(id, pub) {
  var r = await sb.from('reviews').update({ is_published: pub === '1' }).eq('id', id);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadExtras(); toast('تم التحديث ✅', 'ok'); router();
}
async function deleteReview(id) {
  if (!confirm('متأكد تحذف التقييم؟')) return;
  var r = await sb.from('reviews').delete().eq('id', id);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadExtras(); toast('تم الحذف', 'ok'); router();
}
async function addFaq() {
  var q = ($('#fqQ').value || '').trim();
  var a = ($('#fqA').value || '').trim();
  if (!q || !a) { toast('اكتب السؤال والجواب', 'err'); return; }
  var r = await sb.from('faq_items').insert({ question: q, answer: a, sort_order: (S.faq.length + 1) });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadExtras(); toast('تمت الإضافة ✅', 'ok'); router();
}
async function deleteFaq(id) {
  if (!confirm('متأكد تحذف السؤال؟')) return;
  var r = await sb.from('faq_items').delete().eq('id', id);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadExtras(); toast('تم الحذف', 'ok'); router();
}
"""

marker = "/* ===========================================================\n   الراوتر والأحداث"
assert marker in s
s = s.replace(marker, NEW + "\n" + marker, 1)

# admin sections: coupons / reviews / faq
ADM = r"""
  else if (section === 'coupons') {
    var cps = await sb.from('coupons').select('*').order('created_at', { ascending: false }).limit(200);
    var cl = cps.data || [];
    body = '<div class="card" style="margin-top:12px"><b>كوبون جديد</b><div class="stack" style="margin-top:10px">' +
      '<input class="input" id="cpCode" placeholder="الكود (مثال: WELCOME10)">' +
      '<div class="row"><input class="input" id="cpPercent" type="number" placeholder="نسبة الخصم %" min="1" max="100">' +
      '<input class="input" id="cpMax" type="number" placeholder="أقصى استخدامات (اختياري)"></div>' +
      '<button class="btn btn-gold" id="addCouponBtn">إضافة كوبون</button></div></div>' +
      '<div class="table-wrap" style="margin-top:12px">' + (cl.length ? '<table><thead><tr><th>الكود</th><th>الخصم</th><th>الاستخدامات</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        cl.map(function (c) {
          return '<tr><td><b>' + esc(c.code) + '</b></td><td>' + c.percent + '%</td>' +
            '<td>' + c.uses + (c.max_uses ? ' / ' + c.max_uses : '') + '</td>' +
            '<td>' + (c.is_active ? '<span class="pill green">شغال</span>' : '<span class="pill red">متوقف</span>') + '</td>' +
            '<td><button class="btn btn-ghost btn-sm" data-cptoggle="' + c.id + '" data-to="' + (c.is_active ? '0' : '1') + '">' + (c.is_active ? 'إيقاف' : 'تشغيل') + '</button> ' +
            '<button class="btn btn-danger btn-sm" data-cpdel="' + c.id + '">حذف</button></td></tr>';
        }).join('') + '</tbody></table>' : '<div class="empty">مفيش كوبونات.</div>') + '</div>';
  }

  else if (section === 'reviews') {
    var rv = await sb.from('reviews').select('*').order('sort_order');
    var rl = rv.data || [];
    body = '<div class="card" style="margin-top:12px"><b>تقييم جديد</b><div class="stack" style="margin-top:10px">' +
      '<input class="input" id="rvName" placeholder="اسم العميل">' +
      '<select class="input" id="rvRating"><option value="5">★★★★★</option><option value="4">★★★★</option><option value="3">★★★</option><option value="2">★★</option><option value="1">★</option></select>' +
      '<textarea class="input" id="rvBody" placeholder="نص التقييم"></textarea>' +
      '<button class="btn btn-gold" id="addReviewBtn">إضافة تقييم</button></div></div>' +
      '<div class="stack" style="margin-top:12px">' + (rl.length ? rl.map(function (r) {
        return '<div class="card"><div class="row-between"><b>' + esc(r.name) + '</b><span class="pill gold">' + '★★★★★'.slice(0, r.rating) + '</span></div>' +
          '<div class="small muted" style="margin-top:6px">' + esc(r.body) + '</div>' +
          '<div class="row" style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-rvtoggle="' + r.id + '" data-to="' + (r.is_published ? '0' : '1') + '">' +
          (r.is_published ? 'إخفاء' : 'نشر') + '</button>' +
          '<button class="btn btn-danger btn-sm" data-rvdel="' + r.id + '">حذف</button></div></div>';
      }).join('') : '<div class="empty">مفيش تقييمات.</div>') + '</div>';
  }

  else if (section === 'faq') {
    var fq = await sb.from('faq_items').select('*').order('sort_order');
    var fl = fq.data || [];
    body = '<div class="card" style="margin-top:12px"><b>سؤال جديد</b><div class="stack" style="margin-top:10px">' +
      '<input class="input" id="fqQ" placeholder="السؤال">' +
      '<textarea class="input" id="fqA" placeholder="الجواب"></textarea>' +
      '<button class="btn btn-gold" id="addFaqBtn">إضافة سؤال</button></div></div>' +
      '<div class="stack" style="margin-top:12px">' + (fl.length ? fl.map(function (f) {
        return '<div class="card"><div class="row-between"><b>' + esc(f.question) + '</b>' +
          '<button class="btn btn-danger btn-sm" data-fqdel="' + f.id + '">حذف</button></div>' +
          '<div class="small muted" style="margin-top:6px">' + esc(f.answer) + '</div></div>';
      }).join('') : '<div class="empty">مفيش أسئلة.</div>') + '</div>';
  }

  else if (section === 'settings') {"""
rep("  else if (section === 'settings') {", ADM)

# router routes
rep("""    else if (seg[0] === 'admin') html = await viewAdmin(seg[1]);""",
"""    else if (seg[0] === 'admin') html = await viewAdmin(seg[1]);
    else if (seg[0] === 'notifications') html = await viewNotifications();
    else if (seg[0] === 'how') html = viewHow();""")

# click handlers for new buttons
rep("""    if (e.target && e.target.id === 'addServiceBtn') { addService(); }""",
"""    if (e.target && e.target.id === 'addServiceBtn') { addService(); }
    if (e.target && e.target.id === 'markReadBtn') { markAllRead(); }
    if (e.target && e.target.id === 'addCouponBtn') { addCoupon(); }
    if (e.target && e.target.id === 'addReviewBtn') { addReview(); }
    if (e.target && e.target.id === 'addFaqBtn') { addFaq(); }
    var cp = e.target.closest('[data-cptoggle]'); if (cp) { toggleCoupon(cp.getAttribute('data-cptoggle'), cp.getAttribute('data-to')); }
    var cpd = e.target.closest('[data-cpdel]'); if (cpd) { deleteCoupon(cpd.getAttribute('data-cpdel')); }
    var rv = e.target.closest('[data-rvtoggle]'); if (rv) { toggleReview(rv.getAttribute('data-rvtoggle'), rv.getAttribute('data-to')); }
    var rvd = e.target.closest('[data-rvdel]'); if (rvd) { deleteReview(rvd.getAttribute('data-rvdel')); }
    var fqd = e.target.closest('[data-fqdel]'); if (fqd) { deleteFaq(fqd.getAttribute('data-fqdel')); }""")

# login throttle
rep("""  var email = form.email.value.trim(), pass = form.password.value;
  authError('');
  var btn = form.querySelector('button[type=submit]');""",
"""  var email = form.email.value.trim(), pass = form.password.value;
  authError('');
  var chk = await sb.rpc('login_check', { p_email: email });
  if (chk.data && chk.data.locked) {
    authError('محاولات دخول كتير غلط. استنى ' + Math.ceil((chk.data.remaining || 0) / 60) + ' دقيقة وجرّب تاني.');
    return;
  }
  var btn = form.querySelector('button[type=submit]');""")

rep("""  if (r.error) { authError(errText(r.error)); return; }
  S.user = r.data.user;
  await loadProfile();""",
"""  if (r.error) { await sb.rpc('login_record', { p_email: email, p_ok: false }); authError(errText(r.error)); return; }
  await sb.rpc('login_record', { p_email: email, p_ok: true });
  S.user = r.data.user;
  await loadProfile();""")

# boot: extras + unread
rep("""  await Promise.all([loadSettings(), loadCatalog()]);
  await loadProfile();
  renderHeader();""",
"""  await Promise.all([loadSettings(), loadCatalog(), loadExtras()]);
  await loadProfile();
  await loadUnread();
  renderHeader();""")

# refresh unread after login/register
rep("""  renderHeader();
  toast('أهلًا بيك 👋', 'ok');""",
"""  await loadUnread();
  renderHeader();
  toast('أهلًا بيك 👋', 'ok');""")

open(p,'w',encoding='utf-8').write(s)
print('patched part B')
