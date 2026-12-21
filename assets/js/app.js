/* ===========================================================
   رشق — تطبيق الموقع (بدون أي إطار عمل)
   =========================================================== */
(function () {
'use strict';

var CFG = window.RASHQ_CONFIG || {};
var sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

var S = { user: null, profile: null, settings: null, platforms: [], services: [], reviews: [], faq: [], unread: 0, ready: false, chat: [] };

/* ---------- أدوات ---------- */
function $(sel, root) { return (root || document).querySelector(sel); }
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function num(v) { var n = Number(v || 0); return isFinite(n) ? n : 0; }
function money(v) {
  var cur = (S.settings && S.settings.currency) || 'ج.م';
  var n = num(v);
  var s = (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return s + ' ' + cur;
}
function qty(v) { return num(v).toLocaleString('en-US'); }
function dt(iso) {
  try { return new Date(iso).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch (e) { return iso || ''; }
}
function toast(msg, kind) {
  var w = $('#toastWrap'); if (!w) return;
  var d = document.createElement('div');
  d.className = 'toast ' + (kind || '');
  d.textContent = msg;
  w.appendChild(d);
  setTimeout(function () { d.style.opacity = '0'; d.style.transition = 'opacity .3s'; }, 3200);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3600);
}
var ERR = {
  AUTH_REQUIRED: 'لازم تسجّل دخول الأول.',
  INVALID_LINK: 'اكتب لينك أو يوزر صحيح.',
  SERVICE_UNAVAILABLE: 'الخدمة دي مش متاحة حاليًا.',
  INVALID_QUANTITY: 'الكمية برّه الحدود المسموحة للخدمة دي.',
  NO_PROFILE: 'مش لاقي حسابك، جرّب تعمل خروج وتدخل تاني.',
  ACCOUNT_BLOCKED: 'حسابك موقوف. كلّم خدمة العملاء.',
  INSUFFICIENT_BALANCE: 'رصيدك مش كفاية. اعمل طلب إيداع الأول.',
  INVALID_AMOUNT: 'المبلغ غير صحيح.',
  AMOUNT_TOO_SMALL: 'المبلغ أقل من الحد الأدنى للإيداع.',
  TOO_MANY_PENDING: 'عندك طلبات إيداع كتير مستنية. استنى رد المالك.',
  INVALID_METHOD: 'اختار وسيلة دفع صحيحة.',
  NOT_OWNER: 'العملية دي للمالك بس.',
  ALREADY_REVIEWED: 'الطلب دا اتراجع قبل كده.',
  ALREADY_CANCELED: 'الطلب دا ملغي بالفعل.',
  USER_NOT_FOUND: 'المستخدم مش موجود.',
  INVALID_STATUS: 'حالة غير معروفة.',
  DEPOSIT_NOT_FOUND: 'طلب الإيداع مش موجود.',
  ORDER_NOT_FOUND: 'الطلب مش موجود.',
  DUPLICATE_ORDER: 'الطلب دا مكرر: نفس اللينك اتعمل عليه طلب لنفس الخدمة قبل كده.',
  DAILY_LIMIT: 'وصلت للحد الأقصى من الطلبات في اليوم. جرّب تاني بكره أو كلّم خدمة العملاء.',
  COUPON_NOT_FOUND: 'الكود غير صحيح.',
  COUPON_INACTIVE: 'الكود متوقف.',
  COUPON_EXPIRED: 'الكود منتهي.',
  COUPON_USED_UP: 'الكود وصل لأقصى عدد استخدامات.',
  LOGIN_LOCKED: 'محاولات دخول كتير غلط. استنى شوية وجرّب تاني.',
  CANNOT_REMOVE_SELF: 'مينفعش تشيل نفسك من المالكين.',
  LAST_OWNER: 'لازم يفضل مالك واحد على الأقل.',
  OWNER_NOT_FOUND: 'البريد دا مش في قائمة المالكين.',
  INVALID_EMAIL: 'اكتب بريد إلكتروني صحيح.',
  NO_ACCOUNT: 'مفيش حساب بالبريد دا. لازم صاحبه يعمل حساب الأول، وبعدها تضيفه مالك.',
  INVALID_CODE: 'الكود غير صحيح أو مستخدم قبل كده.'
};
function errText(err) {
  if (!err) return 'حصل خطأ غير متوقع.';
  var m = String(err.message || err.error_description || err || '');
  for (var k in ERR) { if (m.indexOf(k) !== -1) return ERR[k]; }
  if (m.indexOf('Invalid login credentials') !== -1) return 'البريد أو كلمة السر غلط.';
  if (m.indexOf('already registered') !== -1 || m.indexOf('already been registered') !== -1) return 'البريد دا مسجّل بالفعل. جرّب تسجيل الدخول.';
  if (m.indexOf('Password should be') !== -1) return 'كلمة السر لازم 6 حروف أو أرقام على الأقل.';
  if (m.indexOf('Unable to validate email') !== -1 || m.indexOf('invalid format') !== -1) return 'اكتب بريد إلكتروني صحيح.';
  if (m.indexOf('Email not confirmed') !== -1) return 'لازم تأكد بريدك الأول.';
  if (m.indexOf('rate limit') !== -1 || m.indexOf('too many') !== -1) return 'محاولات كتير في وقت قصير. استنى شوية وجرّب.';
  if (m.indexOf('Failed to fetch') !== -1 || m.indexOf('NetworkError') !== -1) return 'في مشكلة في الاتصال. جرّب تاني.';
  return m || 'حصل خطأ غير متوقع.';
}
function go(hash) { location.hash = hash; }
function isOwner() { return !!(S.profile && S.profile.role === 'owner'); }
function waLink(number, text) {
  var n = String(number || '').replace(/[^0-9]/g, '');
  if (n.indexOf('0') === 0) n = '20' + n.slice(1);
  return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '');
}
function gamesWa() { return (S.settings && S.settings.whatsapp_games) || '201142776117'; }
function supportWa() {
  var s = (S.settings && S.settings.whatsapp_support) || '';
  return s ? s : gamesWa();
}

/* ---------- تحميل البيانات ---------- */
async function loadSettings() {
  var r = await sb.from('site_settings').select('*').limit(1).maybeSingle();
  if (r.data) S.settings = r.data;
}
async function loadExtras() {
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
async function loadCatalog() {
  var p = await sb.from('platforms').select('*').eq('is_active', true).order('sort_order');
  var s = await sb.from('services').select('*').eq('is_active', true).order('sort_order');
  S.platforms = p.data || [];
  S.services = s.data || [];
}
async function loadProfile() {
  if (!S.user) { S.profile = null; return; }
  var r = await sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle();
  S.profile = r.data || null;
}

/* ---------- الهيدر والقائمة ---------- */
function renderHeader() {
  var name = (S.settings && S.settings.site_name) || 'رشق';
  $('#brandName').textContent = name;
  $('#drawerBrand').textContent = name;
  document.title = name + ' — متابعين ولايكات ومشاهدات لكل المنصات';
  var right = $('#hdrRight');
  if (S.user && S.profile) {
    var bell = '<a class="bell-btn" href="#/notifications" aria-label="الإشعارات">🔔' +
      (S.unread > 0 ? '<span class="bell-badge">' + (S.unread > 9 ? '9+' : S.unread) + '</span>' : '') + '</a>';
    right.innerHTML = '<a class="balance-chip" href="#/account">رصيدك <b>' + esc(money(S.profile.balance)) + '</b></a>' + bell;
  } else if (S.user) {
    right.innerHTML = '<a class="chip-link" href="#/account">حسابي</a>';
  } else {
    right.innerHTML = '<a class="chip-link" href="#/login">دخول</a>';
  }
  $('#drawerUser').textContent = S.user && S.profile ? (S.profile.full_name || S.user.email) : 'زائر';
  var items = [];
  if (S.user) {
    items = [
      { t: 'شات AI', i: '💬', a: '#/support' },
      { t: 'ايداع', i: '💳', a: '#/deposit' },
      { t: 'تسجيل خروج', i: '↩️', a: 'logout' },
      { t: 'اضافة حساب', i: '➕', a: '#/register?add=1' }
    ];
    if (isOwner()) items.push({ t: 'لوحة التحكم', i: '⚙️', a: '#/admin' });
  } else {
    items = [
      { t: 'شات AI', i: '💬', a: '#/support' },
      { t: 'تسجيل الدخول', i: '🔑', a: '#/login' },
      { t: 'انشاء حساب', i: '✨', a: '#/register' }
    ];
  }
  items.push({ t: 'شحن ألعاب', i: '🎮', a: '#/games' });
  items.push({ t: 'الرئيسية', i: '🏠', a: '#/' });
  $('#drawerItems').innerHTML = items.map(function (it) {
    return '<button class="drawer-item" data-nav="' + esc(it.a) + '"><span class="di">' + it.i + '</span><span>' + esc(it.t) + '</span></button>';
  }).join('');
  $('#drawerFoot').innerHTML = 'خدمة العملاء: <a href="' + esc(waLink(supportWa())) + '" target="_blank" rel="noopener">واتساب</a>' +
    '<br>قناة واتساب: <a href="' + esc((S.settings && S.settings.whatsapp_channel) || '#') + '" target="_blank" rel="noopener">تابع قناتنا</a>';
  updateFab();
}
function updateFab() {
  var fab = $('#waFab');
  if (!fab) return;
  var seg = (location.hash.replace(/^#/, '').split('?')[0] || '/').split('/').filter(Boolean);
  var blocked = ['login', 'register', 'support', 'deposit'];
  var hide = !S.user || blocked.indexOf(seg[0] || '') !== -1;
  fab.classList.toggle('hidden', hide);
  if (!hide) fab.href = waLink(supportWa(), 'مرحبًا، محتاج مساعدة في موقع ' + ((S.settings && S.settings.site_name) || 'رشق'));
}
function openDrawer() { $('#drawer').classList.add('open'); $('#drawerMask').classList.add('open'); }
function closeDrawer() { $('#drawer').classList.remove('open'); $('#drawerMask').classList.remove('open'); }

/* ---------- مودال ---------- */
function openModal(html) {
  $('#modal').innerHTML = html;
  $('#modalMask').classList.add('open');
}
function closeModal() { $('#modalMask').classList.remove('open'); $('#modal').innerHTML = ''; }

/* ---------- الرئيسية ---------- */
function platformCard(p) {
  var count = S.services.filter(function (s) { return s.platform_id === p.id; }).length;
  return '<a class="platform-card" href="#/p/' + esc(p.slug) + '">' +
    '<span class="pf-icon" style="color:' + esc(p.accent || '#c9a227') + '">' +
    '<i style="-webkit-mask-image:url(assets/icons/' + esc(p.icon) + '.svg);mask-image:url(assets/icons/' + esc(p.icon) + '.svg)"></i></span>' +
    '<b>' + esc(p.name_ar) + '</b><span>' + count + ' خدمة</span></a>';
}
function viewHome() {
  var st = S.settings || {};
  var active = S.platforms.filter(function (p) { return S.services.some(function (s) { return s.platform_id === p.id; }); });
  var cards = active.map(platformCard).join('');
  return '' +
  '<section class="hero">' +
    '<div class="eyebrow">✦ أسعار واضحة · تنفيذ سريع · دعم على واتساب</div>' +
    '<h1>مرحبًا بك في <em>' + esc(st.site_name || 'رشق') + '</em></h1>' +
    '<p>' + esc(st.site_tagline || 'أقوى موقع رشق في الوطن العربي') + '</p>' +
    '<div class="hero-actions">' +
      (S.user ? '<a class="btn btn-gold" href="#/account">حسابي ورصيدي</a>' :
                '<a class="btn btn-gold" href="#/register">انشاء حساب جديد</a>') +
      '<a class="btn btn-outline" href="#/games">🎮 شحن ألعاب</a>' +
    '</div>' +
    '<div class="hero-stats">' +
      '<div><b>' + active.length + '</b> منصة</div>' +
      '<div><b>' + S.services.length + '</b> خدمة</div>' +
      '<div><b>' + esc(st.min_deposit ? money(st.min_deposit) : money(50)) + '</b> أقل إيداع</div>' +
    '</div>' +
  '</section>' +
  (st.notice ? '<div class="notice-bar">' + esc(st.notice) + '</div>' : '') +
  '<section class="section"><h2 class="section-title">اختار المنصة</h2>' +
    '<div class="platforms">' + (cards || '<div class="empty">مفيش خدمات متاحة حاليًا.</div>') + '</div></section>' +
  '<section class="section"><h2 class="section-title">إزاي بيشتغل</h2><div class="stack">' +
    '<div class="card row"><span class="pill gold">1</span><div><b>اعمل حساب وسجّل دخول</b><div class="small muted">الطلب والإيداع بيحتاج حساب.</div></div></div>' +
    '<div class="card row"><span class="pill gold">2</span><div><b>اشحن رصيدك</b><div class="small muted">فودافون كاش أو انستاباي — تبعت طلب إيداع، والمالك يوافق، والرصيد يزيد فورًا.</div></div></div>' +
    '<div class="card row"><span class="pill gold">3</span><div><b>اطلب الخدمة</b><div class="small muted">اختار المنصة والخدمة والكمية، والسعر بيتخصم من رصيدك.</div></div></div>' +
  '</div></section>' +
  (S.reviews.length ? '<section class="section"><h2 class="section-title">آراء العملاء</h2>' +
    '<div class="stack">' + S.reviews.map(function (r) {
      return '<div class="card"><div class="row-between"><b>' + esc(r.name) + '</b>' +
        '<span class="pill gold">' + '★★★★★'.slice(0, r.rating) + '</span></div>' +
        '<div class="small" style="margin-top:6px;color:var(--ink-2)">' + esc(r.body) + '</div></div>';
    }).join('') + '</div></section>' : '') +
  '<section class="section"><h2 class="section-title">شحن ألعاب</h2>' +
    '<div class="card row-between"><div><b>محتاج تشحن لعبة؟</b><div class="small muted">اضغط وهتفتح محادثة واتساب على طول مع خدمة العملاء.</div></div>' +
    '<a class="btn btn-gold btn-sm" href="' + esc(waLink(gamesWa(), 'مرحبًا، عايز أشحن لعبة')) + '" target="_blank" rel="noopener">شحن</a></div></section>' +
  '<section class="section"><h2 class="section-title">الإيداع</h2>' +
    '<div class="card"><div class="kv"><span>فودافون كاش</span><b>' + esc(st.vodafone_number || '') + '</b></div>' +
    '<div class="kv"><span>انستاباي</span><b>' + esc(st.instapay_number || '') + '</b></div>' +
    '<div class="small muted" style="margin-top:8px">' + esc(st.deposit_note || 'حوّل المبلغ وبعدها ابعت طلب إيداع من حسابك، والمالك يوافق ويضيف الرصيد.') + '</div>' +
    '<div style="margin-top:12px"><a class="btn btn-outline btn-block" href="#/deposit">اعمل طلب إيداع</a></div></div></section>' +
  '<div class="footer"><a href="#/how">كيف يعمل · الأسئلة الشائعة</a><br>' + esc(st.site_name || 'رشق') + ' — كل الحقوق محفوظة<br>' +
    '<a href="' + esc(st.whatsapp_channel || '#') + '" target="_blank" rel="noopener">تابع قناتنا عبر الواتساب</a> · ' +
    '<a href="' + esc(waLink(supportWa())) + '" target="_blank" rel="noopener">خدمة العملاء</a></div>';
}

/* ---------- تسجيل الدخول / حساب جديد ---------- */
function viewLogin() {
  return '<div class="auth-wrap"><div class="auth-card">' +
    '<h2>تسجيل الدخول</h2><p class="sub">ادخل بحسابك عشان تشوف رصيدك وتطلب.</p>' +
    '<div id="authErr"></div>' +
    '<form id="loginForm">' +
      '<div class="field"><label>البريد الإلكتروني</label><input class="input" type="email" name="email" required autocomplete="email" placeholder="name@example.com"></div>' +
      '<div class="field"><label>كلمة السر</label><input class="input" type="password" name="password" required autocomplete="current-password" placeholder="••••••"></div>' +
      '<button class="btn btn-gold btn-block" type="submit">دخول</button>' +
    '</form>' +
    '<div class="auth-alt">معندكش حساب؟ <a href="#/register">انشاء حساب جديد</a></div>' +
    '<div class="auth-alt"><a href="#" id="forgotLink">نسيت كلمة السر</a></div>' +
  '</div></div>';
}
function viewRegister() {
  var addMode = location.hash.indexOf('add=1') !== -1;
  var refCode = new URLSearchParams((location.hash.split('?')[1] || '')).get('ref') || '';
  return '<div class="auth-wrap"><div class="auth-card">' +
    '<h2>' + (addMode ? 'اضافة حساب جديد' : 'انشاء حساب') + '</h2>' +
    '<p class="sub">' + (addMode ? 'هتسجّل حساب جديد وتدخل بيه. حسابك الحالي هيفضل موجود.' : 'كل عميل لازم يكون عنده حساب عشان يطلب أو يشحن.') + '</p>' +
    '<div id="authErr"></div>' +
    '<form id="registerForm">' +
      '<div class="field"><label>الاسم</label><input class="input" name="full_name" required placeholder="اسمك"></div>' +
      '<div class="field"><label>البريد الإلكتروني</label><input class="input" type="email" name="email" required autocomplete="email" placeholder="name@example.com"></div>' +
      '<div class="field"><label>رقم الموبايل (اختياري)</label><input class="input" name="phone" inputmode="tel" placeholder="01xxxxxxxxx"></div>' +
      '<div class="field"><label>كلمة السر</label><input class="input" type="password" name="password" required minlength="6" autocomplete="new-password" placeholder="6 حروف أو أرقام على الأقل"></div>' +
      (refCode ? '<div class="ok-box">هتسجل بكود إحالة: <b>' + esc(refCode) + '</b> — هيتم إضافة مكافأة للطرفين.</div>' : '') +
      '<input type="hidden" name="ref" value="' + esc(refCode) + '">' +
      '<button class="btn btn-gold btn-block" type="submit">انشاء الحساب</button>' +
    '</form>' +
    '<div class="auth-alt">عندك حساب؟ <a href="#/login">تسجيل الدخول</a></div>' +
  '</div></div>';
}
function authError(msg) {
  var box = $('#authErr');
  if (box) box.innerHTML = msg ? '<div class="error-box">' + esc(msg) + '</div>' : '';
}

async function doLogin(form) {
  var email = form.email.value.trim(), pass = form.password.value;
  authError('');
  var chk = await sb.rpc('login_check', { p_email: email });
  if (chk.data && chk.data.locked) {
    authError('محاولات دخول كتير غلط. استنى ' + Math.ceil((chk.data.remaining || 0) / 60) + ' دقيقة وجرّب تاني.');
    return;
  }
  var btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = 'جاري الدخول…';
  var r = await sb.auth.signInWithPassword({ email: email, password: pass });
  btn.disabled = false; btn.textContent = 'دخول';
  if (r.error) { await sb.rpc('login_record', { p_email: email, p_ok: false }); authError(errText(r.error)); return; }
  await sb.rpc('login_record', { p_email: email, p_ok: true });
  S.user = r.data.user;
  await loadProfile();
  if (!S.profile) { await loadProfile(); }
  await loadUnread();
  renderHeader();
  toast('أهلًا بيك 👋', 'ok');
  go(S.profile && S.profile.role === 'owner' ? '#/admin' : '#/');
}
async function doRegister(form) {
  var email = form.email.value.trim(), pass = form.password.value;
  var name = form.full_name.value.trim(), phone = form.phone.value.trim();
  authError('');
  var btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = 'جاري الانشاء…';
  var ref = form.ref ? form.ref.value.trim() : '';
  var r = await sb.auth.signUp({ email: email, password: pass, options: { data: { full_name: name, phone: phone, ref: ref || null } } });
  btn.disabled = false; btn.textContent = 'انشاء الحساب';
  if (r.error) { authError(errText(r.error)); return; }
  if (!r.data.session) {
    var l = await sb.auth.signInWithPassword({ email: email, password: pass });
    if (l.error) { authError('اتعمل الحساب. سجّل دخول من صفحة الدخول.'); return; }
    S.user = l.data.user;
  } else {
    S.user = r.data.user;
  }
  if (phone) { try { await sb.rpc('update_my_profile', { p_full_name: name, p_phone: phone }); } catch (e) {} }
  await loadProfile();
  renderHeader();
  toast('تم انشاء الحساب ✅', 'ok');
  go('#/');
}
async function doLogout() {
  await sb.auth.signOut();
  S.user = null; S.profile = null;
  renderHeader();
  closeDrawer();
  toast('تم تسجيل الخروج');
  go('#/');
}

/* ---------- تصدير داخلي ---------- */
window.RASHQ = { sb: sb, S: S, esc: esc, money: money, qty: qty, dt: dt, toast: toast, errText: errText,
  go: go, openModal: openModal, closeModal: closeModal, renderHeader: renderHeader,
  loadProfile: loadProfile, loadCatalog: loadCatalog, loadSettings: loadSettings,
  isOwner: isOwner, waLink: waLink, gamesWa: gamesWa, supportWa: supportWa, closeDrawer: closeDrawer };

/* ===========================================================
   صفحة المنصة والطلب
   =========================================================== */
function viewPlatform(slug) {
  var p = S.platforms.filter(function (x) { return x.slug === slug; })[0];
  if (!p) return '<div class="empty">المنصة دي مش موجودة. <a href="#/">ارجع للرئيسية</a></div>';
  var list = S.services.filter(function (s) { return s.platform_id === p.id; })
    .sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); });
  var rows = list.map(function (s) {
    return '<div class="service"><div><div class="s-name">' + esc(s.name_ar) + '</div>' +
      '<div class="s-meta">من ' + qty(s.min_qty) + ' لـ ' + qty(s.max_qty) + '</div></div>' +
      '<div style="text-align:left"><div class="s-price">' + esc(money(s.price_per_1000)) + '<small>لكل 1000</small></div>' +
      '<button class="btn btn-gold btn-sm" data-order="' + esc(s.id) + '">اطلب</button></div></div>';
  }).join('');
  return '<div class="row" style="margin-top:16px">' +
      '<a class="btn btn-ghost btn-sm" href="#/">→ كل المنصات</a></div>' +
    '<div class="card" style="margin-top:12px;display:flex;align-items:center;gap:12px">' +
      '<span class="pf-icon" style="color:' + esc(p.accent) + ';width:46px;height:46px"><i style="-webkit-mask-image:url(assets/icons/' + esc(p.icon) + '.svg);mask-image:url(assets/icons/' + esc(p.icon) + '.svg)"></i></span>' +
      '<div><b style="font-size:18px">' + esc(p.name_ar) + '</b><div class="small muted">' + list.length + ' خدمة متاحة</div></div>' +
    '</div>' +
    '<div class="stack" style="margin-top:12px">' + (rows || '<div class="empty">مفيش خدمات متاحة للمنصة دي حاليًا.</div>') + '</div>';
}

function openOrder(serviceId) {
  var s = S.services.filter(function (x) { return x.id === serviceId; })[0];
  if (!s) return;
  if (!S.user) { toast('سجّل دخول الأول عشان تطلب'); go('#/login'); return; }
  var start = Math.max(s.min_qty, s.step || 100);
  openModal(
    '<div class="modal-head"><h3>طلب ' + esc(s.name_ar) + '</h3><button class="x-btn" data-close="1">✕</button></div>' +
    '<div id="ordErr"></div>' +
    '<div class="field"><label>الكمية</label>' +
      '<input class="input" id="ordQty" type="number" inputmode="numeric" value="' + start + '" min="' + s.min_qty + '" max="' + s.max_qty + '" step="' + (s.step || 1) + '">' +
      '<div class="hint">من ' + qty(s.min_qty) + ' لـ ' + qty(s.max_qty) + ' — السعر ' + esc(money(s.price_per_1000)) + ' لكل 1000</div></div>' +
    '<div class="field"><label>اللينك أو اليوزر</label>' +
      '<input class="input" id="ordLink" placeholder="https://... أو @username"></div>' +
    '<div class="field"><label>ملاحظة (اختياري)</label><input class="input" id="ordNote" placeholder="أي تفاصيل تحب تقولها"></div>' +
    '<div class="field"><label>كود خصم (اختياري)</label><div class="row">' +
      '<input class="input" id="ordCoupon" placeholder="مثال: WELCOME10" style="flex:1">' +
      '<button class="btn btn-ghost btn-sm" id="ordCouponBtn">تطبيق</button></div>' +
      '<div class="hint" id="ordCouponMsg"></div></div>' +
    '<div class="card" style="background:var(--soft);margin-bottom:12px"><div class="row-between"><span>الإجمالي</span>' +
      '<b id="ordTotal" style="font-size:20px;color:var(--gold-dark)">' + esc(money(0)) + '</b></div>' +
      '<div class="row-between small muted" style="margin-top:4px"><span>رصيدك</span><span>' + esc(money(S.profile ? S.profile.balance : 0)) + '</span></div></div>' +
    '<button class="btn btn-gold btn-block" id="ordSubmit" data-service="' + esc(s.id) + '">تأكيد الطلب</button>' +
    '<div class="hint center" style="margin-top:8px">السعر بيتخصم من رصيدك فورًا بعد التأكيد.</div>'
  );
  var qtyEl = $('#ordQty');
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
  });
}

