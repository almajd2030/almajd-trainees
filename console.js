/* ================= كونسول إدارة بيانات المتدربين — مؤسسة المجد ================= */
(function () {
  'use strict';
  const V = window.Views, A = window.App, esc = A.esc;
  const MF = window.Mf = {};
  const ROW_H = 34;

  const COURSE_NAMES = ['الإسعافات الأولية', 'مكافحة العدوى', 'الأمومة', 'دورة رابعة'];

  /* ---------------- الأعمدة ---------------- */
  const COLS = [
    { k: 'chk', t: '', w: '34px', cls: 'chk', stick: 0 },
    { k: 'source_row', t: '#', w: '44px', cls: 'idx', sort: 1, type: 'num', stick: 34 },
    { k: 'full_name', t: 'الاسم', w: 'minmax(215px,1.2fr)', cls: 'name', sort: 1, filter: 'text', stick: 86 },
    { k: 'stt', t: 'الحالة', w: '46px', cls: 'stt', sort: 1 },
    { k: 'batch', t: 'الدفعة', w: '78px', sort: 1, filter: 'select' },
    { k: 'governorate_clean', t: 'المحافظة', w: '86px', sort: 1, filter: 'select' },
    { k: 'city', t: 'المركز', w: '92px', sort: 1, filter: 'text' },
    { k: 'phone', t: 'المحمول', w: '102px', sort: 1, filter: 'text', ltr: 1 },
    { k: 'qualification', t: 'المؤهل', w: '84px', sort: 1, filter: 'select' },
    { k: 'total_paid', t: 'المدفوع', w: '82px', sort: 1, type: 'num', cls: 'money' },
    { k: 'remaining_amount', t: 'الباقي', w: '76px', sort: 1, type: 'num', cls: 'money' },
    { k: 'certs', t: 'الشهادات', w: '62px', sort: 1, type: 'num' }
  ];
  const GRID = COLS.map(c => c.w).join(' ');

  MF.state = {
    rows: null, view: [], loading: false, prog: 0, err: null,
    q: '', f: {}, review: false, sort: { k: 'source_row', dir: 1 },
    sel: new Set(), start: -1, end: -1, loadedAt: null
  };

  const LIST_COLS = 'id,source_row,full_name,batch,governorate_clean,city,phone,national_id,qualification,total_paid,remaining_amount,cert_1_no,cert_2_no,cert_3_no,cert_4_no,needs_review,review_note';

  const num = A.num;
  const fmt = n => Number(n || 0).toLocaleString('en-US');

  function prep(r) {
    const paid = num(r.total_paid), rest = num(r.remaining_amount);
    let certs = 0;
    for (let i = 1; i <= 4; i++) if (r['cert_' + i + '_no']) certs++;
    r._paid = paid; r._rest = rest; r._certs = certs;
    r._name = A.norm(r.full_name || '');
    r._city = A.norm((r.city || '') + ' ' + (r.village || ''));
    r._nid = String(r.national_id || '');
    r._status = rest > 0 ? { t: 'باقي', c: 'warn', rank: 2 }
      : (paid > 0 ? { t: 'مسدد', c: 'ok', rank: 1 } : { t: 'مفيش بيانات دفع', c: 'mute', rank: 0 });
    return r;
  }

  /* ---------------- تحميل كل السجلات ---------------- */
  MF.load = function () {
    const st = MF.state;
    if (st.rows) return Promise.resolve(st.rows);
    if (MF._p) return MF._p;
    st.loading = true;
    MF._p = (async () => {
      const sb = A.sb;
      const c = await sb.from('tr_trainees').select('id', { count: 'exact', head: true });
      const total = c.count || 0;
      const PAGE = 1000, pages = Math.max(1, Math.ceil(total / PAGE));
      const out = new Array(total);
      let done = 0;
      const BATCH = 4;
      for (let b = 0; b < pages; b += BATCH) {
        const reqs = [];
        for (let i = b; i < Math.min(b + BATCH, pages); i++) {
          reqs.push(sb.from('tr_trainees').select(LIST_COLS)
            .order('source_row', { ascending: true })
            .range(i * PAGE, i * PAGE + PAGE - 1));
        }
        const res = await Promise.all(reqs);
        res.forEach((r, j) => {
          if (r.error) throw new Error(r.error.message);
          const i = b + j;
          (r.data || []).forEach((row, k) => { out[i * PAGE + k] = row; });
          done += (r.data || []).length;
        });
        st.prog = total ? Math.min(99, Math.round(done / total * 100)) : 50;
        MF.paintProgress();
      }
      st.rows = out.filter(Boolean).map(prep);
      st.prog = 100; st.loading = false; st.loadedAt = new Date();
      return st.rows;
    })();
    MF._p.catch(e => { st.err = e.message; st.loading = false; });
    return MF._p;
  };

  MF.paintProgress = function () {
    const bar = document.getElementById('dtprog');
    const txt = document.getElementById('dtloadtxt');
    if (bar) bar.style.width = MF.state.prog + '%';
    if (txt) txt.textContent = 'بيحمّل السجلات… ' + MF.state.prog + '%';
  };

  /* ---------------- الفلترة والترتيب ---------------- */
  MF.apply = function () {
    const st = MF.state, f = st.f || {}, q = A.norm(st.q || '');
    const rows = st.rows || [];
    const view = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (f.batch && (r.batch || '') !== f.batch) continue;
      if (f.governorate_clean && (r.governorate_clean || '') !== f.governorate_clean) continue;
      if (f.qualification && (r.qualification || '') !== f.qualification) continue;
      if (f.status && r._status.t !== f.status) continue;
      if (f.full_name && r._name.indexOf(A.norm(f.full_name)) < 0) continue;
      if (f.city && r._city.indexOf(A.norm(f.city)) < 0) continue;
      if (f.phone && String(r.phone || '').indexOf(String(f.phone).trim()) < 0) continue;
      if (st.review && !r.needs_review) continue;
      if (q) {
        const hit = r._name.indexOf(q) >= 0 || String(r.phone || '').indexOf(q) >= 0 ||
          r._nid.indexOf(q) >= 0 || r._city.indexOf(q) >= 0 || String(r.source_row) === q;
        if (!hit) continue;
      }
      view.push(i);
    }
    const k = st.sort.k, dir = st.sort.dir;
    if (k === 'stt') { view.sort((ia, ib) => dir * ((rows[ia]._status.rank || 0) - (rows[ib]._status.rank || 0))); }
    else if (k && k !== 'chk') {
      view.sort((ia, ib) => {
        const a = rows[ia], b = rows[ib];
        let va, vb;
        if (k === 'certs') { va = a._certs; vb = b._certs; }
        else if (k === 'status') { va = a._status.rank; vb = b._status.rank; }
        else if (k === 'full_name') { va = a._name; vb = b._name; }
        else if (k === 'total_paid') { va = a._paid; vb = b._paid; }
        else if (k === 'remaining_amount') { va = a._rest; vb = b._rest; }
        else if (k === 'source_row') { va = num(a.source_row); vb = num(b.source_row); }
        else { va = String(a[k] == null ? '' : a[k]); vb = String(b[k] == null ? '' : b[k]); }
        if (va < vb) return -1 * dir;
        if (va > vb) return 1 * dir;
        return 0;
      });
    }
    st.view = view;
    st.start = -1; st.end = -1;
  };

  /* ---------------- رسم الجدول ---------------- */
  function stickStyle(c) { return c.stick != null ? ` style="right:${c.stick}px"` : ''; }

  function headHtml() {
    const st = MF.state;
    return `<div class="dt-head dt-grid">${COLS.map(c => {
      if (c.k === 'chk') return `<div class="c chk c-chk"${stickStyle(c)}><input type="checkbox" id="dtselall" title="تحديد الكل"></div>`;
      const on = st.sort.k === c.k;
      const ar = on ? (st.sort.dir > 0 ? '▲' : '▼') : '';
      return `<div class="c c-${c.k} ${c.cls || ''}${c.sort ? ' sortable' : ''}${c.stick != null ? ' stick' : ''}"${stickStyle(c)} data-act="cs-sort" data-k="${c.k}">${esc(c.t)}${ar ? `<span class="ar">${ar}</span>` : ''}</div>`;
    }).join('')}</div>`;
  }

  function filterHtml() {
    const st = MF.state;
    return `<div class="dt-filters dt-grid">${COLS.map(c => {
      if (c.k === 'chk') return `<div class="c chk c-chk"${stickStyle(c)}></div>`;
      let inner = '';
      if (c.filter === 'text') {
        inner = `<input data-f="${c.k}" placeholder="فلتر" value="${esc((st.f || {})[c.k] || '')}">`;
      } else if (c.filter === 'select') {
        const opts = MF.distinct(c.k) || [];
        inner = `<select data-f="${c.k}"><option value="">الكل</option>${opts.map(o => `<option value="${esc(o)}"${(st.f || {})[c.k] === o ? ' selected' : ''}>${esc(o || '—')}</option>`).join('')}</select>`;
      }
      return `<div class="c c-${c.k}${c.stick != null ? ' stick' : ''}"${stickStyle(c)}>${inner}</div>`;
    }).join('')}</div>`;
  }

  MF.distinct = function (k) {
    if (!MF._dist) MF._dist = {};
    if (MF._dist[k]) return MF._dist[k];
    const set = new Set();
    (MF.state.rows || []).forEach(r => { const v = r[k]; if (v) set.add(v); });
    const arr = Array.from(set).sort((a, b) => String(a).localeCompare(String(b), 'ar'));
    MF._dist[k] = arr;
    return arr;
  };

  function rowHtml(r, i) {
    const st = r._status;
    return `<div class="dt-row${i % 2 ? ' alt' : ''}${MF.state.sel.has(r.id) ? ' sel' : ''}" data-id="${r.id}">
      <div class="c chk c-chk" style="right:0"><input type="checkbox" data-act="cs-sel" data-id="${r.id}"${MF.state.sel.has(r.id) ? ' checked' : ''}></div>
      <div class="c idx c-source_row" style="right:34px">${r.source_row == null ? '' : r.source_row}</div>
      <div class="c name stick c-full_name" style="right:86px" title="${esc(r.full_name || '')}"><span class="nm">${esc(r.full_name || '—')}</span></div>
      <div class="c stt c-stt">${r.needs_review ? `<span class="dt-st rev" title="${esc(r.review_note || 'محتاج مراجعة')}">مراجعة</span>` : `<span class="dt-st ${st.c}" title="${esc(st.t)}">${esc(st.t === 'مفيش بيانات دفع' ? 'مفيش دفع' : st.t)}</span>`}</div>
      <div class="c c-batch">${esc(r.batch || '—')}</div>
      <div class="c c-governorate_clean">${esc(r.governorate_clean || '—')}</div>
      <div class="c c-city">${esc(r.city || '—')}</div>
      <div class="c c-phone"><span class="ph">${esc(r.phone || '—')}</span></div>
      <div class="c c-qualification">${esc(r.qualification || '—')}</div>
      <div class="c money c-total_paid">${r._paid ? fmt(r._paid) : '<span class="zero">0</span>'}</div>
      <div class="c money c-remaining_amount${r._rest > 0 ? ' rest' : ' zero'}">${r._rest > 0 ? fmt(r._rest) : '0'}</div>
      <div class="c c-certs"><span class="dt-cert"><b>${r._certs}</b><i>/4</i></span></div>
    </div>`;
  }

  MF.renderWindow = function (force) {
    const st = MF.state;
    const sc = document.getElementById('dtscroll');
    const body = document.getElementById('dtbody');
    if (!sc || !body) return;
    const view = st.view || [];
    body.style.height = (view.length * ROW_H) + 'px';
    const top = sc.scrollTop;
    const vh = sc.clientHeight || 600;
    const start = Math.max(0, Math.floor(top / ROW_H) - 6);
    const end = Math.min(view.length, Math.ceil((top + vh) / ROW_H) + 6);
    if (!force && start === st.start && end === st.end) return;
    st.start = start; st.end = end;
    const rows = st.rows;
    let html = '';
    for (let i = start; i < end; i++) html += rowHtml(rows[view[i]], i);
    let win = document.getElementById('dtwin');
    if (!win) {
      win = document.createElement('div');
      win.className = 'dt-win'; win.id = 'dtwin';
      body.appendChild(win);
    }
    win.style.transform = 'translateY(' + (start * ROW_H) + 'px)';
    win.innerHTML = html || '';
  };

  MF.paint = function () {
    const st = MF.state;
    if (st.err) {
      const b = document.getElementById('dtbody');
      if (b) b.innerHTML = `<div class="dt-empty">حصل خطأ في تحميل البيانات: ${esc(st.err)}</div>`;
      return;
    }
    MF.apply();
    const meta = document.getElementById('dtmeta');
    if (meta) meta.textContent = fmt(st.rows.length) + ' متدرب · آخر تحميل ' +
      (st.loadedAt ? st.loadedAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—');
    const rowsAll = st.rows || [];
    const kT = document.getElementById('kpiTotal'), kP = document.getElementById('kpiPaid'),
      kR = document.getElementById('kpiRest'), kC = document.getElementById('kpiCerts');
    if (kT && rowsAll.length) {
      let paid = 0, rest = 0, certs = 0;
      for (let i = 0; i < rowsAll.length; i++) { paid += rowsAll[i]._paid || 0; rest += rowsAll[i]._rest || 0; certs += rowsAll[i]._certs || 0; }
      kT.textContent = fmt(rowsAll.length);
      kP.textContent = fmt(paid) + ' ج.م';
      kR.textContent = fmt(rest) + ' ج.م';
      kC.textContent = fmt(certs);
    }
    const ss = document.getElementById('dtstatus');
    if (ss) ss.value = (st.f && st.f.status) || '';
    const cnt = document.getElementById('dtcount');
    if (cnt) cnt.innerHTML = 'عرض <b>' + fmt(st.view.length) + '</b> من ' + fmt(st.rows.length);
    const rv = document.getElementById('dtrevn');
    if (rv) rv.textContent = fmt((st.rows || []).filter(r => r.needs_review).length);
    const rbtn = document.getElementById('dtreview');
    if (rbtn) rbtn.classList.toggle('on', !!st.review);
    const foot = document.getElementById('dtfoot');
    if (foot) foot.innerHTML = 'عرض <b>' + fmt(st.view.length) + '</b> من <b>' + fmt(rowsAll.length) + '</b>' +
      (st.sel.size ? ' · محدد: <b>' + fmt(st.sel.size) + '</b>' : '') +
      ' · اضغط على أي صف تفتح ملف المتدرب';
    const btn = document.getElementById('dtexpsel');
    if (btn) { btn.disabled = !st.sel.size; }
    MF.renderWindow(true);
  };

  MF.mount = function () {
    const st = MF.state;
    if (st.rows) { MF.paint(); return; }
    if (st.err) { MF.paint(); return; }
    const sc = document.getElementById('dtscroll');
    if (sc && !sc._wired) {
      sc._wired = true;
      sc.addEventListener('scroll', () => MF.renderWindow(false), { passive: true });
    }
    MF.load().then(() => {
      if (!document.getElementById('dtscroll')) return;
      const head = document.querySelector('.dt-filters');
      if (head) head.outerHTML = filterHtml();
      const b = document.getElementById('dtbody');
      if (b) b.innerHTML = '';
      MF.paint();
    }).catch(e => { A.toast(e.message, true); MF.paint(); });
  };

  /* ---------------- الإطار ---------------- */
  /* أيقونات خط واحدة */
  const sv = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICO = {
    uni: sv('<path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6"/>'),
    list: sv('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    rep: sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    imp: sv('<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/>'),
    set: sv('<circle cx="12" cy="12" r="3"/><path d="M4 12H2M22 12h-2M12 4V2M12 22v-2M6 6L4.5 4.5M19.5 19.5L18 18M18 6l1.5-1.5M4.5 19.5L6 18"/>'),
    audit: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
    search: sv('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    bell: sv('<path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>'),
    refresh: sv('<path d="M21 12a9 9 0 1 1-3-6.7M21 3v6h-6"/>'),
    menu: sv('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    filter: sv('<path d="M3 5h18l-7 8v6l-4-2v-4z"/>')
  };

  function shell(active, crumb, body, noSearch) {
    const email = (A.state.user && A.state.user.email) || '';
    const role = (A.roleShort && A.roleShort()) || '';
    const groups = [
      ['المركز', [['#/', 'home', ICO.list, 'الرئيسية'], ['#/u', 'uni', ICO.uni, 'الجامعات'], ['#/m', 'list', ICO.list, 'كل المتدربين']]],
      ['التحليلات', [['#/reports', 'rep', ICO.rep, 'التقارير']]],
      ['البيانات', [['#/import', 'imp', ICO.imp, 'استيراد'], ['#/audit', 'audit', ICO.audit, 'سجل الحركة']]],
      ['النظام', [['#/settings', 'set', ICO.set, 'الإعدادات']]]
    ];
    const nav = groups.map(([g, items]) =>
      `<div class="grp">${g}</div>` + items.map(([h, k, ic, t]) =>
        `<a href="${h}" class="${active === k ? 'on' : ''}"><span class="ic">${ic}</span><span class="lb">${t}</span></a>`).join('')).join('');
    return `<div class="cs">
      <aside class="cs-side" id="csside">
        <div class="cs-brand"><img src="icons/seal-120.png" alt=""><div class="bt"><div class="t">المجد للتدريب</div><div class="s">قاعدة بيانات المتدربين</div></div></div>
        <nav class="cs-nav">${nav}</nav>
        <div class="foot">مؤسسة المجد للتدريب وتنمية المهارات</div>
      </aside>
      <div class="cs-main">
        <div class="cs-top">
          <button class="cs-iconbtn only-mob" data-act="cs-menu" title="القائمة">${ICO.menu}</button>
          <div class="cs-crumb">${crumb}</div>
          <div class="sp"></div>
          ${noSearch ? '' : `<div class="cs-search"><input id="csq" placeholder="بحث سريع…" autocomplete="off"><span class="ic">${ICO.search}</span></div>`}
          <button class="cs-iconbtn cs-bell" data-act="cs-bell" title="إشعارات">${ICO.bell}</button>
          <div class="cs-user"><span class="av">${esc(role.charAt(0) || 'م')}</span><span class="nm">${esc(email)}</span></div>
          <button class="cs-iconbtn" data-act="cs-refresh" title="تحديث">${ICO.refresh}</button>
        </div>
        ${body}
      </div>
    </div>`;
  }


  MF.shell = shell;


  /* ---------------- صورة المتدرب ---------------- */
  MF.photoUrl = async function (t) {
    if (!t || !t.photo_path) return null;
    MF._ph = MF._ph || {};
    if (MF._ph[t.photo_path]) return MF._ph[t.photo_path];
    const r = await A.sb.storage.from('tr-photos').createSignedUrl(t.photo_path, 3600);
    if (r.error) return null;
    MF._ph[t.photo_path] = r.data.signedUrl;
    return r.data.signedUrl;
  };

  MF.paintPhoto = async function () {
    const img = document.getElementById('pfavimg');
    if (!img) return;
    const t = (A.state.byId || {})[location.hash.split('/').pop()];
    const url = await MF.photoUrl(t);
    if (url && document.getElementById('pfavimg')) document.getElementById('pfavimg').src = url;
  };

  MF.uploadPhoto = async function (t, file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) throw new Error('الملف لازم يكون صورة');
    if (file.size > 5 * 1024 * 1024) throw new Error('الصورة أكبر من ٥ ميجا');
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = t.id + '/' + Date.now() + '.' + ext;
    A.toast('بنرفع الصورة…');
    const up = await A.sb.storage.from('tr-photos').upload(path, file, { upsert: true, contentType: file.type });
    if (up.error) throw new Error(up.error.message);
    const old = t.photo_path;
    const u = await A.sb.from('tr_trainees').update({ photo_path: path }).eq('id', t.id);
    if (u.error) throw new Error(u.error.message);
    t.photo_path = path;
    if (old) { try { await A.sb.storage.from('tr-photos').remove([old]); } catch (e) {} }
    MF._ph = {};
    A.toast('اتحفظت صورة المتدرب');
    A.render();
  };

  /* ---------------- شاشة الجدول ---------------- */
  V.mfList = function () {
    const st = MF.state;
    return shell('list',
      '<a href="#/">الرئيسية</a> / <b>كل المتدربين</b>',
      `<div class="dt-page">
        <div class="pg-head">
          <h1>كل المتدربين <span class="sub" id="dtmeta">${st.rows ? fmt(st.rows.length) + ' متدرب' : 'بيحمّل…'}</span></h1>
          <div class="sp"></div>
          <div class="pg-acts">
            <button class="dt-btn" data-act="cs-export">تصدير CSV</button>
            <button class="dt-btn primary" id="dtexpsel" data-act="cs-export-sel" disabled>تصدير المحدد</button>
          </div>
        </div>
        <div class="kpi">
          <div class="k"><span>إجمالي</span><b id="kpiTotal">—</b></div>
          <div class="k gold"><span>محصّل</span><b id="kpiPaid">—</b></div>
          <div class="k red"><span>باقي</span><b id="kpiRest">—</b></div>
          <div class="k teal"><span>شهادات</span><b id="kpiCerts">—</b></div>
        </div>
        <div class="dt-toolbar">
          <div class="dt-search">
            <input id="dtq" placeholder="بحث بالاسم أو المحمول أو الرقم القومي…" autocomplete="off" value="${esc(st.q || '')}">
            <span class="ic">⌕</span>
          </div>
          <select id="dtstatus" data-act="cs-status"><option value="">كل الحالات</option><option value="مسدد">مسدد</option><option value="باقي">باقي</option><option value="مفيش بيانات دفع">مفيش بيانات دفع</option></select>
          <button class="dt-btn${st.review ? ' on' : ''}" data-act="cs-review" id="dtreview">محتاج مراجعة <b id="dtrevn">—</b></button>
          <button class="dt-btn only-mob" data-act="cs-filter">فلتر</button>
          <div class="sp"></div>
          <button class="dt-btn primary" data-act="new-trainee">＋ متدرب جديد</button>
          <span class="dt-count" id="dtcount">…</span>
        </div>
        <div class="dt-scroll" id="dtscroll">
          <div class="dt-inner" style="--dtc:${GRID}">
            ${headHtml()}
            ${filterHtml()}
            <div class="dt-body" id="dtbody">
              <div class="dt-load" id="dtload"><span id="dtloadtxt">بيحمّل السجلات… 0%</span><div class="dt-bar"><i id="dtprog"></i></div></div>
            </div>
          </div>
        </div>
        <div class="dt-foot"><span id="dtfoot">—</span><div class="sp"></div><span class="dt-hint">كل السجلات محفوظة على سيرفر المؤسسة — مش بتتخزن على الجهاز</span></div>
      </div>`, true);
  };


  function pfBlocks(t) {
    const certs = certRows(t);
    const pays = paymentRows(t);
    const notes = String(t.notes || '').trim();
    const row = (a, b) => `<div class="bl-row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`;
    const empty = '<div class="bl-empty">مفيش بيانات</div>';
    const courseBox = certs.length ? certs.slice(-3).reverse().map(c => row(c.name, c.from ? A.fmtDate(c.from) : '—')).join('') : empty;
    const payBox = pays.length ? pays.slice(-3).reverse().map(([k, d, v]) => row(k + (d ? ' — ' + A.fmtDate(d) : ''), fmt(v))).join('') : empty;
    const certNos = certs.filter(c => c.no);
    const certBox = certNos.length ? certNos.slice(-3).reverse().map(c => row(c.name, c.no)).join('') : empty;
    const noteBox = notes ? `<div class="bl-note">${esc(notes.slice(0, 160))}</div>` : empty;
    return `<div class="pf-blocks">
      <div class="blk"><div class="blk-h">آخر الدورات</div>${courseBox}</div>
      <div class="blk"><div class="blk-h">آخر المدفوعات</div>${payBox}</div>
      <div class="blk"><div class="blk-h">الشهادات</div>${certBox}</div>
      <div class="blk"><div class="blk-h">الملاحظات</div>${noteBox}</div>
    </div>`;
  }

  /* ---------------- صفحة الطالب ---------------- */
  const TABS = [
    ['personal', 'البيانات الشخصية'],
    ['contact', 'جهة الاتصال'],
    ['guardian', 'ولي الأمر'],
    ['money', 'المدفوعات'],
    ['certs', 'الدورات والشهادات'],
    ['notes', 'الملاحظات']
  ];

  function fld(k, v, opts) {
    opts = opts || {};
    const empty = v === null || v === undefined || v === '' || v === '—';
    const cls = 'v' + (empty ? ' muted' : '') + (opts.ltr ? ' ltr' : '');
    return `<div class="fld"><div class="k">${esc(k)}</div><div class="${cls}">${empty ? '—' : (opts.raw ? v : esc(v))}</div></div>`;
  }

  function paymentRows(t) {
    const rows = [];
    if (num(t.deposit_amount) > 0) rows.push(['مقدم', t.deposit_date, num(t.deposit_amount), null]);
    for (let i = 1; i <= 8; i++) {
      const v = num(t['inst_' + i]);
      if (v > 0) rows.push(['قسط ' + i, t['inst_' + i + '_date'], v, null]);
    }
    return rows;
  }

  function certRows(t) {
    const out = [];
    for (let i = 1; i <= 4; i++) {
      const no = t['cert_' + i + '_no'], from = t['cert_' + i + '_from'], to = t['cert_' + i + '_to'];
      const rcpt = t['rcpt_' + i], rdate = t['rcpt_' + i + '_date'];
      if (!no && !from && !to && !rcpt) continue;
      out.push({ i: i, name: COURSE_NAMES[i - 1], no: no, from: from, to: to, rcpt: rcpt, rdate: rdate });
    }
    return out;
  }

  function moneyTable(t) {
    const rows = paymentRows(t);
    const paid = num(t.total_paid), rest = num(t.remaining_amount);
    const body = rows.map(([k, d, v]) => `<tr><td>${esc(k)}</td><td>${d ? A.fmtDate(d) : '<span class="muted">—</span>'}</td>
      <td class="num">${fmt(v)}</td><td class="muted">—</td></tr>`).join('');
    return `<div class="ct-wrap"><table class="ct">
      <thead><tr><th>النوع</th><th>التاريخ</th><th>المبلغ (ج.م)</th><th>رقم الإيصال</th></tr></thead>
      <tbody>${body || '<tr><td colspan="4" class="muted">مفيش دفعات مسجلة</td></tr>'}</tbody>
      <tfoot><tr><td>الإجمالي المدفوع</td><td></td><td class="num">${fmt(paid)}</td><td></td></tr>
      ${rest > 0 ? `<tr><td>الباقي</td><td>${t.remaining_date ? A.fmtDate(t.remaining_date) : ''}</td><td class="num" style="color:#a4451c">${fmt(rest)}</td><td></td></tr>` : ''}
      </tfoot></table></div>
      <div class="dt-hint" style="margin-top:6px">أرقام الإيصالات في الملف الأصلي مرتبطة بالدورات — ظاهرة في تاب «الدورات والشهادات».</div>`;
  }

  function certsTable(t) {
    const rows = certRows(t);
    return `<div class="ct-wrap"><table class="ct">
      <thead><tr><th>الدورة</th><th>من</th><th>إلى</th><th>رقم الشهادة</th><th>رقم الإيصال</th><th>الحالة</th></tr></thead>
      <tbody>${rows.length ? rows.map(c => `<tr>
        <td>${esc(c.name)}</td>
        <td>${c.from ? A.fmtDate(c.from) : '<span class="muted">—</span>'}</td>
        <td>${c.to ? A.fmtDate(c.to) : '<span class="muted">—</span>'}</td>
        <td class="num">${esc(c.no || '—')}</td>
        <td class="num">${esc(c.rcpt || '—')}</td>
        <td>${c.no ? '<span class="dt-st ok">صادرة</span>' : '<span class="dt-st mute">مش صادرة</span>'}</td>
      </tr>`).join('') : '<tr><td colspan="6" class="muted">مفيش دورات مسجلة</td></tr>'}</tbody>
    </table></div>`;
  }

  function profileTab(t, tab) {
    if (tab === 'personal') {
      return `<div class="pf-grid">
        ${fld('الاسم الرباعي', t.full_name)}
        ${t.full_name_raw && t.full_name_raw !== t.full_name ? fld('الاسم في الملف الأصلي', t.full_name_raw) : ''}
        ${fld('رقم المتدرب', t.source_row != null ? '<span dir="ltr">#' + t.source_row + '</span>' : '', { raw: 1 })}
        ${fld('الدفعة', t.batch)}
        ${fld('تاريخ الميلاد', t.birth_date ? A.fmtDate(t.birth_date) : '')}
        ${fld('المؤهل', t.qualification)}
        ${fld('الحالة الاجتماعية', t.marital_status)}
        ${fld('النوع', t.gender)}
        ${fld('الرقم القومي', t.national_id, { ltr: true })}
        ${fld('الصورة', t.has_photo)}
        ${fld('الجامعة', uniName(t))}
        ${fld('الكلية / القسم', facultyName(t))}
      </div>`;
    }
    if (tab === 'contact') {
      return `<div class="pf-grid">
        ${fld('المحمول', t.phone, { ltr: true })}
        ${fld('محمول إضافي', t.mobile2, { ltr: true })}
        ${fld('محمول إضافي ٢', t.mobile3, { ltr: true })}
        ${fld('الإيميل', t.email, { ltr: true })}
        ${fld('المحافظة', t.governorate_clean)}
        ${fld('المركز', t.city)}
        ${fld('القرية', t.village)}
        ${fld('العنوان', t.address)}
      </div>`;
    }
    if (tab === 'guardian') {
      return `<div class="pf-grid">
        ${fld('وظيفة ولي الأمر', t.guardian_job)}
        ${fld('رقم ولي الأمر', t.guardian_national_id, { ltr: true })}
      </div>`;
    }
    if (tab === 'money') return moneyTable(t);
    if (tab === 'certs') return certsTable(t);
    return `<div class="pf-notes">
      <textarea id="pfnotes" class="pf-ta" placeholder="اكتب ملاحظة عن المتدرب… (بتتحفظ على السيرفر)">${esc(t.notes || '')}</textarea>
      <div class="pf-notesbar">
        <span class="dt-hint" id="pfnotestat">${t.notes ? 'محفوظة على السيرفر' : 'مفيش ملاحظات محفوظة'}</span>
        <button class="dt-btn primary" data-act="cs-save-notes">حفظ الملاحظة</button>
      </div>
    </div>`;
  }

  function uniSetting() {
    const s = A.state.settings || {};
    return s.cert_university || '';
  }
  function uniName(t) {
    const u = (A.state.universities || []).find(x => x.id === t.university_id);
    return u ? u.name : '';
  }
  function facultyName(t) {
    const c = (A.state.cohorts || []).find(x => x.id === t.cohort_id);
    if (!c) return '';
    const f = (A.state.faculties || []).find(x => x.id === c.faculty_id);
    return f ? (f.name + (f.department ? ' — ' + f.department : '')) : '';
  }

  V.trainee = function (m) {
    const id = m[1];
    const t = (A.state.byId || {})[id];
    const crumb = '<a href="#/m">كل المتدربين</a> / <b>ملف المتدرب</b>';
    if (!t) {
      return shell('list', crumb, `<div class="pf"><div class="pf-card"><div class="dt-load">بيحمّل بيانات المتدرب…</div></div></div>`);
    }
    const tab = A.state.pfTab || 'personal';
    const certs = certRows(t);
    const rowsCount = certs.length;
    const paid = num(t.total_paid), rest = num(t.remaining_amount);
    const st = rest > 0 ? { t: 'باقي', c: 'warn' } : (paid > 0 ? { t: 'مسدد', c: 'ok' } : { t: 'مفيش بيانات دفع', c: 'mute' });
    const body = `
      <div class="pf">
        <div class="pf-card">
          <div class="pf-head">
            <div class="pf-avwrap">
              <div class="pf-av" id="pfav">${t.photo_path ? '<img id="pfavimg" alt="">' : esc((t.full_name || '؟').charAt(0))}</div>
              <button class="pf-avbtn" data-act="cs-photo" title="رفع أو تغيير الصورة">📷</button>
              <input type="file" id="pffile" accept="image/*" hidden>
            </div>
            <div style="min-width:0">
              <h1>${esc(t.full_name || '—')}</h1>
              <div class="pf-meta">
                <span>رقم المتدرب: <b><span dir="ltr">${t.source_row != null ? '#' + t.source_row : '—'}</span></b></span>
                <span class="dot"></span><span>الدفعة: <b>${esc(t.batch || '—')}</b></span>
                <span class="dot"></span><span>${esc(uniName(t) || uniSetting())}</span>
              </div>
            </div>
            <div class="acts">
              <span class="dt-st ${st.c}">${st.t}</span>
              <button class="dt-btn" data-act="cs-print">طباعة</button>
              <button class="dt-btn" data-act="cs-export-one" data-id="${t.id}">تصدير بياناته</button>
              <a class="dt-btn" href="#/m">‹ رجوع للجدول</a>
            </div>
          </div>
          <div class="pf-stats">
            <div class="s"><div class="k">إجمالي المدفوع</div><div class="v gold">${fmt(paid)} <small style="font-size:11px;color:#8b9a94">ج.م</small></div></div>
            <div class="s"><div class="k">الباقي</div><div class="v ${rest > 0 ? 'red' : ''}">${fmt(rest)} <small style="font-size:11px;color:#8b9a94">ج.م</small></div></div>
            <div class="s"><div class="k">عدد الدورات</div><div class="v">${rowsCount}</div></div>
            <div class="s"><div class="k">عدد الشهادات</div><div class="v">${certs.filter(c => c.no).length}</div></div>
          </div>
          <div class="pf-tabs">
            ${TABS.map(([k, n]) => `<button data-act="cs-tab" data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}
          </div>
          <div class="pf-body" id="pfbody">${profileTab(t, tab)}</div>
          ${pfBlocks(t)}
        </div>
        <div id="pfprint" hidden>${TABS.map(([k, n]) => `<div class="pf-sect">${n}</div>${profileTab(t, k)}`).join('')}</div>
      </div>`;
    return shell('list', crumb, body);
  };

  /* ---------------- التقارير ---------------- */
  function bars(items, opts) {
    opts = opts || {};
    const max = Math.max.apply(null, items.map(x => x.v).concat([1]));
    return `<div class="chart">${items.map(x => `<div class="row">
      <div class="lbl" title="${esc(x.k)}">${esc(x.k)}</div>
      <div class="track"><div class="bar${opts.gold ? ' gold' : ''}" style="width:${Math.max(1, Math.round(x.v / max * 100))}%"></div></div>
      <div class="val">${opts.money ? fmt(x.v) : fmt(x.v)}</div>
    </div>`).join('')}</div>`;
  }

  function groupBy(rows, keyFn) {
    const m = new Map();
    rows.forEach(r => {
      const k = keyFn(r) || 'غير محدد';
      let o = m.get(k);
      if (!o) { o = { k: k, n: 0, paid: 0, rest: 0, certs: 0 }; m.set(k, o); }
      o.n++; o.paid += r._paid; o.rest += r._rest; o.certs += r._certs;
    });
    return Array.from(m.values());
  }

  function reportsBody() {
    const rows = MF.state.rows || [];
    const n = rows.length;
    const paid = rows.reduce((s, r) => s + r._paid, 0);
    const rest = rows.reduce((s, r) => s + r._rest, 0);
    const certs = rows.reduce((s, r) => s + r._certs, 0);
    const full = rows.filter(r => r._rest === 0 && r._paid > 0).length;

    const byBatch = groupBy(rows, r => r.batch).sort((a, b) => b.n - a.n);
    const byGov = groupBy(rows, r => r.governorate_clean).sort((a, b) => b.n - a.n);
    const byQual = groupBy(rows, r => r.qualification).sort((a, b) => b.n - a.n);
    const byCourse = COURSE_NAMES.map((name, i) => ({
      k: name, v: rows.filter(r => r['cert_' + (i + 1) + '_no']).length
    }));

    const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

    return `<div class="rp">
      <div class="rp-cards">
        <div class="rp-card teal"><div class="k">إجمالي المتدربين</div><div class="v">${fmt(n)}</div></div>
        <div class="rp-card gold"><div class="k">المحصّل</div><div class="v">${fmt(paid)} <small>ج.م</small></div></div>
        <div class="rp-card red"><div class="k">الباقي</div><div class="v">${fmt(rest)} <small>ج.م</small></div></div>
        <div class="rp-card"><div class="k">الشهادات الصادرة</div><div class="v">${fmt(certs)} <small>من ${fmt(n * 4)}</small></div></div>
      </div>
      <div class="rp-grid">
        <div class="rp-panel">
          <h3>المتدربون حسب الدفعة <span>${byBatch.length} دفعة</span></h3>
          ${bars(byBatch.slice(0, 12).map(b => ({ k: b.k, v: b.n })))}
        </div>
        <div class="rp-panel">
          <h3>المحصّل حسب الدفعة <span>ج.م</span></h3>
          ${bars(byBatch.slice(0, 12).map(b => ({ k: b.k, v: b.paid })), { gold: true })}
        </div>
        <div class="rp-panel">
          <h3>المتدربون حسب المحافظة <span>${byGov.length} محافظة</span></h3>
          ${bars(byGov.slice(0, 12).map(g => ({ k: g.k, v: g.n })))}
        </div>
        <div class="rp-panel">
          <h3>الشهادات لكل دورة <span>من ${fmt(n)} متدرب</span></h3>
          ${bars(byCourse)}
        </div>
        <div class="rp-panel full">
          <h3>تفصيل الدفعات</h3>
          <div class="ct-wrap"><table class="ct">
            <thead><tr><th>الدفعة</th><th>متدربين</th><th>المحصّل (ج.م)</th><th>الباقي (ج.م)</th><th>نسبة التحصيل</th><th>الشهادات</th></tr></thead>
            <tbody>${byBatch.map(b => `<tr>
              <td>${esc(b.k)}</td><td class="num">${fmt(b.n)}</td><td class="num">${fmt(b.paid)}</td>
              <td class="num" style="color:${b.rest > 0 ? '#a4451c' : '#9aa8a2'}">${fmt(b.rest)}</td>
              <td class="num">${pct(b.paid, b.paid + b.rest)}%</td>
              <td class="num">${fmt(b.certs)}</td></tr>`).join('')}
            </tbody>
            <tfoot><tr><td>الإجمالي</td><td class="num">${fmt(n)}</td><td class="num">${fmt(paid)}</td><td class="num">${fmt(rest)}</td><td class="num">${pct(paid, paid + rest)}%</td><td class="num">${fmt(certs)}</td></tr></tfoot>
          </table></div>
        </div>
        <div class="rp-panel full">
          <h3>تفصيل المحافظات</h3>
          <div class="ct-wrap"><table class="ct">
            <thead><tr><th>المحافظة</th><th>متدربين</th><th>المحصّل (ج.م)</th><th>الباقي (ج.م)</th><th>نسبة التحصيل</th></tr></thead>
            <tbody>${byGov.map(g => `<tr><td>${esc(g.k)}</td><td class="num">${fmt(g.n)}</td><td class="num">${fmt(g.paid)}</td>
              <td class="num" style="color:${g.rest > 0 ? '#a4451c' : '#9aa8a2'}">${fmt(g.rest)}</td>
              <td class="num">${pct(g.paid, g.paid + g.rest)}%</td></tr>`).join('')}
            </tbody></table></div>
        </div>
        <div class="rp-panel full">
          <h3>تفصيل المؤهلات</h3>
          <div class="ct-wrap"><table class="ct">
            <thead><tr><th>المؤهل</th><th>متدربين</th><th>المحصّل (ج.م)</th><th>الباقي (ج.م)</th></tr></thead>
            <tbody>${byQual.map(g => `<tr><td>${esc(g.k)}</td><td class="num">${fmt(g.n)}</td><td class="num">${fmt(g.paid)}</td><td class="num">${fmt(g.rest)}</td></tr>`).join('')}</tbody>
          </table></div>
        </div>
      </div>
    </div>`;
  }

  V.reports = function () {
    const ready = MF.state.rows;
    return shell('rep', '<b>التقارير</b>', ready
      ? reportsBody()
      : `<div class="rp"><div class="rp-panel"><div class="dt-load">بيحمّل بيانات التقرير…</div></div></div>`);
  };

  /* ---------------- أحداث ---------------- */
  const prevAfter = V.afterRender;
  V.afterRender = function (m) {
    if (prevAfter) prevAfter(m);
    const hash = location.hash || '#/';
    document.body.classList.toggle('console-mode', !!A.state.user);
    if (/^#\/$/.test(hash) && !MF.state.rows) {
      MF.load().then(() => { if (/^#\/$/.test(location.hash || '#/')) A.render(); }).catch(() => {});
    }
    if (/^#\/m$/.test(hash)) MF.mount();
    if (/^#\/t\//.test(hash)) MF.paintPhoto();
    if (/^#\/import$/.test(hash) && !MF.state.rows) {
      MF.load().then(() => { if (/^#\/import$/.test(location.hash)) A.render(); }).catch(() => {});
    }
    if (/^#\/reports$/.test(hash) && !MF.state.rows) {
      MF.load().then(() => { if (/^#\/reports$/.test(location.hash)) A.render(); }).catch(e => A.toast(e.message, true));
    }
  };

  document.addEventListener('click', function (ev) {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const st = MF.state;

    if (act === 'cs-sort') {
      const k = el.dataset.k;
      if (st.sort.k === k) st.sort.dir = -st.sort.dir; else { st.sort.k = k; st.sort.dir = 1; }
      document.querySelector('.dt-head').outerHTML = headHtml();
      MF.paint();
      const sc = document.getElementById('dtscroll'); if (sc) sc.scrollTop = 0;
      return;
    }
    if (act === 'cs-tab') {
      A.state.pfTab = el.dataset.tab;
      const t = (A.state.byId || {})[location.hash.split('/').pop()];
      document.querySelectorAll('.pf-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === A.state.pfTab));
      const body = document.getElementById('pfbody');
      if (body && t) body.innerHTML = profileTab(t, A.state.pfTab);
      return;
    }
    if (act === 'cs-sel') {
      ev.stopPropagation();
      const id = el.dataset.id;
      if (st.sel.has(id)) st.sel.delete(id); else st.sel.add(id);
      const row = el.closest('.dt-row');
      if (row) row.classList.toggle('sel', st.sel.has(id));
      const foot = document.getElementById('dtfoot');
      if (foot) foot.innerHTML = 'الصفوف المعروضة: <b>' + fmt(st.view.length) + '</b>' + (st.sel.size ? ' · محدد: <b>' + fmt(st.sel.size) + '</b>' : '') + ' · اضغط على أي صف تفتح ملف المتدرب';
      const b = document.getElementById('dtexpsel'); if (b) b.disabled = !st.sel.size;
      return;
    }
    if (act === 'cs-status') {
      if (el.tagName === 'SELECT') { st.f.status = el.value || ''; MF.paint(); }
      return;
    }
    if (act === 'cs-bell') { A.toast('مفيش إشعارات جديدة'); return; }
    if (act === 'cs-menu') { const sd = document.getElementById('csside'); if (sd) sd.classList.toggle('open'); return; }
    if (act === 'cs-filter') { const ff = document.querySelector('.dt-filters'); if (ff) ff.classList.toggle('open'); return; }
    if (act === 'cs-review') {
      st.review = !st.review;
      MF.paint();
      return;
    }
    if (act === 'cs-clearf') {
      st.f = {}; st.q = ''; st.review = false;
      const q = document.getElementById('dtq'); if (q) q.value = '';
      document.querySelector('.dt-filters').outerHTML = filterHtml();
      MF.paint();
      return;
    }
    if (act === 'cs-photo') {
      const f = document.getElementById('pffile');
      if (f) f.click();
      return;
    }
    if (act === 'cs-save-notes') {
      const ta = document.getElementById('pfnotes');
      const id = location.hash.split('/').pop();
      const t = (A.state.byId || {})[id];
      if (!ta || !t) return;
      const btn = el; btn.disabled = true; btn.textContent = 'بيحفظ…';
      A.sb.from('tr_trainees').update({ notes: ta.value }).eq('id', t.id).then(r => {
        btn.disabled = false; btn.textContent = 'حفظ الملاحظة';
        if (r.error) { A.toast(r.error.message, true); return; }
        t.notes = ta.value;
        const st = document.getElementById('pfnotestat');
        if (st) st.textContent = 'اتحفظت ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        A.toast('اتحفظت الملاحظة');
      });
      return;
    }
    if (act === 'cs-refresh') { A.render(); return; }
    if (act === 'cs-print') { window.print(); return; }
    if (act === 'cs-export') { MF.export(st.view.map(i => st.rows[i]), 'كل-المتدربين.csv'); return; }
    if (act === 'cs-export-sel') { MF.export(st.rows.filter(r => st.sel.has(r.id)), 'متدربين-محددين.csv'); return; }
    if (act === 'cs-export-one') {
      const t = (A.state.byId || {})[el.dataset.id];
      if (!t) return;
      const rows = [
        { 'البند': 'الاسم', 'القيمة': t.full_name || '' },
        { 'البند': 'رقم المتدرب', 'القيمة': t.source_row != null ? '#' + t.source_row : '' },
        { 'البند': 'الدفعة', 'القيمة': t.batch || '' },
        { 'البند': 'المحافظة', 'القيمة': t.governorate_clean || '' },
        { 'البند': 'المركز', 'القيمة': t.city || '' },
        { 'البند': 'القرية', 'القيمة': t.village || '' },
        { 'البند': 'المحمول', 'القيمة': t.phone || '' },
        { 'البند': 'الرقم القومي', 'القيمة': t.national_id || '' },
        { 'البند': 'المؤهل', 'القيمة': t.qualification || '' },
        { 'البند': 'تاريخ الميلاد', 'القيمة': t.birth_date || '' },
        { 'البند': 'الإجمالي المدفوع', 'القيمة': num(t.total_paid) },
        { 'البند': 'الباقي', 'القيمة': num(t.remaining_amount) },
        { 'البند': 'ملاحظات', 'القيمة': t.notes || '' }
      ];
      certRows(t).forEach(c => rows.push({ 'البند': 'شهادة ' + c.name, 'القيمة': (c.no || '') + ' ' + (c.from ? '(' + c.from + ' → ' + c.to + ')' : '') }));
      A.exportCSV(rows, 'بيانات-متدرب-' + (t.source_row != null ? t.source_row : '') + '.csv');
      return;
    }
  });

  MF.export = function (rows, name) {
    A.exportCSV(rows.map(r => ({
      '#': r.source_row == null ? '' : r.source_row,
      'الاسم': r.full_name || '',
      'الدفعة': r.batch || '',
      'المحافظة': r.governorate_clean || '',
      'المركز': r.city || '',
      'المحمول': r.phone || '',
      'المؤهل': r.qualification || '',
      'المدفوع': r._paid,
      'الباقي': r._rest,
      'الشهادات': r._certs,
      'الحالة': r._status.t
    })), name);
  };

  document.addEventListener('input', function (ev) {
    const t = ev.target;
    if (t.id === 'csq') {
      clearTimeout(MF._qt);
      MF._qt = setTimeout(() => {
        MF.state.q = t.value || '';
        if (!/^#\/m$/.test(location.hash)) { location.hash = '#/m'; A.render(); }
        MF.paint();
        const q = document.getElementById('dtq'); if (q) q.value = t.value || '';
      }, 200);
      return;
    }
    if (t.id === 'dtq') {
      clearTimeout(MF._qt);
      MF._qt = setTimeout(() => {
        MF.state.q = t.value || '';
        MF.paint();
        const sc = document.getElementById('dtscroll'); if (sc) sc.scrollTop = 0;
      }, 160);
      return;
    }
    if (t.dataset && t.dataset.f) {
      clearTimeout(MF._ft);
      MF._ft = setTimeout(() => {
        MF.state.f[t.dataset.f] = t.value || '';
        MF.paint();
        const sc = document.getElementById('dtscroll'); if (sc) sc.scrollTop = 0;
      }, 160);
    }
  });

  document.addEventListener('change', async function (ev) {
    const t = ev.target;
    if (t.id === 'pffile') {
      const file = t.files && t.files[0];
      const tr = (A.state.byId || {})[location.hash.split('/').pop()];
      if (file && tr) { try { await MF.uploadPhoto(tr, file); } catch (e) { A.toast(e.message, true); } }
      return;
    }
    if (t.id === 'dtselall') {
      const st = MF.state;
      if (t.checked) st.view.forEach(i => st.sel.add(st.rows[i].id)); else st.sel.clear();
      MF.renderWindow(true);
      const foot = document.getElementById('dtfoot');
      if (foot) foot.innerHTML = 'الصفوف المعروضة: <b>' + fmt(st.view.length) + '</b>' + (st.sel.size ? ' · محدد: <b>' + fmt(st.sel.size) + '</b>' : '') + ' · اضغط على أي صف تفتح ملف المتدرب';
      const b = document.getElementById('dtexpsel'); if (b) b.disabled = !st.sel.size;
      return;
    }
    if (t.dataset && t.dataset.f && t.tagName === 'SELECT') {
      MF.state.f[t.dataset.f] = t.value || '';
      MF.paint();
      const sc = document.getElementById('dtscroll'); if (sc) sc.scrollTop = 0;
    }
  });

  document.addEventListener('click', function (ev) {
    const row = ev.target.closest('.dt-row');
    if (!row || ev.target.closest('input')) return;
    const id = row.dataset.id;
    if (id) location.hash = '#/t/' + id;
  });

  A.route(/^#\/m$/, () => V.mfList());
})();
