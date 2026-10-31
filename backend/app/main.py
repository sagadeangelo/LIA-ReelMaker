
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from backend.app.api.routes import health, generation, templates, image_upload, visual, hardware


app = FastAPI(
    title="LIA-REELMAKER API",
    version="0.1.0",
    description="Backend del sistema de generacion automatizada de reels",
)

app.include_router(health.router, prefix="/api")
app.include_router(generation.router, prefix="/api")
app.include_router(templates.router, prefix="/api")
app.include_router(image_upload.router, prefix="/api/generation")
app.include_router(visual.router, prefix="/api")
app.include_router(hardware.router, prefix="/api")


@app.get("/")
def root():
    return {
        "application": "LIA-REELMAKER",
        "version": "0.1.0",
        "status": "running",
    }


# LIA_MODEL_IMPORT_ORIGIN_GUARD

_ALLOWED_MODEL_IMPORT_ORIGINS = frozenset({
    "http://127.0.0.1:5173",
    "http://localhost:5173",
})

_MODEL_IMPORT_PATHS = frozenset({
    "/api/hardware/models/import",
    "/api/hardware/models/import-stream",
})


@app.middleware("http")
async def protect_model_import_origin(
    request: Request,
    call_next,
):
    if (
        request.method == "POST"
        and request.url.path in _MODEL_IMPORT_PATHS
    ):
        origin = request.headers.get("origin")
        host = request.headers.get("host", "").lower()

        allowed_hosts = {
            "127.0.0.1:8000",
            "localhost:8000",
            "127.0.0.1:5173",
            "localhost:5173",
            "testserver",
        }

        if host not in allowed_hosts:
            return JSONResponse(
                status_code=403,
                content={
                    "detail": "Host not allowed"
                },
            )

        if origin not in _ALLOWED_MODEL_IMPORT_ORIGINS:
            return JSONResponse(
                status_code=403,
                content={
                    "detail": "Origin not allowed"
                },
            )

        # LIA_MODEL_IMPORT_TOKEN_GUARD
        from backend.app.services.model_import_auth_service import (
            ModelImportAuthService,
        )

        token = request.headers.get("x-lia-import-token")

        if not ModelImportAuthService.verify(token):
            return JSONResponse(
                status_code=401,
                content={
                    "detail": "Model import authorization required"
                },
            )

    return await call_next(request)
