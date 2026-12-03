import os
from fastapi import FastAPI, Path, Query, Request, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.encoders import jsonable_encoder
from fastapi.security import HTTPBearer
from pydantic import BaseModel, Field
from typing import Optional
from user_jwt import createToken, validateToken
from bd.database import Session, engine, Base
from models.movie import Movie as ModelMovie

app = FastAPI(
    title='Aprendiendo FastAPI - Catálogo de Películas',
    description='API RESTful con autenticación JWT y operaciones CRUD sobre SQLite',
    version='1.0.0'
)

# Configuración de CORS para permitir consumo desde el frontend en el navegador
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
    async def __call__(self, request: Request):
        auth = await super().__call__(request)
        try:
            data = validateToken(auth.credentials)
        except Exception:
            raise HTTPException(status_code=403, detail='Token inválido o mal formado')
        if data.get('email') != 'papasconqueso@gmail.com':
            raise HTTPException(status_code=403, detail='Credenciales incorrectas')


class User(BaseModel):
    email: str
    password: str


class Movie(BaseModel):
    id: Optional[int] = None
    title: str = Field(default='Titulo de la pelicula', min_length=5, max_length=60)
    overview: str = Field(default='Descripcion de la pelicula', min_length=15, max_length=150)
    year: int = Field(default=2023, le=2026)
    rating: float = Field(ge=1, le=10)
    category: str = Field(default='Categoria', min_length=3, max_length=25)


@app.post('/login', tags=['authentication'])
def login(user: User):
    if user.email == 'papasconqueso@gmail.com' and user.password == '123':
        token: str = createToken(user.model_dump())
        return JSONResponse(content=token)
    raise HTTPException(status_code=401, detail='Credenciales inválidas')


@app.get("/", tags=['inicio'])
def read_root():
    return HTMLResponse(
        '<h2>API FastAPI desplegada correctamente</h2>'
        '<p>Documentación interactiva: <a href="/docs">/docs</a> | Frontend web: <a href="/app">/app</a></p>'
    )


@app.get('/movies', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def get_movies():
    db = Session()
    data = db.query(ModelMovie).all()
    db.close()
    return JSONResponse(content=jsonable_encoder(data))


@app.get('/movies/{id}', tags=['Movies'], status_code=200, dependencies=[Depends(BearerJWT())])
def get_movie(id: int = Path(ge=1, le=100)):
    db = Session()
    data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
    db.close()
    if not data:
        return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
    return JSONResponse(status_code=200, content=jsonable_encoder(data))


@app.get('/movies/', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def get_movies_by_category(category: str = Query(min_length=3, max_length=25)):
    db = Session()
    data = db.query(ModelMovie).filter(ModelMovie.category == category).all()
    db.close()
    return JSONResponse(content=jsonable_encoder(data))


@app.post('/movies', tags=['Movies'], status_code=201, dependencies=[Depends(BearerJWT())])
def create_movie(movie: Movie):
    db = Session()
    movie_data = movie.model_dump(exclude_none=True)
    if movie_data.get('id') == 0:
        movie_data.pop('id', None)
    if 'id' in movie_data:
        existing = db.query(ModelMovie).filter(ModelMovie.id == movie_data['id']).first()
        if existing:
            db.close()
            raise HTTPException(status_code=400, detail='Ya existe una película con ese ID')
    newMovie = ModelMovie(**movie_data)
    db.add(newMovie)
    db.commit()
    db.refresh(newMovie)
    result = jsonable_encoder(newMovie)
    db.close()
    return JSONResponse(status_code=201, content={'message': 'Se ha cargado una nueva pelicula', 'movie': result})


@app.put('/movies/{id}', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def update_movie(id: int, movie: Movie):
    db = Session()
    data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
    if not data:
        db.close()
        return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
    data.title = movie.title
    data.overview = movie.overview
    data.year = movie.year
    data.rating = movie.rating
    data.category = movie.category
    db.commit()
    db.refresh(data)
    updated = jsonable_encoder(data)
    db.close()
    return JSONResponse(status_code=200, content={'message': 'Se ha modificado la película', 'movie': updated})


@app.delete('/movies/{id}', tags=['Movies'], dependencies=[Depends(BearerJWT())])
def delete_movie(id: int):
    db = Session()
    data = db.query(ModelMovie).filter(ModelMovie.id == id).first()
    if not data:
        db.close()
        return JSONResponse(status_code=404, content={'message': 'Recurso no encontrado'})
    db.delete(data)
    db.commit()
    db.close()
    return JSONResponse(status_code=200, content={'message': 'Se ha eliminado la película'})


frontend_dir = os.path.join(os.path.dirname(os.path.realpath(__file__)), 'frontend')
if os.path.isdir(frontend_dir):
    app.mount('/app', StaticFiles(directory=frontend_dir, html=True), name='frontend')
