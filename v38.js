/* CRM Super App v43 — Interactive Customer 360, Follow-Up, Applications & Data Audit */
(function () {
  if (window.__v38Initialized) return;
  window.__v38Initialized = true;

  const $ = id => document.getElementById(id);
  const STAGES = ['DRAF', 'DOKUMEN', 'ANALISIS', 'PENGAJUAN', 'DISETUJUI', 'DIREALISASI', 'DITOLAK', 'BATAL'];
  const NEXT_STAGE_MAP = {
    DRAF: 'DOKUMEN',
    DOKUMEN: 'ANALISIS',
    ANALISIS: 'PENGAJUAN',
    PENGAJUAN: 'DISETUJUI',
    DISETUJUI: 'DIREALISASI'
  };

  let state = { customers: [], tasks: [], applications: [], kpi: {} };
  let activeSegment = 'SEMUA';
  let activeAppStatusFilter = 'SEMUA';
  let currentProfileCustomerId = '';

  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n) || 0);
  const cleanWa = hp => {
    let p = String(hp || '').replace(/\D/g, '');
    if (!p) return '';
    if (p.startsWith('0')) return '62' + p.slice(1);
    if (p.startsWith('8')) return '62' + p;
    return p;
  };
  const toast = (msg, ok = true) => {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, ok ? 'success' : 'error');
    }
    const el = $('v38Status');
    if (el) {
      el.textContent = msg;
      el.className = 'rounded-xl p-3 text-xs font-bold ' + (ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200');
      el.classList.remove('hidden');
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.add('hidden'), 5000);
    }
  };

  function renderKpis() {
    const kpiBox = $('v38Kpis');
    if (!kpiBox) return;
    const items = [
      { label: 'Profil Nasabah', val: state.kpi.customers || 0, icon: 'fa-users', tone: 'text-blue-700 bg-blue-50', click: "document.getElementById('v38CustomerSearch')?.focus()" },
      { label: 'Follow-Up Aktif', val: state.kpi.openFollowUps || 0, icon: 'fa-calendar-check', tone: 'text-amber-700 bg-amber-50', click: "document.getElementById('v38Tasks')?.scrollIntoView({behavior:'smooth',block:'center'})" },
      { label: 'Terlambat', val: state.kpi.overdueFollowUps || 0, icon: 'fa-clock', tone: (state.kpi.overdueFollowUps > 0 ? 'text-rose-700 bg-rose-50' : 'text-emerald-700 bg-emerald-50'), click: "document.getElementById('v38Tasks')?.scrollIntoView({behavior:'smooth',block:'center'})" },
      { label: 'Pengajuan Aktif', val: state.kpi.openApplications || 0, icon: 'fa-folder-open', tone: 'text-indigo-700 bg-indigo-50', click: "document.getElementById('v38Applications')?.scrollIntoView({behavior:'smooth',block:'center'})" }
    ];
    kpiBox.innerHTML = items.map(x => `
      <button type="button" onclick="${x.click}" class="text-left bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:border-blue-400 hover:-translate-y-0.5 transition-all">
        <div class="flex justify-between items-center text-slate-500 text-[11px] font-bold">
          <span>${x.label}</span>
          <span class="w-8 h-8 rounded-xl flex items-center justify-center ${x.tone}"><i class="fa-solid ${x.icon}"></i></span>
        </div>
        <div class="text-2xl font-black text-[#102B46] mt-2">${x.val}</div>
      </button>
    `).join('');
  }

  window.v38Refresh = async function () {
    if (typeof activeUser === 'undefined' || !activeUser.id) return;
    if (window.__v38RefreshPromise) return window.__v38RefreshPromise;
    const list = $('v38Customers');
    if (list) {
      list.innerHTML = '<div class="crm-customer-skeleton" aria-label="Memuat data nasabah"><div class="crm-customer-skeleton-card"></div><div class="crm-customer-skeleton-card"></div><div class="crm-customer-skeleton-card"></div></div>';
    }
    window.__v38RefreshPromise = (async () => {
      try {
        const data = await callGAS('v38GetWorkspace', { userId: activeUser.id });
        state = data || { customers: [], tasks: [], applications: [], kpi: {} };
        renderKpis();
        v38RenderSegmentChips();
        v38RenderCustomers();
        v38RenderTasks();
        v38RenderApplications();
        v38FillCustomerSelects();
        if (activeUser.role === 'ADMIN') {
          $('v38AdminHealthWrap')?.classList.remove('hidden');
          $('v39AdminHealthShortcut')?.classList.remove('hidden');
        } else {
          $('v38AdminHealthWrap')?.classList.add('hidden');
          $('v39AdminHealthShortcut')?.classList.add('hidden');
        }
      } catch (e) {
        toast('Gagal memuat workspace: ' + (e.message || e), false);
        if (list) {
          list.innerHTML = '<div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800"><b>Data belum dapat dimuat.</b><p class="mt-1">Periksa koneksi internet lalu tekan Muat Ulang.</p><button class="mt-3 rounded-lg bg-amber-700 px-3 py-2 text-white font-bold" onclick="v38Refresh()">COBA LAGI</button></div>';
        }
      } finally {
        window.__v38RefreshPromise = null;
      }
    })();
    return window.__v38RefreshPromise;
  };

  window.v38SearchCustomers = function (query) {
    const q = String(query || '').trim().toLocaleLowerCase('id-ID');
    if (q.length < 2) return [];
    const norm = v => String(v == null ? '' : v).toLocaleLowerCase('id-ID');
    return (state.customers || []).filter(c =>
      [c.Nama, c.No_HP, c.Email, c.Alamat, c.Produk_Potensial, c.Owner_Nama, c.Status].some(v => norm(v).includes(q))
    ).slice(0, 80);
  };

  window.v38SetSegment = function (seg) {
    activeSegment = seg || 'SEMUA';
    v38RenderSegmentChips();
    v38RenderCustomers();
  };

  function v38RenderSegmentChips() {
    const box = $('v38SegmentChips');
    if (!box) return;
    const segs = ['SEMUA', 'UMUM', 'PERORANGAN', 'UMKM', 'BADAN USAHA', 'PRIORITAS'];
    box.innerHTML = segs.map(s => {
      const on = activeSegment === s;
      const count = s === 'SEMUA'
        ? (state.customers || []).length
        : (state.customers || []).filter(c => String(c.Segmen || 'UMUM').toUpperCase() === s).length;
      return `<button type="button" onclick="v38SetSegment('${s}')" class="px-3 py-1.5 rounded-full text-[10px] font-extrabold transition-all border ${on ? 'bg-[#102B46] text-white border-[#102B46] shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'}">${s} <span class="opacity-70 ml-0.5">(${count})</span></button>`;
    }).join('');
  }

  window.v38RenderCustomers = function () {
    const box = $('v38Customers');
    if (!box) return;
    const q = ($('v38CustomerSearch')?.value || '').toLowerCase().trim();
    const rows = (state.customers || []).filter(x => {
      if (activeSegment !== 'SEMUA' && String(x.Segmen || 'UMUM').toUpperCase() !== activeSegment) return false;
      if (!q) return true;
      return [x.Nama, x.No_HP, x.Alamat, x.Produk_Potensial, x.Segmen].some(v => String(v || '').toLowerCase().includes(q));
    });
    box.innerHTML = rows.slice(0, 100).map(x => {
      const wa = cleanWa(x.No_HP);
      const waMsg = encodeURIComponent('Halo Bapak/Ibu ' + (x.Nama || '') + ', saya ' + (window.activeUser?.nama || '') + ' dari Bankaltimtara KCP Babulu.');
      const waBtn = wa
        ? `<a href="https://wa.me/${wa}?text=${waMsg}" target="_blank" rel="noopener" title="Chat WhatsApp" class="rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1.5 text-[10px] font-black flex items-center gap-1"><i class="fa-brands fa-whatsapp text-xs"></i> WA</a>`
        : '';
      return `
        <article class="border border-slate-100 hover:border-blue-300 rounded-2xl p-3.5 bg-white transition-all shadow-sm">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1 cursor-pointer" onclick="v38OpenCustomerProfile('${esc(x.Nasabah_ID)}')">
              <div class="flex items-center gap-2 flex-wrap">
                <p class="font-black text-sm text-slate-800 break-words">${esc(x.Nama)}</p>
                <span class="rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[9px] font-extrabold">${esc(x.Segmen || 'UMUM')}</span>
              </div>
              <p class="text-xs text-slate-500 mt-1"><i class="fa-solid fa-phone text-[10px] mr-1 text-slate-400"></i>${esc(x.No_HP || 'No HP belum ada')}</p>
              ${x.Produk_Potensial ? `<p class="text-[10px] text-blue-700 font-bold mt-1 truncate"><i class="fa-solid fa-sparkles mr-1"></i>${esc(x.Produk_Potensial)}</p>` : ''}
            </div>
            <div class="flex flex-col gap-1.5 shrink-0">
              <button type="button" class="rounded-lg bg-[#075AA6] hover:bg-[#054480] text-white px-3 py-1.5 text-[10px] font-black" onclick="v38OpenCustomerProfile('${esc(x.Nasabah_ID)}')"><i class="fa-solid fa-eye mr-1"></i>360°</button>
              <button type="button" class="rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 px-3 py-1.5 text-[10px] font-black" onclick="v38OpenCustomerModal('${esc(x.Nasabah_ID)}')"><i class="fa-solid fa-pen mr-1"></i>EDIT</button>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-slate-100">
            ${waBtn}
            <button type="button" class="rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 px-2.5 py-1.5 text-[10px] font-black" onclick="v38OpenFollowModal('${esc(x.Nasabah_ID)}')"><i class="fa-solid fa-calendar-plus mr-1"></i>FOLLOW-UP</button>
            <button type="button" class="rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1.5 text-[10px] font-black" onclick="v38OpenAppModal('', '${esc(x.Nasabah_ID)}')"><i class="fa-solid fa-file-circle-plus mr-1"></i>PENGAJUAN</button>
          </div>
        </article>`;
    }).join('') || '<div class="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400 font-semibold">Belum ada profil nasabah yang sesuai filter.</div>';
  };

  /* ================= MODALS FOR FORMS (CREATE & EDIT) ================= */
  window.v38OpenCustomerModal = function (id = '') {
    const modal = $('modalV38CustomerForm');
    if (!modal) return;
    const form = $('v38CustomerForm');
    form?.reset();
    $('v38CustId').value = '';
    if (id) {
      const c = (state.customers || []).find(x => String(x.Nasabah_ID) === String(id));
      if (c) {
        $('v38CustModalTitle').innerHTML = '<i class="fa-solid fa-user-pen text-amber-500 mr-2"></i>EDIT PROFIL NASABAH';
        $('v38CustId').value = c.Nasabah_ID || '';
        $('v38CustName').value = c.Nama || '';
        $('v38CustPhone').value = c.No_HP || '';
        $('v38CustEmail').value = c.Email || '';
        $('v38CustSegment').value = c.Segmen || 'UMUM';
        $('v38CustAddress').value = c.Alamat || '';
        $('v38CustPotential').value = c.Produk_Potensial || '';
        $('v38CustNote').value = c.Catatan || '';
      }
    } else {
      $('v38CustModalTitle').innerHTML = '<i class="fa-solid fa-user-plus text-blue-600 mr-2"></i>TAMBAH PROFIL NASABAH';
    }
    modal.classList.remove('hidden');
    setTimeout(() => $('v38CustName')?.focus(), 80);
  };
  window.v38CloseCustomerModal = function () { $('modalV38CustomerForm')?.classList.add('hidden'); };

  window.v38OpenFollowModal = function (customerId = '') {
    const modal = $('modalV38FollowForm');
    if (!modal) return;
    $('v38FollowForm')?.reset();
    v38FillCustomerSelects();
    if (customerId) $('v38FollowCustomer').value = customerId;
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pad = n => String(n).padStart(2, '0');
    $('v38FollowDue').value = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T09:00`;
    modal.classList.remove('hidden');
    setTimeout(() => $('v38FollowProduct')?.focus(), 80);
  };
  window.v38CloseFollowModal = function () { $('modalV38FollowForm')?.classList.add('hidden'); };

  window.v38OpenAppModal = function (appId = '', customerId = '') {
    const modal = $('modalV38AppForm');
    if (!modal) return;
    $('v38ApplicationForm')?.reset();
    v38FillCustomerSelects();
    $('v38AppId').value = '';
    if (appId) {
      const a = (state.applications || []).find(x => String(x.Pengajuan_ID) === String(appId));
      if (a) {
        $('v38AppModalTitle').innerHTML = '<i class="fa-solid fa-file-pen text-amber-500 mr-2"></i>EDIT PENGAJUAN';
        $('v38AppId').value = a.Pengajuan_ID || '';
        $('v38AppCustomer').value = a.Nasabah_ID || '';
        $('v38AppProduct').value = a.Produk || '';
        $('v38AppType').value = a.Jenis_Pengajuan || 'KREDIT';
        $('v38AppStatus').value = a.Status || 'DRAF';
        $('v38AppLimit').value = a.Plafon_Indikatif || 0;
        $('v38AppDocsRequired').value = a.Dokumen_Wajib || 0;
        $('v38AppDocsComplete').value = a.Dokumen_Lengkap || 0;
        $('v38AppNote').value = a.Catatan || '';
      }
    } else {
      $('v38AppModalTitle').innerHTML = '<i class="fa-solid fa-file-circle-plus text-blue-600 mr-2"></i>BUAT PENGAJUAN BARU';
      if (customerId) $('v38AppCustomer').value = customerId;
    }
    modal.classList.remove('hidden');
  };
  window.v38CloseAppModal = function () { $('modalV38AppForm')?.classList.add('hidden'); };

  /* ================= CUSTOMER 360 MODAL (POWERED BY v42GetCustomer360) ================= */
  window.v38OpenCustomerProfile = async function (id) {
    currentProfileCustomerId = String(id || '');
    const cLocal = (state.customers || []).find(x => String(x.Nasabah_ID) === currentProfileCustomerId);
    const modal = $('v38CustomerProfileModal');
    if (!modal) return;

    $('v38ProfileTitle').textContent = cLocal ? cLocal.Nama : 'Memuat Profil...';
    $('v38ProfileTitle').dataset.customerId = currentProfileCustomerId;
    $('v38ProfileSub').textContent = cLocal ? [cLocal.No_HP, cLocal.Segmen, cLocal.Status].filter(Boolean).join(' • ') : 'Mengambil data 360° dari server...';
    $('v38CustomerProfileBody').innerHTML = '<div class="crm-customer-skeleton"><div class="crm-customer-skeleton-card"></div><div class="crm-customer-skeleton-card"></div></div>';
    modal.classList.remove('hidden');

    let full = null;
    try {
      if (navigator.onLine) {
        full = await callGAS('v42GetCustomer360', { userId: activeUser.id, nasabahId: currentProfileCustomerId });
      }
    } catch (e) {
      // Fallback to local state cleanly
    }

    const c = (full && full.customer) || cLocal;
    if (!c) {
      $('v38CustomerProfileBody').innerHTML = '<p class="text-xs text-rose-600 p-4">Profil nasabah tidak ditemukan.</p>';
      return;
    }

    const tasks = (full && full.tasks) || (state.tasks || []).filter(x => String(x.Nasabah_ID) === currentProfileCustomerId);
    const apps = (full && full.applications) || (state.applications || []).filter(x => String(x.Nasabah_ID) === currentProfileCustomerId);
    const activities = (full && full.activity) || [];
    const stageHistory = (full && full.stageHistory) || [];
    const counts = (full && full.counts) || { activity: activities.length, followUps: tasks.length, applications: apps.length, prospects: 0 };

    const wa = cleanWa(c.No_HP);
    const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent('Halo Bapak/Ibu ' + c.Nama + ', saya ' + (activeUser?.nama || '') + ' dari Bankaltimtara.')}` : '';
    const potentials = String(c.Produk_Potensial || '').split(',').map(x => x.trim()).filter(Boolean);
    const card = (title, body) => `<section class="border border-slate-200 rounded-2xl p-4 bg-white"><h3 class="font-black text-xs uppercase tracking-wider text-slate-700 mb-3">${title}</h3>${body}</section>`;
    const list = (arr, fn, empty) => arr.length ? `<div class="space-y-2">${arr.map(fn).join('')}</div>` : `<p class="text-xs text-slate-400">${empty}</p>`;

    $('v38ProfileTitle').textContent = c.Nama || 'Profil Nasabah';
    $('v38ProfileSub').textContent = [c.No_HP || 'Tanpa No HP', c.Segmen || 'UMUM', c.Status || 'AKTIF'].join(' • ');

    $('v38CustomerProfileBody').innerHTML =
      `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div class="rounded-xl bg-blue-50 p-3 text-center"><p class="text-[9px] font-extrabold text-blue-600 uppercase">Aktivitas</p><p class="text-xl font-black text-blue-900">${counts.activity || 0}</p></div>
        <div class="rounded-xl bg-amber-50 p-3 text-center"><p class="text-[9px] font-extrabold text-amber-600 uppercase">Follow-Up</p><p class="text-xl font-black text-amber-900">${counts.followUps || 0}</p></div>
        <div class="rounded-xl bg-indigo-50 p-3 text-center"><p class="text-[9px] font-extrabold text-indigo-600 uppercase">Pengajuan</p><p class="text-xl font-black text-indigo-900">${counts.applications || 0}</p></div>
        <div class="rounded-xl bg-emerald-50 p-3 text-center"><p class="text-[9px] font-extrabold text-emerald-600 uppercase">Prospek</p><p class="text-xl font-black text-emerald-900">${counts.prospects || 0}</p></div>
      </div>` +
      card('INFORMASI NASABAH', `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div><p class="text-[10px] text-slate-400 font-bold">NOMOR HP</p><p class="font-bold">${esc(c.No_HP || '-')} ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="ml-2 inline-block rounded-lg bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-black"><i class="fa-brands fa-whatsapp"></i> CHAT</a>` : ''}</p></div>
          <div><p class="text-[10px] text-slate-400 font-bold">EMAIL</p><p class="font-bold break-words">${esc(c.Email || '-')}</p></div>
          <div class="sm:col-span-2"><p class="text-[10px] text-slate-400 font-bold">ALAMAT</p><p>${esc(c.Alamat || '-')}</p></div>
          <div><p class="text-[10px] text-slate-400 font-bold">SEGMEN</p><p class="font-bold">${esc(c.Segmen || 'UMUM')}</p></div>
          <div><p class="text-[10px] text-slate-400 font-bold">PIC / OWNER</p><p class="font-bold">${esc(c.Owner_Nama || '-')}</p></div>
          <div class="sm:col-span-2"><p class="text-[10px] text-slate-400 font-bold">CATATAN</p><p>${esc(c.Catatan || '-')}</p></div>
        </div>
        <div class="mt-3 pt-3 border-t border-slate-100">
          <button type="button" onclick="v38CloseCustomerProfile(); v38OpenCustomerModal('${esc(c.Nasabah_ID)}')" class="rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 px-3 py-2 text-[11px] font-black"><i class="fa-solid fa-pen mr-1"></i> EDIT PROFIL NASABAH</button>
        </div>
      `) +
      card('PRODUK POTENSIAL', potentials.length
        ? `<div class="flex flex-wrap gap-2">${potentials.map(x => `<span class="rounded-full bg-blue-50 text-blue-800 px-3 py-1.5 text-xs font-bold">${esc(x)}</span>`).join('')}</div>`
        : '<p class="text-xs text-slate-400">Belum ada produk potensial dicatat.</p>') +
      card(`FOLLOW-UP (${tasks.length})`, list(tasks, t => `
        <div class="rounded-xl bg-slate-50 p-3 flex justify-between items-start gap-2">
          <div>
            <p class="font-bold text-sm">${esc(t.Produk || 'Produk belum ditentukan')} <span class="text-[10px] font-black px-2 py-0.5 rounded-full ${t.Status === 'SELESAI' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">${esc(t.Status || 'OPEN')}</span></p>
            <p class="text-xs text-slate-500 mt-1">${esc(t.Jadwal || '-')} • ${esc(t.Prioritas || 'NORMAL')}</p>
            ${t.Hasil ? `<p class="text-xs text-emerald-700 font-semibold mt-1">Hasil: ${esc(t.Hasil)}</p>` : ''}
            ${t.Catatan ? `<p class="text-xs text-slate-600 mt-1">${esc(t.Catatan)}</p>` : ''}
          </div>
          ${t.Status !== 'SELESAI' ? `<button type="button" onclick="v38CloseCustomerProfile(); v38OpenCompleteModal('${esc(t.FollowUp_ID)}')" class="shrink-0 rounded-lg bg-emerald-600 text-white px-2.5 py-1.5 text-[10px] font-black">SELESAI</button>` : ''}
        </div>`, 'Belum ada agenda follow-up.')) +
      card(`PENGAJUAN TERKAIT (${apps.length})`, list(apps, a => `
        <div class="rounded-xl bg-slate-50 p-3">
          <div class="flex justify-between gap-2"><p class="font-bold text-sm">${esc(a.Produk || '-')} • ${esc(a.Jenis_Pengajuan || '-')}</p><span class="text-[10px] font-black bg-white px-2 py-0.5 rounded-full border">${esc(a.Status || '-')}</span></div>
          <p class="text-sm font-black text-[#102B46] mt-1">${money(a.Plafon_Indikatif)}</p>
          <p class="text-xs text-slate-500 mt-1">Dokumen: ${Number(a.Dokumen_Lengkap) || 0}/${Number(a.Dokumen_Wajib) || 0} • PIC ${esc(a.PIC_Nama || '-')}</p>
        </div>`, 'Belum ada pengajuan terkait.')) +
      card(`TIMELINE PERUBAHAN TAHAPAN (${stageHistory.length})`, list(stageHistory.slice(0, 20), h => `
        <div class="border-l-2 border-indigo-500 pl-3 py-1">
          <p class="text-[10px] text-slate-400">${esc(h.Waktu || '')}</p>
          <p class="text-xs font-black text-slate-800">${esc(h.Jenis_Entity || 'STAGE')}: <span class="text-slate-500">${esc(h.Status_Lama || 'BARU')}</span> ➔ <span class="text-indigo-700">${esc(h.Status_Baru || '-')}</span></p>
          <p class="text-[11px] text-slate-500">${esc(h.Aktor_Nama || '-')} ${h.Catatan ? '— ' + esc(h.Catatan) : ''}</p>
        </div>`, 'Belum ada riwayat perubahan tahapan.')) +
      card(`RIWAYAT AKTIVITAS CRM (${activities.length})`, list(activities.slice(0, 30), l => `
        <div class="border-l-2 border-blue-600 pl-3 py-1">
          <p class="text-[10px] text-slate-400">${esc(l.date || '')}</p>
          <p class="font-bold text-xs text-slate-800">${esc(l.product || 'Aktivitas')} • <span class="text-blue-700">${esc(l.status || '-')}</span></p>
          <p class="text-xs text-slate-500">${esc(l.staff || '-')} — ${esc(l.note || 'Tanpa catatan')}</p>
          ${l.evidence && l.evidence !== 'No File' ? `<a href="${esc(l.evidence)}" target="_blank" rel="noopener" class="inline-block mt-1 text-[10px] font-bold text-blue-600 underline"><i class="fa-solid fa-image mr-1"></i>Lihat Bukti</a>` : ''}
        </div>`, 'Belum ada riwayat aktivitas penawaran.'));
  };

  window.v38CloseCustomerProfile = function () { $('v38CustomerProfileModal')?.classList.add('hidden'); };
  window.v38ProfileScheduleFollowUp = function () {
    const id = $('v38ProfileTitle')?.dataset.customerId || currentProfileCustomerId;
    v38CloseCustomerProfile();
    v38OpenFollowModal(id);
  };
  window.v38ProfileCreateApplication = function () {
    const id = $('v38ProfileTitle')?.dataset.customerId || currentProfileCustomerId;
    v38CloseCustomerProfile();
    v38OpenAppModal('', id);
  };

  function v38FillCustomerSelects() {
    ['v38FollowCustomer', 'v38AppCustomer'].forEach(k => {
      const sel = $(k);
      if (!sel) return;
      const current = sel.value;
      sel.innerHTML = '<option value="">Pilih nasabah *</option>' + (state.customers || []).map(c =>
        `<option value="${esc(c.Nasabah_ID)}">${esc(c.Nama)}${c.No_HP ? ' — ' + esc(c.No_HP) : ''}</option>`
      ).join('');
      if (current) sel.value = current;
    });
  }

  /* ================= FOLLOW-UP AGENDA & COMPLETE MODAL ================= */
  window.v38RenderTasks = function () {
    const box = $('v38Tasks');
    if (!box) return;
    const rows = state.tasks || [];
    box.innerHTML = rows.slice(0, 80).map(t => {
      const overdue = t.Jadwal && new Date(t.Jadwal) < new Date();
      const prioBadge = t.Prioritas === 'URGENT' ? 'bg-rose-100 text-rose-700' : (t.Prioritas === 'TINGGI' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600');
      const dueLabel = t.Jadwal ? new Date(t.Jadwal).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'Belum dijadwalkan';
      return `
        <article class="border rounded-2xl p-3.5 transition-all ${overdue ? 'border-rose-300 bg-rose-50/40' : 'border-slate-100 bg-white'}">
          <div class="flex justify-between items-start gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <p class="font-black text-sm text-slate-800 cursor-pointer hover:text-blue-700" onclick="v38OpenCustomerProfile('${esc(t.Nasabah_ID)}')">${esc(t.Nama_Nasabah)}</p>
                <span class="rounded-full px-2 py-0.5 text-[9px] font-black ${prioBadge}">${esc(t.Prioritas || 'NORMAL')}</span>
              </div>
              <p class="text-xs text-blue-700 font-bold mt-1">${esc(t.Produk || 'Produk belum ditentukan')}</p>
              <p class="text-[10px] mt-1.5 font-bold ${overdue ? 'text-rose-600' : 'text-slate-500'}">
                <i class="fa-regular fa-clock mr-1"></i>${overdue ? 'TERLAMBAT · ' : ''}${esc(dueLabel)}
              </p>
              ${t.Catatan ? `<p class="text-[11px] text-slate-500 mt-1">${esc(t.Catatan)}</p>` : ''}
            </div>
            <button type="button" onclick="v38OpenCompleteModal('${esc(t.FollowUp_ID)}')" class="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-[10px] font-black shadow-sm">
              <i class="fa-solid fa-check mr-1"></i>SELESAI
            </button>
          </div>
        </article>`;
    }).join('') || '<div class="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400 font-semibold">Belum ada agenda follow-up aktif.</div>';
  };

  window.v38OpenCompleteModal = function (id) {
    const task = (state.tasks || []).find(t => String(t.FollowUp_ID) === String(id));
    if (!task) return;
    $('v38CompTaskId').value = task.FollowUp_ID;
    $('v38CompNasabahId').value = task.Nasabah_ID || '';
    $('v38CompNasabahNama').value = task.Nama_Nasabah || '';
    $('v38CompProduk').value = task.Produk || '';
    $('v38CompHeader').textContent = `${task.Nama_Nasabah} — ${task.Produk || 'Follow-Up'}`;
    $('v38CompHasil').value = 'Sudah dihubungi';
    $('v38CompNextCheck').checked = false;
    $('v38CompNextWrap').classList.add('hidden');
    const next3d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const pad = n => String(n).padStart(2, '0');
    $('v38CompNextDue').value = `${next3d.getFullYear()}-${pad(next3d.getMonth() + 1)}-${pad(next3d.getDate())}T09:00`;
    $('modalV38Complete').classList.remove('hidden');
  };
  window.v38CloseCompleteModal = function () { $('modalV38Complete')?.classList.add('hidden'); };
  window.v38PickOutcomeChip = function (text) {
    const el = $('v38CompHasil');
    if (el) el.value = text;
  };
  window.v38Complete = window.v38OpenCompleteModal;

  /* ================= INTERACTIVE APPLICATIONS (QUICK STAGE + +1 DOC) ================= */
  window.v38SetAppFilter = function (st) {
    activeAppStatusFilter = st || 'SEMUA';
    v38RenderApplications();
  };

  window.v38RenderApplications = function () {
    const box = $('v38Applications');
    if (!box) return;
    const filterBar = $('v38AppFilterChips');
    if (filterBar) {
      const filters = ['SEMUA', 'DRAF', 'DOKUMEN', 'ANALISIS', 'PENGAJUAN', 'DISETUJUI', 'DIREALISASI', 'DITOLAK'];
      filterBar.innerHTML = filters.map(st => {
        const on = activeAppStatusFilter === st;
        const cnt = st === 'SEMUA' ? (state.applications || []).length : (state.applications || []).filter(a => String(a.Status || '').toUpperCase() === st).length;
        return `<button type="button" onclick="v38SetAppFilter('${st}')" class="px-2.5 py-1 rounded-full text-[9px] font-extrabold border transition-all ${on ? 'bg-[#075AA6] text-white border-[#075AA6]' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'}">${st} (${cnt})</button>`;
      }).join('');
    }

    const rows = (state.applications || []).filter(a => activeAppStatusFilter === 'SEMUA' || String(a.Status || '').toUpperCase() === activeAppStatusFilter);
    box.innerHTML = rows.slice(0, 100).map(a => {
      const req = Number(a.Dokumen_Wajib) || 0;
      const done = Number(a.Dokumen_Lengkap) || 0;
      const pct = req ? Math.min(100, Math.round((done / req) * 100)) : 0;
      const nextStage = NEXT_STAGE_MAP[String(a.Status || '').toUpperCase()];
      const statusColor = a.Status === 'DIREALISASI' || a.Status === 'DISETUJUI' ? 'bg-emerald-100 text-emerald-800' : (a.Status === 'DITOLAK' || a.Status === 'BATAL' ? 'bg-rose-100 text-rose-700' : 'bg-blue-50 text-blue-800');
      return `
        <article class="border border-slate-200 hover:border-blue-300 rounded-2xl p-4 bg-white shadow-sm transition-all flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-black text-sm text-slate-800 cursor-pointer hover:text-blue-700 truncate" onclick="v38OpenCustomerProfile('${esc(a.Nasabah_ID)}')">${esc(a.Nama_Nasabah)}</p>
                <p class="text-xs text-blue-700 font-bold mt-0.5">${esc(a.Produk)} · ${esc(a.Jenis_Pengajuan)}</p>
              </div>
              <span class="rounded-full px-2.5 py-1 text-[9px] font-black shrink-0 ${statusColor}">${esc(a.Status)}</span>
            </div>
            <p class="text-base font-black text-[#102B46] mt-2.5">${money(a.Plafon_Indikatif)}</p>
            <div class="mt-3">
              <div class="flex justify-between items-center text-[10px] text-slate-500 mb-1">
                <span>Kelengkapan dokumen</span>
                <div class="flex items-center gap-1.5">
                  <b>${done}/${req} (${pct}%)</b>
                  ${req > 0 && done < req ? `<button type="button" onclick="v38QuickAppDoc('${esc(a.Pengajuan_ID)}')" class="rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-1.5 py-0.5 text-[9px] font-black border border-emerald-200">+1 DOK</button>` : ''}
                </div>
              </div>
              <div class="h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full bg-blue-600 transition-all" style="width:${pct}%"></div></div>
            </div>
            <p class="text-[10px] text-slate-500 mt-2.5">PIC: <b>${esc(a.PIC_Nama || '-')}</b></p>
            ${a.Catatan ? `<p class="text-[11px] text-slate-600 mt-1.5 line-clamp-2">${esc(a.Catatan)}</p>` : ''}
          </div>
          <div class="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
            <select aria-label="Ubah tahap pengajuan" onchange="v38QuickAppStage('${esc(a.Pengajuan_ID)}', this.value)" class="flex-1 text-[10px] font-extrabold border border-slate-200 rounded-lg px-2 py-1.5 bg-slate-50 text-slate-700">
              ${STAGES.map(st => `<option value="${st}" ${st === a.Status ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
            ${nextStage ? `<button type="button" onclick="v38QuickAppStage('${esc(a.Pengajuan_ID)}', '${nextStage}')" class="rounded-lg bg-[#102B46] hover:bg-[#075AA6] text-white px-2.5 py-1.5 text-[10px] font-black" title="Naik ke ${nextStage}">➔ ${nextStage}</button>` : ''}
            <button type="button" onclick="v38OpenAppModal('${esc(a.Pengajuan_ID)}')" class="rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 px-2.5 py-1.5 text-[10px] font-black" title="Edit Pengajuan"><i class="fa-solid fa-pen"></i></button>
          </div>
        </article>`;
    }).join('') || '<p class="text-xs text-slate-400 text-center p-6 md:col-span-3">Belum ada pengajuan pada filter ini.</p>';
  };

  window.v38QuickAppStage = async function (appId, newStatus) {
    const a = (state.applications || []).find(x => String(x.Pengajuan_ID) === String(appId));
    if (!a || a.Status === newStatus) return;
    try {
      const payload = {
        id: a.Pengajuan_ID,
        nasabahId: a.Nasabah_ID,
        produk: a.Produk,
        jenis: a.Jenis_Pengajuan,
        status: newStatus,
        plafon: a.Plafon_Indikatif,
        dokumenWajib: a.Dokumen_Wajib,
        dokumenLengkap: a.Dokumen_Lengkap,
        catatan: a.Catatan || `Status diubah ke ${newStatus}`
      };
      await callGAS('v38SaveApplication', { userId: activeUser.id, payload });
      toast(`Pengajuan ${a.Nama_Nasabah} dipindahkan ke ${newStatus}.`, true);
      await v38Refresh();
    } catch (e) {
      toast(e.message || 'Gagal mengubah status pengajuan.', false);
      v38RenderApplications();
    }
  };

  window.v38QuickAppDoc = async function (appId) {
    const a = (state.applications || []).find(x => String(x.Pengajuan_ID) === String(appId));
    if (!a) return;
    const req = Number(a.Dokumen_Wajib) || 0;
    const nextDone = Math.min(req, (Number(a.Dokumen_Lengkap) || 0) + 1);
    try {
      const payload = {
        id: a.Pengajuan_ID,
        nasabahId: a.Nasabah_ID,
        produk: a.Produk,
        jenis: a.Jenis_Pengajuan,
        status: a.Status,
        plafon: a.Plafon_Indikatif,
        dokumenWajib: req,
        dokumenLengkap: nextDone,
        catatan: a.Catatan || ''
      };
      await callGAS('v38SaveApplication', { userId: activeUser.id, payload });
      toast(`Dokumen ${a.Nama_Nasabah} diperbarui (${nextDone}/${req}).`, true);
      await v38Refresh();
    } catch (e) {
      toast(e.message || 'Gagal memperbarui dokumen.', false);
    }
  };

  /* ================= FORM SUBMIT LISTENERS (SINGLE BINDING) ================= */
  $('v38CustomerForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.dataset.orig = btn.textContent; btn.textContent = 'MENYIMPAN...'; }
    try {
      const payload = {
        id: $('v38CustId')?.value || '',
        nama: $('v38CustName').value,
        noHp: $('v38CustPhone').value,
        email: $('v38CustEmail').value,
        segmen: $('v38CustSegment').value,
        alamat: $('v38CustAddress').value,
        potensi: $('v38CustPotential').value,
        catatan: $('v38CustNote').value
      };
      const r = await callGAS('v38SaveCustomer', { userId: activeUser.id, payload });
      if (r.duplicate) {
        toast('Potensi duplikat: ' + r.existing.nama + ' (' + r.existing.noHp + '). Data baru tidak dibuat.', false);
        return;
      }
      e.target.reset();
      v38CloseCustomerModal();
      toast(r.message || 'Profil nasabah disimpan.', true);
      await v38Refresh();
    } catch (err) {
      toast(err.message || 'Gagal menyimpan profil.', false);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.orig || 'SIMPAN PROFIL NASABAH'; }
    }
  });

  $('v38FollowForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.dataset.orig = btn.textContent; btn.textContent = 'MENYIMPAN...'; }
    try {
      const c = (state.customers || []).find(x => String(x.Nasabah_ID) === $('v38FollowCustomer').value);
      if (!c) throw new Error('Pilih nasabah terlebih dahulu.');
      const payload = {
        nasabahId: c.Nasabah_ID,
        namaNasabah: c.Nama,
        produk: $('v38FollowProduct').value,
        jadwal: new Date($('v38FollowDue').value).toISOString(),
        prioritas: $('v38FollowPriority').value,
        catatan: $('v38FollowNote').value,
        requestId: (crypto.randomUUID ? crypto.randomUUID() : 'fu-' + Date.now())
      };
      const r = await callGAS('v38SaveFollowUp', { userId: activeUser.id, payload });
      e.target.reset();
      v38CloseFollowModal();
      toast(r.message || 'Follow-up dijadwalkan.', true);
      await v38Refresh();
    } catch (err) {
      toast(err.message || 'Gagal menjadwalkan follow-up.', false);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.orig || 'JADWALKAN FOLLOW-UP'; }
    }
  });

  $('v38CompleteForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.dataset.orig = btn.textContent; btn.textContent = 'MENYIMPAN...'; }
    try {
      const id = $('v38CompTaskId').value;
      const hasil = $('v38CompHasil').value.trim() || 'Sudah dihubungi';
      await callGAS('v38CompleteFollowUp', { userId: activeUser.id, id, hasil, status: 'SELESAI' });
      if ($('v38CompNextCheck')?.checked && $('v38CompNextDue')?.value) {
        const nextPayload = {
          nasabahId: $('v38CompNasabahId').value,
          namaNasabah: $('v38CompNasabahNama').value,
          produk: $('v38CompProduk').value,
          jadwal: new Date($('v38CompNextDue').value).toISOString(),
          prioritas: 'NORMAL',
          catatan: 'Lanjutan dari: ' + hasil,
          requestId: (crypto.randomUUID ? crypto.randomUUID() : 'fu-next-' + Date.now())
        };
        await callGAS('v38SaveFollowUp', { userId: activeUser.id, payload: nextPayload });
        toast('Follow-up selesai & jadwal berikutnya otomatis dibuat.', true);
      } else {
        toast('Follow-up ditandai selesai.', true);
      }
      v38CloseCompleteModal();
      await v38Refresh();
    } catch (err) {
      toast(err.message || 'Gagal menyelesaikan follow-up.', false);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.orig || 'KONFIRMASI SELESAI'; }
    }
  });

  $('v38ApplicationForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.dataset.orig = btn.textContent; btn.textContent = 'MENYIMPAN...'; }
    try {
      const payload = {
        id: $('v38AppId')?.value || '',
        nasabahId: $('v38AppCustomer').value,
        produk: $('v38AppProduct').value,
        jenis: $('v38AppType').value,
        status: $('v38AppStatus').value,
        plafon: $('v38AppLimit').value,
        dokumenWajib: $('v38AppDocsRequired').value,
        dokumenLengkap: $('v38AppDocsComplete').value,
        catatan: $('v38AppNote').value
      };
      const r = await callGAS('v38SaveApplication', { userId: activeUser.id, payload });
      e.target.reset();
      v38CloseAppModal();
      toast(r.message || 'Data pengajuan disimpan.', true);
      await v38Refresh();
    } catch (err) {
      toast(err.message || 'Gagal menyimpan pengajuan.', false);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = btn.dataset.orig || 'SIMPAN PENGAJUAN'; }
    }
  });

  window.v38ExportApplications = function () {
    const rows = state.applications || [];
    if (!rows.length) { toast('Tidak ada pengajuan untuk diekspor.', false); return; }
    const headers = ['Pengajuan_ID', 'Nama_Nasabah', 'Produk', 'Jenis_Pengajuan', 'Plafon_Indikatif', 'Status', 'PIC_Nama', 'Dokumen_Wajib', 'Dokumen_Lengkap', 'Catatan'];
    const safe = v => {
      let s = String(v == null ? '' : v);
      if (/^[=+@\-\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const csv = '\uFEFF' + [headers, ...rows.map(r => headers.map(h => r[h]))].map(r => r.map(safe).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CRM_Pipeline_Pengajuan_' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    callGAS('logReportExport', { userId: activeUser.id, reportType: 'V38_APPLICATION_CSV', rowCount: rows.length, periodStart: '', periodEnd: '', adminPin: adminSessionPin }).catch(() => {});
  };

  /* ================= VISUAL SYSTEM HEALTH & DATA AUDIT (v42) ================= */
  window.v38CheckHealth = async function (targetId = 'v38Health') {
    const box = $(targetId) || $('v38Health');
    if (box) box.innerHTML = '<div class="text-xs text-slate-500 py-3"><i class="fa-solid fa-circle-notch fa-spin mr-1"></i> Memeriksa skema database...</div>';
    try {
      const d = await callGAS('v38AdminHealth', { userId: activeUser.id, adminPin: adminSessionPin });
      const cards = (d.sheets || []).map(s => `
        <div class="rounded-xl border p-3 flex items-center justify-between ${s.exists ? 'bg-emerald-50/50 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
          <div>
            <p class="text-xs font-black text-slate-800">${esc(s.name)}</p>
            <p class="text-[10px] text-slate-500">${s.rows} baris · ${s.columns} kolom</p>
          </div>
          <span class="w-7 h-7 rounded-full flex items-center justify-center ${s.exists ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}">
            <i class="fa-solid ${s.exists ? 'fa-check' : 'fa-xmark'} text-xs"></i>
          </span>
        </div>`).join('');
      if (box) {
        box.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3 text-[10px] text-slate-500">
            <span class="font-bold text-emerald-700"><i class="fa-solid fa-shield-check mr-1"></i> Versi ${esc(d.version)} · ${esc(d.timezone)}</span>
            <span>Diperiksa: ${new Date(d.checkedAt).toLocaleString('id-ID')}</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${cards}</div>`;
      }
      toast('Pemeriksaan kesehatan sistem selesai.', true);
    } catch (e) {
      if (box) box.innerHTML = `<p class="text-xs text-rose-600 font-bold">${esc(e.message || 'Pemeriksaan gagal.')}</p>`;
      toast(e.message || 'Pemeriksaan gagal.', false);
    }
  };

  window.v42RunAuditUI = async function (targetId = 'adminAuditResult') {
    const box = $(targetId);
    if (!box) return;
    box.innerHTML = '<div class="text-xs text-slate-500 py-4"><i class="fa-solid fa-circle-notch fa-spin mr-1"></i> Menjalankan audit kualitas data (v42)...</div>';
    try {
      const d = await callGAS('v42RunDataAudit', { userId: activeUser.id, adminPin: adminSessionPin });
      const issues = d.issues || [];
      const dupPhone = issues.filter(i => i.type === 'NOMOR_HP_GANDA');
      const sameName = issues.filter(i => i.type === 'NAMA_SAMA_PERLU_VERIFIKASI');
      const other = issues.filter(i => i.type !== 'NOMOR_HP_GANDA' && i.type !== 'NAMA_SAMA_PERLU_VERIFIKASI');
      box.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
          <div class="rounded-xl bg-slate-50 p-3 text-center"><p class="text-[9px] font-bold text-slate-400">NASABAH</p><p class="text-lg font-black text-slate-800">${d.counts?.customers || 0}</p></div>
          <div class="rounded-xl bg-blue-50 p-3 text-center"><p class="text-[9px] font-bold text-blue-600">AKTIVITAS</p><p class="text-lg font-black text-blue-900">${d.counts?.activities || 0}</p></div>
          <div class="rounded-xl ${dupPhone.length ? 'bg-rose-50' : 'bg-emerald-50'} p-3 text-center"><p class="text-[9px] font-bold ${dupPhone.length ? 'text-rose-600' : 'text-emerald-600'}">HP GANDA</p><p class="text-lg font-black ${dupPhone.length ? 'text-rose-800' : 'text-emerald-800'}">${dupPhone.length}</p></div>
          <div class="rounded-xl ${sameName.length ? 'bg-amber-50' : 'bg-emerald-50'} p-3 text-center"><p class="text-[9px] font-bold ${sameName.length ? 'text-amber-600' : 'text-emerald-600'}">NAMA SAMA</p><p class="text-lg font-black ${sameName.length ? 'text-amber-800' : 'text-emerald-800'}">${sameName.length}</p></div>
        </div>
        ${issues.length ? `
          <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            ${issues.slice(0, 40).map(it => {
              const cls = it.type === 'NOMOR_HP_GANDA' ? 'bg-rose-50 border-rose-200 text-rose-800' : (it.type === 'NAMA_SAMA_PERLU_VERIFIKASI' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-700');
              return `<div class="rounded-xl border px-3 py-2 text-[11px] flex justify-between items-center gap-2 ${cls}">
                <span><b>${esc(it.type)}</b>: ${esc(it.phone || it.name || it.id || '-')}</span>
                <span class="text-[9px] font-mono opacity-75">${esc((it.ids || []).join(', '))}</span>
              </div>`;
            }).join('')}
          </div>` : '<div class="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-bold text-emerald-800"><i class="fa-solid fa-circle-check mr-1"></i> Tidak ditemukan anomali atau duplikasi data!</div>'}
      `;
      toast(`Audit selesai: ${issues.length} temuan ditemukan.`, issues.length === 0);
    } catch (e) {
      box.innerHTML = `<p class="text-xs text-rose-600 font-bold">${esc(e.message || 'Gagal menjalankan audit.')}</p>`;
      toast(e.message || 'Gagal menjalankan audit.', false);
    }
  };
})();
