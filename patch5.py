# -*- coding: utf-8 -*-
p='assets/js/app.js'
s=open(p,encoding='utf-8').read()
def rep(old,new):
    global s
    assert old in s, old[:80]
    s=s.replace(old,new,1)

# 1) gate: no browsing without an account
rep("""  var app = $('#app');
  var html = '';
  var seg = path.split('/').filter(Boolean);""",
"""  var app = $('#app');
  var html = '';
  var seg = path.split('/').filter(Boolean);

  /* بوابة الحساب: مفيش أي صفحة قبل تسجيل الدخول */
  var openRoutes = ['login', 'register'];
  if (!S.user && openRoutes.indexOf(seg[0] || '') === -1) {
    location.hash = '#/login';
    return;
  }""")

# 2) after login go to the site
rep("""  go(S.profile && S.profile.role === 'owner' ? '#/admin' : '#/account');""",
"""  go(S.profile && S.profile.role === 'owner' ? '#/admin' : '#/');""")

# 3) FAB hidden on auth/support pages
rep("""  app.innerHTML = html;
  window.scrollTo(0, 0);""",
"""  app.innerHTML = html;
  var fab = $('#waFab');
  if (fab) {
    var hideFab = !S.user || seg[0] === 'login' || seg[0] === 'register' || seg[0] === 'support';
    fab.classList.toggle('hidden', hideFab);
  }
  window.scrollTo(0, 0);""")

open(p,'w',encoding='utf-8').write(s)
print('patched gate + fab')
