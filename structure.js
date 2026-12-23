/* الهيكل: جامعة ← كلية/قسم ← دفعة ← متدربين */
(function () {
  'use strict';
  const V = window.Views, A = window.App;
  const esc = A.esc;

  const byId = (arr, id) => (arr || []).find(x => x.id === id) || null;
  const unis = () => A.state.universities || [];
  const facs = (uid) => (A.state.faculties || []).filter(f => f.university_id === uid);
  const cohs = (fid) => (A.state.cohorts || []).filter(c => c.faculty_id === fid);

  /* ---------- 1) شاشة الشعار ---------- */
  function money(n) { return Number(n || 0).toLocaleString('en-US'); }

  V.home = function () {
    const rows = (window.Mf && window.Mf.state && window.Mf.state.rows) || null;
    let body;
    if (!rows) {
      body = '<div class="dt-load">بيحمّل أرقام القاعدة…</div>';
    } else {
      const paid = rows.reduce((a, r) => a + Number(r.total_paid || 0), 0);
      const rest = rows.reduce((a, r) => a + Number(r.remaining_amount || 0), 0);
      const rev = rows.filter(r => r.needs_review).length;
      const certs = rows.reduce((a, r) => a + [1, 2, 3, 4].filter(i => r['cert_' + i + '_no']).length, 0);
      const flagged = rows.filter(r => r.needs_review).slice(0, 8);
      const late = rows.slice().sort((a, b) => Number(b.remaining_amount || 0) - Number(a.remaining_amount || 0)).slice(0, 8);
      const byBatch = {};
      rows.forEach(r => { const b = r.batch || 'غير محدد'; byBatch[b] = (byBatch[b] || 0) + 1; });
      const batches = Object.entries(byBatch).sort((a, b) => b[1] - a[1]).slice(0, 8);
      const row = (a, b, cls) => `<div class="bl-row"><span>${esc(a)}</span><b class="${cls || ''}">${esc(b)}</b></div>`;
      const empty = '<div class="bl-empty">مفيش بيانات</div>';
      body = `
        <div class="kpi">
          <div class="k"><span>إجمالي المتدربين</span><b>${money(rows.length)}</b></div>
          <div class="k gold"><span>محصّل</span><b>${money(paid)} ج.م</b></div>
          <div class="k red"><span>باقي</span><b>${money(rest)} ج.م</b></div>
          <div class="k teal"><span>شهادات</span><b>${money(certs)}</b></div>
          <div class="k red"><span>محتاج مراجعة</span><b>${money(rev)}</b></div>
        </div>
        <div class="pf-blocks home-blocks">
          <div class="blk"><div class="blk-h">محتاج مراجعة (${money(rev)})</div>
            ${flagged.length ? flagged.map(r => row((r.source_row ? '#' + r.source_row + ' ' : '') + (r.full_name || '—'), r.review_note || 'مراجعة')).join('') : empty}
            <div class="blk-f"><a href="#/m" data-act="go" data-href="#/m">افتح القايمة كلها ›</a></div></div>
          <div class="blk"><div class="blk-h">أعلى متأخرات</div>
            ${late.filter(r => Number(r.remaining_amount || 0) > 0).length ? late.filter(r => Number(r.remaining_amount || 0) > 0).map(r => row(r.full_name || '—', money(r.remaining_amount) + ' ج.م', 'red')).join('') : empty}</div>
          <div class="blk"><div class="blk-h">توزيع الدفعات</div>
            ${batches.length ? batches.map(([b, n]) => row(b, money(n))).join('') : empty}</div>
          <div class="blk"><div class="blk-h">اختصارات</div>
            <div class="blk-links">
              <a class="dt-btn lnk" data-act="go" data-href="#/m"><span class="ic">☰</span><span>كل المتدربين</span></a>
              <a class="dt-btn lnk" data-act="go" data-href="#/u"><span class="ic">🏛</span><span>الجامعات</span></a>
              <a class="dt-btn lnk" data-act="go" data-href="#/reports"><span class="ic">📊</span><span>التقارير</span></a>
              <a class="dt-btn lnk" data-act="go" data-href="#/import"><span class="ic">⤓</span><span>استيراد</span></a>
              <a class="dt-btn lnk" data-act="go" data-href="#/audit"><span class="ic">🕘</span><span>سجل الحركة</span></a>
              <a class="dt-btn lnk" data-act="go" data-href="#/settings"><span class="ic">⚙</span><span>الإعدادات</span></a>
            </div></div>
        </div>`;
    }
    if (window.Mf && window.Mf.shell) return window.Mf.shell('home', '<b>الرئيسية</b>', `<div class="pg-wrap">${body}</div>`, true);
    return V.shell('#/', body, false);
  };

  /* ---------- 2) الجامعات ---------- */
  V.universities = function () {
    const list = unis();
    const body = `<div class="rp">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
        <div><div style="font-size:16px;font-weight:800">الجامعات</div>
        <div class="sub" style="font-size:12px;color:#6b7a75">اختار الجامعة عشان تدخل على قاعدة بيانات متدربيها</div></div>
      </div>
      <div class="grid g2" style="gap:12px">
        ${list.map(u => {
          const isMen = u.slug === 'menoufia';
          const href = isMen ? '#/m' : '#/u/' + u.id;
          const logo = isMen ? 'img/logo-menoufia-256.png' : 'img/logo-tanta-256.png';
          return `<button class="uni-card" data-act="go" data-href="${href}">
            <img class="uni-logo" src="${logo}" alt="${esc(u.name)}">
            <div class="n">${esc(u.name)}</div>
            <div class="s">${isMen ? '٧٤٩٢ متدرب · جدول كامل وتقارير' : facs(u.id).length + ' كلية/قسم'}</div>
            <div class="go">دخول ›</div>
          </button>`;
        }).join('') || '<div class="empty">مفيش جامعات</div>'}
      </div>
      ${A.isAdmin() ? '<div style="margin-top:14px"><button class="dt-btn" data-act="go" data-href="#/structure">تعديل الهيكل</button></div>' : ''}
    </div>`;
    if (window.Mf && window.Mf.shell) return window.Mf.shell('uni', '<b>الجامعات</b>', body);
    return V.shell('#/', body, false);
  };

  /* ---------- 3) كلية أو متدربين ---------- */
  V.university = function (m) {
    const u = byId(unis(), m[1]);
    if (!u) return V.shell('#/', '<div class="empty">الجامعة مش موجودة</div>', false);
    if (u.slug === 'menoufia') { setTimeout(() => { location.hash = '#/m'; }, 0); return ''; }
    const fs = facs(u.id);
    if (!fs.length) {
      return scopeTrainees({ kind: 'university', id: u.id }, u.name, '#/u', 'مفيش كليات مسجلة — دي متدربين الجامعة');
    }
    return V.shell('#/', `
      <div class="pagehead">
        <button class="btn ghost sm" data-act="go" data-href="#/u">‹ الجامعات</button>
        <h2>${esc(u.name)}</h2>
      </div>
      <div class="card list">
        ${fs.map(f => {
          const n = cohs(f.id).length;
          return `<button class="item" data-act="go" data-href="#/f/${f.id}">
            <div class="avatar gold">🏛</div>
            <div class="main"><div class="name">${esc(f.name)}</div>
              <div class="sub">${esc(f.department || '')}${n ? ' · ' + n + ' دفعة' : ''}</div></div>
            <span class="muted">›</span>
          </button>`;
        }).join('')}
      </div>`, false);
  };

  /* ---------- 4) الكلية: دفعات أو متدربين ---------- */
  V.faculty = function (m) {
    const f = byId(A.state.faculties, m[1]);
    if (!f) return V.shell('#/', '<div class="empty">الكلية مش موجودة</div>', false);
    const u = byId(unis(), f.university_id);
    const cs = cohs(f.id);
    if (!cs.length) {
      return scopeTrainees({ kind: 'faculty', id: f.id }, f.name + (f.department ? ' — ' + f.department : ''),
        u ? '#/u/' + u.id : '#/', 'مفيش دفعات مسجلة — دي متدربين الكلية');
    }
    return V.shell('#/', `
      <div class="pagehead">
        <button class="btn ghost sm" data-act="go" data-href="#/u/${f.university_id}">‹ ${esc(u ? u.name : 'رجوع')}</button>
        <h2>${esc(f.name)}${f.department ? ' — ' + esc(f.department) : ''}</h2>
      </div>
      <div class="grid g2">
        ${cs.map(c => {
          const n = (A.state.trainees || []).filter(t => t.cohort_id === c.id).length;
          return `<button class="cohortbtn" data-act="go" data-href="#/coh/${c.id}">
            <div class="coh-name">${esc(c.name)}</div>
            <div class="coh-sub">${n} متدرب</div>
          </button>`;
        }).join('')}
      </div>`, false);
  };

  /* ---------- 5) متدربين الدفعة ---------- */
  V.cohort = function (m) {
    const c = byId(A.state.cohorts, m[1]);
    if (!c) return V.shell('#/', '<div class="empty">الدفعة مش موجودة</div>', false);
    const f = byId(A.state.faculties, c.faculty_id);
    return scopeTrainees({ kind: 'cohort', id: c.id }, (f ? f.name + ' — ' : '') + c.name,
      f ? '#/f/' + f.id : '#/', null, c);
  };

  /* ---------- قائمة متدربين بنطاق ---------- */
  function scopeTrainees(scope, title, back, note, cohort) {
    const s = A.state;
    const q = A.norm(s.q || '');
    const all = (s.trainees || []).filter(t => {
      if (scope.kind === 'cohort') return t.cohort_id === scope.id;
      if (scope.kind === 'faculty') {
        const ids = cohs(scope.id).map(c => c.id);
        return ids.includes(t.cohort_id);
      }
      if (scope.kind === 'university') {
        const fids = facs(scope.id).map(f => f.id);
        const cids = (s.cohorts || []).filter(c => fids.includes(c.faculty_id)).map(c => c.id);
        return cids.includes(t.cohort_id);
      }
      return true;
    });
    const list = all.filter(t => !q || A.norm([t.full_name, t.code, t.phone, t.address, t.governorate].join(' ')).indexOf(q) >= 0);
    const shown = list.slice(0, 100);

    return V.shell('#/', `
      <div class="pagehead">
        <button class="btn ghost sm" data-act="go" data-href="${back}">‹ رجوع</button>
        <h2>${esc(title)}</h2>
      </div>
      ${note ? `<div class="card pad small muted" style="margin-bottom:10px">${esc(note)}</div>` : ''}
      <div class="search"><span class="ic">🔎</span>
        <input type="search" id="ssearch" value="${esc(s.q || '')}" placeholder="ابحث في الدفعة…" autocomplete="off"></div>
      <div class="row" style="margin:10px 2px">
        <div class="small muted">${list.length} متدرب</div>
        <div class="sp"></div>
        <button class="btn sm" data-act="new-trainee" data-cohort="${cohort ? cohort.id : ''}">+ متدرب</button>
      </div>
      <div class="card list">
        ${shown.map(t => `
          <button class="item" data-act="open-trainee" data-id="${t.id}">
            <div class="avatar">${esc((t.full_name || '?').charAt(0))}</div>
            <div class="main"><div class="name">${esc(t.full_name)}</div>
              <div class="sub">${t.code ? '#' + esc(t.code) + ' · ' : ''}${esc(t.phone || t.address || '')}</div></div>
          </button>`).join('') || '<div class="empty"><div class="big">👥</div>مفيش متدربين في الدفعة دي</div>'}
      </div>
      ${list.length > shown.length ? `<div class="center small muted" style="margin-top:8px">معروض أول ${shown.length} من ${list.length}</div>` : ''}
    `, false);
  }

  /* ---------- إدارة الهيكل ---------- */
  V.structure = function () {
    if (!A.isAdmin()) return V.shell('#/', '<div class="empty">للمدير بس</div>', false);
    const s = A.state;
    const body = unis().map(u => `
      <div class="card pad" style="margin-bottom:10px">
        <div class="row"><b>${esc(u.name)}</b><div class="sp"></div>
          <button class="btn sm soft" data-act="new-faculty" data-uid="${u.id}">+ كلية</button></div>
        ${facs(u.id).map(f => `
          <div class="structrow">
            <div><b>${esc(f.name)}</b>${f.department ? ' — ' + esc(f.department) : ''}</div>
            <div class="row">
              <button class="btn sm ghost" data-act="new-cohort" data-fid="${f.id}">+ دفعة</button>
              <button class="btn sm ghost" data-act="del-faculty" data-id="${f.id}">حذف</button>
            </div>
          </div>
          ${cohs(f.id).map(c => `<div class="structrow sub">
              <div>${esc(c.name)}</div>
              <button class="btn sm ghost" data-act="del-cohort" data-id="${c.id}">حذف</button>
            </div>`).join('')}
        `).join('') || '<div class="small muted">مفيش كليات</div>'}
      </div>`).join('');
    return V.shell('#/', `
      <div class="pagehead">
        <button class="btn ghost sm" data-act="go" data-href="#/u">‹ رجوع</button>
        <h2>تعديل الهيكل</h2>
      </div>
      <div class="card pad small" style="margin-bottom:12px">أي إضافة أو تعديل هنا بيظهر في الشاشات على طول، من غير إعادة بناء التطبيق.</div>
      ${body}
      <button class="btn block" data-act="new-university">+ جامعة</button>`, false);
  };

  /* ---------- تحميل الجداول الجديدة ---------- */
  const origLoad = A.loadAll;
  A.loadAll = async function () {
    await origLoad.apply(A, arguments);
    try {
      const [u, f, c] = await Promise.all([
        A.sb.from('tr_universities').select('*').order('sort'),
        A.sb.from('tr_faculties').select('*').order('sort'),
        A.sb.from('tr_cohorts').select('*').order('sort')
      ]);
      A.state.universities = u.data || [];
      A.state.faculties = f.data || [];
      A.state.cohorts = c.data || [];
    } catch (e) {
      A.state.universities = A.state.universities || [];
      A.state.faculties = A.state.faculties || [];
      A.state.cohorts = A.state.cohorts || [];
    }
  };

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;

    if (act === 'go') { A.go(el.dataset.href); return; }

    if (act === 'new-university') {
      V.openDlg('جامعة جديدة', '<div class="field"><label>الاسم</label><input name="name" required></div>', 'إضافة', async (fd) => {
        const name = (fd.get('name') || '').toString().trim();
        if (!name) throw new Error('الاسم مطلوب');
        await A.sb.from('tr_universities').insert({ name, slug: 'u' + Date.now(), sort: (A.state.universities || []).length + 1 });
        await A.loadAll(); A.toast('اتضافت');
      });
      return;
    }
    if (act === 'new-faculty') {
      V.openDlg('كلية / قسم جديد', `
        <div class="field"><label>الكلية</label><input name="name" required placeholder="كلية التربية النوعية"></div>
        <div class="field"><label>القسم (اختياري)</label><input name="department" placeholder="قسم حاسب آلي"></div>`, 'إضافة', async (fd) => {
        const name = (fd.get('name') || '').toString().trim();
        if (!name) throw new Error('الاسم مطلوب');
        await A.sb.from('tr_faculties').insert({
          university_id: el.dataset.uid, name,
          department: (fd.get('department') || '').toString().trim() || null,
          sort: 99
        });
        await A.loadAll(); A.toast('اتضافت');
      });
      return;
    }
    if (act === 'new-cohort') {
      V.openDlg('دفعة جديدة', `
        <div class="field"><label>اسم الدفعة</label><input name="name" required placeholder="٢٠١٣-٢٠١٥"></div>`, 'إضافة', async (fd) => {
        const name = (fd.get('name') || '').toString().trim();
        if (!name) throw new Error('الاسم مطلوب');
        await A.sb.from('tr_cohorts').insert({ faculty_id: el.dataset.fid, name, sort: 99 });
        await A.loadAll(); A.toast('اتضافت');
      });
      return;
    }
    if (act === 'del-faculty' || act === 'del-cohort') {
      const tbl = act === 'del-faculty' ? 'tr_faculties' : 'tr_cohorts';
      const key = act === 'del-faculty' ? 'id' : 'id';
      V.openDlg('حذف', '<p>متأكد؟ الحذف بيأثر على اللي تحته.</p>', 'احذف', async () => {
        await A.sb.from(tbl).delete().eq(key, el.dataset.id);
        await A.loadAll(); A.toast('اتحذف');
      }, { danger: true });
      return;
    }
  });

  /* ---------- البحث داخل شاشة الدفعة ---------- */
  const prevAfter = V.afterRender;
  V.afterRender = function (m) {
    if (prevAfter) prevAfter(m);
    const inp = document.getElementById('ssearch');
    if (inp) {
      let t;
      inp.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => {
          A.state.q = inp.value;
          const pos = inp.selectionStart;
          A.render();
          const e2 = document.getElementById('ssearch');
          if (e2) { e2.focus(); try { e2.setSelectionRange(pos, pos); } catch (e) {} }
        }, 220);
      });
    }
  };

  A.route(/^#\/$/, () => V.home());
  A.route(/^#\/u$/, () => V.universities());
  A.route(/^#\/u\/(.+)$/, (m) => V.university(m));
  A.route(/^#\/f\/(.+)$/, (m) => V.faculty(m));
  A.route(/^#\/coh\/(.+)$/, (m) => V.cohort(m));
  A.route(/^#\/structure$/, () => V.structure());
})();