async function submitOrder(serviceId) {
  var s = S.services.filter(function (x) { return x.id === serviceId; })[0];
  if (!s) return;
  var q = parseInt($('#ordQty').value, 10);
  var link = $('#ordLink').value.trim();
  var note = $('#ordNote').value.trim();
  var box = $('#ordErr');
  box.innerHTML = '';
  if (!q || q < s.min_qty || q > s.max_qty) { box.innerHTML = '<div class="error-box">' + ERR.INVALID_QUANTITY + '</div>'; return; }
  if (link.length < 4) { box.innerHTML = '<div class="error-box">' + ERR.INVALID_LINK + '</div>'; return; }
  var btn = $('#ordSubmit');
  btn.disabled = true; btn.textContent = 'جاري التأكيد…';
  var coupon = ($('#ordCoupon') && $('#ordCoupon').value.trim()) || null;
  var r = await sb.rpc('place_order', { p_service_id: serviceId, p_link: link, p_quantity: q, p_note: note || null, p_coupon: coupon });
  btn.disabled = false; btn.textContent = 'تأكيد الطلب';
  if (r.error) { box.innerHTML = '<div class="error-box">' + esc(errText(r.error)) + '</div>'; return; }
  closeModal();
  await loadProfile();
  await loadUnread();
  renderHeader();
  toast('تم استلام طلبك ✅', 'ok');
  go('#/account');
}

