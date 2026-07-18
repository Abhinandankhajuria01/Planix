"""
Estimation module unit tests.
Run with: pytest tests/test_estimation_api.py
Uses an isolated temporary SQLite database for every test.
"""
import os
import sys
import sqlite3
import tempfile
import json
from unittest.mock import patch, MagicMock
import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.pop("DATABASE_URL", None)
_tmpdir = tempfile.mkdtemp()
_test_db = os.path.join(_tmpdir, "test_estimation.db")

import db.database as db
db.DB_PATH = _test_db
db.init_db()

from api import (
    app,
    EstimationGenerateRequest,
    EstimationSaveRequest,
    generate_estimation,
    get_estimations,
    save_estimation_endpoint,
    delete_estimation_endpoint
)


@pytest.fixture(autouse=True)
def reset_db():
    conn = sqlite3.connect(db.DB_PATH)
    conn.execute("PRAGMA foreign_keys = OFF")
    for table in [
        "project_estimations", "otps", "member_logs", "project_photos", "project_payments",
        "project_members", "tasks", "calendar_events", "projects", "users"
    ]:
        conn.execute(f"DROP TABLE IF EXISTS {table}")
    conn.commit()
    conn.close()
    db.init_db()
    yield


def test_estimation_db_crud():
    db.create_user("contractor@test.com", "Test Contractor", "password123")
    
    est = {
        "id": "est-001",
        "project_type": "Residential",
        "plot_size": "1200",
        "built_up_area": "2400",
        "number_of_floors": "2",
        "location": "Mumbai",
        "material_preference": "Premium",
        "additional_notes": "Corner plot",
        "estimation_json": '{"estimated_cost_range": {"min": 5000000, "max": 6000000}}',
        "created_at": "2026-07-02T12:00:00Z"
    }
    db.save_estimation(est, "contractor@test.com")
    
    results = db.get_all_estimations("contractor@test.com")
    assert len(results) == 1
    assert results[0]["id"] == "est-001"
    assert results[0]["location"] == "Mumbai"
    assert results[0]["project_type"] == "Residential"
    
    db.delete_estimation("est-001", "contractor@test.com")
    results_after = db.get_all_estimations("contractor@test.com")
    assert len(results_after) == 0


def test_estimation_pydantic_validation():
    req = EstimationGenerateRequest(
        project_type="Commercial",
        plot_size=5000,
        built_up_area=15000,
        number_of_floors=3,
        location="Delhi",
        material_preference="Standard",
        additional_notes=""
    )
    assert req.plot_size == 5000
    
    with pytest.raises(ValueError):
        EstimationGenerateRequest(
            project_type="Commercial",
            plot_size=-100,
            built_up_area=15000,
            number_of_floors=3,
            location="Delhi",
            material_preference="Standard"
        )
        
    with pytest.raises(ValueError):
        EstimationGenerateRequest(
            project_type="Commercial",
            plot_size=5000,
            built_up_area=15000,
            number_of_floors=0,
            location="Delhi",
            material_preference="Standard"
        )


@patch("urllib.request.urlopen")
def test_generate_estimation_endpoint(mock_urlopen):
    mock_gemini_resp = {
        "estimated_cost_range": { "min": 3000000, "max": 3500000, "currency": "INR" },
        "cost_breakdown": [ { "category": "Structure", "estimated_amount": 2000000 } ],
        "materials_required": [ { "material": "Cement", "estimated_quantity": "500 bags", "notes": "ACC" } ],
        "workforce_estimate": { "skilled_workers": 10, "unskilled_workers": 15, "estimated_duration_days": 180 },
        "project_duration_estimate": { "min_days": 150, "max_days": 200 },
        "budget_recommendations": [ "Buy cement in bulk" ],
        "disclaimer": "This is an AI-generated estimate for early planning purposes only. Actual costs may vary based on site conditions, market rates, and detailed engineering assessment."
    }
    
    mock_res_obj = MagicMock()
    mock_res_obj.read.return_value = json.dumps({
        "candidates": [ { "content": { "parts": [ { "text": json.dumps(mock_gemini_resp) } ] } } ]
    }).encode("utf-8")
    mock_res_obj.__enter__.return_value = mock_res_obj
    mock_urlopen.return_value = mock_res_obj
    
    os.environ["GEMINI_API_KEY"] = "fake-test-key"
    
    req = EstimationGenerateRequest(
        project_type="Residential",
        plot_size=1200,
        built_up_area=2400,
        number_of_floors=2,
        location="Pune",
        material_preference="Standard",
        additional_notes=""
    )
    data = generate_estimation(req, user_email="contractor@test.com")
    
    assert data["estimated_cost_range"]["min"] == 3000000
    assert data["workforce_estimate"]["skilled_workers"] == 10
    
    save_req = EstimationSaveRequest(
        id="est-test-100",
        project_type="Residential",
        plot_size=1200,
        built_up_area=2400,
        number_of_floors=2,
        location="Pune",
        material_preference="Standard",
        additional_notes="",
        estimation_json=json.dumps(data),
        created_at="2026-07-02T12:00:00Z"
    )
    save_res = save_estimation_endpoint(save_req, user_email="contractor@test.com")
    assert save_res["success"] is True
    
    list_res = get_estimations(user_email="contractor@test.com")
    assert len(list_res) == 1
    assert list_res[0]["id"] == "est-test-100"
    
    del_res = delete_estimation_endpoint("est-test-100", user_email="contractor@test.com")
    assert del_res["success"] is True
    assert len(get_estimations(user_email="contractor@test.com")) == 0
