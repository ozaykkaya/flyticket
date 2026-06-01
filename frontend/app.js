// ============================================================
// FlyTicket - Plain JS Frontend
// ============================================================
const API = 'http://localhost:5000';

// --- Auth helpers ---
function getToken() { return localStorage.getItem('adminToken'); }
function setToken(t) { localStorage.setItem('adminToken', t); }
function clearToken() { localStorage.removeItem('adminToken'); }

// --- Fetch wrapper ---
async function request(path, opts = {}) {
  const { method = 'GET', body, auth = false } = opts;
  const headers = { 'Content-Type': 'application/json' };
  if (auth) { const t = getToken(); if (t) headers.Authorization = 'Bearer ' + t; }
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

// --- State ---
let citiesCache = null;
let cityMap = {};

async function loadCities() {
  if (citiesCache) return citiesCache;
  try {
    citiesCache = await request('/cities');
  } catch(e) {
    citiesCache = [];
  }
  cityMap = {};
  citiesCache.forEach(c => { cityMap[c.city_id] = c.city_name; });
  return citiesCache;
}

function getCityName(id) { return cityMap[id] || id; }

function formatDate(d) {
  return new Date(d).toLocaleDateString('tr-TR', { day:'2-digit', month:'short', year:'numeric' });
}
function formatTime(d) {
  return new Date(d).toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit' });
}
function formatDateTime(d) { return formatDate(d) + ' ' + formatTime(d); }

function toDatetimeLocal(val) {
  if (!val) return '';
  const d = new Date(val);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

// --- Router ---
function navigate(hash) { window.location.hash = hash; }

function getRoute() {
  const h = window.location.hash.slice(1) || '/';
  return h;
}

function matchRoute(pattern, path) {
  const pp = pattern.split('/'), hp = path.split('/');
  if (pp.length !== hp.length) return null;
  const params = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = hp[i];
    else if (pp[i] !== hp[i]) return null;
  }
  return params;
}

// --- Main render ---
const app = document.getElementById('app');

function renderNav() {
  const route = getRoute();
  const isAdmin = route.startsWith('/admin');
  const isTickets = route === '/my-tickets';
  return `
    <header class="header">
      <div class="logo" onclick="navigate('/')">FlyTicket</div>
      <nav class="nav">
        <a href="#/" class="${!isAdmin && !isTickets ? 'active' : ''}">Uçuşlar</a>
        <a href="#/my-tickets" class="${isTickets ? 'active' : ''}">Biletim</a>
        <a href="#/admin" class="${isAdmin ? 'active' : ''}">Admin</a>
      </nav>
    </header>`;
}

async function router() {
  const path = getRoute();
  let content = '';

  try {
    if (path === '/') content = await renderHome();
    else if (matchRoute('/flights/:id', path)) content = await renderFlightDetail(matchRoute('/flights/:id', path).id);
    else if (path === '/confirmation') content = renderConfirmation();
    else if (path === '/my-tickets') content = renderMyTickets();
    else if (path === '/admin/login') content = renderAdminLogin();
    else if (path === '/admin') content = await renderAdminDashboard();
    else if (path === '/admin/tickets') content = await renderAdminTickets();
    else if (path === '/admin/flights/new') content = await renderFlightForm(null);
    else if (matchRoute('/admin/flights/:id/edit', path)) content = await renderFlightForm(matchRoute('/admin/flights/:id/edit', path).id);
    else content = await renderHome();
  } catch (e) {
    const msg = e.message === 'Failed to fetch'
      ? 'Backend sunucusuna bağlanılamıyor. Lütfen backend\'i çalıştırın: cd backend && npm run dev'
      : e.message;
    content = `<div class="card" style="text-align:center;padding:40px;"><h2 style="color:var(--danger);">Hata</h2><p style="color:var(--text-secondary);margin-top:12px;">${msg}</p><a href="#/" class="btn btn-primary" style="margin-top:20px;">Tekrar Dene</a></div>`;
  }

  app.innerHTML = renderNav() + '<main class="main"><div class="fade-in">' + content + '</div></main>';
  bindEvents();
}

window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);