/* ===========================================================
   الإيداع
   =========================================================== */
function viewDeposit() {
  if (!S.user) return '<div class="empty">لازم تسجّل دخول عشان تعمل طلب إيداع.<br><br><a class="btn btn-gold" href="#/login">تسجيل الدخول</a></div>';
  var st = S.settings || {};
  var min = num(st.min_deposit || 50);
  return '<div class="auth-wrap"><div class="auth-card">' +
    '<h2>طلب إيداع</h2><p class="sub">حوّل المبلغ على الرقم، وبعدها ابعت الطلب هنا. المالك يوافق والرصيد يزيد في حسابك.</p>' +
    '<div class="card" style="background:var(--soft);margin-bottom:14px">' +
      '<div class="kv"><span>فودافون كاش</span><span><b>' + esc(st.vodafone_number || '') + '</b> <button class="copy-btn" data-copy="' + esc(st.vodafone_number || '') + '">نسخ</button></span></div>' +
      '<div class="kv"><span>انستاباي</span><span><b>' + esc(st.instapay_number || '') + '</b> <button class="copy-btn" data-copy="' + esc(st.instapay_number || '') + '">نسخ</button></span></div>' +
    '</div>' +
    '<div id="depErr"></div>' +
    '<form id="depForm">' +
      '<div class="field"><label>المبلغ (أقل حاجة ' + esc(money(min)) + ')</label><input class="input" name="amount" type="number" inputmode="decimal" min="' + min + '" step="1" required placeholder="مثال: 100"></div>' +
      '<div class="field"><label>وسيلة الدفع</label><select class="input" name="method"><option value="vodafone">فودافون كاش</option><option value="instapay">انستاباي</option><option value="other">وسيلة تانية</option></select></div>' +
      '<div class="field"><label>الرقم اللي حوّلت منه</label><input class="input" name="sender" inputmode="tel" placeholder="01xxxxxxxxx"></div>' +
      '<div class="field"><label>رقم العملية / ملاحظة</label><input class="input" name="reference" placeholder="رقم التحويل أو أي تفاصيل"></div>' +
      '<button class="btn btn-gold btn-block" type="submit">ابعت طلب الإيداع</button>' +
    '</form>' +
    '<div class="hint" style="margin-top:10px">' + esc(st.deposit_note || '') + '</div>' +
  '</div></div>';
}
async function doDeposit(form) {
  var amount = parseFloat(form.amount.value);
  var method = form.method.value;
  var sender = form.sender.value.trim();
  var reference = form.reference.value.trim();
  var box = $('#depErr');
  box.innerHTML = '';
  if (!amount || amount <= 0) { box.innerHTML = '<div class="error-box">' + ERR.INVALID_AMOUNT + '</div>'; return; }
  var btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = 'جاري الإرسال…';
  var r = await sb.rpc('request_deposit', { p_amount: amount, p_method: method, p_sender: sender || null, p_reference: reference || null });
  btn.disabled = false; btn.textContent = 'ابعت طلب الإيداع';
  if (r.error) { box.innerHTML = '<div class="error-box">' + esc(errText(r.error)) + '</div>'; return; }
  toast('تم ارسال طلب الإيداع، مستني موافقة المالك ✅', 'ok');
  go('#/account?tab=deposits');
}

