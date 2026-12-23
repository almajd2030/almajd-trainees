/* قسم جامعة المنوفية: بحث وتصفية على السيرفر + ملف المتدرب + تقارير */
(function () {
  'use strict';
  const V = window.Views, A = window.App;
  const esc = A.esc;

  const LIST_COLS = 'id,code,full_name,governorate_clean,batch,phone,mobile2,national_id,total_paid,remaining_amount,university_id,cohort_id,source_row';

  /* ---------- بحث على السيرفر ---------- */
  A.searchTrainees = async function (o) {
    o = o || {};
    let q = A.sb.from('tr_trainees').select(LIST_COLS, { count: 'exact' });
    if (o.university) q = q.eq('university_id', o.university);
    if (o.cohort) q = q.eq('cohort_id', o.cohort);
    if (o.cohorts && o.cohorts.length) q = q.in('cohort_id', o.cohorts);
    if (o.batch) q = q.eq('batch', o.batch);
    if (o.gov) q = q.eq('governorate_clean', o.gov);
    if (o.status === 'paid') q = q.lte('remaining_amount', 0);
    if (o.status === 'due') q = q.gt('remaining_amount', 0);
    const raw = (o.q || '').trim();
    if (raw) {
      const key = A.norm(raw).replace(/\s+/g, '');
      const digits = raw.replace(/\D/g, '');
      const parts = ['name_search.ilike.%' + key + '%'];
      if (digits.length >= 3) {
        parts.push('national_id.ilike.%' + digits + '%');
        parts.push('phone.ilike.%' + digits + '%');
        parts.push('mobile2.ilike.%' + digits + '%');
      }
      q = q.or(parts.join(','));
    }
    const limit = o.limit || 40;
    q = q.order('source_row', { ascending: true }).range(o.offset || 0, (o.offset || 0) + limit - 1);
    const { data, error, count } = await q;
    if (error) throw new Error(error.message);
    return { rows: data || [], count: count || 0 };
  };

  A.fetchTrainee = async function (id) {
    const { data, error } = await A.sb.from('tr_trainees').select('*').eq('id', id).single();
    if (error) throw new Error(error.message);
    A.state.byId = A.state.byId || {};
    A.state.byId[id] = data;
    return data;
  };

  /* ---------- قايمة متدربين بنطاق (سيرفر) ---------- */
  async function loadScope() {
    const s = A.state, f = s.mf || (s.mf = { q: '', batch: '', gov: '', status: '', offset: 0 });
    const univ = s.universities || [];
    const menoufia = univ.find(u => u.slug === 'menoufia');
    const scope = s.scope || {};
    const opts = { q: f.q, batch: f.batch, gov: f.gov, status: f.status, offset: f.offset, limit: 40 };
    if (scope.kind === 'university') opts.university = scope.id;
    if (scope.kind === 'cohort') opts.cohort = scope.id;
    if (scope.kind === 'faculty') opts.cohorts = (s.cohorts || []).filter(c => c.faculty_id === scope.id).map(c => c.id);
    s.page = await A.searchTrainees(opts);
    s.pageKey = JSON.stringify(opts);
    return s.page;
  }
  A.loadScope = loadScope;

  function listHtml() {
    const s = A.state, p = s.page || { rows: [], count: 0 };
    const f = s.mf || {};
    const govs = (s.govList || []);
    const batches = (s.batchList || []);
    return `
      <div class="search"><span class="ic">🔎</span>
        <input type="search" id="msearch" value="${esc(f.q || '')}" placeholder="ابحث بالاسم أو رقم البطاقة أو المحمول…" autocomplete="off"></div>
      <div class="filters">
        <select id="mbatch"><option value="">كل الدفعات</option>
          ${batches.map(b => `<option value="${esc(b)}" ${f.batch === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
        <select id="mgov"><option value="">كل المحافظات</option>
          ${govs.map(g => `<option value="${esc(g)}" ${f.gov === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        <select id="mstatus">
          <option value="">الكل</option>
          <option value="due" ${f.status === 'due' ? 'selected' : ''}>عليه باقي</option>
          <option value="paid" ${f.status === 'paid' ? 'selected' : ''}>مسدد</option>
        </select>
      </div>
      <div class="row" style="margin:8px 2px 10px">
        <div class="small muted">${p.count.toLocaleString('en-US')} متدرب${(f.q || f.batch || f.gov || f.status) ? ' مطابق' : ''}</div>
        <div class="sp"></div>
        <a class="small" href="#/reports">تقارير</a>
      </div>
      <div class="card list">
        ${p.rows.map(t => `
          <a class="item" href="#/t/${t.id}">
            <div class="avatar">${esc((t.full_name || '?').trim().charAt(0))}</div>
            <div class="main">
              <div class="name">${esc(t.full_name)}</div>
              <div class="sub">${esc(t.batch || 'بدون دفعة')} · ${esc(t.governorate_clean || 'محافظة غير محددة')}${t.phone ? ' · ' + esc(t.phone) : ''}</div>
            </div>
            <div class="nowrap">
              ${A.num(t.remaining_amount) > 0 ? `<span class="chip red">باقي ${A.money(t.remaining_amount)}</span>` : '<span class="chip">مسدد</span>'}
            </div>
          </a>`).join('') || '<div class="empty"><div class="big">🔍</div>مفيش نتائج</div>'}
      </div>
      ${p.count > p.rows.length ? `<div class="center" style="margin-top:12px">
        <button class="btn ghost" data-act="m-more">عرض المزيد (${(p.count - p.rows.length).toLocaleString('en-US')} متبقي)</button></div>` : ''}`;
  }

  /* ---------- شاشة جامعة (المنوفية) ---------- */
  V.university = function (m) {
    const u = (A.state.universities || []).find(x => x.id === m[1]);
    if (!u) return V.shell('#/', '<div class="empty">الجامعة مش موجودة</div>', false);
    A.state.scope = { kind: 'university', id: u.id };
    const fs = (A.state.faculties || []).filter(f => f.university_id === u.id);
    if (fs.length) {
      return V.shell('#/', `
        <div class="pagehead"><a class="btn ghost sm" href="#/u">‹ الجامعات</a><h2>${esc(u.name)}</h2></div>
        <div class="card list">
          ${fs.map(f => `<a class="item" href="#/f/${f.id}"><div class="avatar gold">🏛</div>
            <div class="main"><div class="name">${esc(f.name)}</div><div class="sub">${esc(f.department || '')}</div></div><span class="muted">›</span></a>`).join('')}
        </div>`, false);
    }
    return V.shell('#/', `
      <div class="pagehead"><a class="btn ghost sm" href="#/u">‹ الجامعات</a><h2>${esc(u.name)}</h2></div>
      <div id="mlist"><div class="loading"><div class="spinner"></div></div></div>`, false);
  };

  /* ---------- قايمة الدفعة ---------- */
  V.cohort = function (m) {
    const c = (A.state.cohorts || []).find(x => x.id === m[1]);
    if (!c) return V.shell('#/', '<div class="empty">الدفعة مش موجودة</div>', false);
    const f = (A.state.faculties || []).find(x => x.id === c.faculty_id);
    A.state.scope = { kind: 'cohort', id: c.id };
    return V.shell('#/', `
      <div class="pagehead"><a class="btn ghost sm" href="#/f/${c.faculty_id}">‹ رجوع</a><h2>${esc(f ? f.name + ' — ' : '')}${esc(c.name)}</h2></div>
      <div id="mlist"><div class="loading"><div class="spinner"></div></div></div>`, false);
  };

  V.faculty = function (m) {
    const f = (A.state.faculties || []).find(x => x.id === m[1]);
    if (!f) return V.shell('#/', '<div class="empty">الكلية مش موجودة</div>', false);
    const cs = (A.state.cohorts || []).filter(c => c.faculty_id === f.id);
    if (cs.length) {
      return V.shell('#/', `
        <div class="pagehead"><a class="btn ghost sm" href="#/u/${f.university_id}">‹ رجوع</a><h2>${esc(f.name)}${f.department ? ' — ' + esc(f.department) : ''}</h2></div>
        <div class="grid g2">${cs.map(c => `<a class="cohortbtn" href="#/coh/${c.id}"><div class="coh-name">${esc(c.name)}</div><div class="coh-sub">اضغط للقائمة</div></a>`).join('')}</div>`, false);
    }
    A.state.scope = { kind: 'faculty', id: f.id };
    return V.shell('#/', `
      <div class="pagehead"><a class="btn ghost sm" href="#/u/${f.university_id}">‹ رجوع</a><h2>${esc(f.name)}</h2></div>
      <div id="mlist"><div class="loading"><div class="spinner"></div></div></div>`, false);
  };

  /* ---------- ملف المتدرب ---------- */
  V.trainee = function (m) {
    const id = m[1];
    const cached = (A.state.byId || {})[id];
    if (!cached) {
      return V.shell('#/', `<div class="pagehead"><a class="btn ghost sm" href="javascript:history.back()">‹ رجوع</a></div>
        <div class="loading"><div class="spinner"></div></div>`, false);
    }
    const t = cached;
    const tab = A.state.tab || 'info';
    const pay = [
      ['مقدم', t.deposit_amount, t.deposit_date],
      ...Array.from({ length: 8 }, (_, i) => ['قسط ' + (i + 1), t['inst_' + (i + 1)], t['inst_' + (i + 1) + '_date']])
    ].filter(x => A.num(x[1]) > 0);
    const certs = [1, 2, 3, 4].map(i => ({
      i, no: t['cert_' + i + '_no'], from: t['cert_' + i + '_from'], to: t['cert_' + i + '_to'],
      rcpt: t['rcpt_' + i], rdate: t['rcpt_' + i + '_date'],
      name: ['الإسعافات الأولية', 'مكافحة العدوى', 'الأمومة', 'دورة رابعة'][i - 1]
    })).filter(c => c.no || c.rcpt || c.from);

    let body = '';
    if (tab === 'info') {
      body = `<div class="card pad">
        <div class="kv">
          <div class="k">الاسم</div><div>${esc(t.full_name)}</div>
          ${t.full_name_raw && t.full_name_raw !== t.full_name ? `<div class="k">في الملف</div><div class="tiny muted">${esc(t.full_name_raw)}</div>` : ''}
          <div class="k">الدفعة</div><div>${esc(t.batch || '—')}</div>
          <div class="k">المحافظة</div><div>${esc(t.governorate_clean || '—')}</div>
          <div class="k">المدينة</div><div>${esc(t.city || '—')}</div>
          <div class="k">القرية</div><div>${esc(t.village || '—')}</div>
          <div class="k">الميلاد</div><div>${t.birth_date ? A.fmtDate(t.birth_date) : '—'}</div>
          <div class="k">المؤهل</div><div>${esc(t.qualification || '—')}</div>
          <div class="k">المحمول</div><div>${t.phone ? `<a href="tel:${esc(t.phone)}">${esc(t.phone)}</a>` : '—'}${t.mobile2 ? ' · ' + esc(t.mobile2) : ''}${t.mobile3 ? ' · ' + esc(t.mobile3) : ''}</div>
          <div class="k">الإيميل</div><div>${esc(t.email || '—')}</div>
          <div class="k">الحالة</div><div>${esc(t.marital_status || '—')}</div>
          <div class="k">ولي الأمر</div><div>${esc(t.guardian_job || '—')}</div>
          <div class="k">رقم البطاقة</div><div>${A.isAdmin() ? esc(t.national_id || '—') : (t.national_id ? '••••••••' + String(t.national_id).slice(-4) : '—')}</div>
          <div class="k">رقم ولي الأمر</div><div>${A.isAdmin() ? esc(t.guardian_national_id || '—') : '••••'}</div>
          <div class="k">صورة</div><div>${esc(t.has_photo || '—')}</div>
        </div>
      </div>`;
    } else if (tab === 'money') {
      const paid = A.num(t.total_paid), rest = A.num(t.remaining_amount);
      body = `<div class="grid g3">
          ${V.statCard('إجمالي المدفوع', A.money(paid), 'gold')}
          ${V.statCard('الباقي', A.money(rest), rest > 0 ? 'red' : '')}
          ${V.statCard('عدد الدفعات', String(pay.length), 'teal')}
        </div>
        <div class="card list" style="margin-top:12px">
          ${pay.length ? pay.map(([k, v, d]) => `<div class="item" style="cursor:default">
            <div class="avatar">💵</div>
            <div class="main"><div class="name">${A.money(v)}</div><div class="sub">${esc(k)}${d ? ' · ' + A.fmtDate(d) : ''}</div></div>
          </div>`).join('') : '<div class="empty">مفيش دفعات مسجلة</div>'}
        </div>
        ${rest > 0 ? `<div class="card pad" style="margin-top:10px"><b>الباقي:</b> ${A.money(rest)}${t.remaining_date ? ' — تاريخه ' + A.fmtDate(t.remaining_date) : ''}</div>` : ''}`;
    } else if (tab === 'certs') {
      body = `<div class="card list">
        ${certs.length ? certs.map(c => `<div class="item" style="cursor:default">
          <div class="avatar gold">🎓</div>
          <div class="main"><div class="name">${esc(c.name)}</div>
            <div class="sub wrap">${c.no ? 'رقم الشهادة ' + esc(c.no) : 'بدون رقم'}${c.from ? ' · من ' + A.fmtDate(c.from) : ''}${c.to ? ' إلى ' + A.fmtDate(c.to) : ''}${c.rcpt ? ' · إيصال ' + esc(c.rcpt) : ''}</div></div>
        </div>`).join('') : '<div class="empty">مفيش شهادات مسجلة</div>'}
      </div>
      <div class="card pad" style="margin-top:10px">
        <div class="kv"><div class="k">حالة الشهادات</div><div>${esc(t.certificates_flag || '—')}</div>
        <div class="k">تاريخها</div><div>${t.certificates_date ? A.fmtDate(t.certificates_date) : '—'}</div>
        <div class="k">استلام</div><div>${esc(t.certs_received || '—')}${t.certs_received_date ? ' · ' + A.fmtDate(t.certs_received_date) : ''}</div></div>
      </div>`;
    } else {
      body = t.notes
        ? `<div class="card pad"><div class="small" style="white-space:pre-wrap;line-height:1.7">${esc(t.notes)}</div></div>`
        : `<div class="card"><div class="empty"><div class="big">📝</div>مفيش ملاحظات مسجّلة على المتدرب ده</div></div>`;
    }

    return V.shell('#/', `
      <div class="pagehead"><a class="btn ghost sm" href="#/u/${t.university_id || ''}">‹ رجوع</a></div>
      <div class="card pad" style="margin-bottom:12px">
        <div class="row">
          <div class="avatar" style="width:54px;height:54px;font-size:20px">${esc((t.full_name || '?').charAt(0))}</div>
          <div class="main"><div style="font-weight:800;font-size:18px">${esc(t.full_name)}</div>
            <div class="small muted">${esc(t.batch || '')}${t.governorate_clean ? ' · ' + esc(t.governorate_clean) : ''}${t.phone ? ' · ' + esc(t.phone) : ''}</div></div>
        </div>
      </div>
      <div class="tabs">
        <button class="${tab === 'info' ? 'on' : ''}" data-act="tab" data-tab="info">البيانات</button>
        <button class="${tab === 'money' ? 'on' : ''}" data-act="tab" data-tab="money">المدفوعات</button>
        <button class="${tab === 'certs' ? 'on' : ''}" data-act="tab" data-tab="certs">الدورات والشهادات</button>
        <button class="${tab === 'notes' ? 'on' : ''}" data-act="tab" data-tab="notes">الملاحظات</button>
      </div>
      ${body}`, false);
  };

  V.statCard = function (k, v, cls) {
    return `<div class="card stat ${cls || ''}"><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`;
  };

  /* ---------- تقارير ---------- */
  V.reports = async function () {
    return V.shell('#/', '<div class="loading"><div class="spinner"></div></div>', false);
  };

  V.reportsRender = function (rep) {
    const s = A.state;
    const men = (s.universities || []).find(u => u.slug === 'menoufia');
    const batches = rep.by_batch || [], govs = rep.by_gov || [];
    s.mfrep = { by_batch: batches, by_gov: govs };
    const tot = batches.reduce((x, b) => ({ n: x.n + b.n, paid: x.paid + Number(b.paid), rest: x.rest + Number(b.remaining) }), { n: 0, paid: 0, rest: 0 });
    return V.shell('#/', `
      <div class="pagehead"><a class="btn ghost sm" href="#/u/${men ? men.id : ''}">‹ رجوع</a><h2>تقارير ${men ? esc(men.name) : ''}</h2></div>
      <div class="grid g3">
        ${V.statCard('المتدربون', tot.n.toLocaleString('en-US'))}
        ${V.statCard('المحصّل', A.money(tot.paid), 'gold')}
        ${V.statCard('الباقي', A.money(tot.rest), 'red')}
      </div>
      <div class="row wrap" style="margin-top:10px">
        <button class="btn soft sm" data-act="rep-export-summary">تصدير التقرير CSV</button>
        <button class="btn soft sm" data-act="mf-export-trainees">تصدير المتدربين CSV</button>
        <button class="btn soft sm" data-act="mf-export-payments">تصدير المدفوعات CSV</button>
      </div>
      <div class="sect"><h2>حسب الدفعة</h2><div class="line"></div></div>
      <div class="card pad scrollx">
        <table class="t"><thead><tr><th>الدفعة</th><th>متدربين</th><th>المحصّل</th><th>الباقي</th></tr></thead>
        <tbody>${batches.map(b => `<tr><td>${esc(b.k)}</td><td>${b.n}</td><td>${A.money(b.paid)}</td><td>${A.money(b.remaining)}</td></tr>`).join('')}</tbody></table>
      </div>
      <div class="sect"><h2>حسب المحافظة</h2><div class="line"></div></div>
      <div class="card pad scrollx">
        <table class="t"><thead><tr><th>المحافظة</th><th>متدربين</th><th>المحصّل</th><th>الباقي</th></tr></thead>
        <tbody>${govs.map(g => `<tr><td>${esc(g.k)}</td><td>${g.n}</td><td>${A.money(g.paid)}</td><td>${A.money(g.remaining)}</td></tr>`).join('')}</tbody></table>
      </div>
`, false);
  };

  /* ---------- أحداث ---------- */
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const s = A.state;

    if (act === 'm-more') {
      s.mf.offset = (s.mf.offset || 0) + 40;
      const more = await A.searchTrainees(Object.assign({}, buildOpts(), { offset: s.mf.offset, limit: 40 }));
      s.page.rows = s.page.rows.concat(more.rows);
      const box = document.getElementById('mlist');
      if (box) box.innerHTML = listHtml();
      return;
    }
    if (act === 'mf-export-trainees') {
      A.toast('بنجهز الملف…');
      const uni = (s.universities || []).find(u => u.slug === 'menoufia');
      const all = []; let off = 0, total = 1;
      while (off < total) {
        const r = await A.searchTrainees({ university: uni ? uni.id : undefined, offset: off, limit: 1000 });
        total = r.count; all.push.apply(all, r.rows); off += 1000;
        if (!r.rows.length) break;
      }
      A.exportCSV(all.map(t => ({
        'الدفعة': t.batch || '', 'الاسم': t.full_name || '', 'المحافظة': t.governorate_clean || '',
        'المدينة': t.city || '', 'المحمول': t.phone || '', 'المؤهل': t.qualification || '',
        'المدفوع': t.total_paid || 0, 'الباقي': t.remaining_amount || 0
      })), 'متدربين-المنوفية.csv');
      return;
    }
    if (act === 'mf-export-payments') {
      A.toast('بنجهز الملف…');
      const uni = (s.universities || []).find(u => u.slug === 'menoufia');
      const all = []; let off = 0, total = 1;
      while (off < total) {
        const r = await A.searchTrainees({ university: uni ? uni.id : undefined, offset: off, limit: 1000 });
        total = r.count; all.push.apply(all, r.rows); off += 1000;
        if (!r.rows.length) break;
      }
      const rows = all.map(t => {
        const o = { 'الدفعة': t.batch || '', 'الاسم': t.full_name || '', 'المحافظة': t.governorate_clean || '' };
        o['مقدم'] = A.num(t.deposit_amount);
        for (let i = 1; i <= 8; i++) o['قسط ' + i] = A.num(t['inst_' + i]);
        o['الإجمالي المدفوع'] = A.num(t.total_paid);
        o['الباقي'] = A.num(t.remaining_amount);
        return o;
      });
      A.exportCSV(rows, 'مدفوعات-المنوفية.csv');
      return;
    }
    if (act === 'rep-export-summary') {
      const rep = s.mfrep || {};
      const batches = rep.by_batch || [], govs = rep.by_gov || [];
      const rows = [];
      const tb = batches.reduce((x, b) => ({ n: x.n + b.n, paid: x.paid + Number(b.paid), rest: x.rest + Number(b.remaining) }), { n: 0, paid: 0, rest: 0 });
      rows.push({ 'النوع': 'الإجمالي', 'البند': 'كل المتدربين', 'متدربين': tb.n, 'المحصّل': tb.paid, 'الباقي': tb.rest });
      batches.forEach(b => rows.push({ 'النوع': 'حسب الدفعة', 'البند': b.k, 'متدربين': b.n, 'المحصّل': Number(b.paid), 'الباقي': Number(b.remaining) }));
      govs.forEach(g => rows.push({ 'النوع': 'حسب المحافظة', 'البند': g.k, 'متدربين': g.n, 'المحصّل': Number(g.paid), 'الباقي': Number(g.remaining) }));
      A.exportCSV(rows, 'تقرير-المنوفية.csv');
      return;
    }
    if (act === 'm-export') {
      A.toast('بنجهز الملف…');
      const all = [];
      let off = 0, total = 1;
      while (off < total) {
        const r = await A.searchTrainees({ university: (s.universities || []).find(u => u.slug === 'menoufia').id, offset: off, limit: 1000 });
        total = r.count; all.push.apply(all, r.rows); off += 1000;
        if (!r.rows.length) break;
      }
      A.exportCSV(all.map(t => ({
        'الدفعة': t.batch || '', 'الاسم': t.full_name || '', 'المحافظة': t.governorate_clean || '',
        'المحمول': t.phone || '', 'المدفوع': t.total_paid || 0, 'الباقي': t.remaining_amount || 0
      })), 'متدربين-المنوفية.csv');
      return;
    }
  });

  function buildOpts() {
    const s = A.state, f = s.mf || {}, scope = s.scope || {};
    const o = { q: f.q, batch: f.batch, gov: f.gov, status: f.status, offset: f.offset || 0, limit: 40 };
    if (scope.kind === 'university') o.university = scope.id;
    if (scope.kind === 'cohort') o.cohort = scope.id;
    if (scope.kind === 'faculty') o.cohorts = (s.cohorts || []).filter(c => c.faculty_id === scope.id).map(c => c.id);
    return o;
  }

  /* ---------- بعد كل رسم ---------- */
  const prev = V.afterRender;
  V.afterRender = function (m) {
    if (prev) prev(m);
    const hash = location.hash || '#/';
    const box = document.getElementById('mlist');
    if (box) {
      loadScope().then(() => {
        const b2 = document.getElementById('mlist');
        if (b2) { b2.innerHTML = listHtml(); wireList(); }
      }).catch(e => {
        const b2 = document.getElementById('mlist');
        if (b2) b2.innerHTML = '<div class="empty">' + esc(e.message) + '</div>';
      });
    }
    // تقرير المنوفية
    if (/^#\/reports$/.test(hash)) {
      (async () => {
        try {
          const [b, g] = await Promise.all([
            A.sb.from('tr_by_batch_v').select('*').order('n', { ascending: false }),
            A.sb.from('tr_by_gov_v').select('*').order('n', { ascending: false })
          ]);
          if (b.error) throw new Error(b.error.message);
          A.state.govList = (g.data || []).map(x => x.k).filter(k => k !== 'غير محدد');
          A.state.batchList = (b.data || []).map(x => x.k).filter(k => k !== 'غير محدد');
          document.getElementById('root').innerHTML = V.reportsRender({ by_batch: b.data || [], by_gov: g.data || [] });
        } catch (e) { A.toast(e.message, true); }
      })();
    }
    // ملف متدرب مش محمّل
    const tm = hash.match(/^#\/t\/(.+)$/);
    if (tm && !(A.state.byId || {})[tm[1]]) {
      A.fetchTrainee(tm[1]).then(() => A.render()).catch(e => A.toast(e.message, true));
    }
    // قوايم الفلاتر
    if (!A.state.govList || !A.state.batchList) {
      (async () => {
        try {
          const [b, g] = await Promise.all([
            A.sb.from('tr_by_batch_v').select('*').order('n', { ascending: false }),
            A.sb.from('tr_by_gov_v').select('*').order('n', { ascending: false })
          ]);
          A.state.govList = (g.data || []).map(x => x.k).filter(k => k && k !== 'غير محدد');
          A.state.batchList = (b.data || []).map(x => x.k).filter(k => k && k !== 'غير محدد');
        } catch (e) {}
      })();
    }
  };

  function wireList() {
    const s = A.state;
    const inp = document.getElementById('msearch');
    if (inp) {
      let t;
      inp.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(async () => {
          s.mf.q = inp.value; s.mf.offset = 0;
          await loadScope();
          const b = document.getElementById('mlist');
          if (b) { b.innerHTML = listHtml(); wireList(); }
        }, 300);
      });
    }
    ['mbatch', 'mgov', 'mstatus'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', async () => {
        if (id === 'mbatch') s.mf.batch = el.value;
        if (id === 'mgov') s.mf.gov = el.value;
        if (id === 'mstatus') s.mf.status = el.value;
        s.mf.offset = 0;
        await loadScope();
        const b = document.getElementById('mlist');
        if (b) { b.innerHTML = listHtml(); wireList(); }
      });
    });
  }
})();
