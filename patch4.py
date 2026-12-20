# -*- coding: utf-8 -*-
p='assets/js/app.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert old in s, old[:80]
    s=s.replace(old,new,1)

rep("""  LOGIN_LOCKED: 'محاولات دخول كتير غلط. استنى شوية وجرّب تاني.'""",
"""  LOGIN_LOCKED: 'محاولات دخول كتير غلط. استنى شوية وجرّب تاني.',
  CANNOT_REMOVE_SELF: 'مينفعش تشيل نفسك من المالكين.',
  LAST_OWNER: 'لازم يفضل مالك واحد على الأقل.',
  OWNER_NOT_FOUND: 'البريد دا مش في قائمة المالكين.',
  INVALID_EMAIL: 'اكتب بريد إلكتروني صحيح.'""")

rep("""    ['reviews', 'التقييمات'], ['faq', 'الأسئلة'], ['customers', 'العملاء'], ['settings', 'الإعدادات']];""",
"""    ['reviews', 'التقييمات'], ['faq', 'الأسئلة'], ['customers', 'العملاء'],
    ['owners', 'المالكين'], ['settings', 'الإعدادات']];""")

rep("""  else if (section === 'settings') {""",
"""  else if (section === 'owners') {
    var ow = await sb.rpc('admin_list_owners');
    var owners = ow.data || [];
    body = '<div class="card" style="margin-top:12px"><b>إضافة مالك</b>' +
      '<div class="small muted">أي بريد هنا بيبقى مالك كامل الصلاحيات أول ما يعمل حساب (أو فورًا لو عنده حساب).</div>' +
      '<div class="row" style="margin-top:10px"><input class="input" id="newOwnerEmail" placeholder="name@gmail.com" style="flex:1">' +
      '<button class="btn btn-gold btn-sm" id="addOwnerBtn">إضافة</button></div></div>' +
      '<div class="stack" style="margin-top:12px">' + owners.map(function (o) {
        var canRemove = !o.is_me && owners.length > 1;
        return '<div class="card"><div class="row-between"><div><b>' + esc(o.email) + '</b>' +
          (o.is_me ? ' <span class="pill gold">انت</span>' : '') +
          '<div class="small muted">' + (o.has_account ? 'عنده حساب' : 'لسه ما عملش حساب') + ' · اتضاف ' + esc(dt(o.created_at)) + '</div></div>' +
          (canRemove ? '<button class="btn btn-danger btn-sm" data-ownerdel="' + esc(o.email) + '">إزالة</button>'
                     : '<span class="pill">' + (o.is_me ? 'محمي' : 'آخر مالك') + '</span>') +
          '</div></div>';
      }).join('') + '</div>';
  }

  else if (section === 'settings') {""")

rep("""async function addCoupon() {""",
"""async function addOwner() {
  var el = $('#newOwnerEmail');
  var email = (el && el.value || '').trim().toLowerCase();
  if (!email) { toast('اكتب البريد', 'err'); return; }
  var r = await sb.rpc('admin_add_owner', { p_email: email });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تمت إضافة المالك ✅', 'ok'); router();
}
async function removeOwner(email) {
  if (!confirm('تشيل ' + email + ' من المالكين؟')) return;
  var r = await sb.rpc('admin_remove_owner', { p_email: email });
  if (r.error) { toast(errText(r.error), 'err'); return; }
  toast('تمت الإزالة', 'ok'); router();
}
async function addCoupon() {""")

rep("""    if (e.target && e.target.id === 'addCouponBtn') { addCoupon(); }""",
"""    if (e.target && e.target.id === 'addCouponBtn') { addCoupon(); }
    if (e.target && e.target.id === 'addOwnerBtn') { addOwner(); }
    var owd = e.target.closest('[data-ownerdel]'); if (owd) { removeOwner(owd.getAttribute('data-ownerdel')); }""")

open(p,'w',encoding='utf-8').write(s)
print('patched owners')
