import os
from typing import Optional
from fastapi import FastAPI, Path, Query, Request, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.encoders import jsonable_encoder
from fastapi.security import HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import text
from user_jwt import createToken, validateToken
from bd.database import Session, engine, Base, DB_MODE, DB_HOST, DB_NAME
from models.movie import Movie as ModelMovie

app = FastAPI(
    title='Aprendiendo FastAPI - Catálogo de Películas (PostgreSQL Cloud)',
    description='API RESTful con autenticación JWT, CORS y base de datos PostgreSQL en Railway',
    version='2.0.0'
)

# Configuración de CORS para permitir consumo desde cualquier navegador
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)


def seed_initial_movies():
    db = Session()
    try:
        if db.query(ModelMovie).count() == 0:
            initial_movies = [
                ModelMovie(
                    title="El Padrino",
                    overview="El Padrino es una película de 1972 dirigida por Francis Ford Coppola sobre la familia Corleone.",
                    year=1972,
                    rating=9.2,
                    category="Crimen",
                ),
                ModelMovie(
                    title="Titanes del Pacífico",
                    overview="Titanes del Pacífico es una película de 2013 dirigida por Guillermo del Toro sobre robots gigantes.",
                    year=2013,
                    rating=8.8,
                    category="Acción",
                ),
            ]
            db.add_all(initial_movies)
            db.commit()
    finally:
        db.close()


seed_initial_movies()


class BearerJWT(HTTPBearer):
    def __init__(self):
        super().__init__(auto_error=False)

    async def __call__(self, request: Request):
        auth = await super().__call__(request)
        token = auth.credentials if (auth and auth.credentials) else request.cookies.get("access_token")
        if not token:
            raise HTTPException(
                status_code=401,
                detail='No autenticado. Inicia sesión en POST /login o autoriza con Bearer JWT en /docs.'
            )
        try:
            data = validateToken(token)
        except Exception:
            raise HTTPException(status_code=403, detail='Token inválido o mal formado')
        if data.get('email') != 'papasconqueso@gmail.com':
            raise HTTPException(status_code=403, detail='Credenciales incorrectas')


class User(BaseModel):
    email: str = Field(default='papasconqueso@gmail.com')
    password: str = Field(default='123')


class Movie(BaseModel):
    id: Optional[int] = Field(default=None, description="Opcional: la base de datos lo asigna automáticamente")
    title: str = Field(default='Interestelar', min_length=1, max_length=120)
    overview: str = Field(default='Viaje espacial a través de un agujero de gusano.', min_length=3, max_length=500)
    year: int = Field(default=2024, ge=1888, le=2035)
    rating: float = Field(default=9.0, ge=0, le=10)
    category: str = Field(default='Ciencia Ficción', min_length=2, max_length=50)


@app.post('/login', tags=['authentication'])
def login(user: User):
    if user.email == 'papasconqueso@gmail.com' and user.password == '123':
        token: str = createToken(user.model_dump())
        response = JSONResponse(content=token)
        # También guarda cookie HttpOnly para facilitar pruebas directas en /docs tras hacer /login
        response.set_cookie(key="access_token", value=token, httponly=True, samesite="lax")
        return response
    raise HTTPException(status_code=401, detail='Credenciales inválidas')


@app.post('/logout', tags=['authentication'])
def logout():
    response = JSONResponse(content={'message': 'Sesión cerrada correctamente'})
    response.delete_cookie(key="access_token")
    return response


@app.get("/", tags=['inicio'])
def read_root():
    return HTMLResponse(
        '<h2>API FastAPI + PostgreSQL en Railway funcionando correctamente</h2>'
        '<p>Documentación interactiva: <a href="/docs">/docs</a> | '
        'Frontend web y Visor de BD: <a href="/app/">/app/</a> | '
        'Estado de BD en la nube: <a href="/db-status">/db-status</a></p>'
    )


