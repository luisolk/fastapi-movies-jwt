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
const httpLog = document.getElementById('httpLog');
const clearLogBtn = document.getElementById('clearLogBtn');

function updateApiLinks() {
  apiUrlInput.value = apiBaseUrl;
  docsLink.href = `${apiBaseUrl}/docs`;
}

function showToast(message, type = 'info') {
  toastBanner.textContent = message;
  toastBanner.className = `toast toast-${type}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toastBanner.classList.add('hidden');
  }, 5000);
}

function logHttp(method, endpoint, status, payload) {
  const emptyMsg = httpLog.querySelector('.log-empty');
  if (emptyMsg) emptyMsg.remove();

  const entry = document.createElement('div');
  entry.className = 'log-entry';
  const ok = status >= 200 && status < 300;
  const timeStr = new Date().toLocaleTimeString();
  const summary = typeof payload === 'string'
    ? (payload.length > 90 ? `${payload.slice(0, 90)}...` : payload)
    : JSON.stringify(payload).slice(0, 140);

  entry.innerHTML = `
    <span class="hint">[${timeStr}]</span>
    <span class="log-method method-${method}">${method}</span>
    <span class="log-url">${apiBaseUrl}${endpoint}</span>
    <span class="${ok ? 'log-status-ok' : 'log-status-err'}">→ HTTP ${status}</span>
    <div class="log-detail">${escapeHtml(summary)}</div>
  `;
  httpLog.prepend(entry);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
    const errMsg =
      (data && (data.detail || data.message)) ||
      `Error HTTP ${response.status}`;
    throw new Error(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg));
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

async function loadAllMovies() {
  try {
    const movies = await apiRequest('/movies');
    renderMovies(movies);
  } catch (err) {
    showToast(`No se pudieron cargar las películas: ${err.message}`, 'error');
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
  try {
    const res = await apiRequest(`/movies/${id}`, { method: 'DELETE' });
    showToast(res.message || `Película #${id} eliminada correctamente`, 'success');
    if (String(editMovieIdInput.value) === String(id)) {
      resetMovieForm();
    }
    await loadAllMovies();
  } catch (err) {
    showToast(`Error al eliminar #${id}: ${err.message}`, 'error');
  }
}

// Eventos
saveApiUrlBtn.addEventListener('click', () => {
  const val = apiUrlInput.value.trim().replace(/\/+$/, '');
  if (!val) return;
  apiBaseUrl = val;
  localStorage.setItem(STORAGE_API_KEY, apiBaseUrl);
  updateApiLinks();
  showToast(`Conectado al endpoint base: ${apiBaseUrl}`, 'info');
  if (jwtToken) loadAllMovies();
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
    showToast('Sesión iniciada con éxito. Token JWT almacenado.', 'success');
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

logoutBtn.addEventListener('click', () => {
  jwtToken = '';
  localStorage.removeItem(STORAGE_TOKEN_KEY);
  updateAuthUI();
  moviesCountBadge.textContent = '0 registros';
  moviesContainer.innerHTML = `<div class="empty-state">Sesión cerrada. Inicia sesión nuevamente con JWT para consultar la API.</div>`;
  showToast('Sesión JWT cerrada.', 'info');
});

overviewInput.addEventListener('input', () => {
  overviewCount.textContent = overviewInput.value.length;
});

cancelEditBtn.addEventListener('click', resetMovieForm);

movieForm.addEventListener('submit', async (e) => {
  e.preventDefault();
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
      showToast(res.message || `Película #${editingId} actualizada`, 'success');
    } else {
      const res = await apiRequest('/movies', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast(res.message || 'Película creada exitosamente', 'success');
    }
    resetMovieForm();
    await loadAllMovies();
  } catch (err) {
    showToast(`Error al guardar película: ${err.message}`, 'error');
  }
});

loadAllBtn.addEventListener('click', loadAllMovies);

searchByIdBtn.addEventListener('click', async () => {
  const id = Number(searchIdInput.value);
  if (!id) {
    showToast('Ingresa un ID válido entre 1 y 100.', 'error');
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
  if (category.length < 3) {
    showToast('Ingresa una categoría de al menos 3 caracteres.', 'error');
    return;
  }
  try {
    const movies = await apiRequest(`/movies/?category=${encodeURIComponent(category)}`);
    renderMovies(movies);
    showToast(`Filtro aplicado para categoría "${category}".`, 'info');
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
if (jwtToken) {
  loadAllMovies();
}