// ============================================================
// PAGES
// ============================================================

// --- HOME ---
async function renderHome() {
  const cities = await loadCities();
  let flights = [];
  try { flights = await request('/flights'); } catch(e) {}

  const cityOptions = cities.map(c => `<option value="${c.city_id}">${c.city_name}</option>`).join('');

  let flightsHTML = '';
  if (flights.length === 0) {
    flightsHTML = `<div class="empty-state"><div class="icon">✈</div><p>Henüz uçuş bulunamadı.</p></div>`;
  } else {
    flightsHTML = '<div class="flights-grid">' + flights.map(f => renderFlightCard(f)).join('') + '</div>';
  }

  return `
    <div class="hero">
      <h1>Nereye Uçmak İstersiniz?</h1>
      <p>Türkiye'nin 81 iline uygun fiyatlı uçuş imkanı</p>
    </div>
    <div class="search-bar">
      <form id="searchForm" class="search-row">
        <div class="form-group">
          <label>Nereden</label>
          <select id="searchFrom"><option value="">Tüm Şehirler</option>${cityOptions}</select>
        </div>
        <div class="form-group">
          <label>Nereye</label>
          <select id="searchTo"><option value="">Tüm Şehirler</option>${cityOptions}</select>
        </div>
        <div class="form-group">
          <label>Tarih</label>
          <input type="date" id="searchDate">
        </div>
        <button type="submit" class="btn btn-primary">Ara</button>
      </form>
    </div>
    <div class="section-title"><h2>Mevcut Uçuşlar</h2></div>
    <div id="flightsContainer">${flightsHTML}</div>`;
}

function renderFlightCard(f) {
  const seatsClass = f.seats_available <= 5 ? 'badge-danger' : 'badge-success';
  return `
    <div class="flight-card">
      <div class="flight-route">
        <span>${getCityName(f.from_city)}</span>
        <span class="arrow">→</span>
        <span>${getCityName(f.to_city)}</span>
      </div>
      <div class="flight-meta">
        <span>🛫 ${formatDateTime(f.departure_time)}</span>
        <span>🛬 ${formatDateTime(f.arrival_time)}</span>
      </div>
      <div class="flight-bottom">
        <div class="flight-price">₺${f.price} <small>/ kişi</small></div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="badge ${seatsClass}">${f.seats_available} koltuk</span>
          <a href="#/flights/${f._id}" class="btn btn-primary btn-sm">Bilet Al</a>
        </div>
      </div>
    </div>`;
}

// --- FLIGHT DETAIL ---
async function renderFlightDetail(id) {
  await loadCities();
  const f = await request('/flights/' + id);

  return `
    <div style="max-width:600px;margin:0 auto;">
      <div class="card" style="margin-bottom:20px;">
        <h2>Uçuş Detayı</h2>
        <div class="flight-route" style="font-size:20px;margin-bottom:16px;">
          <span>${getCityName(f.from_city)}</span>
          <span class="arrow">→</span>
          <span>${getCityName(f.to_city)}</span>
        </div>
        <div class="ticket-detail">
          <div class="row"><span class="label">Kalkış</span><span>${formatDateTime(f.departure_time)}</span></div>
          <div class="row"><span class="label">Varış</span><span>${formatDateTime(f.arrival_time)}</span></div>
          <div class="row"><span class="label">Fiyat</span><span class="flight-price" style="font-size:18px;">₺${f.price}</span></div>
          <div class="row"><span class="label">Boş Koltuk</span><span>${f.seats_available} / ${f.seats_total}</span></div>
        </div>
      </div>
      <div class="card">
        <h2>Bilet Rezervasyonu</h2>
        <form id="bookForm" class="form-stack" data-flight-id="${f._id}">
          <div class="form-group"><label>Ad</label><input type="text" id="bName" required placeholder="Adınız"></div>
          <div class="form-group"><label>Soyad</label><input type="text" id="bSurname" required placeholder="Soyadınız"></div>
          <div class="form-group"><label>E-Posta</label><input type="email" id="bEmail" required placeholder="ornek@email.com"></div>
          <div class="form-group"><label>Koltuk No (opsiyonel)</label><input type="text" id="bSeat" placeholder="Örn: 12A"></div>
          <div id="bookError"></div>
          <button type="submit" class="btn btn-primary">Rezervasyonu Onayla</button>
        </form>
      </div>
    </div>`;
}