/* ===========================================================
   حسابي
   =========================================================== */
var ACC_TAB = 'orders';
function statusPill(s) {
  var map = {
    pending: ['amber', 'قيد الانتظار'], processing: ['blue', 'جاري التنفيذ'],
    completed: ['green', 'مكتمل'], canceled: ['red', 'ملغي'], rejected: ['red', 'مرفوض'],
    approved: ['green', 'مقبول'], rejected: ['red', 'مرفوض']
  };
  var v = map[s] || ['', s];
  return '<span class="pill ' + v[0] + '">' + esc(v[1]) + '</span>';
}
async function viewAccount(tab) {
  if (!S.user) return '<div class="empty">لازم تسجّل دخول.<br><br><a class="btn btn-gold" href="#/login">تسجيل الدخول</a></div>';
  await loadProfile();
  ACC_TAB = tab || ACC_TAB;
  var p = S.profile || {};
  var head = '<div class="card" style="margin-top:16px;background:linear-gradient(160deg,#fffdf7,#fff6e2);border-color:var(--gold-3)">' +
    '<div class="row-between"><div><div class="small muted">رصيدك الحالي</div>' +
      '<div style="font-size:26px;font-weight:900;color:var(--gold-dark)">' + esc(money(p.balance)) + '</div></div>' +
      '<a class="btn btn-gold btn-sm" href="#/deposit">+ إيداع</a></div>' +
    '<div class="small muted" style="margin-top:6px">' + esc(p.full_name || '') + ' · ' + esc(p.email || (S.user && S.user.email) || '') + '</div>' +
    (p.is_blocked ? '<div class="error-box" style="margin-top:10px">حسابك موقوف. كلّم خدمة العملاء.</div>' : '') +
    (p.role === 'owner' ? '' :
      '<details class="faq" style="margin-top:10px;border-top:1px dashed var(--line);padding-top:8px">' +
        '<summary style="font-size:13px">عندك كود مالك؟</summary>' +
        '<div><div class="row" style="margin-top:8px">' +
          '<input class="input" id="claimCode" placeholder="كود المالك" style="flex:1">' +
          '<button class="btn btn-ghost btn-sm" id="claimBtn">تفعيل</button></div>' +
          '<div class="hint">الكود بيتستخدم مرة واحدة وبيحوّل الحساب دا لحساب مالك.</div></div>' +
      '</details>') +
  '</div>';
  var tabs = '<div class="tabs" style="margin-top:14px">' +
    ['orders:طلباتي', 'deposits:إيداعاتي', 'referral:الإحالات', 'profile:بياناتي'].map(function (t) {
      var k = t.split(':')[0];
      return '<button class="tab' + (ACC_TAB === k ? ' active' : '') + '" data-acctab="' + k + '">' + t.split(':')[1] + '</button>';
    }).join('') + '</div>';
  var body = '<div class="loading"><span class="spinner"></span> جاري التحميل…</div>';
  if (ACC_TAB === 'orders') {
    var o = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(50);
    var list = o.data || [];
    body = list.length ? list.map(function (x) {
      return '<div class="card"><div class="row-between"><b>' + esc(x.service_name || '') + '</b>' + statusPill(x.status) + '</div>' +
        '<div class="small muted">' + esc(x.platform_name || '') + ' · ' + qty(x.quantity) + ' · ' + esc(money(x.total)) + '</div>' +
        '<div class="small muted" style="word-break:break-all">' + esc(x.link) + '</div>' +
        '<div class="small muted">' + esc(dt(x.created_at)) + (x.admin_note ? ' · ' + esc(x.admin_note) : '') + '</div></div>';
    }).join('') : '<div class="empty">مفيش طلبات لسا. <a href="#/">اختار منصة وابدأ</a></div>';
  } else if (ACC_TAB === 'deposits') {
    var d = await sb.from('deposits').select('*').order('created_at', { ascending: false }).limit(50);
    var dl = d.data || [];
    body = dl.length ? dl.map(function (x) {
      return '<div class="card"><div class="row-between"><b>' + esc(money(x.amount)) + '</b>' + statusPill(x.status) + '</div>' +
        '<div class="small muted">' + (x.method === 'vodafone' ? 'فودافون كاش' : x.method === 'instapay' ? 'انستاباي' : 'وسيلة تانية') +
        (x.sender_number ? ' · من ' + esc(x.sender_number) : '') + '</div>' +
        '<div class="small muted">' + esc(dt(x.created_at)) + (x.admin_note ? ' · ' + esc(x.admin_note) : '') + '</div></div>';
    }).join('') : '<div class="empty">مفيش طلبات إيداع. <a href="#/deposit">اعمل طلب</a></div>';
  } else if (ACC_TAB === 'referral') {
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
    body = '<div class="card"><form id="profForm">' +
      '<div class="field"><label>الاسم</label><input class="input" name="full_name" value="' + esc(p.full_name || '') + '"></div>' +
      '<div class="field"><label>رقم الموبايل</label><input class="input" name="phone" inputmode="tel" value="' + esc(p.phone || '') + '"></div>' +
      '<div class="field"><label>البريد الإلكتروني</label><input class="input" value="' + esc(p.email || '') + '" disabled></div>' +
      '<button class="btn btn-gold btn-block" type="submit">حفظ البيانات</button></form></div>' +
      '<div class="card"><div class="kv"><span>تاريخ الانشاء</span><b>' + esc(dt(p.created_at)) + '</b></div>' +
      '<div class="kv"><span>نوع الحساب</span><b>' + (p.role === 'owner' ? 'مالك' : 'عميل') + '</b></div></div>';
  }
  return head + tabs + '<div style="margin-top:12px" id="accBody">' + body + '</div>';
}
async function saveProfile(form) {
  var r = await sb.rpc('update_my_profile', { p_full_name: form.full_name.value.trim(), p_phone: form.phone.value.trim() });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadProfile();
  toast('تم الحفظ ✅', 'ok');
}

/* ===========================================================
   شحن ألعاب
   =========================================================== */
function viewGames() {
  var games = ['PUBG Mobile', 'Free Fire', 'Call of Duty Mobile', 'FC Mobile', 'Fortnite', 'Minecraft',
    'Roblox', 'Genshin Impact', 'Clash of Clans', 'Clash Royale', 'Brawl Stars', 'Valorant',
    'PlayStation', 'Xbox', 'Google Play', 'iTunes', 'Steam', 'Nintendo'];
  var st = S.settings || {};
  return '<section class="games-hero" style="margin-top:16px">' +
      '<h1>🎮 شحن ألعاب</h1>' +
      '<p>كل الألعاب والبطاقات — الشحن بيتم بالتواصل المباشر مع خدمة العملاء على واتساب.</p>' +
      '<a class="btn btn-gold" href="' + esc(waLink(gamesWa(), 'مرحبًا، عايز أشحن لعبة: ')) + '" target="_blank" rel="noopener">اضغط للشحن على واتساب</a>' +
    '</section>' +
    '<div class="games-list">' + games.map(function (g) { return '<div class="game-tile">' + esc(g) + '</div>'; }).join('') + '</div>' +
    '<div class="card" style="margin-top:14px"><b>مش لاقي لعبتك؟</b>' +
      '<div class="small muted">كلّمنا على واتساب ' + esc(st.whatsapp_games || '') + ' وقولنا اللعبة والكمية.</div>' +
      '<div style="margin-top:10px"><a class="btn btn-outline btn-block" href="' + esc(waLink(gamesWa(), 'مرحبًا، عايز أشحن لعبة')) + '" target="_blank" rel="noopener">فتح واتساب</a></div></div>';
}

/* ===========================================================
   شات AI / خدمة العملاء
   =========================================================== */
