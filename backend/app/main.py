from tempfile import TemporaryDirectory

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from . import products
from .executive import runner as executive_runner
from .operation_one.catalog import get_agent_catalog
from .workforce import runner as workforce_runner

app = FastAPI(title="Green Diamond API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "mode": "local_synthetic_demo"}


@app.get("/api/products")
def list_products():
    return list(products.PRODUCTS)


@app.get("/api/products/operation-one/agents")
def list_operation_one_agents():
    return get_agent_catalog()


@app.post("/api/products/{product_id}/demo")
def run_product_demo(product_id: str):
    product = next((item for item in products.PRODUCTS if item["id"] == product_id), None)
    if product is None:
        raise HTTPException(status_code=404, detail="Unknown product.")
    if product_id == "operation-one":
        raise HTTPException(
            status_code=409,
            detail="Operation One currently provides role definitions only; no workflows are enabled.",
        )

    if product_id == "marketing":
        source = workforce_runner.ROOT
        input_data = workforce_runner.read(source / "examples" / "pilot_input.json")
        knowledge = workforce_runner.read(source / "knowledge" / "green_diamond.json")
        with TemporaryDirectory(prefix="green-diamond-marketing-") as output:
            _, run = workforce_runner.run(
                input_data,
                knowledge,
                selection="nine",
                mode="fixture",
                output=output,
            )
        return {
            "product": product_id,
            "mode": "synthetic_fixture_only",
            "action_allowed": False,
            "run": run,
        }

    if product_id == "executive":
        source = executive_runner.ROOT
        input_data = executive_runner.load(source / "examples" / "pilot_input.json")
        report = executive_runner.assess(input_data, input_data["tenant_id"])
        return {
            "product": product_id,
            "mode": report["mode"],
            "action_allowed": report["action_allowed"],
            "report": report,
        }

    raise HTTPException(status_code=404, detail="No demo is configured for this product.")