// --- CONFIRMATION ---
let lastBooking = null;

function renderConfirmation() {
  if (!lastBooking) {
    return `<div class="confirmation-box card"><h2>Bilgi bulunamadı</h2><p>Henüz bir rezervasyon yapılmadı.</p><a href="#/" class="btn btn-primary" style="margin-top:16px;">Ana Sayfa</a></div>`;
  }
  const t = lastBooking.ticket;
  const f = lastBooking.flight;
  return `
    <div class="confirmation-box card">
      <div class="check-icon">✓</div>
      <h2 style="color:var(--success);">Rezervasyon Başarılı!</h2>
      <p style="color:var(--text-secondary);margin-bottom:16px;">Bilet bilgileriniz aşağıda yer almaktadır.</p>
      <div class="ticket-detail">
        <div class="row"><span class="label">Yolcu</span><span>${t.passenger_name} ${t.passenger_surname}</span></div>
        <div class="row"><span class="label">E-Posta</span><span>${t.passenger_email}</span></div>
        <div class="row"><span class="label">Bilet ID</span><span style="font-family:monospace;">${t.ticket_id.slice(0,8)}...</span></div>
        <div class="row"><span class="label">Kalkış</span><span>${formatDateTime(f.departure_time)}</span></div>
        <div class="row"><span class="label">Varış</span><span>${formatDateTime(f.arrival_time)}</span></div>
        <div class="row"><span class="label">Koltuk</span><span>${t.seat_number || 'Otomatik'}</span></div>
      </div>
      <a href="#/" class="btn btn-primary" style="margin-top:20px;">Ana Sayfaya Dön</a>
    </div>`;
}

// --- ADMIN LOGIN ---
function renderAdminLogin() {
  return `
    <div class="login-wrap card">
      <h2>Admin Girişi</h2>
      <p>Yönetim paneline erişmek için giriş yapın.</p>
      <form id="loginForm" class="form-stack">
        <div class="form-group"><label>Kullanıcı Adı</label><input type="text" id="loginUser" required placeholder="admin"></div>
        <div class="form-group"><label>Şifre</label><input type="password" id="loginPass" required placeholder="••••••"></div>
        <div id="loginError"></div>
        <button type="submit" class="btn btn-primary">Giriş Yap</button>
      </form>
    </div>`;
}

