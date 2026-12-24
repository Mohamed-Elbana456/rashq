/* ===========================================================
   رشق — تطبيق الموقع (بدون أي إطار عمل)
   =========================================================== */
(function () {
'use strict';

var CFG = window.RASHQ_CONFIG || {};
var sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

var S = { user: null, profile: null, settings: null, platforms: [], services: [], games: [], products: [], reviews: [], faq: [], unread: 0, ready: false, chat: [] };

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
  INVALID_CODE: 'الكود غير صحيح أو مستخدم قبل كده.',
  EMAIL_NOT_VERIFIED: 'لازم تأكد حسابك الأول. من «حسابي» هتلاقي كود التأكيد، ابعته على واتساب خدمة العملاء.',
  RATE_LIMITED: 'حاولت كتير في وقت قصير. استنى شوية وجرّب تاني.',
  CART_EMPTY: 'السلة فاضية. اختار خدمة الأول.',
  CART_TOO_BIG: 'أقصى عدد خدمات في الطلب الواحد 10.',
  COUPON_MIN_ORDER: 'الكود دا بيشتغل على طلبات أكبر من الحد الأدنى.',
  PROTECTED_ACCOUNT: 'الحساب دا محمي ومينفعش يتعدل.'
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
function waDigits(number) {
  var n = String(number || '').replace(/[^0-9]/g, '');
  if (!n) return '';
  if (n.indexOf('00') === 0) n = n.slice(2);
  if (n.charAt(0) === '0') n = '20' + n.slice(1);
  else if (n.length === 10 && n.charAt(0) === '1') n = '20' + n;
  return n;
}
function waLink(number, text) {
  var n = waDigits(number);
  if (!n) return '';
  return 'https://wa.me/' + n + (text ? '?text=' + encodeURIComponent(text) : '');
}
function waBtn(cls, number, text, label) {
  var href = waLink(number, text);
  if (!href) return '';
  return '<a class="' + cls + '" href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
}
function gamesWa() { return (S.settings && S.settings.whatsapp_games) || ''; }
function supportWa() {
  var s = (S.settings && S.settings.whatsapp_support) || '';
  return s ? s : gamesWa();
}
function extraNumbers() {
  var x = S.settings && S.settings.extra_numbers;
  return Array.isArray(x) ? x : [];
}
function numbersCard() {
  var st = S.settings || {};
  var rows = [];
  if (st.vodafone_number) rows.push('<div class="kv"><span>فودافون كاش</span><span><b>' + esc(st.vodafone_number) + '</b> <button class="copy-btn" data-copy="' + esc(st.vodafone_number) + '">نسخ</button></span></div>');
  if (st.instapay_number) rows.push('<div class="kv"><span>انستاباي</span><span><b>' + esc(st.instapay_number) + '</b> <button class="copy-btn" data-copy="' + esc(st.instapay_number) + '">نسخ</button></span></div>');
  extraNumbers().forEach(function (x) {
    rows.push('<div class="kv"><span>' + esc(x.label || 'رقم إضافي') + '</span><span><b>' + esc(x.number || '') + '</b> ' +
      '<button class="copy-btn" data-copy="' + esc(x.number || '') + '">نسخ</button> ' +
      (waLink(x.number) ? '<a class="copy-btn" href="' + esc(waLink(x.number, 'مرحبًا، محتاج مساعدة في ' + ((S.settings && S.settings.site_name) || 'رشق'))) + '" target="_blank" rel="noopener">واتساب</a>' : '') +
      '</span></div>');
  });
  if (!rows.length) return '';
  return '<div class="card" style="margin-top:12px"><b>أرقامنا</b>' + rows.join('') + '</div>';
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
async function loadGames() {
  var g = await sb.from('games').select('*').eq('is_active', true).order('sort_order');
  var pr = await sb.from('game_products').select('*').eq('is_active', true).order('sort_order');
  S.games = g.data || [];
  S.products = pr.data || [];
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
    var cartBtn = '<a class="cart-btn" href="#/cart" aria-label="السلة">🛒<span class="badge-count hidden" id="cartBadge"></span></a>';
    right.innerHTML = cartBtn + '<a class="balance-chip" href="#/account">رصيدك <b>' + esc(money(S.profile.balance)) + '</b></a>' + bell;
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
      { t: 'السلة', i: '🛒', a: '#/cart' },
      { t: 'ايداع', i: '💳', a: '#/deposit' },
      { t: 'تتبع طلب', i: '🔎', a: '#/track' },
      { t: 'تسجيل خروج', i: '↩️', a: 'logout' }
    ];
  } else {
    items = [
      { t: 'شات AI', i: '💬', a: '#/support' },
      { t: 'تتبع طلب', i: '🔎', a: '#/track' },
      { t: 'تسجيل الدخول', i: '🔑', a: '#/login' },
      { t: 'انشاء حساب', i: '✨', a: '#/register' }
    ];
  }
  items.push({ t: 'شحن ألعاب', i: '🎮', a: '#/games' });
  items.push({ t: 'الرئيسية', i: '🏠', a: '#/' });
  $('#drawerItems').innerHTML = items.map(function (it) {
    return '<button class="drawer-item" data-nav="' + esc(it.a) + '"><span class="di">' + it.i + '</span><span>' + esc(it.t) + '</span></button>';
  }).join('');
  $('#drawerFoot').innerHTML = (waLink(supportWa()) ? 'خدمة العملاء: <a href="' + esc(waLink(supportWa())) + '" target="_blank" rel="noopener">واتساب</a>' : '') +
    ((S.settings && S.settings.whatsapp_channel) ? '<br>قناة واتساب: <a href="' + esc(S.settings.whatsapp_channel) + '" target="_blank" rel="noopener">تابع قناتنا</a>' : '');
  updateFab();
}
function updateFab() {
  var fab = $('#waFab');
  if (!fab) return;
  var seg = (location.hash.replace(/^#/, '').split('?')[0] || '/').split('/').filter(Boolean);
  var blocked = ['login', 'register', 'support', 'deposit'];
  var hide = !S.user || blocked.indexOf(seg[0] || '') !== -1 || !waLink(supportWa());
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
  verifyBanner() +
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
    (waBtn('btn btn-gold btn-sm', gamesWa(), 'مرحبًا، عايز أشحن لعبة', 'شحن') || '<span class="small muted">الشحن بالتواصل مع خدمة العملاء</span>') + '</div></section>' +
  '<section class="section"><h2 class="section-title">الإيداع</h2>' +
    '<div class="card">' +
    (st.vodafone_number ? '<div class="kv"><span>فودافون كاش</span><b>' + esc(st.vodafone_number) + '</b></div>' : '') +
    (st.instapay_number ? '<div class="kv"><span>انستاباي</span><b>' + esc(st.instapay_number) + '</b></div>' : '') +
    extraNumbers().map(function (x) { return '<div class="kv"><span>' + esc(x.label || 'رقم إضافي') + '</span><b>' + esc(x.number || '') + '</b></div>'; }).join('') +
    '<div class="small muted" style="margin-top:8px">' + esc(st.deposit_note || 'حوّل المبلغ وبعدها ابعت طلب إيداع من حسابك، والمالك يوافق ويضيف الرصيد.') + '</div>' +
    '<div style="margin-top:12px"><a class="btn btn-outline btn-block" href="#/deposit">اعمل طلب إيداع</a></div></div></section>' +
  '<div class="footer"><a href="#/how">كيف يعمل · الأسئلة الشائعة</a><br>' + esc(st.site_name || 'رشق') + ' — كل الحقوق محفوظة<br>' +
    (st.whatsapp_channel ? '<a href="' + esc(st.whatsapp_channel) + '" target="_blank" rel="noopener">تابع قناتنا عبر الواتساب</a>' : '') +
    (waLink(supportWa()) ? (st.whatsapp_channel ? ' · ' : '') + '<a href="' + esc(waLink(supportWa())) + '" target="_blank" rel="noopener">خدمة العملاء</a>' : '') + '</div>';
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
    '<div class="auth-alt"><a href="#/track">تتبع طلبك من غير تسجيل دخول</a></div>' +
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
  go('#/');
}
async function doRegister(form) {
  var email = form.email.value.trim(), pass = form.password.value;
  var name = form.full_name.value.trim(), phone = form.phone.value.trim();
  authError('');
  var btn = form.querySelector('button[type=submit]');
  btn.disabled = true; btn.textContent = 'جاري الانشاء…';
  var ref = form.ref ? form.ref.value.trim() : '';
  var dev = '';
  try {
    dev = localStorage.getItem('rashq_dev') || '';
    if (!dev) { dev = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('rashq_dev', dev); }
  } catch (e) {}
  var guard = await sb.rpc('signup_guard', { p_email: email, p_device: dev });
  if (guard.error && String(guard.error.message || '').indexOf('RATE_LIMITED') !== -1) {
    btn.disabled = false; btn.textContent = 'انشاء الحساب';
    authError('محاولات تسجيل كتير في وقت قصير. استنى شوية وجرّب تاني.');
    return;
  }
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
  waLink: waLink, gamesWa: gamesWa, supportWa: supportWa, closeDrawer: closeDrawer };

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
    '<button class="btn btn-ghost btn-block" id="ordCart" data-service="' + esc(s.id) + '" style="margin-top:8px">أضف للسلة 🛒</button>' +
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
  var subBtn = $('#ordSubmit');
  if (subBtn) subBtn.addEventListener('click', function () { submitOrder(s.id); });
  var cartBtn2 = $('#ordCart');
  if (cartBtn2) cartBtn2.addEventListener('click', function () { addToCart(s.id); });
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
  if (!S.profile || !S.profile.email_verified) {
    box.innerHTML = '<div class="error-box">' + ERR.EMAIL_NOT_VERIFIED + '</div>'; return;
  }
  if (!q || q < s.min_qty || q > s.max_qty) { box.innerHTML = '<div class="error-box">' + ERR.INVALID_QUANTITY + '</div>'; return; }
  if (link.length < 4) { box.innerHTML = '<div class="error-box">' + ERR.INVALID_LINK + '</div>'; return; }
  var btn = $('#ordSubmit');
  btn.disabled = true; btn.textContent = 'جاري التأكيد…';
  var coupon = ($('#ordCoupon') && $('#ordCoupon').value.trim()) || null;
  var r = await sb.rpc('place_cart_order', { p_items: [{ service_id: serviceId, quantity: q, link: link }], p_coupon: coupon, p_note: note || null });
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
      (st.vodafone_number ? '<div class="kv"><span>فودافون كاش</span><span><b>' + esc(st.vodafone_number) + '</b> <button class="copy-btn" data-copy="' + esc(st.vodafone_number) + '">نسخ</button></span></div>' : '') +
      (st.instapay_number ? '<div class="kv"><span>انستاباي</span><span><b>' + esc(st.instapay_number) + '</b> <button class="copy-btn" data-copy="' + esc(st.instapay_number) + '">نسخ</button></span></div>' : '') +
      extraNumbers().map(function (x) { return '<div class="kv"><span>' + esc(x.label || 'رقم إضافي') + '</span><span><b>' + esc(x.number || '') + '</b> <button class="copy-btn" data-copy="' + esc(x.number || '') + '">نسخ</button>' + (waLink(x.number) ? ' <a class="copy-btn" href="' + esc(waLink(x.number, 'مرحبًا، بخصوص إيداع في ' + ((S.settings && S.settings.site_name) || 'رشق'))) + '" target="_blank" rel="noopener">واتساب</a>' : '') + '</span></div>'; }).join('') +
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
    verifyBanner() +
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
        (x.public_code ? '<div class="small muted">كود التتبع: <b style="letter-spacing:1px">' + esc(x.public_code) + '</b> <button class="copy-btn" data-copy="' + esc(x.public_code) + '">نسخ</button></div>' : '') +
        '<div class="small muted">' + esc(dt(x.created_at)) + (x.admin_note ? ' · ' + esc(x.admin_note) : '') + '</div></div>';
    }).join('') : '<div class="empty">مفيش طلبات لسا. <a href="#/">اختار منصة وابدأ</a></div>';
  } else if (ACC_TAB === 'deposits') {
    var d = await sb.from('deposits').select('*').order('created_at', { ascending: false }).limit(50);
    var dl = d.data || [];
    body = dl.length ? dl.map(function (x) {
      return '<div class="card"><div class="row-between"><b>' + esc(money(x.amount)) + '</b>' + statusPill(x.status) + '</div>' +
        '<div class="small muted">' + (x.method === 'vodafone' ? 'فودافون كاش' : x.method === 'instapay' ? 'انستاباي' : 'وسيلة تانية') +
        (x.sender_number ? ' · من ' + esc(x.sender_number) : '') + '</div>' +
        (x.public_code ? '<div class="small muted">كود التتبع: <b style="letter-spacing:1px">' + esc(x.public_code) + '</b> <button class="copy-btn" data-copy="' + esc(x.public_code) + '">نسخ</button></div>' : '') +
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
      '<div class="kv"><span>تأكيد الحساب</span><b>' + (p.email_verified ? '<span class="pill green">مؤكد</span>' : '<span class="pill amber">مش مؤكد</span>') + '</b></div></div>';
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
  var st = S.settings || {};
  var list = S.games || [];
  var tiles = list.map(function (g) {
    var n = (S.products || []).filter(function (p) { return p.game_id === g.id; }).length;
    return '<a class="game-tile" href="#/games/' + esc(g.slug) + '">' +
      '<b>' + esc(g.name_ar) + '</b>' +
      '<span class="small muted">' + (n > 0 ? n + ' باقة متاحة' : 'تواصل معنا للشحن') + '</span>' +
      '<span class="game-go">←</span></a>';
  }).join('');
  return '<section class="games-hero" style="margin-top:16px">' +
      '<h1>🎮 شحن ألعاب</h1>' +
      '<p>اختار اللعبة، شوف الباقات وأسعارها، واطلب من رصيدك على طول.</p>' +
      (waBtn('btn btn-gold', gamesWa(), 'مرحبًا، عايز أشحن لعبة: ', 'محتاج مساعدة؟ واتساب') || '') +
    '</section>' +
    '<div class="games-list">' + (tiles || '<div class="empty">مفيش ألعاب متاحة حاليًا.</div>') + '</div>' +
    '<div class="card" style="margin-top:14px"><b>مش لاقي لعبتك؟</b>' +
      '<div class="small muted">' + (gamesWa() ? 'كلّمنا على واتساب ' + esc(gamesWa()) + ' وقولنا اللعبة والكمية.' : 'كلّم خدمة العملاء وقولنا اللعبة والكمية.') + '</div>' +
      '<div style="margin-top:10px">' + (waBtn('btn btn-outline btn-block', gamesWa(), 'مرحبًا، عايز أشحن لعبة', 'فتح واتساب') || '') + '</div></div>';
}

function viewGame(slug) {
  var g = (S.games || []).filter(function (x) { return x.slug === slug; })[0];
  if (!g) return '<div class="empty">اللعبة دي مش موجودة. <a href="#/games">ارجع لقائمة الألعاب</a></div>';
  var prods = (S.products || []).filter(function (p) { return p.game_id === g.id; });
  var head = '<div class="row" style="margin-top:16px"><a class="btn btn-ghost btn-sm" href="#/games">→ كل الألعاب</a></div>' +
    '<div class="card" style="margin-top:12px"><b style="font-size:19px">' + esc(g.name_ar) + '</b>' +
    '<div class="small muted">' + (g.note ? esc(g.note) : 'اختار الباقة اللي تناسبك، والسعر بيتخصم من رصيدك.') + '</div></div>';
  if (!prods.length) {
    return head + '<div class="card" style="margin-top:12px;text-align:center">' +
      '<b>الباقات لسه متحددةش</b>' +
      '<div class="small muted" style="margin:8px 0 12px">' + (gamesWa() ? 'كلّم خدمة العملاء على واتساب ' + esc(gamesWa()) + ' وهنشحنهالك فورًا.' : 'كلّم خدمة العملاء وهنشحنهالك فورًا.') + '</div>' +
      (waBtn('btn btn-green btn-block', gamesWa(), 'مرحبًا، عايز أشحن ' + g.name_ar, 'اطلب على واتساب') || '') + '</div>';
  }
  var rows = prods.map(function (p) {
    return '<div class="service"><div><div class="s-name">' + esc(p.name) + '</div>' +
      (p.note ? '<div class="s-meta">' + esc(p.note) + '</div>' : '') + '</div>' +
      '<div style="text-align:left"><div class="s-price">' + esc(money(p.price)) + '</div>' +
      '<button class="btn btn-gold btn-sm" data-gamebuy="' + esc(p.id) + '">اطلب</button></div></div>';
  }).join('');
  return head + '<div class="stack" style="margin-top:12px">' + rows + '</div>' +
    '<div class="hint" style="margin-top:10px">هتحتاج تكتب آي دي اللاعب أو الحساب اللي هيتم الشحن عليه.</div>';
}

function openGameOrder(productId) {
  var p = (S.products || []).filter(function (x) { return x.id === productId; })[0];
  if (!p) return;
  var g = (S.games || []).filter(function (x) { return x.id === p.game_id; })[0] || {};
  if (!S.user) { toast('سجّل دخول الأول عشان تطلب'); go('#/login'); return; }
  openModal(
    '<div class="modal-head"><h3>شحن ' + esc(g.name_ar || '') + ' — ' + esc(p.name) + '</h3><button class="x-btn" data-close="1">✕</button></div>' +
    '<div id="gErr"></div>' +
    '<div class="field"><label>آي دي اللاعب / الحساب</label><input class="input" id="gPlayer" placeholder="مثال: 1234567890 أو @account"></div>' +
    '<div class="field"><label>ملاحظة (اختياري)</label><input class="input" id="gNote" placeholder="أي تفاصيل تحب تقولها"></div>' +
    '<div class="card" style="background:var(--soft);margin-bottom:12px"><div class="row-between"><span>الإجمالي</span>' +
      '<b style="font-size:20px;color:var(--gold-dark)">' + esc(money(p.price)) + '</b></div>' +
      '<div class="row-between small muted" style="margin-top:4px"><span>رصيدك</span><span>' + esc(money(S.profile ? S.profile.balance : 0)) + '</span></div></div>' +
    '<button class="btn btn-gold btn-block" id="gSubmit" data-product="' + esc(p.id) + '">تأكيد الطلب</button>' +
    '<div class="hint center" style="margin-top:8px">السعر بيتخصم من رصيدك فورًا، وهتاخد كود تتبع للطلب.</div>'
  );
  var b = $('#gSubmit');
  if (b) b.addEventListener('click', function () { submitGameOrder(p.id); });
}

async function submitGameOrder(productId) {
  var player = ($('#gPlayer') && $('#gPlayer').value || '').trim();
  var note = ($('#gNote') && $('#gNote').value || '').trim();
  var box = $('#gErr');
  if (box) box.innerHTML = '';
  if (!S.profile || !S.profile.email_verified) {
    if (box) box.innerHTML = '<div class="error-box">' + ERR.EMAIL_NOT_VERIFIED + '</div>';
    return;
  }
  if (player.length < 3) { if (box) box.innerHTML = '<div class="error-box">اكتب آي دي اللاعب صح.</div>'; return; }
  var btn = $('#gSubmit');
  if (btn) { btn.disabled = true; btn.textContent = 'جاري التأكيد…'; }
  var r = await sb.rpc('place_game_order', { p_product_id: productId, p_player_id: player, p_note: note || null });
  if (btn) { btn.disabled = false; btn.textContent = 'تأكيد الطلب'; }
  if (r.error) { if (box) box.innerHTML = '<div class="error-box">' + esc(errText(r.error)) + '</div>'; return; }
  closeModal();
  await loadProfile();
  renderHeader();
  toast('تم استلام طلب الشحن ✅ — كود التتبع ' + (r.data && r.data.code ? r.data.code : ''), 'ok');
  go('#/account?tab=orders');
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
      (waBtn('btn btn-green btn-sm', supportWa(), 'مرحبًا، محتاج مساعدة', 'كلّم خدمة العملاء') || '') + '</div>' +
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
    return supportWa()
      ? 'تمام — اضغط زر «كلّم خدمة العملاء» فوق وهتفتح محادثة واتساب على ' + supportWa() + ' على طول.'
      : 'تمام — اضغط زر «كلّم خدمة العملاء» فوق وهنكمّل معاك.';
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
      '<div class="row" style="margin-top:10px">' + (waBtn('btn btn-gold btn-sm', supportWa(), 'مرحبًا، عندي سؤال', 'واتساب') || '') +
      '<a class="btn btn-ghost btn-sm" href="#/support">شات AI</a></div></div>' + numbersCard();
}

/* ===========================================================
   السلة (أكتر من خدمة في طلب واحد)
   =========================================================== */
var CART_KEY = 'rashq_cart_v1';
function cartLoad() {
  try { var v = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch (e) { return []; }
}
function cartSave(items) {
  try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (e) {}
  updateCartBadge();
}
function updateCartBadge() {
  var b = document.getElementById('cartBadge');
  if (!b) return;
  var n = cartLoad().length;
  b.textContent = n > 0 ? String(n) : '';
  b.classList.toggle('hidden', n === 0);
}
function cartService(id) {
  return S.services.filter(function (x) { return x.id === id; })[0] || null;
}
function addToCart(serviceId) {
  var s = cartService(serviceId);
  if (!s) { toast('الخدمة دي مش متاحة', 'err'); return; }
  var items = cartLoad();
  if (items.length >= 10) { toast('أقصى عدد خدمات في الطلب الواحد 10', 'err'); return; }
  var qEl = $('#ordQty');
  var q = qEl ? parseInt(qEl.value, 10) : s.min_qty;
  if (!q || q < s.min_qty || q > s.max_qty) { toast('الكمية برّه الحدود المسموحة', 'err'); return; }
  var link = ($('#ordLink') && $('#ordLink').value || '').trim();
  if (link.length < 4) { toast('اكتب لينك أو يوزر الخدمة الأول', 'err'); return; }
  var dup = items.some(function (x) { return x.service_id === serviceId && String(x.link).toLowerCase() === link.toLowerCase(); });
  if (dup) { toast('الخدمة دي بنفس اللينك موجودة في السلة', 'err'); return; }
  items.push({ service_id: serviceId, name: s.name_ar, link: link, quantity: q, price_per_1000: s.price_per_1000 });
  cartSave(items);
  closeModal();
  toast('اتضافت للسلة 🛒', 'ok');
}
function cartRemove(idx) {
  var items = cartLoad();
  items.splice(parseInt(idx, 10), 1);
  cartSave(items);
  router();
}
function cartStep(idx, delta) {
  var items = cartLoad();
  var it = items[parseInt(idx, 10)];
  if (!it) return;
  var s = cartService(it.service_id);
  var step = (s && s.step) || 100;
  var min = (s && s.min_qty) || 100;
  var max = (s && s.max_qty) || 1000000;
  var next = (it.quantity || min) + delta * step;
  if (next < min) next = min;
  if (next > max) next = max;
  it.quantity = next;
  cartSave(items);
  router();
}
function cartSubtotal() {
  return cartLoad().reduce(function (a, it) {
    var s = cartService(it.service_id);
    var price = s ? s.price_per_1000 : it.price_per_1000;
    return a + (price * it.quantity / 1000);
  }, 0);
}
function viewCart() {
  if (!S.user) return '<div class="empty">لازم تسجّل دخول عشان تكمل الطلب.<br><br><a class="btn btn-gold" href="#/login">تسجيل الدخول</a></div>';
  var items = cartLoad();
  var head = '<div class="row-between" style="margin-top:16px"><h2 class="section-title" style="margin:0">السلة 🛒</h2>' +
    '<a class="btn btn-ghost btn-sm" href="#/">+ خدمة تانية</a></div>';
  if (!items.length) {
    return head + '<div class="empty" style="margin-top:14px">السلة فاضية. <a href="#/">اختار منصة وابدأ</a></div>';
  }
  var rows = items.map(function (it, idx) {
    var s = cartService(it.service_id);
    var price = s ? s.price_per_1000 : it.price_per_1000;
    var line = price * it.quantity / 1000;
    return '<div class="card"><div class="row-between"><b>' + esc(it.name || (s && s.name_ar) || '') + '</b>' +
        '<b>' + esc(money(line)) + '</b></div>' +
      '<div class="small muted" style="word-break:break-all">' + esc(it.link) + '</div>' +
      (s ? '<div class="small muted">' + esc(money(price)) + ' لكل 1000 · من ' + qty(s.min_qty) + ' لـ ' + qty(s.max_qty) + '</div>'
         : '<div class="error-box" style="margin-top:8px">الخدمة دي مش متاحة حاليًا — احذفها من السلة.</div>') +
      '<div class="row-between" style="margin-top:10px">' +
        '<div class="row"><button class="btn btn-ghost btn-sm" data-cartqty="' + idx + '" data-delta="-1">−</button>' +
        '<span style="min-width:72px;text-align:center;font-weight:700">' + qty(it.quantity) + '</span>' +
        '<button class="btn btn-ghost btn-sm" data-cartqty="' + idx + '" data-delta="1">+</button></div>' +
        '<button class="btn btn-danger btn-sm" data-cartdel="' + idx + '">حذف</button>' +
      '</div></div>';
  }).join('');
  var sub = cartSubtotal();
  var coupon = window.__cartCoupon || null;
  var disc = coupon ? sub * coupon.percent / 100 : 0;
  return head +
    '<div class="stack" style="margin-top:12px">' + rows + '</div>' +
    '<div class="card" style="margin-top:12px"><div class="field"><label>كود خصم (اختياري)</label>' +
      '<div class="row"><input class="input" id="cartCoupon" placeholder="مثال: WELCOME10" style="flex:1" value="' + esc(coupon ? coupon.code : '') + '">' +
      '<button class="btn btn-ghost btn-sm" id="cartCouponBtn">تطبيق</button></div>' +
      '<div class="hint" id="cartCouponMsg">' + (coupon ? '<span style="color:var(--green)">تم تطبيق خصم ' + coupon.percent + '%</span>' : '') + '</div></div>' +
      '<div class="row-between"><span>الإجمالي</span><b style="font-size:20px;color:var(--gold-dark)">' +
        (disc > 0 ? '<span style="text-decoration:line-through;color:var(--muted);font-size:14px">' + esc(money(sub)) + '</span> ' : '') +
        esc(money(sub - disc)) + '</b></div>' +
      '<div class="row-between small muted" style="margin-top:4px"><span>رصيدك</span><span>' + esc(money(S.profile ? S.profile.balance : 0)) + '</span></div>' +
      '<button class="btn btn-gold btn-block" id="cartSubmit" style="margin-top:12px">تأكيد الطلب ودفع من الرصيد</button>' +
      '<div class="hint center" style="margin-top:8px">السعر بيتخصم من رصيدك مرة واحدة، وكل خدمة بتظهر في «طلباتي» بكود تتبع.</div>' +
    '</div>';
}
async function applyCartCoupon() {
  var code = ($('#cartCoupon') && $('#cartCoupon').value || '').trim();
  var msg = $('#cartCouponMsg');
  if (!code) { window.__cartCoupon = null; if (msg) msg.textContent = ''; router(); return; }
  var r = await sb.rpc('validate_coupon', { p_code: code });
  if (r.error) { window.__cartCoupon = null; if (msg) msg.innerHTML = '<span style="color:var(--red)">' + esc(errText(r.error)) + '</span>'; return; }
  window.__cartCoupon = r.data;
  router();
}
async function submitCart() {
  var items = cartLoad();
  if (!items.length) { toast('السلة فاضية', 'err'); return; }
  if (!S.profile || !S.profile.email_verified) {
    toast('لازم تأكد حسابك الأول — كود التأكيد في «حسابي»', 'err');
    go('#/account'); return;
  }
  var btn = $('#cartSubmit');
  if (btn) { btn.disabled = true; btn.textContent = 'جاري التأكيد…'; }
  var payload = items.map(function (it) { return { service_id: it.service_id, quantity: it.quantity, link: it.link }; });
  var coupon = window.__cartCoupon ? window.__cartCoupon.code : null;
  var r = await sb.rpc('place_cart_order', { p_items: payload, p_coupon: coupon, p_note: null });
  if (btn) { btn.disabled = false; btn.textContent = 'تأكيد الطلب ودفع من الرصيد'; }
  if (r.error) { toast(errText(r.error), 'err'); return; }
  window.__cartCoupon = null;
  cartSave([]);
  await loadProfile();
  renderHeader();
  toast('تم استلام طلبك ✅ — اتخصم ' + money(r.data.total), 'ok');
  go('#/account?tab=orders');
}

/* ===========================================================
   تتبع الطلب بكود (من غير تسجيل دخول)
   =========================================================== */
function viewTrack() {
  return '<div class="auth-wrap"><div class="auth-card">' +
    '<h2>تتبع طلبك</h2><p class="sub">اكتب كود التتبع اللي ظهر لك بعد الطلب وشوف حالته.</p>' +
    '<div id="trkErr"></div>' +
    '<form id="trackForm"><div class="field"><label>كود التتبع</label>' +
      '<input class="input" name="code" placeholder="مثال: K7M2P9QX" style="letter-spacing:2px;text-transform:uppercase" required></div>' +
      '<button class="btn btn-gold btn-block" type="submit">اعرض حالة الطلب</button></form>' +
    '<div id="trkResult" style="margin-top:14px"></div>' +
    '<div class="auth-alt">عندك حساب؟ <a href="#/login">تسجيل الدخول</a></div>' +
  '</div></div>';
}
async function doTrack(form) {
  var code = (form.code.value || '').trim().toUpperCase();
  var box = $('#trkResult');
  if (box) box.innerHTML = '<div class="loading"><span class="spinner"></span> جاري البحث…</div>';
  var r = await sb.rpc('track_order', { p_code: code });
  if (r.error) {
    if (box) box.innerHTML = '<div class="error-box">' + esc(errText(r.error)) + '</div>';
    return;
  }
  var d = r.data || {};
  if (box) box.innerHTML = '<div class="card"><div class="row-between"><b>' + esc(d.platform || '') + ' — ' + esc(d.service || '') + '</b>' + statusPill(d.status) + '</div>' +
    '<div class="kv"><span>الكود</span><b style="letter-spacing:1px">' + esc(d.code || code) + '</b></div>' +
    '<div class="kv"><span>الكمية</span><b>' + qty(d.quantity) + '</b></div>' +
    '<div class="kv"><span>الإجمالي</span><b>' + esc(money(d.total)) + '</b></div>' +
    '<div class="kv"><span>وقت الطلب</span><b>' + esc(dt(d.created_at)) + '</b></div>' +
    '<div class="kv"><span>آخر تحديث</span><b>' + esc(dt(d.updated_at)) + '</b></div></div>';
}

/* ===========================================================
   تأكيد الحساب
   =========================================================== */
function verifyBanner() {
  if (!S.profile || S.profile.email_verified) return '';
  var code = S.profile.verify_code || '';
  var mail = (S.user && S.user.email) || '';
  var msg = 'تأكيد حساب: ' + code + ' — ' + mail;
  return '<div class="verify-banner" style="margin-top:10px">' +
    '<b>حسابك مش متأكد بعد</b>' +
    '<div class="small" style="margin-top:4px">قبل ما تطلب أو تودع، ابعث كود التأكيد دا على واتساب خدمة العملاء وهنأكد حسابك.</div>' +
    '<div class="vcode">' + esc(code) + '</div>' +
    (waBtn('btn btn-green btn-sm', supportWa(), msg, 'ابعت الكود على واتساب') || '<div class="small muted">كلّم خدمة العملاء لتأكيد حسابك.</div>') +
  '</div>';
}
function viewVerify() {
  if (!S.user) return '<div class="empty">سجّل دخول الأول.</div>';
  if (S.profile && S.profile.email_verified) {
    return '<div class="card" style="margin-top:16px"><b>حسابك مؤكد ✅</b><div class="small muted">تقدر تطلب وتودع عادي.</div></div>';
  }
  return '<div style="margin-top:16px"><h2 class="section-title">تأكيد الحساب</h2>' + verifyBanner() +
    '<div class="card" style="margin-top:12px"><b>إزاي بيتأكد؟</b>' +
    '<div class="small muted" style="margin-top:6px">1) ابعت الكود اللي فوق على واتساب خدمة العملاء من نفس رقمك.<br>' +
    '2) المالك يراجع الكود ويأكد حسابك.<br>3) بعدها تقدر تطلب وتعمل طلبات إيداع.</div></div></div>';
}

/* ---------- تثبيت التطبيق على الموبايل ---------- */
function promptInstall() {
  if (window.__installEvt) { window.__installEvt.prompt(); return; }
  toast('من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية»');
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
  var openRoutes = ['login', 'register', 'track'];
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
    else if (seg[0] === 'games' && seg[1]) html = viewGame(seg[1]);
    else if (seg[0] === 'games') html = viewGames();
    else if (seg[0] === 'notifications') html = await viewNotifications();
    else if (seg[0] === 'cart') html = viewCart();
    else if (seg[0] === 'track') html = viewTrack();
    else if (seg[0] === 'verify') html = viewVerify();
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

function copyText(v) {
  if (navigator.clipboard) navigator.clipboard.writeText(v).then(function () { toast('تم النسخ ✅'); }, function () { toast('انسخ يدوي: ' + v); });
  else toast('انسخ يدوي: ' + v);
}

function wire() {
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-nav],[data-order],[data-close],[data-copy],[data-acctab],[data-chip],[data-addcart],[data-cartdel],[data-cartqty],[data-install],[data-gamebuy]') : null;
    if (t) {
      if (t.hasAttribute('data-nav')) {
        var nav = t.getAttribute('data-nav');
        closeDrawer();
        if (nav === 'logout') { doLogout(); return; }
        go(nav); return;
      }
      if (t.hasAttribute('data-order')) { openOrder(t.getAttribute('data-order')); return; }
      if (t.hasAttribute('data-close')) { closeModal(); return; }
      if (t.hasAttribute('data-copy')) { copyText(t.getAttribute('data-copy')); return; }
      if (t.hasAttribute('data-acctab')) { ACC_TAB = t.getAttribute('data-acctab'); go('#/account?tab=' + ACC_TAB); return; }
      if (t.hasAttribute('data-chip')) { sendChat(t.getAttribute('data-chip')); return; }
      if (t.hasAttribute('data-addcart')) { addToCart(t.getAttribute('data-addcart')); return; }
      if (t.hasAttribute('data-cartdel')) { cartRemove(t.getAttribute('data-cartdel')); return; }
      if (t.hasAttribute('data-cartqty')) { cartStep(t.getAttribute('data-cartqty'), parseInt(t.getAttribute('data-delta'), 10)); return; }
      if (t.hasAttribute('data-install')) { promptInstall(); return; }
      if (t.hasAttribute('data-gamebuy')) { openGameOrder(t.getAttribute('data-gamebuy')); return; }
    }
    var id = e.target && e.target.id;
    if (id === 'menuBtn') { openDrawer(); return; }
    if (id === 'drawerClose' || id === 'drawerMask') { closeDrawer(); return; }
    if (id === 'chatSend') { sendChat($('#chatText').value); return; }
    if (id === 'markReadBtn') { markAllRead(); return; }
    if (id === 'cartCouponBtn') { applyCartCoupon(); return; }
    if (id === 'cartSubmit') { submitCart(); return; }
    if (id === 'forgotLink') {
      e.preventDefault();
      openModal('<div class="modal-head"><h3>تغيير كلمة السر</h3><button class="x-btn" data-close="1">✕</button></div>' +
        '<div class="field"><label>بريدك الإلكتروني</label><input class="input" id="fpEmail" type="email" placeholder="name@example.com"></div>' +
        '<button class="btn btn-gold btn-block" id="fpSend">ابعت لينك التغيير</button>' +
        '<div class="hint center" style="margin-top:8px">لو الرسالة مجاتش، كلّم خدمة العملاء على واتساب.</div>');
      var b = document.getElementById('fpSend');
      if (b) b.addEventListener('click', function () {
        var em2 = (document.getElementById('fpEmail').value || '').trim();
        if (!em2) { toast('اكتب البريد', 'err'); return; }
        sb.auth.resetPasswordForEmail(em2, { redirectTo: location.origin + location.pathname }).then(function (r) {
          closeModal();
          toast(r.error ? 'مش قادرين نبعت رسالة دلوقتي. كلّم خدمة العملاء على واتساب.' : 'لو البريد مسجل، هتوصلك رسالة تغيير كلمة السر ✅', r.error ? 'err' : 'ok');
        });
      });
      return;
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    e.preventDefault();
    if (f.id === 'loginForm') doLogin(f);
    else if (f.id === 'registerForm') doRegister(f);
    else if (f.id === 'depForm') doDeposit(f);
    else if (f.id === 'profForm') saveProfile(f);
    else if (f.id === 'trackForm') doTrack(f);
  });

  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'chatText' && e.key === 'Enter') { e.preventDefault(); sendChat(e.target.value); }
  });
}

async function boot() {
  wire();
  var sess = await sb.auth.getSession();
  S.user = sess && sess.data && sess.data.session ? sess.data.session.user : null;
  await Promise.all([loadSettings(), loadCatalog(), loadExtras(), loadGames()]);
  await loadProfile();
  await loadUnread();
  renderHeader();
  updateCartBadge();
  await router();
  sb.auth.onAuthStateChange(function (ev, session) {
    S.user = session ? session.user : null;
    loadProfile().then(function () { renderHeader(); });
  });
  window.addEventListener('hashchange', router);
  if ('serviceWorker' in navigator) {
    var swReg = function () { navigator.serviceWorker.register('sw.js').catch(function () {}); };
    if (document.readyState === 'complete') swReg(); else window.addEventListener('load', swReg);
  }
  window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); window.__installEvt = ev; });
}
boot();

})();