function viewSupport() {
  var msgs = S.chat.length ? S.chat : [
    { role: 'assistant', content: 'أهلًا بيك 👋 أنا مساعد ' + ((S.settings && S.settings.site_name) || 'رشق') +
      '.\nاسألني عن رصيدك، طلباتك، الإيداع، أو أي مشكلة. ولو مش قادر أحلها، هحوّلك على خدمة العملاء على واتساب.' }
  ];
  return '<div style="margin-top:16px">' +
    '<div class="row-between" style="margin-bottom:10px"><h2 class="section-title" style="margin:0">شات AI</h2>' +
      '<a class="btn btn-green btn-sm" href="' + esc(waLink(supportWa(), 'مرحبًا، محتاج مساعدة')) + '" target="_blank" rel="noopener">كلّم خدمة العملاء</a></div>' +
    '<div class="chat-box"><div class="chat-scroll" id="chatScroll">' +
      msgs.map(function (m) { return '<div class="msg ' + (m.role === 'user' ? 'me' : 'bot') + '">' + esc(m.content) + '</div>'; }).join('') +
    '</div>' +
    '<div class="chat-chips">' +
      ['فين طلبي؟', 'رصيدي كام؟', 'إزاي أودع؟', 'الطلب متأخر', 'كلّم خدمة العملاء'].map(function (c) {
        return '<button class="chat-chip" data-chip="' + esc(c) + '">' + esc(c) + '</button>';
      }).join('') +
    '</div>' +
    '<div class="chat-input"><input id="chatText" placeholder="اكتب سؤالك…" autocomplete="off">' +
      '<button class="btn btn-gold btn-sm" id="chatSend">إرسال</button></div></div></div>';
}
function pushChat(role, content) {
  S.chat.push({ role: role, content: content });
  var sc = $('#chatScroll');
  if (sc) {
    var d = document.createElement('div');
    d.className = 'msg ' + (role === 'user' ? 'me' : 'bot');
    d.textContent = content;
    sc.appendChild(d);
    sc.scrollTop = sc.scrollHeight;
  }
  if (S.user) {
    sb.from('support_messages').insert({ user_id: S.user.id, role: role, content: content }).then(function () {}, function () {});
  }
}
async function supportAnswer(text) {
  var t = (text || '').toLowerCase();
  var has = function () { for (var i = 0; i < arguments.length; i++) { if (t.indexOf(arguments[i]) !== -1) return true; } return false; };
  var st = S.settings || {};

  if (CFG.aiFunction && S.user) {
    try {
      var inv = await sb.functions.invoke(CFG.aiFunction, { body: { message: text, history: S.chat.slice(-8) } });
      if (!inv.error && inv.data && inv.data.reply) return inv.data.reply;
    } catch (e) {}
  }

  if (!S.user && !has('سعر', 'اسعار', 'إيداع', 'ايداع', 'ازاي', 'إزاي')) {
    return 'عشان أقدر أساعدك في طلبك أو رصيدك، سجّل دخول الأول من صفحة الدخول.\nولو عندك سؤال عام أنا هنا.';
  }

  if (has('كلّم خدمة', 'خدمة العملاء', 'واتساب', 'حد يكلمني')) {
    return 'تمام — اضغط زر «كلّم خدمة العملاء» فوق وهتفتح محادثة واتساب على ' + supportWa() + ' على طول.';
  }
  if (has('رصيد', 'فلوسي', 'حسابي')) {
    await loadProfile();
    return 'رصيدك الحالي: ' + money(S.profile ? S.profile.balance : 0) + '.\nلو عايز تزوده: صفحة «ايداع» → حوّل على ' +
      (st.vodafone_number || '') + ' (فودافون كاش) أو ' + (st.instapay_number || '') + ' (انستاباي) → ابعت طلب الإيداع.';
  }
  if (has('فين طلبي', 'حالة طلب', 'طلبي', 'اوردر')) {
    var o = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(3);
    var list = o.data || [];
    if (!list.length) return 'مفيش عندك طلبات لحد دلوقتي. اختار منصة من الرئيسية واطلب أول خدمة.';
    var stt = { pending: 'قيد الانتظار', processing: 'جاري التنفيذ', completed: 'مكتمل', canceled: 'ملغي' };
    return 'آخر ' + list.length + ' طلب:\n' + list.map(function (x) {
      return '• ' + x.service_name + ' — ' + qty(x.quantity) + ' — ' + (stt[x.status] || x.status) + ' (' + dt(x.created_at) + ')';
    }).join('\n');
  }
  if (has('متأخر', 'مش وصل', 'مجاش', 'ناقص', 'مشكلة', 'بايب', 'غلط')) {
    return 'آسف على ده 🙏\nابعتلي رقم الطلب أو وصف المشكلة، ولو محتاج حل فوري اضغط «كلّم خدمة العملاء» وهنراجع طلبك على واتساب ونصلحه أو نرجّع رصيدك.';
  }
  if (has('إيداع', 'ايداع', 'فودافون', 'انستاباي', 'اشحن رصيد')) {
    return 'الإيداع بسيط:\n1) حوّل على ' + (st.vodafone_number || '') + ' (فودافون كاش) أو ' + (st.instapay_number || '') + ' (انستاباي).\n' +
      '2) من صفحة «ايداع» اكتب المبلغ والرقم اللي حوّلت منه ورقم العملية.\n3) المالك يوافق، والرصيد يزيد في حسابك.\nأقل إيداع: ' + money(st.min_deposit || 50) + '.';
  }
  if (has('استرجاع', 'ريفاند', 'ملغي', 'ألغي')) {
    return 'لو الطلب ملغي، المبلغ بيرجع لرصيدك تلقائي. لو الطلب اتنفّذ جزء منه، كلّم خدمة العملاء وهنراجع الحالة.';
  }
  if (has('ازاي أطلب', 'ازاي اطلب', 'إزاي أطلب', 'إزاي اطلب', 'طريقة الطلب')) {
    return 'اطلب في 3 خطوات:\n1) اختار المنصة من الرئيسية.\n2) اختار الخدمة والكمية وحط اللينك.\n3) اضغط تأكيد — السعر يتخصم من رصيدك والطلب يظهر في «طلباتي».';
  }
  if (has('سعر', 'اسعار', 'بكام')) {
    var top = S.services.slice(0, 5).map(function (s) { return '• ' + s.name_ar + ': ' + money(s.price_per_1000) + ' لكل 1000'; }).join('\n');
    return 'الأسعار بتختلف حسب المنصة والخدمة. أمثلة:\n' + top + '\nكل الأسعار ظاهرة جوه صفحة كل منصة.';
  }
  if (has('حساب', 'تسجيل', 'باسورد', 'كلمة السر')) {
    return 'لو مش قادر تدخل: من صفحة الدخول اضغط «نسيت كلمة السر» واتبعتلك رسالة فيها لينك تغييرها على بريدك.\nولو الحساب جديد، اعمل «انشاء حساب» بالبريد وكلمة سر 6 حروف على الأقل.';
  }
  if (has('شحن', 'لعبة', 'العاب', 'ببجي', 'فري فاير')) {
    return 'شحن الألعاب من صفحة «شحن ألعاب» — بتفتح واتساب مباشرة على ' + (st.whatsapp_games || '') + ' وخدمة العملاء تكمل معاك.';
  }
  return 'مش متأكد إني فهمت قصدك 🤔\nممكن أساعدك في: رصيدك، حالة طلبك، الإيداع، أو أسعار الخدمات.\nولو المشكلة محتاجة حد من الفريق، اضغط «كلّم خدمة العملاء» وهنكمل على واتساب.';
}
async function sendChat(text) {
  var t = (text || '').trim();
  if (!t) return;
  pushChat('user', t);
  var box = $('#chatText'); if (box) box.value = '';
  var sc = $('#chatScroll'), tip = null;
  if (sc) {
    tip = document.createElement('div');
    tip.className = 'msg bot typing';
    tip.innerHTML = '<i></i><i></i><i></i>';
    sc.appendChild(tip);
    sc.scrollTop = sc.scrollHeight;
  }
  var reply = await supportAnswer(t);
  if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
  pushChat('assistant', reply);
}

/* ===========================================================
   لوحة تحكم المالك
   =========================================================== */
