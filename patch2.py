# -*- coding: utf-8 -*-
p='assets/js/app.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert old in s, old[:90]
    s=s.replace(old,new,1)

rep("""  DEPOSIT_NOT_FOUND: 'طلب الإيداع مش موجود.',
  ORDER_NOT_FOUND: 'الطلب مش موجود.'""",
"""  DEPOSIT_NOT_FOUND: 'طلب الإيداع مش موجود.',
  ORDER_NOT_FOUND: 'الطلب مش موجود.',
  DUPLICATE_ORDER: 'الطلب دا مكرر: نفس اللينك اتعمل عليه طلب لنفس الخدمة قبل كده.',
  DAILY_LIMIT: 'وصلت للحد الأقصى من الطلبات في اليوم. جرّب تاني بكره أو كلّم خدمة العملاء.',
  COUPON_NOT_FOUND: 'الكود غير صحيح.',
  COUPON_INACTIVE: 'الكود متوقف.',
  COUPON_EXPIRED: 'الكود منتهي.',
  COUPON_USED_UP: 'الكود وصل لأقصى عدد استخدامات.',
  LOGIN_LOCKED: 'محاولات دخول كتير غلط. استنى شوية وجرّب تاني.'""")

rep("var S = { user: null, profile: null, settings: null, platforms: [], services: [], ready: false, chat: [] };",
    "var S = { user: null, profile: null, settings: null, platforms: [], services: [], reviews: [], faq: [], unread: 0, ready: false, chat: [] };")

rep("""async function loadCatalog() {""",
"""async function loadExtras() {
  var r = await sb.from('reviews').select('*').eq('is_published', true).order('sort_order').limit(12);
  S.reviews = r.data || [];
  var f = await sb.from('faq_items').select('*').eq('is_active', true).order('sort_order');
  S.faq = f.data || [];
}
async function loadUnread() {
  S.unread = 0;
  if (!S.user) return;
  var r = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', S.user.id).eq('is_read', false);
  S.unread = r.count || 0;
}
async function loadCatalog() {""")

rep("""  if (S.user && S.profile) {
    right.innerHTML = '<a class="balance-chip" href="#/account">رصيدك <b>' + esc(money(S.profile.balance)) + '</b></a>';
  } else if (S.user) {""",
"""  if (S.user && S.profile) {
    var bell = '<a class="bell-btn" href="#/notifications" aria-label="الإشعارات">🔔' +
      (S.unread > 0 ? '<span class="bell-badge">' + (S.unread > 9 ? '9+' : S.unread) + '</span>' : '') + '</a>';
    right.innerHTML = '<a class="balance-chip" href="#/account">رصيدك <b>' + esc(money(S.profile.balance)) + '</b></a>' + bell;
  } else if (S.user) {""")

rep("""  '<section class="section"><h2 class="section-title">شحن ألعاب</h2>' +""",
"""  (S.reviews.length ? '<section class="section"><h2 class="section-title">آراء العملاء</h2>' +
    '<div class="stack">' + S.reviews.map(function (r) {
      return '<div class="card"><div class="row-between"><b>' + esc(r.name) + '</b>' +
        '<span class="pill gold">' + '★★★★★'.slice(0, r.rating) + '</span></div>' +
        '<div class="small" style="margin-top:6px;color:var(--ink-2)">' + esc(r.body) + '</div></div>';
    }).join('') + '</div></section>' : '') +
  '<section class="section"><h2 class="section-title">شحن ألعاب</h2>' +""")

rep("""  '<div class="footer">' + esc(st.site_name || 'رشق') + ' — كل الحقوق محفوظة<br>' +""",
"""  '<div class="footer"><a href="#/how">كيف يعمل · الأسئلة الشائعة</a><br>' + esc(st.site_name || 'رشق') + ' — كل الحقوق محفوظة<br>' +""")

rep("""function viewRegister() {
  var addMode = location.hash.indexOf('add=1') !== -1;""",
"""function viewRegister() {
  var addMode = location.hash.indexOf('add=1') !== -1;
  var refCode = new URLSearchParams((location.hash.split('?')[1] || '')).get('ref') || '';""")

rep("""      '<button class="btn btn-gold btn-block" type="submit">انشاء الحساب</button>' +
    '</form>' +""",
"""      (refCode ? '<div class="ok-box">هتسجل بكود إحالة: <b>' + esc(refCode) + '</b> — هيتم إضافة مكافأة للطرفين.</div>' : '') +
      '<input type="hidden" name="ref" value="' + esc(refCode) + '">' +
      '<button class="btn btn-gold btn-block" type="submit">انشاء الحساب</button>' +
    '</form>' +""")

