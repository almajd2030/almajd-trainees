/* قاعدة بيانات متدربي مؤسسة المجد — النواة */
(function () {
  'use strict';

  const CFG = {
    url: 'https://lqsfohecdodmfmahfbjj.supabase.co',
    key: 'sb_publishable_g9eveZb7xJU1dzShUi8Nmw_rpcmbiyH'
  };

  const sb = window.supabase.createClient(CFG.url, CFG.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  const App = window.App = {
    sb,
    state: {
      user: null,
      settings: null,
      trainees: [],
      courses: [],
      enrollments: [],
      payments: [],
      certs: [],
      admins: [],
      audit: [],
      role: null,
      blocked: false,
      loadedAt: null,
      offline: !navigator.onLine,
      q: '',
      filterGov: '',
      filterCourse: '',
      tab: 'info'
    }
  };

  /* ---------------- helpers ---------------- */
  const esc = App.esc = function (s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };

  const AR_MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و', 'ة': 'ه' };
  App.norm = function (s) {
    if (!s) return '';
    return String(s)
      .replace(/[\u064B-\u0652\u0670\u0640\u200e\u200f]/g, '')
      .replace(/[أإآٱىئةؤ]/g, c => AR_MAP[c] || c)
      .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0))
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  };

  App.fmtDate = function (iso) {
    if (!iso) return '—';
    const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
    if (isNaN(d)) return '—';
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  };
  App.today = function () {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  App.money = function (n) {
    const v = Number(n || 0);
    return v.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ج.م';
  };
  App.num = function (n) { return Number(n || 0); };

  App.toast = function (msg, isErr) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast' + (isErr ? ' err' : '');
    t.hidden = false;
    clearTimeout(App._toastT);
    App._toastT = setTimeout(() => { t.hidden = true; }, 3200);
  };

  App.go = function (hash) {
    if (location.hash === hash) App.render();
    else location.hash = hash;
  };

  /* ---------------- lookups ---------------- */
  App.traineeById = id => App.state.trainees.find(t => t.id === id) || null;
  App.courseById = id => App.state.courses.find(c => c.id === id) || null;
  App.isAdmin = () => App.state.role === 'owner' || App.state.role === 'admin';
  App.roleLabel = () => ({ owner: 'مدير عام', admin: 'مدير', staff: 'موظف' }[App.state.role] || '');
  App.roleShort = () => ({ owner: 'مدير', admin: 'مدير', staff: 'موظف' }[App.state.role] || '');
  App.enrollmentsOf = tid => App.state.enrollments.filter(e => e.trainee_id === tid);
  App.paymentsOf = tid => App.state.payments.filter(p => p.trainee_id === tid);
  App.certsOf = tid => {
    const ids = App.enrollmentsOf(tid).map(e => e.id);
    return App.state.certs.filter(c => ids.includes(c.enrollment_id));
  };
  App.paidForEnrollment = eid => App.state.payments.filter(p => p.enrollment_id === eid).reduce((s, p) => s + App.num(p.amount), 0);
  App.paidForTrainee = tid => App.paymentsOf(tid).reduce((s, p) => s + App.num(p.amount), 0);

  App.courseStats = function (courseId) {
    const enrs = App.state.enrollments.filter(e => e.course_id === courseId);
    const due = enrs.reduce((s, e) => s + App.num(e.fee_due), 0);
    const paid = App.state.payments.filter(p => enrs.some(e => e.id === p.enrollment_id)).reduce((s, p) => s + App.num(p.amount), 0);
    return { count: enrs.length, due, paid, rest: due - paid };
  };

  App.totals = function () {
    const st = App.state.stats || {};
    const due = App.state.enrollments.reduce((s, e) => s + App.num(e.fee_due), 0);
    const paid = App.state.payments.reduce((s, p) => s + App.num(p.amount), 0);
    return {
      trainees: st.trainees != null ? st.trainees : (App.state.trainees || []).length,
      courses: st.courses != null ? st.courses : App.state.courses.length,
      due, paid, rest: due - paid,
      certs: st.certs != null ? st.certs : App.state.certs.length,
      menoufiaPaid: st.paid || 0,
      menoufiaRest: st.remaining || 0
    };
  };

  /* ---------------- data ---------------- */
  const PAGE = 1000;
  async function fetchAll(table, order) {
    let out = [], from = 0;
    for (;;) {
      let q = sb.from(table).select('*').range(from, from + PAGE - 1);
      if (order) q = q.order(order, { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      out = out.concat(data || []);
      if (!data || data.length < PAGE) break;
      from += PAGE;
    }
    return out;
  }

  App.loadAll = async function () {
    if (!App.state.role) {
      const r = await sb.rpc('tr_my_role');
      App.state.role = r.error ? null : (r.data || null);
    }
    const [settings, courses, enrollments, payments, certs] = await Promise.all([
      sb.from('tr_settings').select('*').eq('id', 1).maybeSingle(),
      fetchAll('tr_courses', 'created_at'),
      fetchAll('tr_enrollments', 'created_at'),
      fetchAll('tr_payments', 'created_at'),
      fetchAll('tr_certificates', 'created_at')
    ]);
    if (settings.error) throw settings.error;
    App.state.settings = settings.data || { id: 1 };
    App.state.courses = courses;
    App.state.enrollments = enrollments;
    App.state.payments = payments;
    App.state.certs = certs;
    // المتدربون: بيتحملوا صفحة بصفحة من السيرفر (7492 صف)
    const st = await sb.from('tr_stats_v').select('*').maybeSingle();
    App.state.stats = st.error ? null : st.data;
    if (App.isAdmin()) {
      try {
        App.state.admins = await fetchAll('tr_admins');
        const a = await sb.from('tr_audit_log').select('*').order('ts', { ascending: false }).limit(300);
        App.state.audit = a.data || [];
      } catch (e) { /* السجل للمدير بس */ }
    }
    App.state.loadedAt = new Date();
  };

  /* مفيش أي كاش لبيانات المتدربين على الجهاز: البيانات بتتقرأ من السيرفر بجلسة مسجّلة فقط */
  function restoreCache() {
    try { localStorage.removeItem('mjd_tr_cache'); } catch (e) {}
    return false;
  }

  /* ---------------- mutations ---------------- */
  async function must(promise) {
    const { data, error } = await promise;
    if (error) throw new Error(error.message || 'خطأ غير معروف');
    return data;
  }

  App.saveTrainee = async function (payload, id) {
    const row = Object.assign({}, payload);
    if (id) {
      const data = await must(sb.from('tr_trainees').update(row).eq('id', id).select().single());
      const i = App.state.trainees.findIndex(t => t.id === id);
      if (i >= 0) App.state.trainees[i] = data;
      return data;
    }
    const data = await must(sb.from('tr_trainees').insert(row).select().single());
    App.state.trainees.push(data);
    App.state.trainees.sort((a, b) => String(a.code || '').localeCompare(String(b.code || ''), 'ar', { numeric: true }));
    return data;
  };

  App.deleteTrainee = async function (id) {
    await must(sb.from('tr_trainees').delete().eq('id', id));
    App.state.trainees = App.state.trainees.filter(t => t.id !== id);
    App.state.enrollments = App.state.enrollments.filter(e => e.trainee_id !== id);
    App.state.payments = App.state.payments.filter(p => p.trainee_id !== id);
  };

  App.saveCourse = async function (payload, id) {
    if (id) {
      const data = await must(sb.from('tr_courses').update(payload).eq('id', id).select().single());
      const i = App.state.courses.findIndex(c => c.id === id);
      if (i >= 0) App.state.courses[i] = data;
      return data;
    }
    const data = await must(sb.from('tr_courses').insert(payload).select().single());
    App.state.courses.push(data);
    return data;
  };

  App.deleteCourse = async function (id) {
    await must(sb.from('tr_courses').delete().eq('id', id));
    App.state.courses = App.state.courses.filter(c => c.id !== id);
    App.state.enrollments = App.state.enrollments.filter(e => e.course_id !== id);
  };

  App.enroll = async function (payload) {
    const data = await must(sb.from('tr_enrollments').insert(payload).select().single());
    App.state.enrollments.push(data);
    return data;
  };

  App.updateEnrollment = async function (id, patch) {
    const data = await must(sb.from('tr_enrollments').update(patch).eq('id', id).select().single());
    const i = App.state.enrollments.findIndex(e => e.id === id);
    if (i >= 0) App.state.enrollments[i] = data;
    return data;
  };

  App.deleteEnrollment = async function (id) {
    await must(sb.from('tr_enrollments').delete().eq('id', id));
    App.state.enrollments = App.state.enrollments.filter(e => e.id !== id);
    App.state.payments = App.state.payments.map(p => p.enrollment_id === id ? Object.assign({}, p, { enrollment_id: null }) : p);
    App.state.certs = App.state.certs.filter(c => c.enrollment_id !== id);
  };

  App.addPayment = async function (payload) {
    const data = await must(sb.from('tr_payments').insert(payload).select().single());
    App.state.payments.push(data);
    return data;
  };

  App.deletePayment = async function (id) {
    await must(sb.from('tr_payments').delete().eq('id', id));
    App.state.payments = App.state.payments.filter(p => p.id !== id);
  };

  App.markAttendance = async function (enrollmentId, present) {
    const e = App.state.enrollments.find(x => x.id === enrollmentId);
    if (!e) throw new Error('التسجيل مش موجود');
    const existing = await must(sb.from('tr_attendance').select('session_no').eq('enrollment_id', enrollmentId).order('session_no', { ascending: false }).limit(1));
    const next = (existing && existing[0] ? existing[0].session_no : 0) + 1;
    const { error } = await sb.from('tr_attendance').insert({
      enrollment_id: enrollmentId, session_no: next, session_date: App.today(), present: present
    });
    if (error) throw new Error(error.message);
    return next;
  };

  App.attendanceOf = async function (enrollmentId) {
    return await must(sb.from('tr_attendance').select('*').eq('enrollment_id', enrollmentId).order('session_no'));
  };

  App.saveSettings = async function (patch) {
    const data = await must(sb.from('tr_settings').update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq('id', 1).select().single());
    App.state.settings = data;
    return data;
  };

  App.issueCertificate = async function (enrollmentId) {
    const e = App.state.enrollments.find(x => x.id === enrollmentId);
    if (!e) throw new Error('التسجيل مش موجود');
    const t = App.traineeById(e.trainee_id);
    const c = App.courseById(e.course_id);
    if (!t || !c) throw new Error('بيانات ناقصة');
    const year = new Date().getFullYear();
    const seq = String(App.state.certs.length + 1).padStart(4, '0');
    const serial = 'MJD-' + year + '-' + seq;
    const snapshot = {
      trainee_name: t.full_name, code: t.code, course: c.name,
      sessions: e.total_sessions || c.total_sessions || null,
      issuer: App.state.settings.cert_issuer, university: App.state.settings.cert_university,
      center: App.state.settings.center_name, signer: App.state.settings.cert_signer_name,
      signer_title: App.state.settings.cert_signer_title
    };
    const data = await must(sb.from('tr_certificates').insert({
      enrollment_id: enrollmentId, serial, issued_on: App.today(), snapshot
    }).select().single());
    App.state.certs.push(data);
    return data;
  };

  App.createStaff = async function (email, password, name, role) {
    const { data, error } = await sb.rpc('tr_create_staff', {
      p_email: email, p_password: password, p_name: name || null, p_role: role || 'staff'
    });
    if (error) throw new Error(error.message || 'مش قادر أضيف الموظف');
    App.state.admins = await fetchAll('tr_admins');
    return data;
  };

  App.setStaffRole = async function (userId, role) {
    await must(sb.from('tr_admins').update({ role }).eq('user_id', userId));
    App.state.admins = await fetchAll('tr_admins');
  };

  App.removeStaff = async function (userId) {
    await must(sb.from('tr_admins').delete().eq('user_id', userId));
    App.state.admins = await fetchAll('tr_admins');
  };

  App.refreshAudit = async function () {
    const a = await must(sb.from('tr_audit_log').select('*').order('ts', { ascending: false }).limit(300));
    App.state.audit = a;
    return a;
  };

  App.exportCSV = function (rows, filename) {
    if (!rows || !rows.length) { App.toast('مفيش بيانات للتصدير', true); return; }
    const keys = Object.keys(rows[0]);
    const esc2 = v => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = '\ufeff' + [keys.join(',')].concat(rows.map(r => keys.map(k => esc2(r[k])).join(','))).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  };

  /* ---------------- auth ---------------- */
  App.signIn = async function (email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'الإيميل أو كلمة السر غلط' : error.message);
    App.state.user = data.user;
    const r = await sb.rpc('tr_my_role');
    App.state.role = r.error ? null : (r.data || null);
    if (!App.state.role) {
      /* مش أدمن: منعملش signOut — الجلسة مشتركة مع تطبيق تاني على نفس الدومين */
      App.state.blocked = true;
      App.render();
      throw new Error('الحساب ده مش مصرح له بالدخول على قاعدة المتدربين.');
    }
    App.state.loginNotice = '';
    sb.rpc('tr_log_login').then(() => {}, () => {});
    return data.user;
  };
  App.signOut = async function () {
    await sb.auth.signOut();
    App.state.user = null;
    App.state.role = null;
    App.state.blocked = false;
    App.state.audit = [];
    App.state.admins = [];
    localStorage.removeItem('mjd_tr_cache');
    App.go('#/login');
  };
  const USERNAMES = { 'mahmoud': 'sunaae2almajd@gmail.com', 'محمود': 'sunaae2almajd@gmail.com' };

  App.resolveLogin = function (v) {
    const s0 = String(v || '').trim();
    if (!s0) return '';
    if (s0.indexOf('@') > -1) return s0;
    const k = s0.toLowerCase().replace(/[أإآ]/g, 'ا');
    return USERNAMES[k] || '';
  };

  App.resetPassword = async function (email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) {
      if (/rate limit|too many|only request this/i.test(error.message)) {
        throw new Error('اتبعتت رسائل كتير في وقت قصير. استنى حوالي ساعة وجرب تاني، أو كلّم المدير.');
      }
      throw new Error(error.message);
    }
  };

  App.updatePassword = async function (pw) {
    const { error } = await sb.auth.updateUser({ password: pw });
    if (error) {
      if (/rate limit|too many/i.test(error.message)) throw new Error('محاولات كتير — استنى شوية وجرب تاني.');
      throw new Error(error.message);
    }
    App.state.recovery = false;
    const r = await sb.rpc('tr_my_role');
    App.state.role = r.error ? null : (r.data || null);
  };

  /* ---------------- router ---------------- */
  const routes = [];
  App.route = (re, fn) => routes.push([re, fn]);

  App.render = function () {
    const root = document.getElementById('root');
    const hash = location.hash || '#/';
    if (App.state.recovery) {
      root.innerHTML = window.Views.recovery();
      if (window.Views.afterRender) window.Views.afterRender([]);
      return;
    }
    if (App.state.blocked) {
      root.innerHTML = window.Views.blocked();
      if (window.Views.afterRender) window.Views.afterRender([]);
      return;
    }
    if (!App.state.user) {
      root.innerHTML = window.Views.login();
      if (window.Views.afterRender) window.Views.afterRender([]);
      return;
    }
    for (const [re, fn] of routes) {
      const m = hash.match(re);
      if (m) { root.innerHTML = fn(m); window.Views.afterRender && window.Views.afterRender(m); return; }
    }
    root.innerHTML = window.Views.dashboard();
    window.Views.afterRender && window.Views.afterRender([]);
  };

  /* ---------------- boot ---------------- */
  App.cleanUrl = function () {
    try {
      if (location.search && /(email|password)=/.test(location.search)) {
        history.replaceState(null, '', location.pathname + (location.hash || ''));
      }
    } catch (e) {}
  };

  App.boot = async function () {
    App.cleanUrl();
    /* لينك استرجاع كلمة السر: التوكن بييجي في الهاش */
    const hh = location.hash || '';
    /* لينك استرجاع منتهي أو مستخدم: سوبابيز بيرجّع error في الهاش */
    if (/error=/.test(hh) && /(otp_expired|access_denied|invalid|expired)/.test(hh)) {
      App.state.recoveryError = 'اللينك انتهى أو اتستخدم قبل كده، اطلب لينك جديد.';
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }
    if (/access_token=/.test(hh) && /type=recovery/.test(hh)) {
      const q = new URLSearchParams(hh.replace(/^#/, ''));
      const at = q.get('access_token'), rt = q.get('refresh_token') || '';
      try {
        const r = await sb.auth.setSession({ access_token: at, refresh_token: rt });
        if (r.error) throw r.error;
        App.state.recovery = true;
        App.state.recoveryError = '';
        App.state.user = r.data.user || null;
      } catch (e) {
        App.state.recoveryError = 'لينك الاسترجاع انتهت صلاحيته أو اتستخدم قبل كده. اطلب لينك جديد.';
      }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    window.addEventListener('online', () => { App.state.offline = false; App.render(); });
    window.addEventListener('offline', () => { App.state.offline = true; App.render(); });
    window.addEventListener('hashchange', () => App.render());

    const { data } = await sb.auth.getSession();
    const session = data && data.session;
    if (!session) {
      restoreCache();
      App.state.user = null;
      App.render();
      return;
    }
    App.state.user = session.user;
    document.getElementById('root').innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    try {
      const r = await sb.rpc('tr_my_role');
      App.state.role = r.error ? null : (r.data || null);
    } catch (e) { App.state.role = null; }
    if (!App.state.role) {
      /* جلسة موجودة بس مش أدمن: نسيب الجلسة زي ما هي (مشتركة مع تطبيق تاني) ونمنع الداتا */
      restoreCache();
      App.state.blocked = true;
      App.render();
      return;
    }
    try {
      await App.loadAll();
    } catch (e) {
      restoreCache();
      App.toast('مش قادر أحدّث البيانات دلوقتي: ' + e.message, true);
    }
    App.render();
  };

  sb.auth.onAuthStateChange((evt, session) => {
    if (evt === 'SIGNED_OUT') { App.state.user = null; App.render(); }
  });

})();
