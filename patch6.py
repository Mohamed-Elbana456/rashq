# -*- coding: utf-8 -*-
p='assets/js/app.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert old in s, old[:90]
    s=s.replace(old,new,1)

rep("""  INVALID_EMAIL: 'اكتب بريد إلكتروني صحيح.'""",
"""  INVALID_EMAIL: 'اكتب بريد إلكتروني صحيح.',
  NO_ACCOUNT: 'مفيش حساب بالبريد دا. لازم صاحبه يعمل حساب الأول، وبعدها تضيفه مالك.',
  INVALID_CODE: 'الكود غير صحيح أو مستخدم قبل كده.'""")

rep("""  else if (section === 'owners') {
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
  }""",
"""  else if (section === 'owners') {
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
  }""")

rep("""async function removeOwner(email) {
  if (!confirm('تشيل ' + email + ' من المالكين؟')) return;
  var r = await sb.rpc('admin_remove_owner', { p_email: email });""",
"""async function removeOwner(userId) {
  if (!confirm('تشيل المالك دا؟')) return;
  var r = await sb.rpc('admin_remove_owner', { p_user_id: userId });""")

rep("""    (p.is_blocked ? '<div class="error-box" style="margin-top:10px">حسابك موقوف. كلّم خدمة العملاء.</div>' : '') +
  '</div>';""",
"""    (p.is_blocked ? '<div class="error-box" style="margin-top:10px">حسابك موقوف. كلّم خدمة العملاء.</div>' : '') +
    (p.role === 'owner' ? '' :
      '<details class="faq" style="margin-top:10px;border-top:1px dashed var(--line);padding-top:8px">' +
        '<summary style="font-size:13px">عندك كود مالك؟</summary>' +
        '<div><div class="row" style="margin-top:8px">' +
          '<input class="input" id="claimCode" placeholder="كود المالك" style="flex:1">' +
          '<button class="btn btn-ghost btn-sm" id="claimBtn">تفعيل</button></div>' +
          '<div class="hint">الكود بيتستخدم مرة واحدة وبيحوّل الحساب دا لحساب مالك.</div></div>' +
      '</details>') +
  '</div>';""")

rep("""async function addOwner() {""",
"""async function claimOwner() {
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
async function addOwner() {""")

rep("""    if (e.target && e.target.id === 'addOwnerBtn') { addOwner(); }""",
"""    if (e.target && e.target.id === 'addOwnerBtn') { addOwner(); }
    if (e.target && e.target.id === 'claimBtn') { claimOwner(); }""")

open(p,'w',encoding='utf-8').write(s)
print('patched owners security UI')
