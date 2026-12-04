const STORAGE_API_KEY = 'fastapi_movies_api_url';
const STORAGE_TOKEN_KEY = 'fastapi_movies_jwt_token';
const DEFAULT_CLOUD_API_URL = 'https://fastapi-movies-api-production.up.railway.app';

function detectDefaultApiUrl() {
  const saved = localStorage.getItem(STORAGE_API_KEY);
  if (saved) return saved.replace(/\/+$/, '');
  if (window.location.protocol.startsWith('http') && window.location.pathname.startsWith('/app')) {
    return window.location.origin;
  }
  return DEFAULT_CLOUD_API_URL;
}

let apiBaseUrl = detectDefaultApiUrl();
let jwtToken = localStorage.getItem(STORAGE_TOKEN_KEY) || '';

// Elementos del DOM
const apiUrlInput = document.getElementById('apiUrlInput');
const saveApiUrlBtn = document.getElementById('saveApiUrlBtn');
const docsLink = document.getElementById('docsLink');
const dbJsonLink = document.getElementById('dbJsonLink');
const toastBanner = document.getElementById('toastBanner');

const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const fillDemoBtn = document.getElementById('fillDemoBtn');
const authBadge = document.getElementById('authBadge');
const sessionPanel = document.getElementById('sessionPanel');
const tokenPreview = document.getElementById('tokenPreview');
const copyTokenBtn = document.getElementById('copyTokenBtn');
const logoutBtn = document.getElementById('logoutBtn');

const movieForm = document.getElementById('movieForm');
const movieFormTitle = document.getElementById('movieFormTitle');
const formModeBadge = document.getElementById('formModeBadge');
const editMovieIdInput = document.getElementById('editMovieId');
const titleInput = document.getElementById('titleInput');
const overviewInput = document.getElementById('overviewInput');
const overviewCount = document.getElementById('overviewCount');
const yearInput = document.getElementById('yearInput');
const ratingInput = document.getElementById('ratingInput');
const categoryInput = document.getElementById('categoryInput');
const submitMovieBtn = document.getElementById('submitMovieBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');

const searchIdInput = document.getElementById('searchIdInput');
const searchByIdBtn = document.getElementById('searchByIdBtn');
const filterCategoryInput = document.getElementById('filterCategoryInput');
const filterCategoryBtn = document.getElementById('filterCategoryBtn');
const loadAllBtn = document.getElementById('loadAllBtn');

const moviesContainer = document.getElementById('moviesContainer');
const moviesCountBadge = document.getElementById('moviesCountBadge');

const dbEngineBadge = document.getElementById('dbEngineBadge');
const dbMetaSubtitle = document.getElementById('dbMetaSubtitle');
const dbMetaGrid = document.getElementById('dbMetaGrid');
const dbTableBody = document.getElementById('dbTableBody');
const refreshDbBtn = document.getElementById('refreshDbBtn');

const httpLog = document.getElementById('httpLog');
const clearLogBtn = document.getElementById('clearLogBtn');

function updateApiLinks() {
  apiUrlInput.value = apiBaseUrl;
  docsLink.href = `${apiBaseUrl}/docs`;
  dbJsonLink.href = `${apiBaseUrl}/db-status`;
}