rep("""  var r = await sb.auth.signUp({ email: email, password: pass, options: { data: { full_name: name, phone: phone } } });""",
"""  var ref = form.ref ? form.ref.value.trim() : '';
  var r = await sb.auth.signUp({ email: email, password: pass, options: { data: { full_name: name, phone: phone, ref: ref || null } } });""")

rep("""    '<div class="card" style="background:var(--soft);margin-bottom:12px"><div class="row-between"><span>الإجمالي</span>' +""",
"""    '<div class="field"><label>كود خصم (اختياري)</label><div class="row">' +
      '<input class="input" id="ordCoupon" placeholder="مثال: WELCOME10" style="flex:1">' +
      '<button class="btn btn-ghost btn-sm" id="ordCouponBtn">تطبيق</button></div>' +
      '<div class="hint" id="ordCouponMsg"></div></div>' +
    '<div class="card" style="background:var(--soft);margin-bottom:12px"><div class="row-between"><span>الإجمالي</span>' +""")

rep("""  var qtyEl = $('#ordQty');
  function recalc() {
    var q = parseInt(qtyEl.value, 10) || 0;
    $('#ordTotal').textContent = money(s.price_per_1000 * q / 1000);
  }
  qtyEl.addEventListener('input', recalc);
  recalc();""",
"""  var qtyEl = $('#ordQty');
  window.__couponPercent = 0;
  function recalc() {
    var q = parseInt(qtyEl.value, 10) || 0;
    var base = s.price_per_1000 * q / 1000;
    var disc = window.__couponPercent ? base * window.__couponPercent / 100 : 0;
    $('#ordTotal').innerHTML = disc > 0
      ? '<span style="text-decoration:line-through;color:var(--muted);font-size:14px">' + esc(money(base)) + '</span> ' + esc(money(base - disc))
      : esc(money(base));
  }
  qtyEl.addEventListener('input', recalc);
  recalc();
  var cb = $('#ordCouponBtn');
  if (cb) cb.addEventListener('click', async function () {
    var code = ($('#ordCoupon').value || '').trim();
    var msg = $('#ordCouponMsg');
    if (!code) { window.__couponPercent = 0; msg.textContent = ''; recalc(); return; }
    var r = await sb.rpc('validate_coupon', { p_code: code });
    if (r.error) { window.__couponPercent = 0; msg.innerHTML = '<span style="color:var(--red)">' + esc(errText(r.error)) + '</span>'; recalc(); return; }
    window.__couponPercent = r.data.percent;
    msg.innerHTML = '<span style="color:var(--green)">تم تطبيق خصم ' + r.data.percent + '%</span>';
    recalc();
  });""")

rep("""  var r = await sb.rpc('place_order', { p_service_id: serviceId, p_link: link, p_quantity: q, p_note: note || null });""",
"""  var coupon = ($('#ordCoupon') && $('#ordCoupon').value.trim()) || null;
  var r = await sb.rpc('place_order', { p_service_id: serviceId, p_link: link, p_quantity: q, p_note: note || null, p_coupon: coupon });""")

rep("""  closeModal();
  await loadProfile();
  renderHeader();
  toast('تم استلام طلبك ✅', 'ok');
  go('#/account');""",
"""  closeModal();
  await loadProfile();
  await loadUnread();
  renderHeader();
  toast('تم استلام طلبك ✅', 'ok');
  go('#/account');""")

rep("""    completed: ['green', 'مكتمل'], canceled: ['red', 'ملغي'],""",
"""    completed: ['green', 'مكتمل'], canceled: ['red', 'ملغي'], rejected: ['red', 'مرفوض'],""")

rep("""    ['orders:طلباتي', 'deposits:إيداعاتي', 'profile:بياناتي'].map(function (t) {""",
"""    ['orders:طلباتي', 'deposits:إيداعاتي', 'referral:الإحالات', 'profile:بياناتي'].map(function (t) {""")

