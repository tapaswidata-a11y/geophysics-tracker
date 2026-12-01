const state = {
  conferences: [],
  indianGrants: [],
  announcements: [],
  category: 'All',
  search: '',
  sort: 'deadline',
  openOnly: false,
  activeConference: null
};

const els = {
  grid: document.getElementById('conference-grid'),
  indianGrid: document.getElementById('indian-grants-grid'),
  indianCountPill: document.getElementById('indian-count-pill'),
  empty: document.getElementById('empty-state'),
  annList: document.getElementById('announcements-list'),
  lastUpdated: document.getElementById('last-updated-badge'),
  statTotal: document.getElementById('stat-total'),
  statGrants: document.getElementById('stat-grants'),
  statSoon: document.getElementById('stat-soon'),
  statAnn: document.getElementById('stat-announcements'),
  annCountPill: document.getElementById('ann-count-pill'),
  searchInput: document.getElementById('search-input'),
  sortSelect: document.getElementById('sort-select'),
  openOnly: document.getElementById('filter-open-only'),
  categoryPills: document.querySelectorAll('#category-filters .pill'),
  tabBtns: document.querySelectorAll('.tab-btn'),
  tabPanels: document.querySelectorAll('.tab-panel'),
  modal: document.getElementById('detail-modal'),
  modalClose: document.getElementById('modal-close'),
  modalCategory: document.getElementById('modal-category'),
  modalTitle: document.getElementById('modal-title'),
  modalMeta: document.getElementById('modal-meta'),
  modalBody: document.getElementById('modal-body'),
  modalWebsite: document.getElementById('modal-website-btn'),
  modalIcs: document.getElementById('modal-ics-btn'),
  modalCopyGrants: document.getElementById('modal-copy-grants-btn'),
  themeToggle: document.getElementById('theme-toggle'),
  themeIcon: document.getElementById('theme-icon')
};

function initTheme() {
  const saved = localStorage.getItem('geopulse-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
  els.themeIcon.textContent = saved === 'dark' ? '☀️' : '🌙';
  els.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('geopulse-theme', next);
    els.themeIcon.textContent = next === 'dark' ? '☀️' : '🌙';
  });
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function formatDeadlineBadge(dateStr) {
  if (!dateStr) {
    return { text: 'TBA / N/A', cls: 'status-none' };
  }
  const diff = daysUntil(dateStr);
  if (diff < 0) {
    return { text: `${dateStr} (Closed)`, cls: 'status-closed' };
  }
  if (diff === 0) {
    return { text: `${dateStr} (Today!)`, cls: 'status-urgent' };
  }
  if (diff <= 45) {
    return { text: `${dateStr} (${diff}d left)`, cls: 'status-urgent' };
  }
  return { text: `${dateStr} (${diff}d)`, cls: 'status-open' };
}

function getNextOpenDeadlineDays(conf) {
  const dates = Object.values(conf.deadlines || {})
    .map(daysUntil)
    .filter((d) => d !== null && d >= 0);
  if (dates.length === 0) return Infinity;
  return Math.min(...dates);
}

function hasAnyOpenDeadline(conf) {
  return getNextOpenDeadlineDays(conf) !== Infinity;
}

function renderStats() {
  els.statTotal.textContent = state.conferences.length;
  const confGrants = state.conferences.reduce((acc, c) => acc + (c.grants?.length || 0), 0);
  els.statGrants.textContent = confGrants + state.indianGrants.length;
  els.indianCountPill.textContent = state.indianGrants.length;

  let soonCount = 0;
  state.conferences.forEach((c) => {
    Object.values(c.deadlines || {}).forEach((d) => {
      const diff = daysUntil(d);
      if (diff !== null && diff >= 0 && diff <= 45) {
        soonCount += 1;
      }
    });
  });
  els.statSoon.textContent = soonCount;
  els.statAnn.textContent = state.announcements.length;
  els.annCountPill.textContent = state.announcements.length;
}