@app.get('/db-status', tags=['Base de Datos Cloud'])
def get_database_status():
    db = Session()
    try:
        if DB_MODE.startswith("PostgreSQL"):
            version_str = db.execute(text("SELECT version()")).scalar()
        else:
            version_str = f"SQLite {db.execute(text('SELECT sqlite_version()')).scalar()}"
        movies = db.query(ModelMovie).order_by(ModelMovie.id.asc()).all()
        rows = jsonable_encoder(movies)
        return JSONResponse(
            status_code=200,
            content={
                "connected": True,
                "engine": DB_MODE,
                "host": DB_HOST,
                "database": DB_NAME,
                "server_version": version_str,
                "table": "movies",
                "total_rows": len(rows),
                "rows": rows,
            },
        )
    finally:
        db.close()


@app.get('/movies', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def get_movies():
    db = Session()
    try:
        data = db.query(ModelMovie).order_by(ModelMovie.id.asc()).all()
        return JSONResponse(content=jsonable_encoder(data))
    finally:
        db.close()


@app.get('/movies/{id}', tags=['Movies'], status_code=200, dependencies=[Depends(BearerJWT())])
def get_movie(id: int = Path(ge=1)):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        return JSONResponse(status_code=200, content=jsonable_encoder(data))
    finally:
        db.close()


@app.get('/movies/', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def get_movies_by_category(category: str = Query(min_length=1, max_length=50)):
    db = Session()
    try:
        data = (
            db.query(ModelMovie)
            .filter(ModelMovie.category.ilike(f"%{category.strip()}%"))
            .order_by(ModelMovie.id.asc())
            .all()
        )
        return JSONResponse(content=jsonable_encoder(data))
    finally:
        db.close()


@app.post('/movies', tags=['Movies'], status_code=201, dependencies=[Depends(BearerJWT())])
def create_movie(movie: Movie):
    db = Session()
    try:
        movie_data = movie.model_dump(exclude_none=True)
        if movie_data.get('id') is not None and movie_data.get('id') <= 0:
            movie_data.pop('id', None)

        if 'id' in movie_data:
            existing = db.query(ModelMovie).filter(ModelMovie.id == movie_data['id']).first()
            if existing:
                raise HTTPException(status_code=400, detail='Ya existe una película con ese ID')

        newMovie = ModelMovie(**movie_data)
        db.add(newMovie)
        db.commit()
        db.refresh(newMovie)

        # Sincronizar secuencia de PostgreSQL por si se insertó un ID manual
        if DB_MODE.startswith("PostgreSQL"):
            db.execute(
                text("SELECT setval(pg_get_serial_sequence('movies', 'id'), COALESCE((SELECT MAX(id) FROM movies), 1))")
            )
            db.commit()

        result = jsonable_encoder(newMovie)
        return JSONResponse(status_code=201, content={'message': 'Se ha cargado una nueva pelicula', 'movie': result})
    finally:
        db.close()


@app.put('/movies/{id}', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def update_movie(id: int, movie: Movie):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        data.title = movie.title
        data.overview = movie.overview
        data.year = movie.year
        data.rating = movie.rating
        data.category = movie.category
        db.commit()
        db.refresh(data)
        updated = jsonable_encoder(data)
        return JSONResponse(status_code=200, content={'message': 'Se ha modificado la película', 'movie': updated})
    finally:
        db.close()


@app.delete('/movies/{id}', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def delete_movie(id: int):
    db = Session()
    try:
        data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
        if not data:
            return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
        db.delete(data)
        db.commit()
        return JSONResponse(status_code=200, content={'message': 'Se ha eliminado la película'})
    finally:
        db.close()


frontend_dir = os.path.join(os.path.dirname(os.path.realpath(__file__)), 'frontend')
if os.path.isdir(frontend_dir):
    app.mount('/app', StaticFiles(directory=frontend_dir, html=True), name='frontend')
