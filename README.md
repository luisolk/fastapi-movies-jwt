# API de Películas con FastAPI, JWT y Frontend Consumidor

Proyecto práctico de **Despliegue y Consumo de API con FastAPI**, autenticación mediante **JSON Web Tokens (JWT)**, persistencia en **SQLite + SQLAlchemy**, configuración de **CORS (`CORSMiddleware`)** e interfaz web consumidora en **HTML5, CSS3 y JavaScript**.

## Enlaces en Producción (Railway + GitHub)

- **API Desplegada:** https://fastapi-movies-api-production.up.railway.app
- **Documentación Interactiva (`/docs`):** https://fastapi-movies-api-production.up.railway.app/docs
- **Frontend Consumidor en línea (`/app`):** https://fastapi-movies-api-production.up.railway.app/app
- **Repositorio en GitHub:** https://github.com/luisolk/fastapi-movies-jwt

## Estructura del Proyecto

```text
├── bd/
│   ├── __init__.py
│   └── database.py          # Configuración de SQLAlchemy y SQLite
├── models/
│   └── movie.py             # Modelo ORM Movie
├── frontend/
│   ├── index.html           # Interfaz web consumidora (Login JWT + CRUD)
│   ├── styles.css           # Estilos responsivos modernos
│   └── app.js               # Cliente fetch con Bearer JWT y bitácora HTTP
├── main.py                  # Aplicación FastAPI + CORSMiddleware + Endpoints
├── user_jwt.py              # Generación y validación de tokens JWT (HS256)
├── requirements.txt         # Dependencias del proyecto
├── Procfile                 # Comando de arranque para Railway / plataformas PaaS
├── railway.json             # Configuración de despliegue en Railway
├── render.yaml              # Blueprint de despliegue en Render
└── .gitignore               # Exclusión de entornos virtuales (venv/vnv) y caché
```

## Credenciales de Prueba (JWT)

- **Correo:** `papasconqueso@gmail.com`
- **Contraseña:** `123`

## Endpoints Principales

| Método | Ruta | Autenticación | Descripción |
|--------|------|---------------|-------------|
| `POST` | `/login` | Pública | Valida credenciales y retorna token JWT |
| `GET` | `/movies` | `Bearer JWT` | Lista todas las películas |
| `GET` | `/movies/{id}` | `Bearer JWT` | Obtiene una película por su ID |
| `GET` | `/movies/?category=` | `Bearer JWT` | Filtra películas por categoría |
| `POST` | `/movies` | `Bearer JWT` | Registra una nueva película |
| `PUT` | `/movies/{id}` | `Bearer JWT` | Modifica una película existente |
| `DELETE` | `/movies/{id}` | `Bearer JWT` | Elimina una película por su ID |
| `GET` | `/docs` | Pública | Documentación interactiva Swagger UI |
| `GET` | `/app` | Pública | Interfaz web consumidora integrada |

## Ejecución en Local

```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

- **Swagger UI (`/docs`):** `http://127.0.0.1:8000/docs`
- **Frontend consumidor (`/app`):** `http://127.0.0.1:8000/app` (o abriendo `frontend/index.html` directamente en el navegador).
