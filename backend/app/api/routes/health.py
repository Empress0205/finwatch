from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
def health():
    return {"status": "ok", "service": "FinWatch Intelligence API", "version": "1.0.0"}