rep("""  } else {
    body = '<div class="card"><form id="profForm">' +""",
"""  } else if (ACC_TAB === 'referral') {
    var code = (S.profile && S.profile.referral_code) || '';
    var link = location.origin + location.pathname + '#/register?ref=' + encodeURIComponent(code);
    var rr = await sb.from('referrals').select('*').eq('referrer_id', S.user.id);
    var refs = rr.data || [];
    var credited = refs.filter(function (x) { return x.status === 'credited'; });
    var earned = credited.reduce(function (a, b) { return a + num(b.amount); }, 0);
    body = '<div class="card"><div class="row-between"><b>كود الإحالة</b><span class="pill gold">' + esc(code) + '</span></div>' +
      '<div class="small muted" style="margin-top:8px">شارك اللينك دا. كل حساب جديد يسجل بيه، انت وهو بتاخدوا مكافأة على رصيدكم.</div>' +
      '<div class="field" style="margin-top:12px"><input class="input" id="refLink" value="' + esc(link) + '" readonly></div>' +
      '<button class="btn btn-gold btn-block" data-copy="' + esc(link) + '">نسخ لينك الإحالة</button></div>' +
      '<div class="stat-grid" style="margin-top:11px">' +
        '<div class="stat"><span>حسابات مسجلة بكودك</span><b>' + refs.length + '</b></div>' +
        '<div class="stat"><span>مكافآت مضافة</span><b>' + credited.length + '</b></div>' +
        '<div class="stat"><span>إجمالي المكاسب</span><b style="font-size:16px">' + esc(money(earned)) + '</b></div>' +
      '</div>' +
      (refs.length ? '<div class="card" style="margin-top:11px">' + refs.map(function (x) {
        return '<div class="kv"><span>' + esc(dt(x.created_at)) + '</span><b>' + (x.status === 'credited' ? 'مضافة ' + money(x.amount) : 'مستنية أول إيداع') + '</b></div>';
      }).join('') + '</div>' : '');
  } else {
    body = '<div class="card"><form id="profForm">' +""")

rep("""  var tabs = [['overview', 'نظرة عامة'], ['deposits', 'الإيداعات'], ['orders', 'الطلبات'],
    ['services', 'الخدمات'], ['platforms', 'المنصات'], ['customers', 'العملاء'], ['settings', 'الإعدادات']];""",
"""  var tabs = [['overview', 'نظرة عامة'], ['deposits', 'الإيداعات'], ['orders', 'الطلبات'],
    ['services', 'الخدمات'], ['platforms', 'المنصات'], ['coupons', 'الكوبونات'],
    ['reviews', 'التقييمات'], ['faq', 'الأسئلة'], ['customers', 'العملاء'], ['settings', 'الإعدادات']];""")

rep("""            ['pending:قيد الانتظار', 'processing:جاري التنفيذ', 'completed:مكتمل', 'canceled:ملغي (استرجاع)'].map(function (s) {""",
"""            ['pending:قيد الانتظار', 'processing:جاري التنفيذ', 'completed:مكتمل', 'rejected:مرفوض (استرجاع)', 'canceled:ملغي (استرجاع)'].map(function (s) {""")

rep("""      '<div class="field"><label>قاعدة معرفة الشات AI (كل سطر سؤال وجوابه)</label>""",
"""      '<div class="field"><label>مكافأة الإحالة (لكل طرف)</label><input class="input" name="referral_reward" type="number" step="1" value="' + num(s.referral_reward) + '"></div>' +
      '<div class="field"><label>متى تُضاف مكافأة الإحالة؟</label><select class="input" name="referral_after_deposit">' +
        '<option value="0"' + (s.referral_after_deposit ? '' : ' selected') + '>عند تسجيل الحساب الجديد</option>' +
        '<option value="1"' + (s.referral_after_deposit ? ' selected' : '') + '>بعد أول إيداع للحساب الجديد (أأمن)</option></select></div>' +
      '<div class="field"><label>أقصى عدد طلبات للحساب في 24 ساعة</label><input class="input" name="max_orders_per_day" type="number" step="1" value="' + num(s.max_orders_per_day) + '"></div>' +
      '<div class="field"><label>قاعدة معرفة الشات AI (كل سطر سؤال وجوابه)</label>""")

rep("""    ai_kb: f('ai_kb'),""",
"""    ai_kb: f('ai_kb'),
    referral_reward: num(f('referral_reward')),
    referral_after_deposit: f('referral_after_deposit') === '1',
    max_orders_per_day: num(f('max_orders_per_day')) || 20,""")

rep("""async function setOrderStatus(id, status) {
  var r = await sb.rpc('set_order_status', { p_order_id: id, p_status: status, p_note: null });""",
"""async function setOrderStatus(id, status) {
  var note = null;
  if (status === 'rejected') {
    var v = prompt('سبب الرفض (هيوصل للعميل في الإشعار):');
    if (v === null) { router(); return; }
    note = v;
  }
  var r = await sb.rpc('set_order_status', { p_order_id: id, p_status: status, p_note: note });""")

open(p,'w',encoding='utf-8').write(s)
print('patched part A')
