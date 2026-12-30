/* ================= استيراد كشوفات جديدة — شاشة المدير ================= */
(function () {
  'use strict';
  const V = window.Views, A = window.App, MF = window.Mf, esc = A.esc;
  if (!MF || !MF.shell) return;
  const CHUNK = 120;

  /* ---------------- تنظيف ---------------- */
  const AR = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' };
  const DG = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };

  function digits(s) { return String(s == null ? '' : s).replace(/[٠-٩۰-۹]/g, c => DG[c] || c); }
  function squash(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function normAr(s) { let x = squash(s); for (const k in AR) x = x.split(k).join(AR[k]); return x; }
  function nameSearch(s) { return normAr(s).replace(/[\s\-.،,_]/g, ''); }

  // كلمات تنتهي بـ«ه» ومش بتتحول لـ«ة»
  const KEEP = { 'الله': 1, 'لله': 1, 'بالله': 1, 'والله': 1, 'تالله': 1, 'فالله': 1, 'كالله': 1, 'اللة': 1, 'طه': 1 };

  function cleanName(s) {
    let x = squash(s).replace(/\s*[-_]+\s*/g, ' ');
    x = x.replace(/عبدال/g, 'عبد ال');
    x = x.replace(/(^|\s)ابو(?=\s|$)/g, '$1أبو');
    x = x.split(' ').map(w => (KEEP[w] ? w : w.replace(/ه$/, 'ة'))).join(' ');
    return squash(x);
  }

  const CANON = ['القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'المنوفية', 'القليوبية', 'الغربية',
    'كفر الشيخ', 'البحيرة', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'شمال سيناء', 'جنوب سيناء',
    'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر',
    'الوادي الجديد', 'مطروح'];
  const GOV = {};
  CANON.forEach(c => { GOV[normAr(c)] = c; });

  function cleanGov(s) {
    const n = normAr(s);
    if (!n) return null;
    if (GOV[n]) return GOV[n];
    for (const k in GOV) if (n.indexOf(k) >= 0 || (n.length > 3 && k.indexOf(n) >= 0)) return GOV[k];
    return squash(s) || null;
  }

  function cleanPhone(v) {
    let d = digits(v).replace(/\D/g, '');
    if (!d) return null;
    if (d.length > 11 && d.slice(0, 4) === '0020') d = d.slice(4);
    else if (d.length > 11 && d.slice(0, 2) === '20') d = d.slice(2);
    if (d.length === 10 && d.charAt(0) === '1') d = '0' + d;
    if (d.length < 7) return null;
    return d;
  }

  function pad3(y, m, d) {
    const mm = String(Number(m)).padStart(2, '0'), dd = String(Number(d)).padStart(2, '0');
    const yy = Number(y);
    if (!(yy > 1900 && yy < 2100) || Number(mm) < 1 || Number(mm) > 12 || Number(dd) < 1 || Number(dd) > 31) return null;
    return yy + '-' + mm + '-' + dd;
  }

  function cleanDate(v) {
    if (v === null || v === undefined || v === '') return null;
    if (v instanceof Date) {
      if (isNaN(v)) return null;
      return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
    }
    if (typeof v === 'number' && v > 20000 && v < 60000) {
      const d = new Date(Math.round((v - 25569) * 86400 * 1000));
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    const t = digits(String(v)).trim();
    let m = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
    if (m) return pad3(m[1], m[2], m[3]);
    m = t.match(/^(\d{1,2})[-\/\\](\d{1,2})[-\/\\](\d{2,4})/);
    if (m) {
      let y = Number(m[3]);
      if (y < 100) y += y > 50 ? 1900 : 2000;
      return pad3(y, m[2], m[1]);
    }
    return null;
  }

  function cleanMoney(v) {
    if (v === null || v === undefined || v === '') return null;
    const s = digits(String(v)).replace(/[^\d.\-]/g, '');
    if (!s) return null;
    const n = Number(s);
    if (isNaN(n)) return null;
    return Math.round(n * 100) / 100;
  }

  /* ---------------- الحقول ---------------- */
  const FIELDS = [
    ['deposit_date', 'تاريخ المقدم', ['تاريخ المقدم', 'تاريخ الحجز', 'تاريخ الدفعة']],
    ['remaining_date', 'تاريخ الباقي', ['تاريخ الباقي', 'تاريخ الباقى', 'تاريخ المتبقي']],
    ['birth_date', 'تاريخ الميلاد', ['الميلاد', 'birth']],
    ['full_name', 'الاسم', ['الاسم', 'اسم المتدرب', 'اسم', 'name']],
    ['national_id', 'الرقم القومي', ['الرقم القومي', 'الرقم القومى', 'القومي', 'القومى', 'national']],
    ['phone', 'المحمول', ['المحمول', 'الموبايل', 'موبايل', 'تليفون', 'هاتف', 'phone', 'mobile']],
    ['mobile2', 'محمول إضافي', ['محمول 2', 'موبايل 2', 'تليفون 2', 'هاتف 2']],
    ['mobile3', 'محمول إضافي ٢', ['محمول 3', 'موبايل 3', 'تليفون 3', 'هاتف 3']],
    ['qualification', 'المؤهل', ['المؤهل', 'مؤهل', 'qualification']],
    ['governorate', 'المحافظة', ['المحافظة', 'محافظة', 'governorate']],
    ['city', 'المركز', ['المركز', 'مركز', 'city']],
    ['village', 'القرية', ['القرية', 'قرية', 'village']],
    ['address', 'العنوان', ['العنوان', 'عنوان', 'address']],
    ['email', 'الإيميل', ['الايميل', 'الإيميل', 'البريد', 'email']],
    ['marital_status', 'الحالة الاجتماعية', ['الحالة الاجتماعية', 'اجتماعية', 'marital']],
    ['gender', 'النوع', ['النوع', 'الجنس', 'gender', 'sex']],
    ['batch', 'الدفعة', ['الدفعة', 'دفعة', 'batch']],
    ['notes', 'ملاحظات', ['ملاحظات', 'ملاحظة', 'notes']],
    ['deposit_amount', 'المقدم', ['المقدم', 'مقدم', 'الحجز', 'deposit']],
    ['remaining_amount', 'الباقي', ['الباقي', 'الباقى', 'المتبقي', 'المتبقى', 'remaining']]
  ];
  for (let i = 12; i >= 1; i--) {
    FIELDS.splice(3, 0, ['inst_' + i + '_date', 'تاريخ القسط ' + i, ['تاريخ القسط ' + i, 'تاريخ قسط ' + i]]);
    FIELDS.splice(3, 0, ['inst_' + i, 'قسط ' + i, ['القسط ' + i, 'قسط ' + i, 'installment ' + i]]);
  }
  const LABEL = {};
  FIELDS.forEach(f => { LABEL[f[0]] = f[1]; });

  /* ---------------- الحالة ---------------- */
  const IMP = {};
  function st() {
    if (!IMP.s) {
      IMP.s = {
        stage: 'pick', headerRow: 1, fileName: '', aoa: [], headers: [], mapping: {},
        uni: '', batch: '', uniName: '', dups: {}, busy: false, prog: 0,
        cleaned: [], news: [], dupRows: [], errs: [], total: 0, result: null, past: null, pastErr: null
      };
    }
    return IMP.s;
  }

  /* ---------------- قراءة الملف ---------------- */
  function parseFile(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = () => rej(new Error('مش قادر أقرا الملف'));
      fr.onload = () => {
        try {
          const wb = XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: true });
          const sh = wb.Sheets[wb.SheetNames[0]];
          const aoa = XLSX.utils.sheet_to_json(sh, { header: 1, raw: true, blankrows: false, defval: null });
          if (!aoa.length) throw new Error('الملف فاضي');
          res({ aoa, sheet: wb.SheetNames[0] });
        } catch (e) { rej(new Error('الملف مش مقروء: ' + e.message)); }
      };
      fr.readAsArrayBuffer(file);
    });
  }

  function headerRowIndex(S) {
    const aoa = S.aoa;
    if (S.headerRow > 0 && S.headerRow <= aoa.length) return S.headerRow - 1;
    let best = 0, bestN = 0;
    for (let i = 0; i < Math.min(aoa.length, 12); i++) {
      const n = (aoa[i] || []).filter(c => c !== null && c !== undefined && String(c).trim() !== '').length;
      if (n > bestN) { bestN = n; best = i; }
    }
    return best;
  }

  function detectMapping(S) {
    const hi = headerRowIndex(S);
    S.headers = (S.aoa[hi] || []).map(c => (c === null || c === undefined) ? '' : squash(String(c)));
    const used = {};
    const map = {};
    const hn = S.headers.map(h => normAr(digits(h)));
    FIELDS.forEach(([k, , keys]) => {
      if (map[k]) return;
      const kn = keys.map(x => normAr(digits(x)));
      for (let i = 0; i < hn.length; i++) {
        if (!hn[i] || used[i]) continue;
        if (kn.some(kk => hn[i] === kk) || kn.some(kk => hn[i].indexOf(kk) >= 0)) { map[k] = i; used[i] = 1; return; }
      }
    });
    S.mapping = map;
  }

  /* ---------------- تجهيز الصفوف ---------------- */
  function build(S) {
    const hi = headerRowIndex(S);
    const m = S.mapping;
    const val = (r, k) => { const i = m[k]; return (i === undefined || i === null || i < 0) ? null : r[i]; };
    const cleaned = [], errs = [];
    for (let i = hi + 1; i < S.aoa.length; i++) {
      const r = S.aoa[i] || [];
      const rawName = val(r, 'full_name');
      const name = cleanName(rawName);
      const rowNo = i + 1;
      if (!name) { errs.push({ row: rowNo, reason: 'مفيش اسم' }); continue; }
      const rec = {
        full_name: name,
        full_name_raw: squash(rawName) || null,
        name_search: nameSearch(name),
        phone: cleanPhone(val(r, 'phone')),
        mobile2: cleanPhone(val(r, 'mobile2')),
        mobile3: cleanPhone(val(r, 'mobile3')),
        national_id: squash(digits(val(r, 'national_id'))).replace(/\D/g, '') || null,
        birth_date: cleanDate(val(r, 'birth_date')),
        qualification: squash(val(r, 'qualification')) || null,
        governorate: squash(val(r, 'governorate')) || null,
        governorate_clean: cleanGov(val(r, 'governorate')),
        gov_norm: cleanGov(val(r, 'governorate')),
        city: squash(val(r, 'city')) || null,
        village: squash(val(r, 'village')) || null,
        address: [squash(val(r, 'city')), squash(val(r, 'village'))].filter(Boolean).join(' - ') || null,
        email: squash(val(r, 'email')) || null,
        marital_status: squash(val(r, 'marital_status')) || null,
        gender: squash(val(r, 'gender')) || null,
        batch: squash(val(r, 'batch')) || S.batch || null,
        notes: squash(val(r, 'notes')) || null,
        deposit_amount: cleanMoney(val(r, 'deposit_amount')),
        deposit_date: cleanDate(val(r, 'deposit_date')),
        remaining_amount: cleanMoney(val(r, 'remaining_amount')),
        remaining_date: cleanDate(val(r, 'remaining_date')),
        university_id: S.uni || null,
        source_row: null,
        import_note: 'استيراد «' + S.fileName + '» — صف ' + rowNo
      };
      for (let n = 1; n <= 8; n++) {
        rec['inst_' + n] = cleanMoney(val(r, 'inst_' + n));
        rec['inst_' + n + '_date'] = cleanDate(val(r, 'inst_' + n + '_date'));
      }
      // تاريخ قبل الحجز = مستحيل
      const dep = rec.deposit_date;
      if (dep) for (let n = 1; n <= 8; n++) {
        const d = rec['inst_' + n + '_date'];
        if (d && d < dep) rec['inst_' + n + '_date'] = null;
      }
      let total = rec.deposit_amount || 0;
      for (let n = 1; n <= 8; n++) total += rec['inst_' + n] || 0;
      rec.total_paid = Math.round(total * 100) / 100;
      rec._row = rowNo;
      cleaned.push(rec);
    }
    S.cleaned = cleaned;
    S.errs = errs;
    S.total = Math.max(0, S.aoa.length - hi - 1);
  }

  function matchAll(S) {
    const rows = (MF.state && MF.state.rows) || [];
    const byNid = {}, byPhone = {}, byName = {};
    rows.forEach(r => {
      if (r.national_id) byNid[String(r.national_id)] = r;
      const p = cleanPhone(r.phone); if (p) byPhone[p] = r;
      const n = nameSearch(r.full_name); if (n) byName[n] = r;
    });
    const seen = {};
    const news = [], dups = [];
    S.cleaned.forEach(c => {
      let hit = null, why = '';
      if (c.national_id && byNid[c.national_id]) { hit = byNid[c.national_id]; why = 'نفس الرقم القومي'; }
      if (!hit && c.phone && byPhone[c.phone]) { hit = byPhone[c.phone]; why = 'نفس رقم المحمول'; }
      if (!hit && byName[c.name_search]) { hit = byName[c.name_search]; why = 'نفس الاسم'; }
      if (!hit && seen[c.name_search + '|' + (c.phone || '')]) { hit = seen[c.name_search + '|' + (c.phone || '')]; why = 'مكرر جوّه نفس الملف'; }
      if (hit) {
        dups.push({ row: c._row, inc: c, match: hit, why: why, act: 'skip' });
      } else {
        seen[c.name_search + '|' + (c.phone || '')] = c;
        news.push(c);
      }
    });
    S.news = news;
    S.dupRows = dups;
    const dm = {};
    dups.forEach((d, i) => { dm[i] = d.act; });
    S.dups = dm;
  }

  function patchFor(d) {
    const patch = {};
    ['phone', 'mobile2', 'mobile3', 'national_id', 'birth_date', 'qualification', 'governorate',
      'governorate_clean', 'gov_norm', 'city', 'village', 'address', 'email', 'marital_status',
      'gender', 'batch', 'deposit_amount', 'deposit_date', 'remaining_amount', 'remaining_date']
      .forEach(k => { if (d.inc[k] !== null && d.inc[k] !== undefined && d.inc[k] !== '') patch[k] = d.inc[k]; });
    for (let n = 1; n <= 8; n++) {
      if (d.inc['inst_' + n] !== null) patch['inst_' + n] = d.inc['inst_' + n];
      if (d.inc['inst_' + n + '_date']) patch['inst_' + n + '_date'] = d.inc['inst_' + n + '_date'];
    }
    if (d.inc.total_paid) patch.total_paid = d.inc.total_paid;
    return patch;
  }

  /* ---------------- الرسم ---------------- */
  function stat(label, value, cls) {
    return `<div class="imp-stat ${cls || ''}"><div class="v">${esc(String(value))}</div><div class="k">${esc(label)}</div></div>`;
  }

  function pickBody(S) {
    const past = S.past;
    let pastHtml = '<div class="imp-past-hint">بيتحمّل…</div>';
    if (past) {
      pastHtml = past.length
        ? `<table class="ct"><thead><tr><th>الملف</th><th>الصفوف</th><th>جديد</th><th>مكرر</th><th>تحديث</th><th>أخطاء</th><th>مين رفع</th><th>امتى</th></tr></thead><tbody>
            ${past.map(p => `<tr>
              <td>${esc(p.file_name || '—')}</td>
              <td class="num">${esc(String(p.rows_total == null ? '—' : p.rows_total))}</td>
              <td class="num">${esc(String(p.rows_new == null ? '—' : p.rows_new))}</td>
              <td class="num">${esc(String(p.rows_dup == null ? '—' : p.rows_dup))}</td>
              <td class="num">${esc(String(p.rows_upd == null ? '—' : p.rows_upd))}</td>
              <td class="num">${esc(String(p.rows_err == null ? '—' : p.rows_err))}</td>
              <td>${esc(p.uploader_email || '—')}</td>
              <td dir="ltr">${esc((p.uploaded_at || '').slice(0, 16).replace('T', ' ') || '—')}</td>
            </tr>`).join('')}</tbody></table>`
        : `<table class="ct"><thead><tr><th>الملف</th><th>الصفوف</th><th>جديد</th><th>مكرر</th><th>تحديث</th><th>أخطاء</th><th>مين رفع</th><th>امتى</th></tr></thead>
            <tbody><tr><td colspan="8" class="imp-past-hint">مفيش عمليات استيراد قبل كده.</td></tr></tbody></table>`;
    }
    const rowsAll = (window.Mf && window.Mf.state && window.Mf.state.rows) || [];
    const total = rowsAll.length;
    const reviewN = rowsAll.filter(r => r.needs_review).length;
    const lastRow = rowsAll.reduce((a, r) => Math.max(a, Number(r.source_row || 0)), 0);
    const lastImp = (S.past && S.past[0]) || null;
    const lastWhen = lastImp ? String(lastImp.uploaded_at || '').slice(0, 16).replace('T', ' ') : '—';
    const blocks = `<div class="pf-blocks imp-blocks">
      <div class="blk"><div class="blk-h">آخر استيراد</div>
        <div class="bl-row"><span>التاريخ</span><b dir="ltr">${esc(lastWhen)}</b></div>
        <div class="bl-row"><span>صفوف جديدة</span><b>${esc(String(lastImp && lastImp.rows_new != null ? lastImp.rows_new : '—'))}</b></div>
        <div class="bl-row"><span>مكررة / تحديث</span><b>${esc(String(lastImp && lastImp.rows_dup != null ? lastImp.rows_dup : '—'))} / ${esc(String(lastImp && lastImp.rows_upd != null ? lastImp.rows_upd : '—'))}</b></div>
        <div class="bl-row"><span>أخطاء</span><b>${esc(String(lastImp && lastImp.rows_err != null ? lastImp.rows_err : '—'))}</b></div>
        <div class="bl-row"><span>مين رفع</span><b>${esc((lastImp && lastImp.uploader_email) || '—')}</b></div></div>
      <div class="blk"><div class="blk-h">حالة القاعدة دلوقتي</div>
        <div class="bl-row"><span>إجمالي المتدربين</span><b>${esc(total.toLocaleString('en-US'))}</b></div>
        <div class="bl-row"><span>محتاج مراجعة</span><b class="red">${esc(reviewN.toLocaleString('en-US'))}</b></div>
        <div class="bl-row"><span>آخر رقم صف</span><b>#${esc(String(lastRow))}</b></div>
        <div class="bl-row"><span>جامعات</span><b>${esc(String(((A.state.universities) || []).length || 2))}</b></div>
        <div class="bl-f"><a href="#/m">افتح القايمة ›</a></div></div>
      <div class="blk"><div class="blk-h">القواعد المطبّقة</div>
        <div class="bl-row"><span>المحافظات</span><b>٢٧ محافظة + «غير محدد»</b></div>
        <div class="bl-row"><span>الأسماء</span><b>ت→ة في آخر الكلمة (ما عدا «الله» و«طه»)</b></div>
        <div class="bl-row"><span>البادئات</span><b>عبدال→عبد ال · ابو→أبو</b></div>
        <div class="bl-row"><span>الأرقام</span><b>عربي إلى إنجليزي · ١١ رقم للموبايل</b></div>
        <div class="bl-row"><span>الخانة الفاضية</span><b>تتحفظ فاضية وتتعرض «—»</b></div></div>
      <div class="blk"><div class="blk-h">قبل ما ترفع</div>
        <div class="bl-row"><span>الصيغة</span><b>Excel أو CSV</b></div>
        <div class="bl-row"><span>الشيت</span><b>أول شيت في الملف</b></div>
        <div class="bl-row"><span>الأعمدة</span><b>النظام بيقراها لوحده وتقدر تعدّلها</b></div>
        <div class="bl-row"><span>قبل الحفظ</span><b>معاينة: كام جديد وكام مكرر</b></div>
        <div class="bl-row"><span>المكرر</span><b>بيتخطى افتراضيًا</b></div></div>
    </div>`;
    return `<div class="imp-wrap">
      <div class="imp-card">
        <div class="imp-h">ارفع الكشف الجديد</div>
        <div class="imp-p">ملف إكسل (.xlsx/.xls) أو CSV. النظام بيقرا الأعمدة لوحده، بينضّف الأسماء والمحافظات والأرقام، وبيقولك قبل الحفظ: كام صف جديد وكام مكرر.</div>
        <label class="imp-drop" id="impdrop">
          <input type="file" id="impfile" accept=".xlsx,.xls,.csv" hidden>
          <div class="ic">⤓</div>
          <div class="t">اختار الملف أو اسحبه هنا</div>
          <div class="s">أول شيت في الملف هو اللي بيتقرا</div>
        </label>
        <div class="imp-note">القواعد المطبّقة: المحافظات الـ٢٧، ه→ة في آخر الكلمة (ما عدا «الله» و«طه»)، عبدال→عبد ال، ابو→أبو، الأرقام العربية بتتحول إنجليزي، وأي خانة فاضية بتتحفظ فاضية وتتعرض «—».</div>
      </div>
      <div class="imp-card">
        <div class="imp-h">آخر عمليات الاستيراد</div>
        <div class="ct-wrap">${pastHtml}</div>
        ${S.pastErr ? `<div class="imp-warn">${esc(S.pastErr)}</div>` : ''}
      </div>
      ${blocks}
    </div>`;
  }

  function mapBody(S) {
    const m = S.mapping;
    const opts = (sel) => `<option value="-1">— مش موجود —</option>` +
      S.headers.map((h, i) => `<option value="${i}"${sel === i ? ' selected' : ''}>${esc(h || ('عمود ' + (i + 1)))}</option>`).join('');
    const rowsHtml = FIELDS.map(([k, label]) => {
      const need = k === 'full_name';
      return `<div class="imp-maprow${need ? ' req' : ''}">
        <div class="lb">${esc(label)}${need ? ' <b>*</b>' : ''}</div>
        <select data-map="${k}">${opts(m[k])}</select>
      </div>`;
    }).join('');

    const prev = S.cleaned.slice(0, 10).map(c => {
      const isDup = S.dupRows.some(d => d.inc === c);
      return `<tr class="${isDup ? 'dupline' : ''}">
        <td class="num">${c._row}</td>
        <td>${esc(c.full_name)}</td>
        <td dir="ltr" class="num">${esc(c.phone || '—')}</td>
        <td>${esc(c.governorate_clean || '—')}</td>
        <td>${esc(c.batch || '—')}</td>
        <td class="num">${c.deposit_amount == null ? '—' : esc(String(c.deposit_amount))}</td>
        <td class="num">${c.total_paid ? esc(String(c.total_paid)) : '—'}</td>
        <td>${isDup ? '<span class="dt-st warn">مكرر</span>' : '<span class="dt-st ok">جديد</span>'}</td>
      </tr>`;
    }).join('');

    const dupHtml = S.dupRows.length ? `
      <div class="imp-card">
        <div class="imp-h">صفوف مكررة — راجعها قبل الدمج (${S.dupRows.length})</div>
        <div class="imp-p">المطابقة بالرقم القومي، أو المحمول، أو الاسم. الافتراضي إنها تتخطى. لو عايز تحدّث السجل الموجود بالبيانات الجديدة، غيّر الاختيار لـ«تحديث».</div>
        <div class="ct-wrap" style="max-height:340px;overflow:auto">
          <table class="ct"><thead><tr><th>صف الملف</th><th>الاسم في الملف</th><th>المحمول</th><th>السجل الموجود</th><th>سبب التطابق</th><th>القرار</th></tr></thead>
          <tbody>${S.dupRows.map((d, i) => `<tr>
            <td class="num">${d.row}</td>
            <td>${esc(d.inc.full_name)}</td>
            <td dir="ltr" class="num">${esc(d.inc.phone || '—')}</td>
            <td>${d.match.source_row != null ? '<span class="muted">#' + esc(String(d.match.source_row)) + '</span> ' : ''}${esc(d.match.full_name || '')}</td>
            <td>${esc(d.why)}</td>
            <td><select data-dup="${i}">
              <option value="skip"${d.act === 'skip' ? ' selected' : ''}>تخطي</option>
              <option value="update"${d.act === 'update' ? ' selected' : ''}>تحديث الموجود</option>
            </select></td>
          </tr>`).join('')}</tbody></table>
        </div>
        <div class="imp-dupbar">
          <button class="dt-btn" data-act="imp-dup-all" data-v="skip">كل المكرر: تخطي</button>
          <button class="dt-btn" data-act="imp-dup-all" data-v="update">كل المكرر: تحديث</button>
        </div>
      </div>` : '';

    const updCount = S.dupRows.filter(d => d.act === 'update').length;

    return `<div class="imp-wrap">
      <div class="imp-card">
        <div class="imp-top">
          <div>
            <div class="imp-h">${esc(S.fileName)}</div>
            <div class="imp-p">شيت «${esc(S.sheet || '')}» · صف العناوين رقم <input type="number" id="imphdr" value="${headerRowIndex(S) + 1}" min="1" max="20" class="imp-mini"> · الأعمدة: ${S.headers.length}</div>
          </div>
          <button class="dt-btn" data-act="imp-reset">ملف تاني</button>
        </div>
        <div class="imp-stats">
          ${stat('صفوف في الملف', S.total)}
          ${stat('جديد', S.news.length, 'ok')}
          ${stat('مكرر', S.dupRows.length, 'warn')}
          ${stat('فيه خطأ', S.errs.length, S.errs.length ? 'bad' : '')}
        </div>
      </div>
      <div class="imp-card">
        <div class="imp-h">ربط الأعمدة</div>
        <div class="imp-p">النظام ربط الأعمدة لوحده. راجعها وغيّر أي حاجة غلط.</div>
        <div class="imp-map">${rowsHtml}</div>
        <div class="imp-mapfoot">
          <label>الجامعة: <select id="impuni">
            <option value="">— بدون —</option>
            ${(A.state.universities || []).map(u => `<option value="${u.id}"${S.uni === u.id ? ' selected' : ''}>${esc(u.name || u.slug)}</option>`).join('')}
          </select></label>
          <label>الدفعة (لو مش موجودة في الملف): <input id="impbatch" value="${esc(S.batch || '')}" placeholder="2017-2018"></label>
        </div>
      </div>
      <div class="imp-card">
        <div class="imp-h">معاينة بعد التنظيف (أول ${Math.min(10, S.cleaned.length)} من ${S.cleaned.length})</div>
        <div class="ct-wrap"><table class="ct"><thead><tr><th>صف</th><th>الاسم</th><th>المحمول</th><th>المحافظة</th><th>الدفعة</th><th>المقدم</th><th>إجمالي المدفوع</th><th>الحالة</th></tr></thead><tbody>${prev || '<tr><td colspan="8" class="muted">مفيش صفوف</td></tr>'}</tbody></table></div>
      </div>
      ${dupHtml}
      ${S.errs.length ? `<div class="imp-card"><div class="imp-h">صفوف فيها خطأ (${S.errs.length})</div>
        <div class="imp-p">${S.errs.slice(0, 30).map(e => 'صف ' + e.row + ': ' + esc(e.reason)).join(' · ')}${S.errs.length > 30 ? ' …' : ''}</div></div>` : ''}
      <div class="imp-save">
        <button class="dt-btn primary" data-act="imp-save" ${S.busy || (!S.news.length && !updCount) ? 'disabled' : ''}>
          ${S.busy ? 'بيحفظ…' : 'احفظ ' + S.news.length + ' صف جديد' + (updCount ? ' + تحديث ' + updCount : '')}
        </button>
        <div class="imp-prog" id="impprog"></div>
      </div>
    </div>`;
  }

  function doneBody(S) {
    const r = S.result || {};
    return `<div class="imp-wrap"><div class="imp-card">
      <div class="imp-h">خلص الاستيراد</div>
      <div class="imp-stats">
        ${stat('صفوف في الملف', r.rows_total == null ? '—' : r.rows_total)}
        ${stat('اتضاف جديد', r.rows_new == null ? 0 : r.rows_new, 'ok')}
        ${stat('اتحدّث موجود', r.rows_upd == null ? 0 : r.rows_upd, 'warn')}
        ${stat('اتخطى (مكرر)', r.rows_dup == null ? 0 : r.rows_dup)}
        ${stat('صفوف فيها خطأ', r.rows_err == null ? 0 : r.rows_err, r.rows_err ? 'bad' : '')}
      </div>
      <div class="imp-p" style="margin-top:10px">اتسجل في سجل التدقيق: ${esc(A.state.user ? A.state.user.email : '')} · ${esc(new Date().toLocaleString('ar-EG'))}</div>
      <div class="imp-mapfoot" style="margin-top:12px">
        <button class="dt-btn primary" data-act="imp-again">استيراد ملف تاني</button>
        <a class="dt-btn" href="#/m">افتح الجدول</a>
      </div>
    </div></div>`;
  }

  function view() {
    const S = st();
    if (!A.isAdmin()) return MF.shell('imp', '<b>استيراد</b>', '<div class="imp-wrap"><div class="imp-card"><div class="imp-h">الصفحة دي للمدير بس</div></div></div>');
    let body;
    if (S.stage === 'done') body = doneBody(S);
    else if (S.stage === 'map') body = mapBody(S);
    else body = pickBody(S);
    return MF.shell('imp', '<b>استيراد كشوفات</b>', body);
  }

  V.importScreen = view;

  /* ---------------- التحميل ---------------- */
  function loadPast() {
    const S = st();
    if (S.past || S._pastLoading) return;
    S._pastLoading = true;
    A.sb.from('tr_imports').select('*').order('uploaded_at', { ascending: false }).limit(25).then(r => {
      S._pastLoading = false;
      if (r.error) { S.pastErr = 'مش قادر أقرا سجل الاستيراد: ' + r.error.message; S.past = []; }
      else S.past = r.data || [];
      if (/^#\/import$/.test(location.hash)) A.render();
    });
  }

  function recompute() {
    const S = st();
    build(S);
    matchAll(S);
  }

  /* ---------------- الأحداث ---------------- */
  document.addEventListener('change', async function (ev) {
    const t = ev.target;

    if (t.id === 'impfile') {
      const file = t.files && t.files[0];
      if (!file) return;
      const S = st();
      A.toast('بقرا الملف…');
      try {
        const { aoa, sheet } = await parseFile(file);
        S.aoa = aoa; S.sheet = sheet; S.fileName = file.name; S.headerRow = 0;
        detectMapping(S);
        if (!MF.state.rows) { try { await MF.load(); } catch (e) {} }
        recompute();
        S.stage = 'map';
        A.render();
      } catch (e) { A.toast(e.message, true); }
      return;
    }

    if (t.id === 'imphdr') {
      const S = st();
      const n = Number(t.value);
      if (n > 0) { S.headerRow = n; detectMapping(S); recompute(); A.render(); }
      return;
    }

    if (t.id === 'impuni') {
      const S = st(); S.uni = t.value || '';
      S.uniName = t.selectedOptions && t.selectedOptions[0] ? t.selectedOptions[0].textContent : '';
      recompute(); A.render();
      return;
    }

    if (t.id === 'impbatch') {
      const S = st(); S.batch = squash(t.value);
      recompute();
      return;
    }

    if (t.dataset && t.dataset.map) {
      const S = st();
      const k = t.dataset.map;
      const v = Number(t.value);
      if (v < 0) delete S.mapping[k]; else S.mapping[k] = v;
      recompute(); A.render();
      return;
    }

    if (t.dataset && t.dataset.dup !== undefined) {
      const S = st();
      const i = Number(t.dataset.dup);
      if (S.dupRows[i]) { S.dupRows[i].act = t.value; A.render(); }
      return;
    }
  });

  document.addEventListener('click', async function (ev) {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const S = st();

    if (act === 'imp-reset' || act === 'imp-again') {
      IMP.s = null;
      loadPast();
      A.render();
      return;
    }

    if (act === 'imp-dup-all') {
      const v = el.dataset.v;
      S.dupRows.forEach(d => { d.act = v; });
      A.render();
      return;
    }

    if (act === 'imp-save') {
      if (!A.isAdmin()) return A.toast('الاستيراد للمدير بس', true);
      if (S.busy) return;
      const ups = S.dupRows.filter(d => d.act === 'update');
      if (!S.news.length && !ups.length) return A.toast('مفيش حاجة تتحفظ', true);
      S.busy = true; S.prog = 0;
      const prog = document.getElementById('impprog');
      el.disabled = true;
      el.textContent = 'بيحفظ…';
      let added = 0, updated = 0;
      try {
        for (let i = 0; i < S.news.length; i += CHUNK) {
          const part = S.news.slice(i, i + CHUNK).map(c => { const o = Object.assign({}, c); delete o._row; return o; });
          const r = await A.sb.from('tr_trainees').insert(part);
          if (r.error) throw new Error(r.error.message);
          added += part.length;
          if (prog) prog.textContent = 'اتحفظ ' + added + ' من ' + S.news.length;
        }
        for (const d of ups) {
          const patch = patchFor(d);
          if (!Object.keys(patch).length) continue;
          const r = await A.sb.from('tr_trainees').update(patch).eq('id', d.match.id);
          if (r.error) throw new Error(r.error.message);
          updated++;
          if (prog) prog.textContent = 'اتحدّث ' + updated + ' سجل';
        }
        const rec = {
          file_name: S.fileName,
          rows_total: S.total,
          rows_new: added,
          rows_dup: S.dupRows.length,
          rows_upd: updated,
          rows_err: S.errs.length,
          note: (S.uniName || '') + (S.batch ? ' — دفعة ' + S.batch : ''),
          uploader_email: (A.state.user && A.state.user.email) || null
        };
        const ir = await A.sb.from('tr_imports').insert(rec);
        if (ir.error) A.toast('اتحفظت البيانات بس سجل الاستيراد ما اتكتبش: ' + ir.error.message, true);
        S.result = rec;
        S.stage = 'done';
        MF.state.rows = null; MF._p = null;
        try { await MF.load(); } catch (e) {}
        A.toast('خلص الاستيراد — ' + added + ' جديد' + (updated ? ' و' + updated + ' تحديث' : ''));
      } catch (e) {
        A.toast(e.message, true);
        el.disabled = false;
        el.textContent = 'حاول تاني';
      }
      S.busy = false;
      A.render();
      return;
    }
  });

  /* ---------------- الشيل ---------------- */
  const prevAfter = V.afterRender;
  V.afterRender = function (m) {
    if (prevAfter) prevAfter(m);
    if (/^#\/import$/.test(location.hash || '')) {
      document.body.classList.add('console-mode');
      loadPast();
    }
  };
})();
