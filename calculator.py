import math
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, field_validator


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="Calculator")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class Calculation(BaseModel):
	a: float
	operator: Literal["+", "-", "*", "/"]
	b: float

	@field_validator("a", "b")
	@classmethod
	def require_finite_number(cls, value: float) -> float:
		if not math.isfinite(value):
			raise ValueError("Operands must be finite numbers")
		return value


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
	return FileResponse(STATIC_DIR / "index.html")


@app.post("/api/calc")
def calculate(request: Calculation) -> dict[str, float]:
	if request.operator == "+":
		result = request.a + request.b
	elif request.operator == "-":
		result = request.a - request.b
	elif request.operator == "*":
		result = request.a * request.b
	else:
		if request.b == 0:
			raise HTTPException(status_code=400, detail="Cannot divide by zero")
		result = request.a / request.b

	if not math.isfinite(result):
		raise HTTPException(status_code=400, detail="Result is outside the supported range")
	return {"result": result}