async function viewAdmin(section) {
  if (!S.user) return '<div class="empty">سجّل دخول بحساب المالك.<br><br><a class="btn btn-gold" href="#/login">تسجيل الدخول</a></div>';
  await loadProfile();
  if (!isOwner()) return '<div class="empty">الصفحة دي للمالك بس.<br><br><a class="btn btn-ghost" href="#/">الرئيسية</a></div>';
  section = section || 'overview';
  var tabs = [['overview', 'نظرة عامة'], ['deposits', 'الإيداعات'], ['orders', 'الطلبات'],
    ['services', 'الخدمات'], ['platforms', 'المنصات'], ['coupons', 'الكوبونات'],
    ['reviews', 'التقييمات'], ['faq', 'الأسئلة'], ['customers', 'العملاء'],
    ['owners', 'المالكين'], ['settings', 'الإعدادات']];
  var nav = '<div class="tabs" style="margin-top:16px">' + tabs.map(function (t) {
    return '<button class="tab' + (section === t[0] ? ' active' : '') + '" data-admintab="' + t[0] + '">' + t[1] + '</button>';
  }).join('') + '</div>';
  var body = '<div class="loading"><span class="spinner"></span> جاري التحميل…</div>';

  if (section === 'overview') {
    var pr = await sb.from('profiles').select('*');
    var dp = await sb.from('deposits').select('*');
    var od = await sb.from('orders').select('*');
    var profiles = pr.data || [], deposits = dp.data || [], orders = od.data || [];
    var cust = profiles.filter(function (x) { return x.role !== 'owner'; });
    var pend = deposits.filter(function (x) { return x.status === 'pending'; });
    var pendOrders = orders.filter(function (x) { return x.status === 'pending' || x.status === 'processing'; });
    var totalBal = cust.reduce(function (a, b) { return a + num(b.balance); }, 0);
    var approved = deposits.filter(function (x) { return x.status === 'approved'; }).reduce(function (a, b) { return a + num(b.amount); }, 0);
    var spent = orders.filter(function (x) { return x.status !== 'canceled'; }).reduce(function (a, b) { return a + num(b.total); }, 0);
    body = '<div class="stat-grid" style="margin-top:12px">' +
      '<div class="stat"><span>عملاء</span><b>' + cust.length + '</b></div>' +
      '<div class="stat"><span>إيداعات مستنية</span><b>' + pend.length + '</b></div>' +
      '<div class="stat"><span>طلبات شغالة</span><b>' + pendOrders.length + '</b></div>' +
      '<div class="stat"><span>إجمالي أرصدة العملاء</span><b style="font-size:16px">' + esc(money(totalBal)) + '</b></div>' +
      '<div class="stat"><span>إجمالي الإيداعات المقبولة</span><b style="font-size:16px">' + esc(money(approved)) + '</b></div>' +
      '<div class="stat"><span>قيمة الطلبات</span><b style="font-size:16px">' + esc(money(spent)) + '</b></div>' +
      '</div>' +
      (pend.length ? '<div class="card" style="margin-top:12px"><b>عندك ' + pend.length + ' طلب إيداع مستني موافقتك</b>' +
        '<div style="margin-top:10px"><button class="btn btn-gold btn-sm" data-admintab="deposits">راجع الإيداعات</button></div></div>' : '');
  }

  else if (section === 'deposits') {
    var d = await sb.from('deposits').select('*').order('created_at', { ascending: false }).limit(200);
    var dl = d.data || [];
    var pr2 = await sb.from('profiles').select('id,email,full_name');
    var pmap = {}; (pr2.data || []).forEach(function (p) { pmap[p.id] = p; });
    body = '<div class="table-wrap" style="margin-top:12px">' + (dl.length ? '<table><thead><tr>' +
      '<th>العميل</th><th>المبلغ</th><th>الوسيلة</th><th>من رقم</th><th>ملاحظة</th><th>التاريخ</th><th>الحالة</th><th>إجراء</th>' +
      '</tr></thead><tbody>' + dl.map(function (x) {
        var c = pmap[x.user_id] || {};
        var act = x.status === 'pending'
          ? '<button class="btn btn-green btn-sm" data-approve="' + x.id + '">قبول</button> ' +
            '<button class="btn btn-danger btn-sm" data-reject="' + x.id + '">رفض</button>'
          : '<span class="small muted">' + esc(dt(x.reviewed_at)) + '</span>';
        return '<tr><td>' + esc(c.email || '') + '</td><td><b>' + esc(money(x.amount)) + '</b></td>' +
          '<td>' + (x.method === 'vodafone' ? 'فودافون' : x.method === 'instapay' ? 'انستاباي' : 'تاني') + '</td>' +
          '<td>' + esc(x.sender_number || '-') + '</td><td>' + esc(x.reference || '-') + '</td>' +
          '<td>' + esc(dt(x.created_at)) + '</td><td>' + statusPill(x.status) + '</td><td>' + act + '</td></tr>';
      }).join('') + '</tbody></table>' : '<div class="empty">مفيش طلبات إيداع.</div>') + '</div>';
  }

  else if (section === 'orders') {
    var o = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(200);
    var ol = o.data || [];
    var pr3 = await sb.from('profiles').select('id,email');
    var pm3 = {}; (pr3.data || []).forEach(function (p) { pm3[p.id] = p; });
    body = '<div class="table-wrap" style="margin-top:12px">' + (ol.length ? '<table><thead><tr>' +
      '<th>#</th><th>العميل</th><th>الخدمة</th><th>الكمية</th><th>الإجمالي</th><th>اللينك</th><th>التاريخ</th><th>الحالة</th><th>تغيير</th>' +
      '</tr></thead><tbody>' + ol.map(function (x) {
        var c = pm3[x.user_id] || {};
        return '<tr><td class="small muted">' + esc(String(x.id).slice(0, 6)) + '</td>' +
          '<td>' + esc(c.email || '') + '</td><td>' + esc(x.platform_name || '') + ' — ' + esc(x.service_name || '') + '</td>' +
          '<td>' + qty(x.quantity) + '</td><td>' + esc(money(x.total)) + '</td>' +
          '<td class="small" style="max-width:180px;word-break:break-all">' + esc(x.link) + '</td>' +
          '<td class="small">' + esc(dt(x.created_at)) + '</td><td>' + statusPill(x.status) + '</td>' +
          '<td><select class="input" data-orderstatus="' + x.id + '">' +
            ['pending:قيد الانتظار', 'processing:جاري التنفيذ', 'completed:مكتمل', 'rejected:مرفوض (استرجاع)', 'canceled:ملغي (استرجاع)'].map(function (s) {
              var k = s.split(':')[0];
              return '<option value="' + k + '"' + (x.status === k ? ' selected' : '') + '>' + s.split(':')[1] + '</option>';
            }).join('') + '</select></td></tr>';
      }).join('') + '</tbody></table>' : '<div class="empty">مفيش طلبات.</div>') + '</div>';
  }

  else if (section === 'services') {
    var pf = await sb.from('platforms').select('*').order('sort_order');
    var sv = await sb.from('services').select('*').order('sort_order');
    var platforms = pf.data || [], services = sv.data || [];
    body = '<div class="card" style="margin-top:12px"><b>إضافة خدمة</b>' +
      '<div class="stack" style="margin-top:10px">' +
      '<select class="input" id="newSvcPlatform">' + platforms.map(function (p) {
        return '<option value="' + p.id + '">' + esc(p.name_ar) + '</option>'; }).join('') + '</select>' +
      '<input class="input" id="newSvcName" placeholder="اسم الخدمة (مثال: متابعين عرب)">' +
      '<input class="input" id="newSvcPrice" type="number" step="0.01" placeholder="السعر لكل 1000">' +
      '<div class="row"><input class="input" id="newSvcMin" type="number" placeholder="أقل كمية">' +
      '<input class="input" id="newSvcMax" type="number" placeholder="أكبر كمية"></div>' +
      '<button class="btn btn-gold" id="addServiceBtn">إضافة</button></div></div>' +
      platforms.map(function (p) {
        var list = services.filter(function (s) { return s.platform_id === p.id; });
        if (!list.length) return '';
        return '<div class="card" style="margin-top:12px"><b>' + esc(p.name_ar) + '</b><div class="table-wrap" style="margin-top:8px"><table><thead><tr>' +
          '<th>الخدمة</th><th>السعر/1000</th><th>أقل</th><th>أكبر</th><th>مفعّلة</th><th></th></tr></thead><tbody>' +
          list.map(function (s) {
            return '<tr><td>' + esc(s.name_ar) + '</td>' +
              '<td><input class="input" style="width:90px" type="number" step="0.01" value="' + num(s.price_per_1000) + '" data-sv="price" data-id="' + s.id + '"></td>' +
              '<td><input class="input" style="width:90px" type="number" value="' + num(s.min_qty) + '" data-sv="min" data-id="' + s.id + '"></td>' +
              '<td><input class="input" style="width:100px" type="number" value="' + num(s.max_qty) + '" data-sv="max" data-id="' + s.id + '"></td>' +
              '<td><input type="checkbox" data-sv="active" data-id="' + s.id + '"' + (s.is_active ? ' checked' : '') + '></td>' +
              '<td><button class="btn btn-ghost btn-sm" data-save-svc="' + s.id + '">حفظ</button></td></tr>';
          }).join('') + '</tbody></table></div></div>';
      }).join('');
  }

  else if (section === 'platforms') {
    var pfa = await sb.from('platforms').select('*').order('sort_order');
    var pl = pfa.data || [];
    body = '<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>المنصة</th><th>الاسم</th><th>ترتيب</th><th>مفعّلة</th><th></th></tr></thead><tbody>' +
      pl.map(function (p) {
        return '<tr><td>' + esc(p.name_en) + '</td>' +
          '<td><input class="input" style="width:150px" value="' + esc(p.name_ar) + '" data-pl="name" data-id="' + p.id + '"></td>' +
          '<td><input class="input" style="width:70px" type="number" value="' + num(p.sort_order) + '" data-pl="sort" data-id="' + p.id + '"></td>' +
          '<td><input type="checkbox" data-pl="active" data-id="' + p.id + '"' + (p.is_active ? ' checked' : '') + '></td>' +
          '<td><button class="btn btn-ghost btn-sm" data-save-pl="' + p.id + '">حفظ</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  else if (section === 'customers') {
    var pc = await sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(300);
    var cl = pc.data || [];
    body = '<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>البريد</th><th>الاسم</th><th>الرصيد</th><th>النوع</th><th>موقوف</th><th>إجراءات</th></tr></thead><tbody>' +
      cl.map(function (c) {
        return '<tr><td>' + esc(c.email || '') + '</td><td>' + esc(c.full_name || '') + '</td>' +
          '<td><b>' + esc(money(c.balance)) + '</b></td><td>' + (c.role === 'owner' ? 'مالك' : 'عميل') + '</td>' +
          '<td>' + (c.is_blocked ? '<span class="pill red">موقوف</span>' : '<span class="pill green">شغال</span>') + '</td>' +
          '<td>' + (c.role === 'owner' ? '<span class="small muted">—</span>' :
            '<button class="btn btn-ghost btn-sm" data-adjust="' + c.id + '">تعديل رصيد</button> ' +
            '<button class="btn ' + (c.is_blocked ? 'btn-green' : 'btn-danger') + ' btn-sm" data-block="' + c.id + '" data-to="' + (c.is_blocked ? '0' : '1') + '">' + (c.is_blocked ? 'تشغيل' : 'إيقاف') + '</button>') +
          '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }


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

  else if (section === 'owners') {
    var ow = await sb.rpc('admin_list_owners');
    var owners = ow.data || [];
    body = '<div class="card" style="margin-top:12px"><b>إضافة مالك</b>' +
      '<div class="small muted">لازم يكون عنده حساب على الموقع الأول (بأي بريد)، وبعدها تضيفه من هنا. ' +
      'الملكية بترتبط بالحساب نفسه مش بالبريد، فمفيش حد يقدر يبقى مالك بمجرد إنه كتب بريد.</div>' +
      '<div class="row" style="margin-top:10px"><input class="input" id="newOwnerEmail" placeholder="بريد حساب موجود" style="flex:1">' +
      '<button class="btn btn-gold btn-sm" id="addOwnerBtn">إضافة</button></div></div>' +
      '<div class="stack" style="margin-top:12px">' + (owners.length ? owners.map(function (o) {
        var canRemove = !o.is_me && owners.length > 1;
        return '<div class="card"><div class="row-between"><div><b>' + esc(o.email || '') + '</b>' +
          (o.is_me ? ' <span class="pill gold">انت</span>' : '') +
          '<div class="small muted">اترقّى ' + esc(dt(o.granted_at)) + (o.granted_by ? ' · بواسطة ' + esc(o.granted_by) : '') +
          '<br><span style="font-size:11px;opacity:.75">ID: ' + esc(String(o.user_id).slice(0, 8)) + '</span></div></div>' +
          (canRemove ? '<button class="btn btn-danger btn-sm" data-ownerdel="' + esc(o.user_id) + '">إزالة</button>'
                     : '<span class="pill">' + (o.is_me ? 'محمي' : 'آخر مالك') + '</span>') +
          '</div></div>';
      }).join('') : '<div class="empty">مفيش مالكين معرّفين.</div>') + '</div>';
  }

  else if (section === 'settings') {
    var s = S.settings || {};
    body = '<div class="card" style="margin-top:12px"><form id="settingsForm">' +
      '<div class="field"><label>اسم الموقع</label><input class="input" name="site_name" value="' + esc(s.site_name || '') + '"></div>' +
      '<div class="field"><label>الجملة التعريفية</label><input class="input" name="site_tagline" value="' + esc(s.site_tagline || '') + '"></div>' +
      '<div class="field"><label>العملة</label><input class="input" name="currency" value="' + esc(s.currency || '') + '"></div>' +
      '<div class="field"><label>واتساب شحن الألعاب وخدمة العملاء</label><input class="input" name="whatsapp_games" value="' + esc(s.whatsapp_games || '') + '" placeholder="201142776117"></div>' +
      '<div class="field"><label>رقم خدمة العملاء (لو مختلف)</label><input class="input" name="whatsapp_support" value="' + esc(s.whatsapp_support || '') + '"></div>' +
      '<div class="field"><label>لينك قناة الواتساب</label><input class="input" name="whatsapp_channel" value="' + esc(s.whatsapp_channel || '') + '"></div>' +
      '<div class="field"><label>رقم فودافون كاش</label><input class="input" name="vodafone_number" value="' + esc(s.vodafone_number || '') + '"></div>' +
      '<div class="field"><label>رقم انستاباي</label><input class="input" name="instapay_number" value="' + esc(s.instapay_number || '') + '"></div>' +
      '<div class="field"><label>أقل مبلغ إيداع</label><input class="input" name="min_deposit" type="number" step="1" value="' + num(s.min_deposit) + '"></div>' +
      '<div class="field"><label>ملاحظة تحت صفحة الإيداع</label><textarea class="input" name="deposit_note">' + esc(s.deposit_note || '') + '</textarea></div>' +
      '<div class="field"><label>شريط تنبيه في الرئيسية (اختياري)</label><textarea class="input" name="notice">' + esc(s.notice || '') + '</textarea></div>' +
      '<div class="field"><label>مكافأة الإحالة (لكل طرف)</label><input class="input" name="referral_reward" type="number" step="1" value="' + num(s.referral_reward) + '"></div>' +
      '<div class="field"><label>متى تُضاف مكافأة الإحالة؟</label><select class="input" name="referral_after_deposit">' +
        '<option value="0"' + (s.referral_after_deposit ? '' : ' selected') + '>عند تسجيل الحساب الجديد</option>' +
        '<option value="1"' + (s.referral_after_deposit ? ' selected' : '') + '>بعد أول إيداع للحساب الجديد (أأمن)</option></select></div>' +
      '<div class="field"><label>أقصى عدد طلبات للحساب في 24 ساعة</label><input class="input" name="max_orders_per_day" type="number" step="1" value="' + num(s.max_orders_per_day) + '"></div>' +
      '<div class="field"><label>قاعدة معرفة الشات AI (كل سطر سؤال وجوابه)</label><textarea class="input" name="ai_kb" style="min-height:120px">' + esc(s.ai_kb || '') + '</textarea></div>' +
      '<button class="btn btn-gold btn-block" type="submit">حفظ الإعدادات</button></form></div>';
  }

  return '<div class="row-between" style="margin-top:16px"><h2 class="section-title" style="margin:0">لوحة التحكم</h2>' +
    '<a class="btn btn-ghost btn-sm" href="#/">الموقع</a></div>' + nav + body;
}

async function saveSettings(form) {
  var f = function (n) { return form.elements[n] ? form.elements[n].value.trim() : ''; };
  var patch = {
    site_name: f('site_name') || 'رشق',
    site_tagline: f('site_tagline'),
    currency: f('currency') || 'ج.م',
    whatsapp_games: f('whatsapp_games'),
    whatsapp_support: f('whatsapp_support'),
    whatsapp_channel: f('whatsapp_channel'),
    vodafone_number: f('vodafone_number'),
    instapay_number: f('instapay_number'),
    min_deposit: num(f('min_deposit')) || 50,
    deposit_note: f('deposit_note'),
    notice: f('notice'),
    ai_kb: f('ai_kb'),
    referral_reward: num(f('referral_reward')),
    referral_after_deposit: f('referral_after_deposit') === '1',
    max_orders_per_day: num(f('max_orders_per_day')) || 20,
    updated_at: new Date().toISOString()
  };
  var r = await sb.from('site_settings').update(patch).eq('id', 1);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadSettings();
  renderHeader();
  toast('تم حفظ الإعدادات ✅', 'ok');
  router();
}
async function saveService(id) {
  var price = parseFloat(document.querySelector('[data-sv="price"][data-id="' + id + '"]').value);
  var mn = parseInt(document.querySelector('[data-sv="min"][data-id="' + id + '"]').value, 10);
  var mx = parseInt(document.querySelector('[data-sv="max"][data-id="' + id + '"]').value, 10);
  var active = document.querySelector('[data-sv="active"][data-id="' + id + '"]').checked;
  if (!(price > 0) || !(mn > 0) || !(mx >= mn)) { toast('راجع السعر والحدود', 'err'); return; }
  var r = await sb.from('services').update({ price_per_1000: price, min_qty: mn, max_qty: mx, is_active: active }).eq('id', id);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadCatalog();
  toast('تم حفظ الخدمة ✅', 'ok');
}
async function addService() {
  var pid = $('#newSvcPlatform').value;
  var name = $('#newSvcName').value.trim();
  var price = parseFloat($('#newSvcPrice').value);
  var mn = parseInt($('#newSvcMin').value, 10) || 100;
  var mx = parseInt($('#newSvcMax').value, 10) || 100000;
  if (!name || !(price > 0)) { toast('اكتب اسم الخدمة والسعر', 'err'); return; }
  var r = await sb.from('services').insert({
    platform_id: pid, name_ar: name, name_en: name, kind: 'custom',
    price_per_1000: price, min_qty: mn, max_qty: mx, step: 100, sort_order: 99
  });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadCatalog();
  toast('تمت إضافة الخدمة ✅', 'ok');
  router();
}
async function savePlatform(id) {
  var name = document.querySelector('[data-pl="name"][data-id="' + id + '"]').value.trim();
  var sort = parseInt(document.querySelector('[data-pl="sort"][data-id="' + id + '"]').value, 10) || 0;
  var active = document.querySelector('[data-pl="active"][data-id="' + id + '"]').checked;
  var r = await sb.from('platforms').update({ name_ar: name, sort_order: sort, is_active: active }).eq('id', id);
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadCatalog();
  toast('تم حفظ المنصة ✅', 'ok');
}

/* ---------- إجراءات المالك ---------- */
async function approveDeposit(id) {
  var r = await sb.rpc('approve_deposit', { p_deposit_id: id, p_note: null });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تم قبول الإيداع وإضافة الرصيد ✅', 'ok');
  router();
}
async function rejectDeposit(id) {
  var note = prompt('سبب الرفض (اختياري):') || null;
  var r = await sb.rpc('reject_deposit', { p_deposit_id: id, p_note: note });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تم رفض الطلب', 'ok');
  router();
}
async function setOrderStatus(id, status) {
  var note = null;
  if (status === 'rejected') {
    var v = prompt('سبب الرفض (هيوصل للعميل في الإشعار):');
    if (v === null) { router(); return; }
    note = v;
  }
  var r = await sb.rpc('set_order_status', { p_order_id: id, p_status: status, p_note: note });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast(status === 'canceled' ? 'تم إلغاء الطلب ورجّعنا الرصيد' : 'تم تحديث حالة الطلب ✅', 'ok');
  router();
}
async function adjustBalance(id) {
  var v = prompt('المبلغ (مثال: 100 أو -50):');
  if (v === null) return;
  var amt = parseFloat(v);
  if (!amt) { toast('مبلغ غير صحيح', 'err'); return; }
  var note = prompt('سبب التعديل (اختياري):') || null;
  var r = await sb.rpc('admin_adjust_balance', { p_user_id: id, p_amount: amt, p_note: note });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تم تعديل الرصيد ✅', 'ok');
  router();
}
async function toggleBlock(id, blocked) {
  var r = await sb.rpc('admin_update_customer', { p_user_id: id, p_is_blocked: blocked === '1' });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تم التحديث ✅', 'ok');
  router();
}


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
async function claimOwner() {
  var el = $('#claimCode');
  var code = (el && el.value || '').trim();
  if (!code) { toast('اكتب الكود', 'err'); return; }
  var r = await sb.rpc('claim_owner', { p_code: code });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  await loadProfile();
  renderHeader();
  toast('تم تفعيل صلاحية المالك ✅', 'ok');
  go('#/admin');
}
async function addOwner() {
  var el = $('#newOwnerEmail');
  var email = (el && el.value || '').trim().toLowerCase();
  if (!email) { toast('اكتب البريد', 'err'); return; }
  var r = await sb.rpc('admin_add_owner', { p_email: email });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تمت إضافة المالك ✅', 'ok'); router();
}
async function removeOwner(userId) {
  if (!confirm('تشيل المالك دا؟')) return;
  var r = await sb.rpc('admin_remove_owner', { p_user_id: userId });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تمت الإزالة', 'ok'); router();
}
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

/* ===========================================================
   الراوتر والأحداث
   =========================================================== */
async function router() {
  var raw = location.hash.replace(/^#/, '') || '/';
  var qi = raw.indexOf('?');
  var path = qi === -1 ? raw : raw.slice(0, qi);
  var qs = new URLSearchParams(qi === -1 ? '' : raw.slice(qi + 1));
  var app = $('#app');
  var html = '';
  var seg = path.split('/').filter(Boolean);

  /* بوابة الحساب: مفيش أي صفحة قبل تسجيل الدخول */
  var openRoutes = ['login', 'register'];
  if (!S.user && openRoutes.indexOf(seg[0] || '') === -1) {
    location.hash = '#/login';
    return;
  }
  try {
    if (seg.length === 0) html = viewHome();
    else if (seg[0] === 'p' && seg[1]) html = viewPlatform(seg[1]);
    else if (seg[0] === 'login') html = viewLogin();
    else if (seg[0] === 'register') html = viewRegister();
    else if (seg[0] === 'deposit') html = viewDeposit();
    else if (seg[0] === 'account') html = await viewAccount(qs.get('tab'));
    else if (seg[0] === 'support') html = viewSupport();
    else if (seg[0] === 'games') html = viewGames();
    else if (seg[0] === 'admin') html = await viewAdmin(seg[1]);
    else if (seg[0] === 'notifications') html = await viewNotifications();
    else if (seg[0] === 'how') html = viewHow();
    else html = '<div class="empty">الصفحة مش موجودة. <a href="#/">الرئيسية</a></div>';
  } catch (e) {
    html = '<div class="empty">حصل خطأ في تحميل الصفحة. جرّب تحديث الصفحة.<br><span class="small muted">' + esc(String(e && e.message || e)) + '</span></div>';
  }
  app.innerHTML = html;
  updateFab();
  window.scrollTo(0, 0);
  var sc = $('#chatScroll'); if (sc) sc.scrollTop = sc.scrollHeight;
}

function wire() {
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-nav],[data-order],[data-close],[data-copy],[data-acctab],[data-chip],[data-admintab],[data-approve],[data-reject],[data-save-svc],[data-save-pl],[data-adjust],[data-block]');
    if (!t) return;
    if (t.hasAttribute('data-nav')) {
      var nav = t.getAttribute('data-nav');
      closeDrawer();
      if (nav === 'logout') { doLogout(); return; }
      go(nav);
    } else if (t.hasAttribute('data-order')) {
      openOrder(t.getAttribute('data-order'));
    } else if (t.hasAttribute('data-close')) {
      closeModal();
    } else if (t.hasAttribute('data-copy')) {
      var v = t.getAttribute('data-copy');
      if (navigator.clipboard) navigator.clipboard.writeText(v).then(function () { toast('تم النسخ ✅'); }, function () { toast('انسخ الرقم يدوي: ' + v); });
      else toast('انسخ الرقم يدوي: ' + v);
    } else if (t.hasAttribute('data-acctab')) {
      ACC_TAB = t.getAttribute('data-acctab');
      go('#/account?tab=' + ACC_TAB);
    } else if (t.hasAttribute('data-chip')) {
      sendChat(t.getAttribute('data-chip'));
    } else if (t.hasAttribute('data-admintab')) {
      go('#/admin/' + t.getAttribute('data-admintab'));
    } else if (t.hasAttribute('data-approve')) {
      approveDeposit(t.getAttribute('data-approve'));
    } else if (t.hasAttribute('data-reject')) {
      rejectDeposit(t.getAttribute('data-reject'));
    } else if (t.hasAttribute('data-save-svc')) {
      saveService(t.getAttribute('data-save-svc'));
    } else if (t.hasAttribute('data-save-pl')) {
      savePlatform(t.getAttribute('data-save-pl'));
    } else if (t.hasAttribute('data-adjust')) {
      adjustBalance(t.getAttribute('data-adjust'));
    } else if (t.hasAttribute('data-block')) {
      toggleBlock(t.getAttribute('data-block'), t.getAttribute('data-to'));
    }
  });

  document.addEventListener('change', function (e) {
    var sel = e.target.closest('[data-orderstatus]');
    if (sel) setOrderStatus(sel.getAttribute('data-orderstatus'), sel.value);
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    e.preventDefault();
    if (f.id === 'loginForm') doLogin(f);
    else if (f.id === 'registerForm') doRegister(f);
    else if (f.id === 'depForm') doDeposit(f);
    else if (f.id === 'profForm') saveProfile(f);
    else if (f.id === 'settingsForm') saveSettings(f);
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'chatText' && e.key === 'Enter') { e.preventDefault(); sendChat(e.target.value); }
  });
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'chatSend') { sendChat($('#chatText').value); }
    if (e.target && e.target.id === 'addServiceBtn') { addService(); }
    if (e.target && e.target.id === 'markReadBtn') { markAllRead(); }
    if (e.target && e.target.id === 'addCouponBtn') { addCoupon(); }
    if (e.target && e.target.id === 'addOwnerBtn') { addOwner(); }
    if (e.target && e.target.id === 'claimBtn') { claimOwner(); }
    var owd = e.target.closest('[data-ownerdel]'); if (owd) { removeOwner(owd.getAttribute('data-ownerdel')); }
    if (e.target && e.target.id === 'addReviewBtn') { addReview(); }
    if (e.target && e.target.id === 'addFaqBtn') { addFaq(); }
    var cp = e.target.closest('[data-cptoggle]'); if (cp) { toggleCoupon(cp.getAttribute('data-cptoggle'), cp.getAttribute('data-to')); }
    var cpd = e.target.closest('[data-cpdel]'); if (cpd) { deleteCoupon(cpd.getAttribute('data-cpdel')); }
    var rv = e.target.closest('[data-rvtoggle]'); if (rv) { toggleReview(rv.getAttribute('data-rvtoggle'), rv.getAttribute('data-to')); }
    var rvd = e.target.closest('[data-rvdel]'); if (rvd) { deleteReview(rvd.getAttribute('data-rvdel')); }
    var fqd = e.target.closest('[data-fqdel]'); if (fqd) { deleteFaq(fqd.getAttribute('data-fqdel')); }
    if (e.target && e.target.id === 'menuBtn') { openDrawer(); }
    if (e.target && e.target.id === 'drawerClose') { closeDrawer(); }
    if (e.target && e.target.id === 'drawerMask') { closeDrawer(); }
    if (e.target && e.target.id === 'forgotLink') {
      e.preventDefault();
      var em = prompt('اكتب بريدك الإلكتروني وهنبعتلك لينك تغيير كلمة السر:');
      if (!em) return;
      sb.auth.resetPasswordForEmail(em.trim(), { redirectTo: location.origin + location.pathname }).then(function (r) {
        toast(r.error ? errText(r.error) : 'اتبعتلك لينك على بريدك ✅', r.error ? 'err' : 'ok');
      });
    }
  });
}

async function boot() {
  wire();
  var sess = await sb.auth.getSession();
  S.user = sess && sess.data && sess.data.session ? sess.data.session.user : null;
  await Promise.all([loadSettings(), loadCatalog(), loadExtras()]);
  await loadProfile();
  await loadUnread();
  renderHeader();
  await router();
  sb.auth.onAuthStateChange(function (ev, session) {
    S.user = session ? session.user : null;
    loadProfile().then(function () { renderHeader(); });
  });
  window.addEventListener('hashchange', router);
}
boot();

})();
