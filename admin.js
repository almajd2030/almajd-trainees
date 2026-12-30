/* شاشات المدير: التقارير، سجل التدقيق، المستخدمون، الاستيراد */
(function () {
  'use strict';
  const V = window.Views, A = window.App;
  const esc = A.esc;

  function shell(active, content) {
    return V._shell ? V._shell(active, content) : '';
  }
  // نستخدم نفس الهيكل من views.js
  const S = () => V.shellFor ? V.shellFor : null;

  /* ================= التقارير ================= */
  V.reports = function () {
    const s = A.state;
    const f = s.rep || (s.rep = { course: '', from: '', to: '', status: '' });
    const enrs = s.enrollments.filter(e => {
      if (f.course && e.course_id !== f.course) return false;
      if (f.from && (e.enrolled_on || '') < f.from) return false;
      if (f.to && (e.enrolled_on || '') > f.to) return false;
      return true;
    });
    const tids = new Set(enrs.map(e => e.trainee_id));
    const pays = s.payments.filter(p => {
      if (f.from && (p.paid_on || '') < f.from) return false;
      if (f.to && (p.paid_on || '') > f.to) return false;
      if (f.course && p.enrollment_id) {
        const e = s.enrollments.find(x => x.id === p.enrollment_id);
        if (!e || e.course_id !== f.course) return false;
      }
      return true;
    });

    const due = enrs.reduce((x, e) => x + A.num(e.fee_due), 0);
    const paid = pays.reduce((x, p) => x + A.num(p.amount), 0);

    let rows = Array.from(tids).map(tid => {
      const t = A.traineeById(tid);
      const te = enrs.filter(e => e.trainee_id === tid);
      const tdue = te.reduce((x, e) => x + A.num(e.fee_due), 0);
      const tpaid = s.payments.filter(p => p.trainee_id === tid).reduce((x, p) => x + A.num(p.amount), 0);
      const rest = tdue - tpaid;
      return { t, count: te.length, due: tdue, paid: tpaid, rest, status: rest > 0 ? 'متأخر' : (tdue > 0 ? 'مسدد' : 'بدون مبلغ') };
    }).filter(r => r.t);

    if (f.status === 'late') rows = rows.filter(r => r.rest > 0);
    if (f.status === 'paid') rows = rows.filter(r => r.rest <= 0 && r.due > 0);

    const courseRows = s.courses.map(c => {
      const ce = enrs.filter(e => e.course_id === c.id);
      const cdue = ce.reduce((x, e) => x + A.num(e.fee_due), 0);
      const cpaid = ce.reduce((x, e) => x + A.paidForEnrollment(e.id), 0);
      return { name: c.name, count: ce.length, due: cdue, paid: cpaid, rest: cdue - cpaid };
    }).filter(r => r.count > 0 || !f.course);

    const late = rows.filter(r => r.rest > 0).sort((a, b) => b.rest - a.rest).slice(0, 25);

    const content = `
      <div class="card pad">
        <div class="grid g2">
          <div class="field"><label>الدورة</label>
            <select id="rpcourse"><option value="">كل الدورات</option>
              ${s.courses.map(c => `<option value="${c.id}" ${f.course === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
            </select></div>
          <div class="field"><label>الحالة</label>
            <select id="rpstatus">
              <option value="">الكل</option>
              <option value="late" ${f.status === 'late' ? 'selected' : ''}>عليهم متأخرات</option>
              <option value="paid" ${f.status === 'paid' ? 'selected' : ''}>مسددين</option>
            </select></div>
          <div class="field"><label>من تاريخ</label><input type="date" id="rpfrom" value="${f.from || ''}"></div>
          <div class="field"><label>إلى تاريخ</label><input type="date" id="rpto" value="${f.to || ''}"></div>
        </div>
        <div class="row wrap">
          <button class="btn sm" data-act="rep-apply">تطبيق</button>
          <button class="btn ghost sm" data-act="rep-reset">مسح</button>
          <div class="sp"></div>
          <button class="btn soft sm" data-act="rep-export-trainees">تصدير المتدربين CSV</button>
          <button class="btn soft sm" data-act="rep-export-payments">تصدير المدفوعات CSV</button>
        </div>
      </div>

      <div class="grid g4" style="margin-top:12px">
        ${stat('متدربين في النتيجة', rows.length)}
        ${stat('المستحق', A.money(due), 'teal')}
        ${stat('المحصّل', A.money(paid), 'gold')}
        ${stat('المتأخر', A.money(Math.max(0, due - paid)), 'red')}
      </div>

      <div class="sect"><h2>كل دورة</h2><div class="line"></div></div>
      <div class="card pad scrollx">
        <table class="t"><thead><tr><th>الدورة</th><th>عدد المتدربين</th><th>المستحق</th><th>المحصّل</th><th>المتبقي</th></tr></thead>
        <tbody>${courseRows.map(r => `<tr><td>${esc(r.name)}</td><td>${r.count}</td><td>${A.money(r.due)}</td><td>${A.money(r.paid)}</td><td>${A.money(r.rest)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted center">مفيش بيانات</td></tr>'}</tbody></table>
      </div>

      <div class="sect"><h2>أكبر المتأخرات</h2><div class="line"></div></div>
      <div class="card list">
        ${late.length ? late.map(r => `<a class="item" href="#/t/${r.t.id}">
          <div class="avatar">${esc((r.t.full_name || '?').charAt(0))}</div>
          <div class="main"><div class="name">${esc(r.t.full_name)}</div>
            <div class="sub">${r.count} دورة · مدفوع ${A.money(r.paid)} من ${A.money(r.due)}</div></div>
          <span class="chip red">${A.money(r.rest)}</span></a>`).join('') : '<div class="empty">مفيش متأخرات 🎉</div>'}
      </div>`;
    return V.shell('#/reports', content, false);
  };

  function stat(k, v, cls) {
    return `<div class="card stat ${cls || ''}"><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`;
  }

  /* ================= سجل التدقيق ================= */
  V.audit = function () {
    if (!A.isAdmin()) return V.shell('#/more', '<div class="empty">الصفحة دي للمدير بس</div>', false);
    const s = A.state;
    const f = s.auditFilter || (s.auditFilter = '');
    const list = s.audit.filter(a => !f || a.action === f);
    const actLabel = { login: 'دخول', insert: 'إضافة', update: 'تعديل', delete: 'حذف' };
    const actCls = { login: 'chip', insert: 'chip gold', update: 'chip grey', delete: 'chip red' };
    const tbl = { tr_trainees: 'متدربين', tr_courses: 'دورات', tr_enrollments: 'تسجيلات', tr_payments: 'مدفوعات', tr_certificates: 'شهادات', tr_attendance: 'حضور', tr_settings: 'إعدادات', tr_admins: 'مستخدمين', auth: 'دخول' };
    const rows = list.map(a => {
      const d = new Date(a.ts);
      const when = A.fmtDate(a.ts.slice(0, 10)) + ' · ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      const ua = (a.user_agent || '').replace(/^Mozilla\/5\.0 /, '').slice(0, 42);
      return `<div class="item" style="cursor:default;align-items:flex-start">
        <div class="avatar" style="font-size:14px">${a.action === 'login' ? '🔑' : a.action === 'delete' ? '🗑' : a.action === 'insert' ? '＋' : '✎'}</div>
        <div class="main">
          <div class="name" style="font-size:14px">${esc(a.user_email || '—')} <span class="${actCls[a.action] || 'chip grey'}">${actLabel[a.action] || a.action}</span></div>
          <div class="sub">${esc(a.summary || '')} · ${esc(tbl[a.table_name] || a.table_name || '')}</div>
          <div class="tiny muted">${when}${a.ip ? ' · IP: ' + esc(String(a.ip).split(',')[0]) : ''}${ua ? ' · ' + esc(ua) : ''}</div>
        </div>
      </div>`;
    }).join('');
    const content = `
      <div class="row" style="margin-bottom:10px"><a class="small" href="#/more">‹ رجوع</a></div>
      <div class="filters">
        ${[['', 'الكل'], ['login', 'دخول'], ['insert', 'إضافة'], ['update', 'تعديل'], ['delete', 'حذف']].map(([v, l]) =>
          `<button class="btn ${f === v ? '' : 'ghost'} sm" data-act="audit-filter" data-v="${v}">${l}</button>`).join('')}
      </div>
      <div class="small muted" style="margin:8px 2px">${list.length} حركة (آخر 300)</div>
      <div class="card list">${rows || '<div class="empty">مفيش حركات</div>'}</div>`;
    return V.shell('#/audit', content, false);
  };

  /* ================= المستخدمون ================= */
  V.staff = function () {
    if (!A.isAdmin()) return V.shell('#/more', '<div class="empty">الصفحة دي للمدير بس</div>', false);
    const s = A.state;
    const me = s.user && s.user.id;
    const rows = s.admins.map(a => {
      const roleOpts = [['owner', 'مدير عام'], ['admin', 'مدير'], ['staff', 'موظف']]
        .map(([v, l]) => `<option value="${v}" ${a.role === v ? 'selected' : ''}>${l}</option>`).join('');
      return `<div class="item" style="cursor:default">
        <div class="avatar">${esc((a.full_name || a.email || '?').charAt(0))}</div>
        <div class="main"><div class="name">${esc(a.full_name || a.email)}</div>
          <div class="sub">${esc(a.email || '')} · ${a.user_id === me ? 'إنت' : A.fmtDate((a.created_at || '').slice(0, 10))}</div></div>
        <div class="row nowrap">
          <select data-act="staff-role" data-id="${a.user_id}" ${a.user_id === me ? 'disabled' : ''}>${roleOpts}</select>
          ${a.user_id === me ? '' : `<button class="btn sm ghost" data-act="staff-del" data-id="${a.user_id}">حذف</button>`}
        </div>
      </div>`;
    }).join('');
    const content = `
      <div class="row" style="margin-bottom:10px"><a class="small" href="#/more">‹ رجوع</a></div>
      <div class="card pad small" style="margin-bottom:12px">
        <b>الصلاحيات:</b> المدير بيعمل كل حاجة (بما فيها الحذف والإعدادات وسجل التدقيق). الموظف بيضيف ويعدّل متدربين وتسجيلات ومدفوعات، بس مش بيحذف ومش بيشوف السجل ولا الإعدادات.
      </div>
      <div class="row" style="margin-bottom:8px"><div class="small muted">${s.admins.length} حساب</div><div class="sp"></div>
        <button class="btn sm" data-act="staff-new">+ حساب جديد</button></div>
      <div class="card list">${rows}</div>`;
    return V.shell('#/more', content, false);
  };

  /* ================= الاستيراد ================= */
  V.importScreen = function () {
    if (!A.isAdmin()) return V.shell('#/more', '<div class="empty">الصفحة دي للمدير بس</div>', false);
    const p = A.state.pendingImport;
    let preview = '';
    if (p) {
      preview = `
        <div class="grid g3" style="margin-top:12px">
          ${stat('صفوف في الملف', p.total)}
          ${stat('جاهز للاستيراد', p.rows.length, 'teal')}
          ${stat('هيتجاهل', p.rejected.length, 'red')}
        </div>
        <div class="card pad scrollx" style="margin-top:12px">
          <table class="t"><thead><tr><th>الرقم</th><th>الاسم</th><th>المحافظة</th><th>العنوان</th><th>التليفون</th><th>التاريخ</th></tr></thead>
          <tbody>${p.rows.slice(0, 8).map(r => `<tr><td>${esc(r.code || '')}</td><td>${esc(r.full_name)}</td><td>${esc(r.governorate || '')}</td><td>${esc(r.address || '')}</td><td>${esc(r.phone || '')}</td><td>${esc(r.reg_date || '')}</td></tr>`).join('')}</tbody></table>
          <div class="tiny muted" style="margin-top:8px">معروض أول 8 صفوف من ${p.rows.length}.</div>
        </div>
        ${p.rejected.length ? `<div class="card pad" style="margin-top:12px">
          <b class="small">صفوف هتتجاهل (${p.rejected.length}):</b>
          <div class="small muted" style="margin-top:6px">${p.rejected.slice(0, 40).map(r => `صف ${esc(r.row)}: ${esc(r.reason)}`).join('<br>')}</div>
        </div>` : ''}
        <div class="card pad" style="margin-top:12px">
          <label class="row small" style="gap:8px"><input type="checkbox" id="wipe" style="width:auto"> امسح كل المتدربين الحاليين قبل الاستيراد</label>
          <button class="btn block" style="margin-top:12px" data-act="imp-run">ابدأ الاستيراد (${p.rows.length})</button>
        </div>`;
    }
    const content = `
      <div class="row" style="margin-bottom:10px"><a class="small" href="#/more">‹ رجوع</a></div>
      <div class="card pad">
        <b>استيراد متدربين من ملف إكسل</b>
        <p class="small muted">الملف يكون فيه صف عناوين، والأعمدة: الرقم، التاريخ، الاسم، المركز (المحافظة)، العنوان، التليفون، ملاحظات. أي عمود زيادة بيتجاهل.</p>
        <input type="file" id="impfile" accept=".xlsx,.xls,.csv" style="margin-top:8px">
      </div>
      ${preview}`;
    return V.shell('#/more', content, false);
  };

  /* ================= قراءة الملف ================= */
  function normHeader(h) { return A.norm(h || ''); }

  function findCol(headers, keys) {
    for (let i = 0; i < headers.length; i++) {
      const h = normHeader(headers[i]);
      if (!h) continue;
      if (keys.some(k => h.indexOf(k) >= 0)) return i;
    }
    return -1;
  }

  function toDate(v) {
    if (!v) return null;
    if (v instanceof Date && !isNaN(v)) {
      return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
    }
    const t = String(v).trim();
    let m = t.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) {
      const d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
      if (!isNaN(d) && Number(m[1]) > 0 && Number(m[2]) > 0) {
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      }
      return null;
    }
    m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[0];
    return null;
  }

  function toPhone(v) {
    if (!v) return null;
    let d = String(v).replace(/\D/g, '');
    if (d.length < 7) return null;
    if (d.length === 9) d = '0' + d;
    return d;
  }

  V.parseWorkbook = function (file, cb) {
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array', cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, raw: true });
        // أول صف فيه اسم عمود "اسم"
        let hi = aoa.findIndex(r => r && r.some(c => normHeader(c).indexOf('اسم') >= 0));
        if (hi < 0) hi = 0;
        const headers = aoa[hi].map(c => (c === null || c === undefined) ? '' : String(c));
        const cName = findCol(headers, ['الاسم', 'اسم']);
        const cCode = findCol(headers, ['الرقم', 'رقم']);
        const cDate = findCol(headers, ['التاريخ', 'تاريخ']);
        const cGov = findCol(headers, ['المركز', 'محافظ']);
        const cAddr = findCol(headers, ['العنوان', 'عنوان']);
        const cPhone = findCol(headers, ['تليفون', 'موبايل', 'هاتف']);
        const cNotes = findCol(headers, ['ملاحظ', 'حالة']);
        const cConf = findCol(headers, ['ثقة', 'confidence']);
        if (cName < 0) throw new Error('مش لاقي عمود الاسم في الملف');

        const rows = [], rejected = [];
        for (let i = hi + 1; i < aoa.length; i++) {
          const r = aoa[i] || [];
          const name = (r[cName] === null || r[cName] === undefined) ? '' : String(r[cName]).replace(/\s+/g, ' ').trim();
          const code = cCode >= 0 && r[cCode] !== null && r[cCode] !== undefined && String(r[cCode]).trim() !== '' ? String(r[cCode]).trim() : null;
          if (!name) { rejected.push({ row: i + 1, reason: code ? 'رقم من غير اسم' : 'صف فاضي' }); continue; }
          rows.push({
            code,
            full_name: name,
            phone: cPhone >= 0 ? toPhone(r[cPhone]) : null,
            governorate: cGov >= 0 && r[cGov] ? String(r[cGov]).trim() : null,
            address: cAddr >= 0 && r[cAddr] ? String(r[cAddr]).replace(/\s+/g, ' ').trim() : null,
            notes: cNotes >= 0 && r[cNotes] ? String(r[cNotes]).trim() : null,
            reg_date: cDate >= 0 ? toDate(r[cDate]) : null,
            import_note: 'استيراد ' + new Date().toISOString().slice(0, 10) + (cConf >= 0 && r[cConf] ? ' — الثقة: ' + String(r[cConf]).trim() : '')
          });
        }
        cb(null, { total: aoa.length - hi - 1, rows, rejected, headers });
      } catch (err) { cb(err); }
    };
    reader.onerror = () => cb(new Error('مش قادر أقرا الملف'));
    reader.readAsArrayBuffer(file);
  };

  V.runImport = async function () {
    const p = A.state.pendingImport;
    if (!p || !p.rows.length) return;
    const wipe = document.getElementById('wipe');
    const btn = document.querySelector('[data-act="imp-run"]');
    if (btn) { btn.disabled = true; btn.textContent = 'جاري الاستيراد…'; }
    try {
      if (wipe && wipe.checked) {
        await A.sb.from('tr_trainees').delete().not('id', 'is', null);
      }
      const chunk = 150;
      let done = 0;
      for (let i = 0; i < p.rows.length; i += chunk) {
        const part = p.rows.slice(i, i + chunk);
        const { error } = await A.sb.from('tr_trainees').upsert(part, { onConflict: 'code', ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        done += part.length;
        if (btn) btn.textContent = `جاري الاستيراد… ${done}/${p.rows.length}`;
      }
      A.state.pendingImport = null;
      await A.loadAll();
      A.toast(`اتستورد ${done} متدرب`);
      A.go('#/trainees');
      A.render();
    } catch (e) {
      A.toast(e.message, true);
      if (btn) { btn.disabled = false; btn.textContent = 'ابدأ الاستيراد'; }
    }
  };

  /* ================= ربط الشاشات ================= */
  A.route(/^#\/reports$/, () => V.reports());
  A.route(/^#\/audit$/, () => V.audit());
  A.route(/^#\/staff$/, () => V.staff());
  A.route(/^#\/import$/, () => V.importScreen());

  const prevAfter = V.afterRender;
  V.afterRender = function (m) {
    if (prevAfter) prevAfter(m);

    const f = document.getElementById('impfile');
    if (f) {
      f.addEventListener('change', () => {
        const file = f.files && f.files[0];
        if (!file) return;
        A.toast('بقرا الملف…');
        V.parseWorkbook(file, (err, res) => {
          if (err) { A.toast(err.message, true); return; }
          A.state.pendingImport = res;
          A.render();
        });
      });
    }
  };

  /* ================= أحداث ================= */
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;

    if (act === 'rep-apply') {
      A.state.rep = {
        course: document.getElementById('rpcourse').value,
        status: document.getElementById('rpstatus').value,
        from: document.getElementById('rpfrom').value,
        to: document.getElementById('rpto').value
      };
      A.render(); return;
    }
    if (act === 'rep-reset') { A.state.rep = { course: '', from: '', to: '', status: '' }; A.render(); return; }
    if (act === 'rep-export-trainees') {
      A.toast('بجهز الملف…');
      const cols = [['code','بطاقة الطالبة'],['full_name','الاسم رباعى'],['batch','الدفعة'],['governorate_clean','المحافظة'],['city','المركز'],['village','القرية'],['guardian_national_id','رقم بطاقة ولى الامر'],['guardian_job','وظيفة ولى الامر'],['birth_date','تاريخ الميلاد'],['qualification','المؤهل الدراسى'],['phone','المحمول'],['mobile2','المحمول 2'],['mobile3','المحمول 3'],['email','البريد الالكترونى'],['marital_status','الحالة الاجتماعية'],['deposit_amount','مقدم'],['deposit_date','تاريخ المقدم'],['reg_date','تاريخ التقديم'],['remaining_amount','باقى'],['remaining_date','تاريخ الباقى'],['inst_1','قسط 1'],['inst_1_date','تاريخ ق 1'],['inst_2','قسط 2'],['inst_2_date','تاريخ ق 2'],['inst_3','قسط 3'],['inst_3_date','تاريخ ق 3'],['inst_4','قسط 4'],['inst_4_date','تاريخ ق 4'],['inst_5','قسط 5'],['inst_5_date','تاريخ ق 5'],['inst_6','قسط 6'],['inst_6_date','تاريخ ق 6'],['inst_7','قسط 7'],['inst_7_date','تاريخ ق 7'],['inst_8','قسط 8'],['inst_8_date','تاريخ ق 8'],['inst_9','قسط 9'],['inst_9_date','تاريخ ق 9'],['inst_10','قسط 10'],['inst_10_date','تاريخ ق 10'],['inst_11','قسط 11'],['inst_11_date','تاريخ ق 11'],['inst_12','قسط 12'],['inst_12_date','تاريخ ق 12'],['certificates_flag','شهادات'],['certificates_date','تاريخ شهادات'],['rcpt_1','ايصال1'],['rcpt_1_date','تاريخ ايصال1'],['cert_1_no','رقم ش 1'],['cert_1_from','من 1'],['cert_1_to','الى 1'],['rcpt_2','ايصال2'],['rcpt_2_date','تاريخ ايصال2'],['cert_2_no','رقم ش 2'],['cert_2_from','من 2'],['cert_2_to','الى 2'],['rcpt_3','ايصال3'],['rcpt_3_date','تاريخ ايصال3'],['cert_3_no','رقم ش 3'],['cert_3_from','من 3'],['cert_3_to','الى 3'],['rcpt_4','ايصال4'],['rcpt_4_date','تاريخ ايصال4'],['cert_4_no','رقم ش 4'],['cert_4_from','من 4'],['cert_4_to','الى 4'],['certs_received','استلام الشهادات'],['certs_received_date','تاريخ الاستلام'],['has_photo','صورة شخصية'],['notes','ملاحظات'],['national_id','الرقم القومي'],['ledger_total','المبلغ'],['total_paid','اجمالي المدفوع'],['gender','النوع']];
      let all = [], from = 0;
      for (;;) {
        const { data, error } = await A.sb.from('tr_trainees').select('*').order('source_row').range(from, from + 999);
        if (error) { A.toast(error.message, true); return; }
        all = all.concat(data || []);
        if (!data || data.length < 1000) break;
        from += 1000;
      }
      const rows = all.map(t => { const o = {}; cols.forEach(([k, l]) => { o[l] = t[k] === null || t[k] === undefined ? '' : t[k]; }); return o; });
      A.exportCSV(rows, 'المتدربين.csv'); return;
    }
    if (act === 'rep-export-payments') {
      const rows = A.state.payments.map(p => {
        const t = A.traineeById(p.trainee_id);
        const e = p.enrollment_id ? A.state.enrollments.find(x => x.id === p.enrollment_id) : null;
        return {
          'التاريخ': p.paid_on || '', 'المتدرب': t ? t.full_name : '', 'الرقم': t ? (t.code || '') : '',
          'الدورة': e ? ((A.courseById(e.course_id) || {}).name || '') : '', 'المبلغ': p.amount,
          'الطريقة': p.method || '', 'ملاحظة': p.note || ''
        };
      });
      A.exportCSV(rows, 'المدفوعات.csv'); return;
    }
    if (act === 'audit-filter') {
      A.state.auditFilter = el.dataset.v; A.render(); return;
    }
    if (act === 'staff-new') {
      V.openDlg('حساب موظف جديد', `
        <div class="field"><label>الاسم</label><input name="name" required></div>
        <div class="field"><label>الإيميل</label><input name="email" type="email" required></div>
        <div class="field"><label>كلمة السر (8 حروف على الأقل)</label>
          <div class="row"><input name="password" id="newpass" required minlength="8" style="flex:1">
          <button type="button" class="btn soft sm" data-act="gen-pass">اقترح</button></div>
          <div class="hint">سلّمها للموظف، وهو يقدر يغيّرها بعدين.</div></div>
        <div class="field"><label>الدور</label>
          <select name="role"><option value="staff">موظف</option><option value="admin">مدير</option></select></div>
      `, 'إنشاء', async (fd) => {
        await A.createStaff((fd.get('email') || '').toString().trim(),
          (fd.get('password') || '').toString(),
          (fd.get('name') || '').toString().trim(),
          (fd.get('role') || 'staff').toString());
        A.toast('اتعمل الحساب');
      });
      return;
    }
    if (act === 'gen-pass') {
      const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
      let p = '';
      const arr = new Uint32Array(12); crypto.getRandomValues(arr);
      for (const n of arr) p += chars[n % chars.length];
      const inp = document.getElementById('newpass');
      if (inp) { inp.value = p; inp.type = 'text'; }
      return;
    }
    if (act === 'staff-del') {
      V.openDlg('حذف حساب', '<p>هيتشال وصول الحساب ده للقاعدة. متأكد؟</p>', 'احذف', async () => {
        await A.removeStaff(el.dataset.id);
        A.toast('اتشال');
      }, { danger: true });
      return;
    }
    if (act === 'imp-run') { await V.runImport(); return; }
  });

  document.addEventListener('change', async (ev) => {
    const el = ev.target.closest('[data-act="staff-role"]');
    if (!el) return;
    try {
      await A.setStaffRole(el.dataset.id, el.value);
      A.toast('اتغير الدور');
    } catch (e) { A.toast(e.message, true); A.render(); }
  });
})();