function renderConferences() {
  const q = state.search.trim().toLowerCase();
  let list = state.conferences.filter((c) => {
    if (state.category === 'India') {
      if (!String(c.location || '').toLowerCase().includes('india')) return false;
    } else if (state.category !== 'All' && c.category !== state.category) {
      return false;
    }
    if (state.openOnly && !hasAnyOpenDeadline(c)) return false;
    if (!q) return true;
    const haystack = [
      c.name,
      c.acronym,
      c.organizer,
      c.location,
      c.category,
      ...(c.subfields || []),
      ...(c.grants || []).map((g) => `${g.title} ${g.eligibility} ${g.coverage}`)
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  list.sort((a, b) => {
    if (state.sort === 'deadline') {
      return getNextOpenDeadlineDays(a) - getNextOpenDeadlineDays(b);
    }
    if (state.sort === 'date') {
      return (a.start_date || '').localeCompare(b.start_date || '');
    }
    return a.name.localeCompare(b.name);
  });

  if (list.length === 0) {
    els.grid.innerHTML = '';
    els.empty.classList.remove('hidden');
    return;
  }
  els.empty.classList.add('hidden');

  els.grid.innerHTML = list
    .map((c) => {
      const absBadge = formatDeadlineBadge(c.deadlines?.abstract);
      const grantBadge = formatDeadlineBadge(c.deadlines?.travel_grant);
      const waiverBadge = formatDeadlineBadge(c.deadlines?.waiver);
      const fees = c.submission_fees || {};
      const grantsHtml = (c.grants || [])
        .slice(0, 3)
        .map((g) => `<span class="grant-chip">🎓 ${escapeHtml(g.title)}</span>`)
        .join('');

      return `
        <article class="conf-card">
          <div class="conf-top">
            <span class="badge badge-category">${escapeHtml(c.category)}</span>
            <span class="badge badge-format">${escapeHtml(c.format)}</span>
          </div>
          <div>
            <h2 class="conf-title">${escapeHtml(c.name)}</h2>
            <div class="conf-meta">
              <span>📅 ${escapeHtml(c.start_date)} to ${escapeHtml(c.end_date)}</span>
              <span>📍 ${escapeHtml(c.location)} • ${escapeHtml(c.organizer)}</span>
            </div>
          </div>
          <div class="deadlines-box">
            <div class="deadline-row">
              <span class="deadline-label">Abstract Deadline</span>
              <span class="deadline-status ${absBadge.cls}">${absBadge.text}</span>
            </div>
            <div class="deadline-row">
              <span class="deadline-label">Travel Grant</span>
              <span class="deadline-status ${grantBadge.cls}">${grantBadge.text}</span>
            </div>
            <div class="deadline-row">
              <span class="deadline-label">Fee Waiver</span>
              <span class="deadline-status ${waiverBadge.cls}">${waiverBadge.text}</span>
            </div>
          </div>
          <div class="fees-box">
            <div class="deadline-row">
              <span class="deadline-label">Membership to Submit</span>
              <span class="fee-val">${escapeHtml(fees.membership_required || 'Check site')}</span>
            </div>
            <div class="deadline-row">
              <span class="deadline-label">Abstract Fee</span>
              <span class="fee-val">${escapeHtml(fees.abstract_fee || 'Check site')}</span>
            </div>
          </div>
          <div class="grants-preview">${grantsHtml}</div>
          <div class="card-actions">
            <button class="btn btn-secondary" type="button" onclick="openModal('${c.id}')">
              Grants &amp; Details
            </button>
            <a class="btn btn-primary" href="${escapeHtml(c.website)}" target="_blank" rel="noopener noreferrer">
              Website ↗
            </a>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderIndianGrants() {
  els.indianGrid.innerHTML = state.indianGrants
    .map(
      (g, idx) => `
      <article class="conf-card">
        <div class="conf-top">
          <span class="badge badge-category">${escapeHtml(g.type)}</span>
          <span class="badge badge-format">${escapeHtml(g.former_name || '')}</span>
        </div>
        <div>
          <h2 class="conf-title">${escapeHtml(g.name)}</h2>
          <div class="conf-meta">
            <span>🏛️ ${escapeHtml(g.agency)}</span>
            <span>⏰ Window: ${escapeHtml(g.window)}</span>
          </div>
        </div>
        <div class="deadlines-box">
          <div style="font-size:0.83rem;"><strong>Eligibility:</strong> ${escapeHtml(g.eligibility)}</div>
          <div style="font-size:0.83rem;"><strong>Coverage:</strong> ${escapeHtml(g.coverage)}</div>
          ${g.notes ? `<div style="font-size:0.8rem;color:var(--text-muted);"><strong>Note:</strong> ${escapeHtml(g.notes)}</div>` : ''}
        </div>
        <div class="card-actions">
          <button class="btn btn-secondary" type="button" onclick="copyIndianGrant(${idx}, this)">
            📋 Copy Grant
          </button>
          <a class="btn btn-primary" href="${escapeHtml(g.portal)}" target="_blank" rel="noopener noreferrer">
            Portal ↗
          </a>
        </div>
      </article>
    `
    )
    .join('');
}

window.copyIndianGrant = function copyIndianGrant(idx, btn) {
  const g = state.indianGrants[idx];
  if (!g) return;
  const text = [
    `${g.name} (${g.former_name || g.agency})`,
    `Agency: ${g.agency}`,
    `Application Window: ${g.window}`,
    `Eligibility: ${g.eligibility}`,
    `Coverage: ${g.coverage}`,
    `Portal: ${g.portal}`,
    g.notes ? `Notes: ${g.notes}` : ''
  ]
    .filter(Boolean)
    .join('\n');
  copyText(text, btn);
};

window.copyConfGrant = function copyConfGrant(confId, grantIdx, btn) {
  const c = state.conferences.find((item) => item.id === confId);
  const g = c?.grants?.[grantIdx];
  if (!c || !g) return;
  const text = [
    `${g.title} — ${c.name}`,
    `Dates: ${c.start_date} to ${c.end_date} (${c.location})`,
    `Grant Deadline: ${c.deadlines?.travel_grant || c.deadlines?.waiver || 'See website'}`,
    `Eligibility: ${g.eligibility}`,
    `Coverage: ${g.coverage}`,
    `Website: ${c.website}`
  ].join('\n');
  copyText(text, btn);
};

function copyText(text, btn) {
  const finish = () => {
    if (!btn) return;
    const orig = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => {
      btn.textContent = orig;
    }, 1600);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(finish).catch(() => fallbackCopy(text, finish));
  } else {
    fallbackCopy(text, finish);
  }
}

function fallbackCopy(text, cb) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  cb();
}

function renderAnnouncements() {
  const sorted = [...state.announcements].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  els.annList.innerHTML = sorted
    .map(
      (a) => `
      <article class="ann-card">
        <span class="ann-date">${escapeHtml(a.date)}</span>
        <h3 class="ann-title">${escapeHtml(a.title)}</h3>
        <p class="ann-summary">${escapeHtml(a.summary)}</p>
        ${
          a.link
            ? `<a class="btn btn-secondary" href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">View Official Link ↗</a>`
            : ''
        }
      </article>
    `
    )
    .join('');
}

window.openModal = function openModal(confId) {
  const c = state.conferences.find((item) => item.id === confId);
  if (!c) return;
  state.activeConference = c;
  els.modalCategory.textContent = `${c.category} • ${c.format}`;
  els.modalTitle.textContent = c.name;
  els.modalMeta.textContent = `${c.start_date} to ${c.end_date} | ${c.location} | ${c.organizer}`;
  els.modalWebsite.href = c.website;

  const subfieldsHtml = (c.subfields || [])
    .map((s) => `<span class="grant-chip">${escapeHtml(s)}</span>`)
    .join('');

  const grantsHtml = (c.grants || [])
    .map(
      (g, idx) => `
      <div class="grant-detail-item">
        <div class="grant-detail-header">
          <h4>${escapeHtml(g.title)}</h4>
          <button class="btn btn-secondary btn-copy-sm" type="button" onclick="copyConfGrant('${c.id}', ${idx}, this)">📋 Copy</button>
        </div>
        <p><strong>Eligibility:</strong> ${escapeHtml(g.eligibility)}</p>
        <p><strong>Coverage:</strong> ${escapeHtml(g.coverage)}</p>
      </div>
    `
    )
    .join('');

  const fees = c.submission_fees || {};
  els.modalBody.innerHTML = `
    <div>
      <strong>Subfields:</strong>
      <div class="grants-preview" style="margin-top:0.45rem;">${subfieldsHtml}</div>
    </div>
    <div class="grant-detail-item">
      <h4>Membership &amp; Abstract Submission Fees</h4>
      <p><strong>Membership Required:</strong> ${escapeHtml(fees.membership_required || 'Check official website')}</p>
      ${fees.membership_note ? `<p><strong>Details:</strong> ${escapeHtml(fees.membership_note)}</p>` : ''}
      <p><strong>Abstract Fee:</strong> ${escapeHtml(fees.abstract_fee || 'Check official website')}</p>
    </div>
    <div>
      <strong>Available Grants, Fellowships &amp; Waivers:</strong>
      <div style="display:flex;flex-direction:column;gap:0.65rem;margin-top:0.5rem;">
        ${grantsHtml || '<p class="subtitle">No grant details listed yet.</p>'}
      </div>
    </div>
    ${c.notes ? `<p class="subtitle"><strong>Notes:</strong> ${escapeHtml(c.notes)}</p>` : ''}
  `;

  els.modal.classList.remove('hidden');
};

function closeModal() {
  els.modal.classList.add('hidden');
  state.activeConference = null;
}

function downloadIcs(conf) {
  if (!conf) return;
  const dtStart = conf.start_date.replace(/-/g, '');
  const dtEnd = conf.end_date.replace(/-/g, '');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GeoPulse//Geophysics Tracker//EN',
    'BEGIN:VEVENT',
    `UID:${conf.id}@geopulse`,
    `DTSTART;VALUE=DATE:${dtStart}`,
    `DTEND;VALUE=DATE:${dtEnd}`,
    `SUMMARY:${conf.acronym || conf.name}`,
    `LOCATION:${conf.location}`,
    `DESCRIPTION:${conf.website} - ${conf.notes || ''}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${conf.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bindEvents() {
  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderConferences();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderConferences();
  });

  els.openOnly.addEventListener('change', (e) => {
    state.openOnly = e.target.checked;
    renderConferences();
  });

  els.categoryPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      els.categoryPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      state.category = pill.dataset.category;
      renderConferences();
    });
  });

  els.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      els.tabBtns.forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      els.tabPanels.forEach((p) => {
        p.classList.toggle('active', p.id === `tab-${target}`);
      });
    });
  });

  els.modalClose.addEventListener('click', closeModal);
  els.modal.addEventListener('click', (e) => {
    if (e.target === els.modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
  els.modalIcs.addEventListener('click', () => downloadIcs(state.activeConference));
  els.modalCopyGrants.addEventListener('click', () => {
    const c = state.activeConference;
    if (!c) return;
    const fees = c.submission_fees || {};
    const lines = [
      `${c.name} (${c.start_date} to ${c.end_date}, ${c.location})`,
      `Website: ${c.website}`,
      `Membership Required: ${fees.membership_required || 'Check site'}`,
      `Abstract Fee: ${fees.abstract_fee || 'Check site'}`,
      `Deadlines: Abstract=${c.deadlines?.abstract || 'TBA'}, Grant=${c.deadlines?.travel_grant || 'TBA'}, Waiver=${c.deadlines?.waiver || 'TBA'}`,
      '',
      'Grants & Fellowships:',
      ...(c.grants || []).map((g) => `- ${g.title}\n  Eligibility: ${g.eligibility}\n  Coverage: ${g.coverage}`)
    ];
    copyText(lines.join('\n'), els.modalCopyGrants);
  });
}

async function init() {
  initTheme();
  bindEvents();
  try {
    const [confRes, indRes, annRes] = await Promise.all([
      fetch('data/conferences.json'),
      fetch('data/indian_grants.json'),
      fetch('data/announcements.json')
    ]);
    const confData = await confRes.json();
    const indData = await indRes.json();
    const annData = await annRes.json();
    state.conferences = confData.conferences || [];
    state.indianGrants = indData.indian_grants || [];
    state.announcements = annData.announcements || [];
    els.lastUpdated.textContent = `Updated: ${confData.last_updated || '—'}`;
    renderStats();
    renderConferences();
    renderIndianGrants();
    renderAnnouncements();
  } catch (err) {
    els.grid.innerHTML = `<p class="empty-state">Failed to load conference data: ${escapeHtml(err.message)}</p>`;
  }
}

init();