// --- ADMIN DASHBOARD ---
async function renderAdminDashboard() {
  if (!getToken()) { navigate('/admin/login'); return ''; }
  await loadCities();
  let flights = [];
  try { flights = await request('/flights'); } catch(e) {}

  let rows = '';
  if (flights.length === 0) {
    rows = '<tr><td colspan="8" style="text-align:center;padding:32px;color:var(--text-muted);">Henüz uçuş eklenmedi.</td></tr>';
  } else {
    rows = flights.map(f => `
      <tr>
        <td style="font-family:monospace;">${f.flight_id.slice(0,8)}</td>
        <td>${getCityName(f.from_city)}</td>
        <td>${getCityName(f.to_city)}</td>
        <td>${formatDateTime(f.departure_time)}</td>
        <td>${formatDateTime(f.arrival_time)}</td>
        <td>₺${f.price}</td>
        <td>${f.seats_available}/${f.seats_total}</td>
        <td>
          <div style="display:flex;gap:6px;">
            <a href="#/admin/flights/${f._id}/edit" class="btn btn-secondary btn-sm">Düzenle</a>
            <button class="btn btn-danger btn-sm" onclick="deleteFlight('${f._id}')">Sil</button>
          </div>
        </td>
      </tr>`).join('');
  }

  return `
    <div class="card">
      <div class="admin-top">
        <h2>Uçuş Yönetimi</h2>
        <div style="display:flex;gap:8px;">
          <a href="#/admin/tickets" class="btn btn-secondary btn-sm">📋 Biletler</a>
          <a href="#/admin/flights/new" class="btn btn-primary btn-sm">+ Yeni Uçuş</a>
          <button class="btn btn-secondary btn-sm" onclick="adminLogout()">Çıkış</button>
        </div>
      </div>
      <div id="adminError"></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Nereden</th><th>Nereye</th><th>Kalkış</th><th>Varış</th><th>Fiyat</th><th>Koltuk</th><th>İşlem</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

// --- ADMIN FLIGHT FORM ---
async function renderFlightForm(id) {
  if (!getToken()) { navigate('/admin/login'); return ''; }
  const cities = await loadCities();
  const isEdit = !!id;
  let f = { from_city:'', to_city:'', departure_time:'', arrival_time:'', price:'', seats_total:'', seats_available:'' };

  if (isEdit) {
    f = await request('/flights/' + id);
    f.departure_time = toDatetimeLocal(f.departure_time);
    f.arrival_time = toDatetimeLocal(f.arrival_time);
  }

  const opts = cities.map(c => `<option value="${c.city_id}" ${c.city_id === f.from_city ? 'selected' : ''}>${c.city_name}</option>`).join('');
  const opts2 = cities.map(c => `<option value="${c.city_id}" ${c.city_id === f.to_city ? 'selected' : ''}>${c.city_name}</option>`).join('');

  return `
    <div class="page-form card">
      <h2>${isEdit ? 'Uçuş Düzenle' : 'Yeni Uçuş Oluştur'}</h2>
      <form id="flightForm" class="form-stack" data-edit-id="${id || ''}">
        <div class="form-row">
          <div class="form-group"><label>Nereden</label><select id="fFrom" required><option value="">Seçin</option>${opts}</select></div>
          <div class="form-group"><label>Nereye</label><select id="fTo" required><option value="">Seçin</option>${opts2}</select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Kalkış Zamanı</label><input type="datetime-local" id="fDep" value="${f.departure_time}" required></div>
          <div class="form-group"><label>Varış Zamanı</label><input type="datetime-local" id="fArr" value="${f.arrival_time}" required></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Fiyat (₺)</label><input type="number" id="fPrice" min="0" value="${f.price}" required></div>
          <div class="form-group"><label>Toplam Koltuk</label><input type="number" id="fTotal" min="1" value="${f.seats_total}" required></div>
        </div>
        <div class="form-group"><label>Mevcut Koltuk</label><input type="number" id="fAvail" min="0" value="${f.seats_available}" placeholder="Boş bırakılırsa toplam koltuk sayısı alınır"></div>
        <div id="flightFormError"></div>
        <div style="display:flex;gap:12px;">
          <button type="submit" class="btn btn-primary">${isEdit ? 'Güncelle' : 'Oluştur'}</button>
          <a href="#/admin" class="btn btn-secondary">İptal</a>
        </div>
      </form>
    </div>`;
}

// --- ADMIN TICKETS ---
async function renderAdminTickets() {
  if (!getToken()) { navigate('/admin/login'); return ''; }
  await loadCities();
  let tickets = [];
  try { tickets = await request('/tickets', { auth: true }); } catch(e) {}

  let rows = '';
  if (tickets.length === 0) {
    rows = '<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted);">Henüz bilet rezervasyonu yapılmadı.</td></tr>';
  } else {
    rows = tickets.map(t => {
      const flightInfo = t.flight
        ? `${getCityName(t.flight.from_city)} → ${getCityName(t.flight.to_city)}`
        : 'Silinmiş uçuş';
      const depTime = t.flight ? formatDateTime(t.flight.departure_time) : '-';
      return `
        <tr>
          <td style="font-family:monospace;">${t.ticket_id.slice(0,10)}</td>
          <td>${t.passenger_name} ${t.passenger_surname}</td>
          <td>${t.passenger_email}</td>
          <td>${flightInfo}</td>
          <td>${depTime}</td>
          <td>${t.seat_number || 'Otomatik'}</td>
          <td>${formatDate(t.createdAt)}</td>
        </tr>`;
    }).join('');
  }

  return `
    <div class="card">
      <div class="admin-top">
        <h2>Bilet Rezervasyonları</h2>
        <div style="display:flex;gap:8px;">
          <a href="#/admin" class="btn btn-secondary btn-sm">← Uçuşlara Dön</a>
          <button class="btn btn-secondary btn-sm" onclick="adminLogout()">Çıkış</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Bilet ID</th><th>Yolcu</th><th>E-Posta</th><th>Uçuş</th><th>Kalkış</th><th>Koltuk</th><th>Tarih</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

// --- MY TICKETS (Bilet Sorgulama) ---
function renderMyTickets() {
  return `
    <div style="max-width:600px;margin:0 auto;">
      <div class="card">
        <h2>Bilet Sorgula</h2>
        <p style="color:var(--text-secondary);margin-bottom:20px;">Rezervasyon yaptığınız e-posta adresini girerek biletlerinizi görüntüleyebilirsiniz.</p>
        <form id="ticketLookupForm" class="form-stack">
          <div class="form-group">
            <label>E-Posta Adresiniz</label>
            <input type="email" id="lookupEmail" required placeholder="ornek@email.com">
          </div>
          <button type="submit" class="btn btn-primary">Biletlerimi Göster</button>
        </form>
        <div id="lookupResult" style="margin-top:20px;"></div>
      </div>
    </div>`;
}

function renderTicketCards(tickets) {
  if (tickets.length === 0) {
    return '<div class="empty-state"><div class="icon">🎫</div><p>Bu e-posta adresine ait bilet bulunamadı.</p></div>';
  }
  return tickets.map(t => {
    const f = t.flight;
    const routeInfo = f ? `${getCityName(f.from_city)} → ${getCityName(f.to_city)}` : 'Silinmiş uçuş';
    const depInfo = f ? formatDateTime(f.departure_time) : '-';
    const arrInfo = f ? formatDateTime(f.arrival_time) : '-';
    return `
      <div class="card" style="margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div class="flight-route" style="font-size:16px;">
            <span>${routeInfo.split(' → ')[0]}</span>
            <span class="arrow">→</span>
            <span>${routeInfo.split(' → ')[1] || ''}</span>
          </div>
          <span class="badge badge-accent">Bilet ID: ${t.ticket_id.slice(0,10)}</span>
        </div>
        <div class="ticket-detail">
          <div class="row"><span class="label">Yolcu</span><span>${t.passenger_name} ${t.passenger_surname}</span></div>
          <div class="row"><span class="label">Kalkış</span><span>${depInfo}</span></div>
          <div class="row"><span class="label">Varış</span><span>${arrInfo}</span></div>
          <div class="row"><span class="label">Koltuk</span><span>${t.seat_number || 'Otomatik'}</span></div>
        </div>
      </div>`;
  }).join('');
}

// ============================================================
// EVENT BINDING
// ============================================================
function bindEvents() {
  // Search
  const sf = document.getElementById('searchForm');
  if (sf) sf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const from = document.getElementById('searchFrom').value;
    const to = document.getElementById('searchTo').value;
    const date = document.getElementById('searchDate').value;
    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;
    if (date) params.date = date;
    const qs = new URLSearchParams(params).toString();
    try {
      const flights = await request('/flights' + (qs ? '?' + qs : ''));
      const container = document.getElementById('flightsContainer');
      if (flights.length === 0) {
        container.innerHTML = '<div class="empty-state"><div class="icon">✈</div><p>Uçuş bulunamadı.</p></div>';
      } else {
        container.innerHTML = '<div class="flights-grid">' + flights.map(f => renderFlightCard(f)).join('') + '</div>';
      }
    } catch(err) {
      document.getElementById('flightsContainer').innerHTML = '<div class="alert alert-error">' + err.message + '</div>';
    }
  });

  // Book
  const bf = document.getElementById('bookForm');
  if (bf) bf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('bookError');
    errEl.innerHTML = '';
    try {
      const data = await request('/tickets', {
        method: 'POST',
        body: {
          passenger_name: document.getElementById('bName').value,
          passenger_surname: document.getElementById('bSurname').value,
          passenger_email: document.getElementById('bEmail').value,
          flight_id: bf.dataset.flightId,
          seat_number: document.getElementById('bSeat').value.trim() || undefined
        }
      });
      lastBooking = data;
      navigate('/confirmation');
    } catch(err) {
      errEl.innerHTML = '<div class="alert alert-error">' + err.message + '</div>';
    }
  });

  // Login
  const lf = document.getElementById('loginForm');
  if (lf) lf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    errEl.innerHTML = '';
    try {
      const data = await request('/admin/login', {
        method: 'POST',
        body: {
          username: document.getElementById('loginUser').value,
          password: document.getElementById('loginPass').value
        }
      });
      setToken(data.token);
      navigate('/admin');
    } catch(err) {
      errEl.innerHTML = '<div class="alert alert-error">' + err.message + '</div>';
    }
  });

  // Flight Form
  const ff = document.getElementById('flightForm');
  if (ff) ff.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('flightFormError');
    errEl.innerHTML = '';
    const editId = ff.dataset.editId;
    const payload = {
      from_city: document.getElementById('fFrom').value,
      to_city: document.getElementById('fTo').value,
      departure_time: new Date(document.getElementById('fDep').value).toISOString(),
      arrival_time: new Date(document.getElementById('fArr').value).toISOString(),
      price: Number(document.getElementById('fPrice').value),
      seats_total: Number(document.getElementById('fTotal').value)
    };
    const avail = document.getElementById('fAvail').value;
    if (avail !== '') payload.seats_available = Number(avail);
    try {
      if (editId) await request('/flights/' + editId, { method: 'PUT', body: payload, auth: true });
      else await request('/flights', { method: 'POST', body: payload, auth: true });
      navigate('/admin');
    } catch(err) {
      errEl.innerHTML = '<div class="alert alert-error">' + err.message + '</div>';
    }
  });

  // Ticket Lookup
  const tl = document.getElementById('ticketLookupForm');
  if (tl) tl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('lookupEmail').value.trim();
    const resultEl = document.getElementById('lookupResult');
    if (!email) return;
    resultEl.innerHTML = '<div class="spinner"></div>';
    try {
      await loadCities();
      const tickets = await request('/tickets/' + encodeURIComponent(email));
      resultEl.innerHTML = renderTicketCards(tickets);
    } catch(err) {
      resultEl.innerHTML = '<div class="alert alert-error">' + err.message + '</div>';
    }
  });
}

// --- Global functions ---
window.deleteFlight = async function(id) {
  if (!confirm('Bu uçuşu silmek istediğinize emin misiniz?')) return;
  try {
    await request('/flights/' + id, { method: 'DELETE', auth: true });
    router();
  } catch(err) {
    const el = document.getElementById('adminError');
    if (el) el.innerHTML = '<div class="alert alert-error">' + err.message + '</div>';
  }
};

window.adminLogout = function() {
  clearToken();
  navigate('/admin/login');
};

window.navigate = navigate;