function showToast(message, type = 'info') {
  toastBanner.textContent = message;
  toastBanner.className = `toast toast-${type}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastBanner.classList.add('hidden');
  }, 5500);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function logHttp(method, endpoint, status, payload) {
  const emptyMsg = httpLog.querySelector('.log-empty');
  if (emptyMsg) emptyMsg.remove();

  const entry = document.createElement('div');
  entry.className = 'log-entry';
  const ok = status >= 200 && status < 300;
  const timeStr = new Date().toLocaleTimeString();
  const summary =
    typeof payload === 'string'
      ? payload.length > 90
        ? `${payload.slice(0, 90)}...`
        : payload
      : JSON.stringify(payload).slice(0, 145);

  entry.innerHTML = `
    <span class="hint">[${timeStr}]</span>
    <span class="log-method method-${method}">${method}</span>
    <span class="log-url">${apiBaseUrl}${endpoint}</span>
    <span class="${ok ? 'log-status-ok' : 'log-status-err'}">→ HTTP ${status}</span>
    <div class="log-detail">${escapeHtml(summary)}</div>
  `;
  httpLog.prepend(entry);
}

function formatApiError(data, status) {
  if (!data) return `Error HTTP ${status}`;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail)) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : 'campo';
        return `${field}: ${item.msg}`;
      })
      .join(' | ');
  }
  if (typeof data.message === 'string') return data.message;
  return `Error HTTP ${status}`;
}

async function apiRequest(endpoint, options = {}) {
  const method = options.method || 'GET';
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (jwtToken) {
    headers['Authorization'] = `Bearer ${jwtToken}`;
  }

  const response = await fetch(`${apiBaseUrl}${endpoint}`, {
    ...options,
    method,
    headers,
  });

  let data;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  logHttp(method, endpoint, response.status, data);

  if (!response.ok) {
    throw new Error(formatApiError(data, response.status));
  }
  return data;
}

function updateAuthUI() {
  if (jwtToken) {
    authBadge.textContent = 'JWT Activo';
    authBadge.className = 'badge badge-success';
    sessionPanel.classList.remove('hidden');
    tokenPreview.textContent =
      jwtToken.length > 48 ? `${jwtToken.slice(0, 28)}...${jwtToken.slice(-14)}` : jwtToken;
  } else {
    authBadge.textContent = 'Sin sesión';
    authBadge.className = 'badge badge-neutral';
    sessionPanel.classList.add('hidden');
    tokenPreview.textContent = '';
  }
}

function renderMovies(movies) {
  const list = Array.isArray(movies) ? movies : movies ? [movies] : [];
  moviesCountBadge.textContent = `${list.length} ${list.length === 1 ? 'registro' : 'registros'}`;

  if (list.length === 0) {
    moviesContainer.innerHTML = `<div class="empty-state">No se encontraron películas para esta consulta.</div>`;
    return;
  }

  moviesContainer.innerHTML = list
    .map(
      (m) => `
      <article class="movie-card" data-movie-id="${m.id}">
        <div>
          <div class="movie-top">
            <span class="movie-id">ID #${m.id}</span>
            <span class="movie-rating">★ ${Number(m.rating).toFixed(1)} / 10</span>
          </div>
          <h3 class="movie-title">${escapeHtml(m.title)}</h3>
          <div class="movie-meta">
            <span class="category-pill">${escapeHtml(m.category)}</span>
            <span>📅 ${m.year}</span>
          </div>
          <p class="movie-overview" style="margin-top: 0.55rem;">${escapeHtml(m.overview)}</p>
        </div>
        <div class="movie-actions">
          <button type="button" class="btn btn-secondary btn-sm btn-edit" data-id="${m.id}">
            ✏️ Editar (PUT)
          </button>
          <button type="button" class="btn btn-danger btn-sm btn-delete" data-id="${m.id}">
            🗑️ Eliminar
          </button>
        </div>
      </article>
    `
    )
    .join('');

  moviesContainer.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const movie = list.find((item) => String(item.id) === String(btn.dataset.id));
      if (movie) startEditMovie(movie);
    });
  });

  moviesContainer.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => handleDeleteMovie(Number(btn.dataset.id)));
  });
}

async function refreshDatabaseInspector() {
  try {
    const info = await apiRequest('/db-status');
    dbEngineBadge.textContent = info.engine || 'Conectado';
    dbEngineBadge.className = 'badge badge-success';
    dbMetaSubtitle.textContent = info.server_version || '';

    dbMetaGrid.innerHTML = `
      <div class="db-stat">
        <div class="db-stat-label">Motor</div>
        <div class="db-stat-val">${escapeHtml(info.engine)}</div>
      </div>
      <div class="db-stat">
        <div class="db-stat-label">Host Cloud</div>
        <div class="db-stat-val">${escapeHtml(info.host)}</div>
      </div>
      <div class="db-stat">
        <div class="db-stat-label">Base / Tabla</div>
        <div class="db-stat-val">${escapeHtml(info.database)} → ${escapeHtml(info.table)}</div>
      </div>
      <div class="db-stat">
        <div class="db-stat-label">Filas Totales</div>
        <div class="db-stat-val">${escapeHtml(info.total_rows)} registros</div>
      </div>
    `;

    const rows = Array.isArray(info.rows) ? info.rows : [];
    if (rows.length === 0) {
      dbTableBody.innerHTML = `<tr><td colspan="6" class="db-empty-cell">La tabla movies está vacía.</td></tr>`;
      return;
    }

    dbTableBody.innerHTML = rows
      .map(
        (r) => `
        <tr>
          <td><strong>#${escapeHtml(r.id)}</strong></td>
          <td>${escapeHtml(r.title)}</td>
          <td>${escapeHtml(r.category)}</td>
          <td>${escapeHtml(r.year)}</td>
          <td>★ ${Number(r.rating).toFixed(1)}</td>
          <td>${escapeHtml(r.overview)}</td>
        </tr>
      `
      )
      .join('');
  } catch (err) {
    dbEngineBadge.textContent = 'Error BD';
    dbEngineBadge.className = 'badge badge-warning';
    dbMetaSubtitle.textContent = `No se pudo consultar /db-status: ${err.message}`;
  }
}

async function loadAllMovies() {
  try {
    const movies = await apiRequest('/movies');
    renderMovies(movies);
    await refreshDatabaseInspector();
  } catch (err) {
    showToast(`Inicia sesión JWT primero para consultar /movies: ${err.message}`, 'error');
  }
}

function startEditMovie(movie) {
  editMovieIdInput.value = movie.id;
  titleInput.value = movie.title;
  overviewInput.value = movie.overview;
  overviewCount.textContent = movie.overview.length;
  yearInput.value = movie.year;
  ratingInput.value = movie.rating;
  categoryInput.value = movie.category;

  movieFormTitle.textContent = `✏️ Editar Película #${movie.id} (PUT)`;
  formModeBadge.textContent = `ID #${movie.id}`;
  formModeBadge.className = 'badge badge-warning';
  submitMovieBtn.textContent = `Actualizar película #${movie.id}`;
  cancelEditBtn.classList.remove('hidden');
  movieForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function resetMovieForm() {
  movieForm.reset();
  editMovieIdInput.value = '';
  yearInput.value = '2024';
  ratingInput.value = '9.0';
  overviewCount.textContent = '0';
  movieFormTitle.textContent = '➕ Nueva Película (POST)';
  formModeBadge.textContent = 'CREAR';
  formModeBadge.className = 'badge badge-info';
  submitMovieBtn.textContent = 'Guardar película';
  cancelEditBtn.classList.add('hidden');
}

async function handleDeleteMovie(id) {
  if (!jwtToken) {
    showToast('Debes iniciar sesión con JWT antes de eliminar una película.', 'error');
    return;
  }
  try {
    const res = await apiRequest(`/movies/${id}`, { method: 'DELETE' });
    showToast(res.message || `Película #${id} eliminada de PostgreSQL`, 'success');
    if (String(editMovieIdInput.value) === String(id)) {
      resetMovieForm();
    }
    await loadAllMovies();
  } catch (err) {
    showToast(`Error al eliminar #${id}: ${err.message}`, 'error');
  }
}

// Eventos
saveApiUrlBtn.addEventListener('click', async () => {
  const val = apiUrlInput.value.trim().replace(/\/+$/, '');
  if (!val) return;
  apiBaseUrl = val;
  localStorage.setItem(STORAGE_API_KEY, apiBaseUrl);
  updateApiLinks();
  showToast(`Conectado al endpoint base: ${apiBaseUrl}`, 'info');
  await refreshDatabaseInspector();
  if (jwtToken) await loadAllMovies();
});

fillDemoBtn.addEventListener('click', () => {
  emailInput.value = 'papasconqueso@gmail.com';
  passwordInput.value = '123';
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const result = await apiRequest('/login', {
      method: 'POST',
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });
    jwtToken = typeof result === 'string' ? result : result.token;
    localStorage.setItem(STORAGE_TOKEN_KEY, jwtToken);
    updateAuthUI();
    showToast('Sesión iniciada con éxito. Token JWT activo.', 'success');
    await loadAllMovies();
  } catch (err) {
    showToast(`Error de autenticación: ${err.message}`, 'error');
  }
});

