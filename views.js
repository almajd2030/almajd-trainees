/* واجهات قاعدة بيانات متدربي مؤسسة المجد */
(function () {
  'use strict';
  const V = window.Views = {};
  const A = window.App;
  const esc = A.esc;

  /* ---------------- dialog helper ---------------- */
  let dlgHandler = null;
  function openDlg(title, body, submitLabel, handler, opts) {
    const dlg = document.getElementById('dlg');
    opts = opts || {};
    dlg.innerHTML = `
      <form id="dlgform" method="dialog" novalidate>
        <div class="hd">${esc(title)}</div>
        <div class="bd">${body}<p class="err small" id="dlgerr" style="color:#b3261e;display:none"></p></div>
        <div class="ft">
          <button type="button" class="btn ghost" data-act="dlg-close">إلغاء</button>
          <button type="submit" class="btn ${opts.danger ? 'danger' : ''}">${esc(submitLabel || 'حفظ')}</button>
        </div>
      </form>`;
    dlgHandler = handler;
    dlg.showModal();
    const first = dlg.querySelector('input,select,textarea');
    if (first) setTimeout(() => first.focus(), 60);
  }
  V.openDlg = openDlg;
  V.closeDlg = function () { const d = document.getElementById('dlg'); if (d.open) d.close(); };

  document.addEventListener('submit', async (ev) => {
    const f = ev.target;
    if (!f || f.id !== 'dlgform') return;
    ev.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    const errEl = document.getElementById('dlgerr');
    errEl.style.display = 'none';
    if (btn) { btn.disabled = true; btn.textContent = '...'; }
    try {
      if (dlgHandler) await dlgHandler(new FormData(f));
      V.closeDlg();
      A.render();
    } catch (e) {
      errEl.textContent = e.message || 'حصل خطأ';
      errEl.style.display = 'block';
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || 'حفظ'; }
    }
  });

  /* ---------------- shell ---------------- */
  const NAV = [
    ['#/', 'الرئيسية', '⌂'],
    ['#/trainees', 'المتدربون', '👥'],
    ['#/courses', 'الدورات', '📚'],
    ['#/reports', 'التقارير', '📊'],
    ['#/more', 'المزيد', '☰']
  ];

  const CRUMBS = {
    '#/': ['home', 'الرئيسية'], '#/trainees': ['list', 'المتدربون'], '#/courses': ['rep', 'الدورات'],
    '#/reports': ['rep', 'التقارير'], '#/more': ['set', 'المزيد'], '#/settings': ['set', 'الإعدادات'],
    '#/help': ['set', 'المساعدة'], '#/payments': ['rep', 'المدفوعات'], '#/certs': ['rep', 'الشهادات'],
    '#/audit': ['audit', 'سجل الحركة'], '#/import': ['imp', 'الاستيراد'], '#/u': ['uni', 'الجامعات'],
    '#/structure': ['uni', 'هيكل الجامعات']
  };

  function shell(active, content, fab) {
    if (window.Mf && window.Mf.shell) {
      const c = CRUMBS[active] || ['home', 'الرئيسية'];
      return window.Mf.shell(c[0], `<a href="#/">الرئيسية</a> / <b>${c[1]}</b>`, `<div class="pg-wrap">${content}</div>`, false);
    }
    const nav = NAV.map(([href, label, ic]) =>
      `<a href="${href}" class="${active === href ? 'on' : ''}"><span class="ic">${ic}</span><span>${label}</span></a>`).join('');
    const s = A.state;
    const sync = s.loadedAt ? ('آخر تحديث ' + s.loadedAt.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })) : 'مش متزامن';
    return `
    <div class="topbar">
      <div class="brand">
        <div class="seal"><img src="icons/seal-120.png" alt=""></div>
        <div><div class="t">المجد للتدريب</div>
        <div class="s">قاعدة بيانات المتدربين</div></div>
      </div>
      <div class="sp"></div>
      <span class="chip rolechip">${esc(A.roleShort ? A.roleShort() : A.roleLabel())}</span>
      <button class="iconbtn" data-act="refresh" title="تحديث">↻</button>
    </div>
    ${s.offline ? '<div class="offline">مفيش إنترنت — بتشوف آخر نسخة محفوظة</div>' : ''}
    <div class="shell">
      <nav class="tabbar">${nav}</nav>
      <div class="wrap">${content}</div>
    </div>
    ${fab === false ? '' : `<button class="fab" data-act="new-trainee" title="متدرب جديد">＋</button>`}`;
  }

  V.shell = shell;

  function stat(k, v, cls, sub) {
    return `<div class="card stat ${cls || ''}"><div class="k">${esc(k)}</div><div class="v">${v}${sub ? ' <small>' + esc(sub) + '</small>' : ''}</div></div>`;
  }

  /* ---------------- login ---------------- */
  V.login = function () {
    return `
    <div class="login">
      <div class="box">
        <img class="seal-img" src="icons/seal-560.png" alt="ختم المجد">
        <h1>قاعدة بيانات المتدربين</h1>
        <div class="sub">مؤسسة المجد للتدريب وتنمية المهارات</div>
        ${(A.state && (A.state.recoveryError || A.state.loginNotice)) ? '<div class="card pad" style="margin-bottom:10px;border-color:#b3261e;background:#fdecec"><p class="small" style="color:#b3261e;margin:0;line-height:1.8">' + A.esc(A.state.recoveryError || A.state.loginNotice) + '</p></div>' : ''}
        <form id="loginform" class="card pad" method="post" action="#/login">
          <div class="field"><label>اسم المستخدم أو الإيميل</label>
            <input type="text" name="user" autocomplete="username" required placeholder="Mahmoud" dir="auto">
            <div class="hint">اكتب اسم المستخدم (مثال: Mahmoud) أو إيميلك الكامل.</div></div>
          <div class="field"><label>كلمة السر</label>
            <input type="password" name="password" autocomplete="current-password" required></div>
          <p class="small" id="loginerr" style="color:#b3261e;display:none"></p>
          <button class="btn block" type="submit">دخول</button>
          <div class="center" style="margin-top:10px">
            <a href="#" class="small link-light" data-act="forgot">نسيت كلمة السر؟</a>
          </div>
        </form>
        <p class="tiny note">البيانات خاصة — ممنوع مشاركة الرابط أو كلمة السر.</p>
      </div>
    </div>`;
  };

  /* ---------------- حساب مش مصرح له ---------------- */
  V.blocked = function () {
    return `
    <div class="login">
      <div class="box">
        <img class="seal-img" src="icons/seal-560.png" alt="ختم المجد">
        <h1>قاعدة بيانات المتدربين</h1>
        <div class="sub">مؤسسة المجد للتدريب وتنمية المهارات</div>
        <div class="card pad">
          <p class="small" style="color:#b3261e;margin:0 0 8px;line-height:1.9">الحساب ده مش مصرح له بالدخول على قاعدة المتدربين.</p>
          <p class="small" style="margin:0 0 12px;line-height:1.9;color:#dfe6f2">سجّل الدخول بحساب مسؤول من الإعدادات، أو كلّم مدير القاعدة.</p>
          <button class="btn ghost block" type="button" data-act="signout">تسجيل الخروج من هذا الجهاز</button>
        </div>
        <p class="tiny note">البيانات خاصة — ممنوع مشاركة الرابط أو كلمة السر.</p>
      </div>
    </div>`;
  };

  /* ---------------- تعيين كلمة سر جديدة (لينك الاسترجاع) ---------------- */
  V.recovery = function () {
    return `
    <div class="login">
      <div class="box">
        <img class="seal-img" src="icons/seal-560.png" alt="ختم المجد">
        <h1>كلمة سر جديدة</h1>
        <div class="sub">اكتب كلمة السر الجديدة مرتين</div>
        <form id="recform" class="card pad">
          <div class="field"><label>كلمة السر الجديدة</label>
            <input type="password" name="p1" autocomplete="new-password" minlength="6" required></div>
          <div class="field"><label>تأكيد كلمة السر</label>
            <input type="password" name="p2" autocomplete="new-password" minlength="6" required></div>
          <p class="small" id="recerr" style="color:#b3261e;display:none"></p>
          <button class="btn block" type="submit">حفظ كلمة السر</button>
        </form>
        <p class="tiny note">بعد الحفظ هتدخل على القاعدة على طول.</p>
      </div>
    </div>`;
  };

  /* ---------------- dashboard ---------------- */
  V.dashboard = function () {
    const s = A.state, t = A.totals();
    const st = s.stats || {};
    const rows = s.courses.map(c => {
      const st = A.courseStats(c.id);
      return `<tr><td>${esc(c.name)}</td><td>${st.count}</td><td>${A.money(st.due)}</td><td>${A.money(st.paid)}</td><td class="${st.rest > 0 ? '' : 'muted'}">${A.money(st.rest)}</td></tr>`;
    }).join('') || '<tr><td colspan="5" class="muted center">مفيش دورات لسه</td></tr>';

    const content = `
      <div class="grid g4">
        ${stat('المتدربون', t.trainees)}
        ${stat('الدورات', t.courses)}
        ${stat('المستحق', A.money(t.due), 'teal')}
        ${stat('المحصّل', A.money(t.paid), 'gold')}
      </div>
      <div class="grid g2" style="margin-top:12px">
        ${stat('المتبقي', A.money(t.rest), t.rest > 0 ? 'red' : '')}
        ${stat('الشهادات الصادرة', t.certs)}
      </div>

      <div class="sect"><h2>بحث سريع</h2><div class="line"></div></div>
      <div class="card pad">
        <div class="search"><span class="ic">🔎</span>
          <input type="search" id="quicksearch" placeholder="اسم، رقم، تليفون، عنوان…" autocomplete="off">
        </div>
        <div id="quickres" style="margin-top:10px"></div>
      </div>

      <div class="sect"><h2>قاعدة بيانات المتدربين</h2><div class="line"></div></div>
      <div class="grid g2">
        ${stat('المحصّل', A.money(st.paid || 0), 'gold')}
        ${stat('الباقي', A.money(st.remaining || 0), (st.remaining || 0) > 0 ? 'red' : '')}
      </div>
      <div class="card pad small muted" style="margin-top:8px">
        ${(st.menoufia || 0).toLocaleString('en-US')} متدرب · ${st.batches || 0} دفعة · ${st.govs || 0} محافظة — افتح «كل المتدربين» للقايمة والبحث.
      </div>

      <div class="sect"><h2>الدورات والمبالغ</h2><div class="line"></div><a class="small" href="#/courses">إدارة</a></div>
      <div class="card pad scrollx">
        <table class="t"><thead><tr><th>الدورة</th><th>مسجلين</th><th>المستحق</th><th>المحصّل</th><th>المتبقي</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>`;
    return shell('#/', content);
  };

  /* ---------------- trainees list ---------------- */
  function filteredTrainees() {
    const s = A.state;
    const q = A.norm(s.q);
    return s.trainees.filter(t => {
      if (s.filterGov && (t.governorate || '') !== s.filterGov) return false;
      if (s.filterCourse) {
        const has = A.enrollmentsOf(t.id).some(e => e.course_id === s.filterCourse);
        if (!has) return false;
      }
      if (!q) return true;
      const hay = A.norm([t.full_name, t.code, t.phone, t.governorate, t.address, t.notes, t.qualification].join(' '));
      return q.split(' ').every(w => hay.indexOf(w) >= 0);
    });
  }

  V.trainees = function () {
    const s = A.state;
    const all = filteredTrainees();
    const limit = s.limit || 60;
    const shown = all.slice(0, limit);
    const govs = Array.from(new Set(s.trainees.map(t => t.governorate).filter(Boolean))).sort();
    const list = shown.map(t => {
      const enr = A.enrollmentsOf(t.id).length;
      const due = A.enrollmentsOf(t.id).reduce((x, e) => x + A.num(e.fee_due), 0);
      const paid = A.paidForTrainee(t.id);
      const rest = due - paid;
      return `<button class="item" data-act="open-trainee" data-id="${t.id}">
        <div class="avatar">${esc((t.full_name || '?').trim().charAt(0))}</div>
        <div class="main">
          <div class="name">${esc(t.full_name)}</div>
          <div class="sub">${t.code ? '#' + esc(t.code) + ' · ' : ''}${esc(t.governorate || '')}${t.address ? ' · ' + esc(t.address) : ''}${t.phone ? ' · ' + esc(t.phone) : ''}</div>
        </div>
        <div class="nowrap">
          ${enr ? `<span class="chip">${enr} دورة</span>` : ''}
          ${rest > 0 ? `<span class="chip red">${A.money(rest)}</span>` : ''}
        </div>
      </button>`;
    }).join('');

    const content = `
      <div class="search"><span class="ic">🔎</span>
        <input type="search" id="tsearch" value="${esc(s.q)}" placeholder="ابحث بالاسم أو الرقم أو التليفون…" autocomplete="off">
      </div>
      <div class="filters">
        <select id="fgov"><option value="">كل المحافظات</option>
          ${govs.map(g => `<option value="${esc(g)}" ${s.filterGov === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
        </select>
        <select id="fcourse"><option value="">كل الدورات</option>
          ${s.courses.map(c => `<option value="${c.id}" ${s.filterCourse === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
        <button class="btn soft sm" data-act="clear-filters">مسح الفلاتر</button>
      </div>
      <div class="row" style="margin:6px 2px 10px">
        <div class="small muted">${all.length} متدرب${s.q || s.filterGov || s.filterCourse ? ' مطابق' : ''}</div>
        <div class="sp"></div>
        <button class="btn sm" data-act="new-trainee">+ متدرب</button>
      </div>
      <div class="card list">${list || '<div class="empty"><div class="big">🔍</div>مفيش نتائج</div>'}</div>
      ${all.length > shown.length ? `<div class="center" style="margin-top:12px"><button class="btn ghost" data-act="more">عرض المزيد (${all.length - shown.length})</button></div>` : ''}`;
    return shell('#/trainees', content);
  };

  /* ---------------- trainee profile ---------------- */
  V.trainee = function (m) {
    const t = A.traineeById(m[1]);
    if (!t) return shell('#/trainees', '<div class="empty">المتدرب مش موجود</div>', false);
    const tab = A.state.tab || 'info';
    const enrs = A.enrollmentsOf(t.id);
    const pays = A.paymentsOf(t.id).slice().sort((a, b) => (b.paid_on || '').localeCompare(a.paid_on || ''));
    const certs = A.certsOf(t.id);
    const due = enrs.reduce((x, e) => x + A.num(e.fee_due), 0);
    const paid = A.paidForTrainee(t.id);

    let body = '';
    if (tab === 'info') {
      body = `<div class="card pad">
        <div class="kv">
          <div class="k">الاسم</div><div>${esc(t.full_name)}</div>
          <div class="k">رقم المتدرب</div><div>${esc(t.code || '—')}</div>
          <div class="k">التليفون</div><div>${t.phone ? `<a href="tel:${esc(t.phone)}">${esc(t.phone)}</a>` : '—'}</div>
          <div class="k">الميلاد</div><div>${t.birth_date ? A.fmtDate(t.birth_date) : '—'}</div>
          <div class="k">المؤهل</div><div>${esc(t.qualification || '—')}</div>
          <div class="k">المحافظة</div><div>${esc(t.governorate || '—')}</div>
          <div class="k">العنوان</div><div>${esc(t.address || '—')}</div>
          <div class="k">ملاحظات</div><div>${esc(t.notes || '—')}</div>
          <div class="k">تاريخ التسجيل</div><div>${t.reg_date ? A.fmtDate(t.reg_date) : '—'}</div>
          <div class="k">المصدر</div><div class="tiny muted">${esc(t.import_note || 'إدخال يدوي')}</div>
        </div>
        <div class="row wrap" style="margin-top:14px">
          <button class="btn soft sm" data-act="edit-trainee" data-id="${t.id}">تعديل البيانات</button>
          <button class="btn soft sm" data-act="enroll" data-tid="${t.id}">تسجيل في دورة</button>
          <button class="btn soft sm" data-act="add-payment" data-tid="${t.id}">تسجيل دفعة</button>
          <div class="sp"></div>
          ${A.isAdmin() ? `<button class="btn ghost sm" data-act="del-trainee" data-id="${t.id}">حذف</button>` : ''}
        </div>
      </div>`;
    } else if (tab === 'courses') {
      body = `<div class="card list">${enrs.length ? enrs.map(e => {
        const c = A.courseById(e.course_id);
        const p = A.paidForEnrollment(e.id);
        const rest = A.num(e.fee_due) - p;
        return `<div class="item" style="cursor:default">
          <div class="avatar gold">📚</div>
          <div class="main">
            <div class="name">${esc(c ? c.name : 'دورة محذوفة')}</div>
            <div class="sub">من ${A.fmtDate(e.enrolled_on)} · حصص: ${e.total_sessions || (c && c.total_sessions) || '—'} · مدفوع ${A.money(p)}</div>
          </div>
          <div class="nowrap">
            ${rest > 0 ? `<span class="chip red">باقي ${A.money(rest)}</span>` : '<span class="chip">مسدد</span>'}
            <button class="btn sm soft" data-act="att" data-eid="${e.id}" data-p="1">حضور</button>
            <button class="btn sm ghost" data-act="att" data-eid="${e.id}" data-p="0">غياب</button>
          </div>
        </div>`;
      }).join('') : '<div class="empty">مش مسجل في أي دورة</div>'}</div>
      <div class="center" style="margin-top:12px"><button class="btn" data-act="enroll" data-tid="${t.id}">+ تسجيل في دورة</button></div>`;
    } else if (tab === 'money') {
      body = `<div class="grid g3" style="margin-bottom:12px">
          ${stat('المطلوب', A.money(due), 'teal')}
          ${stat('المدفوع', A.money(paid), 'gold')}
          ${stat('المتبقي', A.money(due - paid), due - paid > 0 ? 'red' : '')}
        </div>
        <div class="card list">${pays.length ? pays.map(p => {
          const c = p.enrollment_id ? A.state.enrollments.find(e => e.id === p.enrollment_id) : null;
          const cn = c ? (A.courseById(c.course_id) || {}).name : '';
          return `<div class="item" style="cursor:default">
            <div class="avatar">💵</div>
            <div class="main"><div class="name">${A.money(p.amount)}</div>
              <div class="sub">${A.fmtDate(p.paid_on)}${cn ? ' · ' + esc(cn) : ''}${p.method ? ' · ' + esc(p.method) : ''}${p.note ? ' · ' + esc(p.note) : ''}</div></div>
            ${A.isAdmin() ? `<button class="btn sm ghost" data-act="del-payment" data-id="${p.id}">حذف</button>` : ''}
          </div>`;
        }).join('') : '<div class="empty">مفيش دفعات</div>'}</div>
        <div class="center" style="margin-top:12px"><button class="btn" data-act="add-payment" data-tid="${t.id}">+ تسجيل دفعة</button></div>`;
    } else {
      body = `<div class="card list">${certs.length ? certs.map(c => {
        const e = A.state.enrollments.find(x => x.id === c.enrollment_id);
        const cn = e ? (A.courseById(e.course_id) || {}).name : '';
        return `<div class="item" style="cursor:default">
          <div class="avatar gold">🎓</div>
          <div class="main"><div class="name">${esc(cn || 'شهادة')}</div>
            <div class="sub">${esc(c.serial)} · ${A.fmtDate(c.issued_on)}</div></div>
          <button class="btn sm soft" data-act="open-cert" data-id="${c.id}">عرض / طباعة</button>
        </div>`;
      }).join('') : '<div class="empty">مفيش شهادات</div>'}</div>
      <div class="sect"><h2>إصدار شهادة</h2><div class="line"></div></div>
      <div class="card pad">
        ${enrs.length ? enrs.map(e => {
          const c = A.courseById(e.course_id);
          return `<div class="row" style="margin-bottom:8px">
            <div class="main small">${esc(c ? c.name : '')}</div>
            <button class="btn sm" data-act="issue-cert" data-eid="${e.id}">إصدار شهادة</button>
          </div>`;
        }).join('') : '<div class="muted small">لازم تسجله في دورة الأول</div>'}
      </div>`;
    }

    const content = `
      <div class="row" style="margin-bottom:10px"><a class="small" href="#/trainees">‹ رجوع للمتدربين</a></div>
      <div class="card pad" style="margin-bottom:12px">
        <div class="row">
          <div class="avatar" style="width:52px;height:52px;font-size:20px">${esc((t.full_name || '?').trim().charAt(0))}</div>
          <div class="main"><div style="font-weight:800;font-size:18px">${esc(t.full_name)}</div>
            <div class="small muted">${t.code ? 'رقم ' + esc(t.code) + ' · ' : ''}${esc(t.governorate || '')}${t.phone ? ' · ' + esc(t.phone) : ''}</div></div>
        </div>
      </div>
      <div class="tabs">
        <button class="${tab === 'info' ? 'on' : ''}" data-act="tab" data-tab="info">البيانات</button>
        <button class="${tab === 'courses' ? 'on' : ''}" data-act="tab" data-tab="courses">الدورات (${enrs.length})</button>
        <button class="${tab === 'money' ? 'on' : ''}" data-act="tab" data-tab="money">المدفوعات (${pays.length})</button>
        <button class="${tab === 'certs' ? 'on' : ''}" data-act="tab" data-tab="certs">الشهادات (${certs.length})</button>
      </div>
      ${body}`;
    return shell('#/trainees', content, false);
  };

  /* ---------------- courses ---------------- */
  V.courses = function () {
    const list = A.state.courses.map(c => {
      const st = A.courseStats(c.id);
      return `<button class="item" data-act="open-course" data-id="${c.id}">
        <div class="avatar gold">📚</div>
        <div class="main"><div class="name">${esc(c.name)}</div>
          <div class="sub">${st.count} مسجل · ${A.money(c.fee || 0)} · ${c.total_sessions || 0} حصة</div></div>
        <span class="chip ${st.rest > 0 ? 'red' : ''}">${st.rest > 0 ? 'باقي ' + A.money(st.rest) : 'مسدد'}</span>
      </button>`;
    }).join('');
    const content = `
      <div class="row" style="margin:4px 2px 10px"><div class="small muted">${A.state.courses.length} دورة</div>
        <div class="sp"></div><button class="btn sm" data-act="new-course">+ دورة جديدة</button></div>
      <div class="card list">${list || '<div class="empty"><div class="big">📚</div>مفيش دورات — ابدأ بإضافة دورة</div>'}</div>`;
    return shell('#/courses', content, false);
  };

  V.course = function (m) {
    const c = A.courseById(m[1]);
    if (!c) return shell('#/courses', '<div class="empty">الدورة مش موجودة</div>', false);
    const enrs = A.state.enrollments.filter(e => e.course_id === c.id);
    const st = A.courseStats(c.id);
    const rows = enrs.map(e => {
      const t = A.traineeById(e.trainee_id);
      const p = A.paidForEnrollment(e.id);
      const rest = A.num(e.fee_due) - p;
      return `<tr>
        <td>${t ? `<a href="#/t/${t.id}">${esc(t.full_name)}</a>` : '—'}</td>
        <td>${t && t.phone ? esc(t.phone) : '—'}</td>
        <td>${A.fmtDate(e.enrolled_on)}</td>
        <td>${e.total_sessions || c.total_sessions || '—'}</td>
        <td>${A.money(e.fee_due)}</td>
        <td>${A.money(p)}</td>
        <td class="${rest > 0 ? '' : 'muted'}">${A.money(rest)}</td>
        <td class="nowrap">
          <button class="btn sm soft" data-act="att" data-eid="${e.id}" data-p="1">حضور</button>
          <button class="btn sm ghost" data-act="att" data-eid="${e.id}" data-p="0">غياب</button>
        </td></tr>`;
    }).join('') || '<tr><td colspan="8" class="muted center">مفيش مسجلين</td></tr>';

    const content = `
      <div class="row" style="margin-bottom:10px"><a class="small" href="#/courses">‹ رجوع للدورات</a></div>
      <div class="card pad">
        <div class="row"><div class="main"><div style="font-weight:800;font-size:18px">${esc(c.name)}</div>
          <div class="small muted">${esc(c.description || '')}</div></div>
          <button class="btn soft sm" data-act="edit-course" data-id="${c.id}">تعديل</button></div>
        <div class="grid g4" style="margin-top:12px">
          ${stat('مسجلين', st.count)}
          ${stat('المستحق', A.money(st.due), 'teal')}
          ${stat('المحصّل', A.money(st.paid), 'gold')}
          ${stat('المتبقي', A.money(st.rest), st.rest > 0 ? 'red' : '')}
        </div>
      </div>
      <div class="sect"><h2>المسجلين</h2><div class="line"></div>
        <button class="btn sm" data-act="enroll-course" data-cid="${c.id}">+ تسجيل متدرب</button></div>
      <div class="card pad scrollx">
        <table class="t"><thead><tr><th>الاسم</th><th>التليفون</th><th>التسجيل</th><th>الحصص</th><th>المطلوب</th><th>المدفوع</th><th>المتبقي</th><th>حضور</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>`;
    return shell('#/courses', content, false);
  };

  /* ---------------- payments ---------------- */
  V.payments = function () {
    const s = A.state;
    const list = s.payments.slice().sort((a, b) => (b.paid_on || '').localeCompare(a.paid_on || '')).slice(0, 200);
    const total = s.payments.reduce((x, p) => x + A.num(p.amount), 0);
    const month = new Date().toISOString().slice(0, 7);
    const monthTotal = s.payments.filter(p => (p.paid_on || '').slice(0, 7) === month).reduce((x, p) => x + A.num(p.amount), 0);
    const rows = list.map(p => {
      const t = A.traineeById(p.trainee_id);
      const e = p.enrollment_id ? s.enrollments.find(x => x.id === p.enrollment_id) : null;
      const cn = e ? (A.courseById(e.course_id) || {}).name : '';
      return `<div class="item" style="cursor:default">
        <div class="avatar">💵</div>
        <div class="main"><div class="name">${esc(t ? t.full_name : '—')} <span class="muted small">${A.money(p.amount)}</span></div>
          <div class="sub">${A.fmtDate(p.paid_on)}${cn ? ' · ' + esc(cn) : ''}${p.method ? ' · ' + esc(p.method) : ''}${p.note ? ' · ' + esc(p.note) : ''}</div></div>
      </div>`;
    }).join('');
    const content = `
      <div class="grid g2">
        ${stat('إجمالي المحصّل', A.money(total), 'gold')}
        ${stat('محصّل هذا الشهر', A.money(monthTotal), 'teal')}
      </div>
      <div class="sect"><h2>آخر الدفعات</h2><div class="line"></div></div>
      <div class="card list">${rows || '<div class="empty">مفيش دفعات</div>'}</div>
      <p class="tiny muted center" style="margin-top:12px">لتسجيل دفعة: افتح ملف المتدرب ← المدفوعات ← تسجيل دفعة.</p>`;
    return shell('#/payments', content, false);
  };

  /* ---------------- more ---------------- */
  V.more = function () {
    const s = A.state;
    const admin = A.isAdmin();
    const content = `
      <div class="card list">
        <a class="item" href="#/payments"><div class="avatar">💳</div><div class="main"><div class="name">المدفوعات</div><div class="sub">${s.payments.length} دفعة مسجلة</div></div><span class="muted">›</span></a>
        <a class="item" href="#/certs"><div class="avatar gold">🎓</div><div class="main"><div class="name">الشهادات</div><div class="sub">${s.certs.length} شهادة صادرة</div></div><span class="muted">›</span></a>
        ${admin ? `<a class="item" href="#/import"><div class="avatar">📥</div><div class="main"><div class="name">استيراد ملف إكسل</div><div class="sub">متدربين من دفتر أو شيت</div></div><span class="muted">›</span></a>` : ''}
        ${admin ? `<a class="item" href="#/staff"><div class="avatar">👤</div><div class="main"><div class="name">المستخدمون والصلاحيات</div><div class="sub">${s.admins.length} حساب · مدير / موظف</div></div><span class="muted">›</span></a>` : ''}
        ${admin ? `<a class="item" href="#/audit"><div class="avatar">🧾</div><div class="main"><div class="name">سجل التدقيق</div><div class="sub">كل دخول وكل تعديل</div></div><span class="muted">›</span></a>` : ''}
        ${admin ? `<a class="item" href="#/settings"><div class="avatar">⚙️</div><div class="main"><div class="name">إعدادات المركز والشهادة</div><div class="sub">اسم المركز، الجهة المُصدرة، التوقيع</div></div><span class="muted">›</span></a>` : ''}
        <a class="item" href="#/help"><div class="avatar">؟</div><div class="main"><div class="name">إزاي أستخدم التطبيق</div><div class="sub">خطوات مختصرة</div></div><span class="muted">›</span></a>
      </div>
      <div class="card pad" style="margin-top:12px">
        <div class="small muted">مسجل دخول بـ</div>
        <div style="font-weight:700">${esc((s.user && s.user.email) || '')}</div>
        <div class="tiny muted">${esc(A.roleLabel())}</div>
        <button class="btn ghost block" style="margin-top:12px" data-act="logout">خروج</button>
      </div>
      <p class="tiny muted center" style="margin-top:16px">البيانات محفوظة على سيرفر خاص — مفيش أي وصول عام.</p>`;
    return shell('#/more', content, false);
  };

  /* ---------------- certs list ---------------- */
  V.certs = function () {
    const rows = A.state.certs.slice().sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).map(c => {
      const e = A.state.enrollments.find(x => x.id === c.enrollment_id);
      const t = e ? A.traineeById(e.trainee_id) : null;
      const cn = e ? (A.courseById(e.course_id) || {}).name : '';
      return `<div class="item" style="cursor:default">
        <div class="avatar gold">🎓</div>
        <div class="main"><div class="name">${esc(t ? t.full_name : '—')}</div>
          <div class="sub">${esc(cn || '')} · ${esc(c.serial)} · ${A.fmtDate(c.issued_on)}</div></div>
        <button class="btn sm soft" data-act="open-cert" data-id="${c.id}">عرض</button>
      </div>`;
    }).join('');
    return shell('#/certs', `<div class="row" style="margin-bottom:10px"><a class="small" href="#/more">‹ رجوع</a></div>
      <div class="card list">${rows || '<div class="empty">مفيش شهادات صادرة</div>'}</div>`, false);
  };

  /* ---------------- settings ---------------- */
  V.settings = function () {
    const s = A.state.settings || {};
    const content = `
      <div class="row" style="margin-bottom:10px"><a class="small" href="#/more">‹ رجوع</a></div>
      <form id="setform" class="card pad">
        <div class="field"><label>اسم المركز</label><input name="center_name" value="${esc(s.center_name || '')}"></div>
        <div class="field"><label>الجهة المُصدرة للشهادة</label><input name="cert_issuer" value="${esc(s.cert_issuer || '')}">
          <div class="hint">ده السطر اللي بيطلع تحت العنوان في الشهادة.</div></div>
        <div class="field"><label>سطر الجامعة (اختياري)</label><input name="cert_university" value="${esc(s.cert_university || '')}">
          <div class="hint">سيبه فاضي لحد ما تتأكد من الاسم الرسمي. لو كتبته هيظهر زي ما هو تحت الجهة المُصدرة.</div></div>
        <div class="field"><label>اسم الموقّع</label><input name="cert_signer_name" value="${esc(s.cert_signer_name || '')}"></div>
        <div class="field"><label>صفة الموقّع</label><input name="cert_signer_title" value="${esc(s.cert_signer_title || '')}"></div>
        <button class="btn block" type="submit">حفظ الإعدادات</button>
      </form>
      <p class="tiny muted center" style="margin-top:12px">التعديل هنا بيأثر على الشهادات الجديدة فقط.</p>`;
    return shell('#/settings', content, false);
  };

  /* ---------------- help ---------------- */
  V.help = function () {
    const content = `
      <div class="row" style="margin-bottom:10px"><a class="small" href="#/more">‹ رجوع</a></div>
      <div class="card pad small">
        <h2 style="font-size:16px;margin-bottom:8px">أساسيات</h2>
        <p><b>متدرب جديد:</b> زرار ＋ في أي صفحة.</p>
        <p><b>تسجيل في دورة:</b> افتح ملف المتدرب ← الدورات ← تسجيل في دورة، وحدد المطلوب والحصص.</p>
        <p><b>الحضور:</b> من ملف المتدرب ← الدورات، أو من صفحة الدورة، اضغط «حضور» أو «غياب» بعد كل حصة.</p>
        <p><b>الدفعات:</b> ملف المتدرب ← المدفوعات ← تسجيل دفعة. المتبقي بيتحسب لوحده.</p>
        <p><b>الشهادة:</b> ملف المتدرب ← الشهادات ← إصدار شهادة، وبعدها «عرض / طباعة» ← من نافذة الطباعة اختار «حفظ كـ PDF».</p>
        <p><b>التثبيت على الموبايل:</b> من كروم: القائمة (⋮) ← «إضافة إلى الشاشة الرئيسية».</p>
        <p class="muted">أي بيانات غلط أو ناقصة: عدّلها من ملف المتدرب، والتغيير بيتحفظ على طول.</p>
      </div>`;
    return shell('#/help', content, false);
  };

  /* ---------------- certificate ---------------- */
  V.cert = function (m) {
    const c = A.state.certs.find(x => x.id === m[1]);
    if (!c) return '<div class="empty">الشهادة مش موجودة</div>';
    const sn = c.snapshot || {};
    const s = A.state.settings || {};
    const issuer = sn.issuer || s.cert_issuer || 'مركز الخدمة العامة بكلية التمريض';
    const univ = sn.university || s.cert_university || '';
    const center = sn.center || s.center_name || '';
    const signer = sn.signer || s.cert_signer_name || '';
    const signerTitle = sn.signer_title || s.cert_signer_title || '';
    const sessions = sn.sessions ? ` (${sn.sessions} حصة تدريبية)` : '';
    return `
    <div class="certwrap">
      <div class="certbar">
        <button class="btn" data-act="print">طباعة / حفظ PDF</button>
        <a class="btn ghost" href="#/more" data-act="back">رجوع</a>
      </div>
      <div class="cert">
        <div class="frame"></div>
        <div class="inner">
          <div class="logo">م</div>
          <div class="org">${esc(center)}</div>
          <div class="issuer">${esc(issuer)}</div>
          ${univ ? `<div class="univ">${esc(univ)}</div>` : ''}
          <h1>شهادة اجتياز دورة تدريبية</h1>
          <div class="rule"></div>
          <div class="lead">تشهد إدارة المركز بأن</div>
          <div class="name">${esc(sn.trainee_name || '')}</div>
          <div class="nameline"></div>
          <div class="body">
            قد أتمّ/أتمّت بنجاح دورة <span class="course">${esc(sn.course || '')}</span>${esc(sessions)}
            واجتاز/اجتازت الاختبار النهائي بنجاح.
          </div>
          <div class="meta">
            <div>تاريخ الإصدار: ${A.fmtDate(c.issued_on)}</div>
            <div>رقم الشهادة: ${esc(c.serial)}</div>
          </div>
          <div class="foot">
            <div class="serial">${esc(c.serial)}</div>
            <div class="sign">
              <div class="signline">${esc(signer || '&nbsp;')}</div>
              <div>${esc(signerTitle || '')}</div>
            </div>
          </div>
          <div class="sealmark"><span>مؤسسة<br>المجد</span></div>
        </div>
      </div>
    </div>`;
  };

  /* ---------------- afterRender wiring ---------------- */
  V.afterRender = function () {
    const qs = document.getElementById('quicksearch');
    if (qs) {
      qs.addEventListener('input', () => {
        const q = A.norm(qs.value);
        const box = document.getElementById('quickres');
        if (!q) { box.innerHTML = ''; return; }
        const res = A.state.trainees.filter(t =>
          A.norm([t.full_name, t.code, t.phone, t.address, t.governorate].join(' ')).indexOf(q) >= 0).slice(0, 6);
        box.innerHTML = res.length ? res.map(t => `
          <button class="item" style="padding:8px 0" data-act="open-trainee" data-id="${t.id}">
            <div class="avatar" style="width:34px;height:34px;font-size:14px">${esc((t.full_name || '?').charAt(0))}</div>
            <div class="main"><div class="name" style="font-size:14px">${esc(t.full_name)}</div>
              <div class="sub">${t.code ? '#' + esc(t.code) : ''} ${esc(t.phone || '')}</div></div>
          </button>`).join('') : '<div class="small muted">مفيش نتائج</div>';
      });
    }
    const ts = document.getElementById('tsearch');
    if (ts) {
      let timer;
      ts.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          A.state.q = ts.value;
          A.state.limit = 60;
          const pos = ts.selectionStart;
          A.render();
          const el = document.getElementById('tsearch');
          if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} }
        }, 220);
      });
    }
    const fg = document.getElementById('fgov');
    if (fg) fg.addEventListener('change', () => { A.state.filterGov = fg.value; A.state.limit = 60; A.render(); });
    const fc = document.getElementById('fcourse');
    if (fc) fc.addEventListener('change', () => { A.state.filterCourse = fc.value; A.state.limit = 60; A.render(); });

    const sf = document.getElementById('setform');
    if (sf) {
      sf.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(sf);
        const patch = {};
        ['center_name', 'cert_issuer', 'cert_university', 'cert_signer_name', 'cert_signer_title'].forEach(k => {
          patch[k] = (fd.get(k) || '').toString().trim();
        });
        try {
          await A.saveSettings(patch);
          A.toast('اتحفظت الإعدادات');
          A.render();
        } catch (e) { A.toast(e.message, true); }
      });
    }

    const rf = document.getElementById('recform');
    if (rf) {
      rf.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(rf);
        const errEl = document.getElementById('recerr');
        errEl.style.display = 'none';
        const p1 = (fd.get('p1') || '').toString(), p2 = (fd.get('p2') || '').toString();
        if (p1.length < 6) { errEl.textContent = 'كلمة السر لازم ٦ حروف أو أكتر'; errEl.style.display = 'block'; return; }
        if (p1 !== p2) { errEl.textContent = 'كلمتين السر مش زي بعض'; errEl.style.display = 'block'; return; }
        const btn = rf.querySelector('button');
        btn.disabled = true; btn.textContent = '...';
        try {
          await A.updatePassword(p1);
          A.toast('اتحفظت كلمة السر — أهلاً بيك');
          await A.loadAll().catch(() => {});
          A.go('#/'); A.render();
        } catch (e) {
          errEl.textContent = e.message; errEl.style.display = 'block';
        } finally { btn.disabled = false; btn.textContent = 'حفظ كلمة السر'; }
      });
    }

    const lf = document.getElementById('loginform');
    if (lf) {
      lf.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(lf);
        const errEl = document.getElementById('loginerr');
        errEl.style.display = 'none';
        const btn = lf.querySelector('button');
        btn.disabled = true; btn.textContent = '...';
        try {
          A.cleanUrl && A.cleanUrl();
          const who = A.resolveLogin((fd.get('user') || fd.get('email') || '').toString());
          if (!who) throw new Error('اسم المستخدم ده مش معروف. اكتب إيميلك الكامل، أو كلّم المدير.');
          await A.signIn(who, (fd.get('password') || '').toString());
          document.getElementById('root').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
          await A.loadAll();
          A.go('#/');
          A.render();
        } catch (e) {
          errEl.textContent = e.message;
          errEl.style.display = 'block';
        } finally {
          btn.disabled = false; btn.textContent = 'دخول';
        }
      });
    }
  };

  /* ---------------- actions (delegation) ---------------- */
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const S = A.state;

    if (act === 'dlg-close') { V.closeDlg(); return; }
    if (act === 'print') { window.print(); return; }
    if (act === 'logout') { await A.signOut(); return; }
    if (act === 'refresh') {
      try { await A.loadAll(); A.toast('اتحدثت البيانات'); A.render(); } catch (e) { A.toast(e.message, true); }
      return;
    }
    if (act === 'more') { S.limit = (S.limit || 60) + 100; A.render(); return; }
    if (act === 'clear-filters') { S.q = ''; S.filterGov = ''; S.filterCourse = ''; S.limit = 60; A.render(); return; }
    if (act === 'tab') { S.tab = el.dataset.tab; A.render(); return; }
    if (act === 'open-trainee') { S.tab = 'info'; A.go('#/t/' + el.dataset.id); return; }
    if (act === 'open-course') { A.go('#/c/' + el.dataset.id); return; }
    if (act === 'open-cert') { A.go('#/cert/' + el.dataset.id); return; }
    if (act === 'forgot') {
      ev.preventDefault();
      openDlg('استرجاع كلمة السر', `<p class="small">اكتب اسم المستخدم أو إيميلك، وهنبعتلك لينك تعيّن بيه كلمة سر جديدة.</p>
        <div class="field"><label>اسم المستخدم أو الإيميل</label><input name="user" type="text" required value="" dir="auto"></div>`, 'ابعت اللينك', async (fd) => {
        const who = A.resolveLogin((fd.get('user') || '').toString());
        if (!who) throw new Error('اسم المستخدم ده مش معروف. اكتب إيميلك الكامل.');
        await A.resetPassword(who);
        A.toast('لو الحساب مسجل، هيوصلك لينك على الإيميل');
      });
      return;
    }
    if (act === 'new-trainee') { traineeForm(null, el.dataset.cohort || null); return; }
    if (act === 'edit-trainee') { traineeForm(A.traineeById(el.dataset.id)); return; }
    if (act === 'del-trainee') {
      const t = A.traineeById(el.dataset.id);
      openDlg('حذف متدرب', `<p>متأكد إنك عايز تحذف <b>${esc(t.full_name)}</b>؟ ده هيمسح تسجيلاته ودفعاته كمان.</p>`,
        'احذف', async () => { await A.deleteTrainee(t.id); A.toast('اتحذف'); A.go('#/trainees'); }, { danger: true });
      return;
    }
    if (act === 'new-course') { courseForm(null); return; }
    if (act === 'edit-course') { courseForm(A.courseById(el.dataset.id)); return; }
    if (act === 'enroll' || act === 'enroll-course') { enrollForm(el.dataset.tid || null, el.dataset.cid || null); return; }
    if (act === 'add-payment') { paymentForm(el.dataset.tid, el.dataset.eid || null); return; }
    if (act === 'del-payment') {
      openDlg('حذف دفعة', '<p>متأكد إنك عايز تحذف الدفعة دي؟</p>', 'احذف',
        async () => { await A.deletePayment(el.dataset.id); A.toast('اتحذفت'); }, { danger: true });
      return;
    }
    if (act === 'att') {
      try {
        const n = await A.markAttendance(el.dataset.eid, el.dataset.p === '1');
        A.toast('اتسجلت الحصة رقم ' + n);
        A.render();
      } catch (e) { A.toast(e.message, true); }
      return;
    }
    if (act === 'issue-cert') {
      const eid = el.dataset.eid;
      openDlg('إصدار شهادة', '<p>هتتصدر شهادة برقم مسلسل وبيانات المتدرب والدورة زي ما هي دلوقتي.</p>', 'إصدار',
        async () => {
          const c = await A.issueCertificate(eid);
          A.toast('اتصدرت الشهادة ' + c.serial);
          A.go('#/cert/' + c.id);
        });
      return;
    }
  });

  /* ---------------- forms ---------------- */
  function traineeForm(t, cohortId) {
    const isEdit = !!t;
    openDlg(isEdit ? 'تعديل بيانات متدرب' : 'متدرب جديد', `
      <div class="field"><label>الاسم بالكامل *</label><input name="full_name" required value="${esc(t ? t.full_name : '')}"></div>
      <div class="grid g2">
        <div class="field"><label>رقم المتدرب</label><input name="code" value="${esc(t ? (t.code || '') : '')}"></div>
        <div class="field"><label>التليفون</label><input name="phone" inputmode="tel" value="${esc(t ? (t.phone || '') : '')}"></div>
      </div>
      <div class="grid g2">
        <div class="field"><label>الميلاد</label><input type="date" name="birth_date" value="${esc(t && t.birth_date ? t.birth_date : '')}"></div>
        <div class="field"><label>المؤهل</label><input name="qualification" value="${esc(t ? (t.qualification || '') : '')}"></div>
      </div>
      <div class="grid g2">
        <div class="field"><label>المحافظة</label><input name="governorate" value="${esc(t ? (t.governorate || '') : '')}"></div>
        <div class="field"><label>العنوان</label><input name="address" value="${esc(t ? (t.address || '') : '')}"></div>
      </div>
      <div class="field"><label>ملاحظات</label><textarea name="notes">${esc(t ? (t.notes || '') : '')}</textarea></div>
    `, isEdit ? 'حفظ' : 'إضافة', async (fd) => {
      const payload = {};
      ['full_name', 'code', 'phone', 'qualification', 'governorate', 'address', 'notes'].forEach(k => {
        const v = (fd.get(k) || '').toString().trim();
        payload[k] = v || null;
      });
      const bd = (fd.get('birth_date') || '').toString();
      payload.birth_date = bd || null;
      if (!isEdit && cohortId) payload.cohort_id = cohortId;
      if (!payload.full_name) throw new Error('الاسم مطلوب');
      const saved = await A.saveTrainee(payload, t ? t.id : null);
      A.toast(isEdit ? 'اتحفظت البيانات' : 'اتضاف المتدرب');
      if (!isEdit) A.go('#/t/' + saved.id);
    });
  }

  function courseForm(c) {
    const isEdit = !!c;
    openDlg(isEdit ? 'تعديل دورة' : 'دورة جديدة', `
      <div class="field"><label>اسم الدورة *</label><input name="name" required value="${esc(c ? c.name : '')}"></div>
      <div class="field"><label>وصف مختصر</label><input name="description" value="${esc(c ? (c.description || '') : '')}"></div>
      <div class="grid g2">
        <div class="field"><label>عدد الحصص</label><input type="number" name="total_sessions" min="0" value="${c ? (c.total_sessions || 0) : 0}"></div>
        <div class="field"><label>المبلغ (ج.م)</label><input type="number" name="fee" min="0" step="1" value="${c ? (c.fee || 0) : 0}"></div>
      </div>
      <div class="grid g2">
        <div class="field"><label>تبدأ</label><input type="date" name="start_date" value="${c && c.start_date ? c.start_date : ''}"></div>
        <div class="field"><label>تنتهي</label><input type="date" name="end_date" value="${c && c.end_date ? c.end_date : ''}"></div>
      </div>
    `, isEdit ? 'حفظ' : 'إضافة', async (fd) => {
      const payload = {
        name: (fd.get('name') || '').toString().trim(),
        description: (fd.get('description') || '').toString().trim() || null,
        total_sessions: Number(fd.get('total_sessions') || 0),
        fee: Number(fd.get('fee') || 0),
        start_date: (fd.get('start_date') || '').toString() || null,
        end_date: (fd.get('end_date') || '').toString() || null
      };
      if (!payload.name) throw new Error('اسم الدورة مطلوب');
      await A.saveCourse(payload, c ? c.id : null);
      A.toast(isEdit ? 'اتحفظت الدورة' : 'اتضافت الدورة');
    });
  }

  function enrollForm(tid, cid) {
    const S = A.state;
    if (!S.courses.length) { A.toast('ضيف دورة الأول', true); return; }
    const trainees = S.trainees.slice().sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '', 'ar'));
    openDlg('تسجيل في دورة', `
      ${tid ? '' : `<div class="field"><label>المتدرب</label>
        <select name="trainee_id" required>
          <option value="">— اختار —</option>
          ${trainees.map(t => `<option value="${t.id}">${esc(t.full_name)}${t.code ? ' (#' + esc(t.code) + ')' : ''}</option>`).join('')}
        </select></div>`}
      <div class="field"><label>الدورة</label>
        <select name="course_id" id="enrollcourse" required>
          ${S.courses.map(c => `<option value="${c.id}" ${cid === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select></div>
      <div class="grid g2">
        <div class="field"><label>تاريخ التسجيل</label><input type="date" name="enrolled_on" value="${A.today()}"></div>
        <div class="field"><label>عدد الحصص</label><input type="number" name="total_sessions" min="0" value=""></div>
      </div>
      <div class="field"><label>المطلوب (ج.م)</label><input type="number" name="fee_due" min="0" step="1" value="">
        <div class="hint">سيبه فاضي وهيتاخد مبلغ الدورة الافتراضي.</div></div>
    `, 'تسجيل', async (fd) => {
      const course = A.courseById((fd.get('course_id') || '').toString());
      const payload = {
        trainee_id: tid || (fd.get('trainee_id') || '').toString(),
        course_id: course.id,
        enrolled_on: (fd.get('enrolled_on') || A.today()).toString(),
        total_sessions: (fd.get('total_sessions') || '').toString() ? Number(fd.get('total_sessions')) : (course.total_sessions || 0),
        fee_due: (fd.get('fee_due') || '').toString() ? Number(fd.get('fee_due')) : (course.fee || 0)
      };
      if (!payload.trainee_id) throw new Error('اختار المتدرب');
      await A.enroll(payload);
      A.toast('اتسجل في الدورة');
    });
    const sel = document.getElementById('enrollcourse');
    if (sel) {
      const fill = () => {
        const c = A.courseById(sel.value);
        const form = document.getElementById('dlgform');
        if (!c || !form) return;
        form.querySelector('[name=fee_due]').placeholder = c.fee || 0;
        form.querySelector('[name=total_sessions]').placeholder = c.total_sessions || 0;
      };
      sel.addEventListener('change', fill);
      fill();
    }
  }

  function paymentForm(tid, eid) {
    const S = A.state;
    const enrs = A.enrollmentsOf(tid);
    openDlg('تسجيل دفعة', `
      <div class="field"><label>المبلغ (ج.م) *</label><input type="number" name="amount" min="0" step="1" required inputmode="numeric"></div>
      <div class="field"><label>التاريخ</label><input type="date" name="paid_on" value="${A.today()}"></div>
      <div class="field"><label>على دورة</label>
        <select name="enrollment_id">
          <option value="">بدون ربط بدورة</option>
          ${enrs.map(e => {
            const c = A.courseById(e.course_id);
            const rest = A.num(e.fee_due) - A.paidForEnrollment(e.id);
            return `<option value="${e.id}" ${eid === e.id ? 'selected' : ''}>${esc(c ? c.name : '')} — متبقي ${A.money(rest)}</option>`;
          }).join('')}
        </select></div>
      <div class="field"><label>طريقة الدفع</label>
        <select name="method"><option value="كاش">كاش</option><option value="فودافون كاش">فودافون كاش</option><option value="انستاباي">انستاباي</option><option value="تحويل بنكي">تحويل بنكي</option></select></div>
      <div class="field"><label>ملاحظة</label><input name="note"></div>
    `, 'تسجيل الدفعة', async (fd) => {
      const amount = Number(fd.get('amount') || 0);
      if (!amount || amount <= 0) throw new Error('اكتب مبلغ صحيح');
      await A.addPayment({
        trainee_id: tid,
        enrollment_id: (fd.get('enrollment_id') || '').toString() || null,
        amount,
        paid_on: (fd.get('paid_on') || A.today()).toString(),
        method: (fd.get('method') || '').toString() || null,
        note: (fd.get('note') || '').toString().trim() || null
      });
      A.toast('اتسجلت الدفعة');
    });
  }

  /* ---------------- routes ---------------- */
  A.route(/^#\/t\/(.+)$/, (m) => V.trainee(m));
  A.route(/^#\/c\/(.+)$/, (m) => V.course(m));
  A.route(/^#\/cert\/(.+)$/, (m) => V.cert(m));
  A.route(/^#\/trainees$/, () => V.trainees());
  A.route(/^#\/courses$/, () => V.courses());
  A.route(/^#\/payments$/, () => V.payments());
  A.route(/^#\/certs$/, () => V.certs());
  A.route(/^#\/settings$/, () => V.settings());
  A.route(/^#\/help$/, () => V.help());
  A.route(/^#\/more$/, () => V.more());
  A.route(/^#\/login$/, () => V.login());
})();
