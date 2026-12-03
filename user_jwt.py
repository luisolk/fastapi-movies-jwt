import os
import jwt

SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'misecret_super_segura_fastapi_jwt_2026')


def createToken(data: dict) -> str:
    token: str = jwt.encode(payload=data, key=SECRET_KEY, algorithm='HS256')
    return token


def validateToken(token: str) -> dict:
    data: dict = jwt.decode(token, key=SECRET_KEY, algorithms=['HS256'])
    return data