copyTokenBtn.addEventListener('click', async () => {
  if (!jwtToken) return;
  await navigator.clipboard.writeText(jwtToken);
  showToast('Token JWT copiado al portapapeles.', 'info');
});

logoutBtn.addEventListener('click', async () => {
  jwtToken = '';
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  try {
    await apiRequest('/logout', { method: 'POST' });
  } catch (_) {}
  updateAuthUI();
  moviesCountBadge.textContent = '0 registros';
  moviesContainer.innerHTML = `<div class="empty-state">Sesión cerrada. Inicia sesión nuevamente con JWT para administrar películas.</div>`;
  showToast('Sesión JWT cerrada.', 'info');
});

overviewInput.addEventListener('input', () => {
  overviewCount.textContent = overviewInput.value.length;
});

cancelEditBtn.addEventListener('click', resetMovieForm);

movieForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!jwtToken) {
    showToast('Primero haz clic en "Iniciar sesión (POST /login)" para obtener tu token JWT.', 'error');
    return;
  }

  const payload = {
    title: titleInput.value.trim(),
    overview: overviewInput.value.trim(),
    year: Number(yearInput.value),
    rating: Number(ratingInput.value),
    category: categoryInput.value.trim(),
  };

  const editingId = editMovieIdInput.value;
  try {
    if (editingId) {
      const res = await apiRequest(`/movies/${editingId}`, {
        method: 'PUT',
        body: JSON.stringify({ id: Number(editingId), ...payload }),
      });
      showToast(res.message || `Película #${editingId} actualizada en PostgreSQL`, 'success');
    } else {
      const res = await apiRequest('/movies', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const newId = res.movie && res.movie.id ? ` (ID #${res.movie.id})` : '';
      showToast(`${res.message || 'Película guardada en PostgreSQL'}${newId}`, 'success');
    }
    resetMovieForm();
    await loadAllMovies();
  } catch (err) {
    showToast(`No se pudo guardar la película: ${err.message}`, 'error');
  }
});

loadAllBtn.addEventListener('click', loadAllMovies);
refreshDbBtn.addEventListener('click', refreshDatabaseInspector);

searchByIdBtn.addEventListener('click', async () => {
  const id = Number(searchIdInput.value);
  if (!id || id < 1) {
    showToast('Ingresa un ID válido (1 o mayor).', 'error');
    return;
  }
  try {
    const movie = await apiRequest(`/movies/${id}`);
    renderMovies([movie]);
    showToast(`Película #${id} encontrada.`, 'info');
  } catch (err) {
    renderMovies([]);
    showToast(`Búsqueda ID #${id}: ${err.message}`, 'error');
  }
});

filterCategoryBtn.addEventListener('click', async () => {
  const category = filterCategoryInput.value.trim();
  if (!category) {
    showToast('Ingresa una categoría para filtrar.', 'error');
    return;
  }
  try {
    const movies = await apiRequest(`/movies/?category=${encodeURIComponent(category)}`);
    renderMovies(movies);
    showToast(`Filtro aplicado para "${category}".`, 'info');
  } catch (err) {
    showToast(`Error al filtrar por categoría: ${err.message}`, 'error');
  }
});

clearLogBtn.addEventListener('click', () => {
  httpLog.innerHTML = `<div class="log-empty">Bitácora limpiada.</div>`;
});

// Inicialización
updateApiLinks();
updateAuthUI();
refreshDatabaseInspector();
if (jwtToken) {
  loadAllMovies();
}
