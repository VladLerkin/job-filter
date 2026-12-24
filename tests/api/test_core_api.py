from job_filter import config


def test_index_page(client):
    res = client.get("/")
    assert res.status_code == 200
    assert "Job Filter" in res.text



def test_v2_ui_route(client):
    res = client.get("/v2")
    assert res.status_code == 200
    assert "Job Filter" in res.text

    assets_dir = config.FRONTEND_DIST_DIR / "assets"
    if assets_dir.is_dir():
        asset = next(assets_dir.iterdir(), None)
        if asset is not None and asset.is_file():
            res_asset = client.get(f"/v2/assets/{asset.name}")
            assert res_asset.status_code == 200



def test_candidate_endpoints(client):
    res = client.get("/api/candidate")
    assert res.status_code == 200
    data = res.json()
    assert "profile_text" in data
    assert "geo_preferences" in data
    assert "current_location" in data["geo_preferences"]

    put_res = client.put(
        "/api/candidate",
        json={
            "profile_text": "Updated profile text",
            "cv_text": "Updated CV markdown",
            "geo_preferences": {
                **data["geo_preferences"],
                "relocation_policy": "no_relocation",
            },
        },
    )
    assert put_res.status_code == 200
    assert put_res.json()["geo_preferences"]["relocation_policy"] == "no_relocation"

    # Проверяем, что изменения реально закоммитились в SQLite после закрытия соединения
    get_after = client.get("/api/candidate")
    assert get_after.status_code == 200
    after_data = get_after.json()
    assert after_data["profile_text"] == "Updated profile text"
    assert after_data["cv_text"] == "Updated CV markdown"
    assert after_data["geo_preferences"]["relocation_policy"] == "no_relocation"



def test_skills_matrix_endpoint(client):
    res = client.get("/api/skills/matrix")
    assert res.status_code == 200
    data = res.json()
    assert "categories" in data
    assert "skills" in data
    assert len(data["skills"]) > 0
    assert all(isinstance(s["is_primary"], bool) for s in data["skills"])



def test_skills_recalculate_points_endpoint(client):
    # Создаём навык со сбитым weight_points=0 при опыте 4 года в core_backend (multiplier=2, cap=20 -> 8)
    save_res = client.post(
        "/api/skills/item",
        json={
            "skill_id": "recalc_test_skill",
            "category_id": "core_backend",
            "name": "RecalcTest",
            "years_experience": 4.0,
            "weight_points": 0,
            "is_primary": False,
            "aliases": ["recalctest"],
        },
    )
    assert save_res.status_code == 200
    assert save_res.json()["weight_points"] == 0

    recalc_res = client.post("/api/skills/recalculate-points")
    assert recalc_res.status_code == 200
    assert recalc_res.json()["updated_count"] >= 1

    matrix = client.get("/api/skills/matrix").json()
    sk = next(s for s in matrix["skills"] if s["skill_id"] == "recalc_test_skill")
    assert sk["weight_points"] == 8



def test_blacklist_endpoints(client):
    res = client.get("/api/blacklist")
    assert res.status_code == 200
    assert "boards" in res.json()

    res_check = client.get("/api/blacklist/check?url=https://careers.icims.com/job&auto_link=false")
    assert res_check.status_code == 200
    assert res_check.json()["is_blacklisted"] is True

    # Aggregators cannot be blacklisted
    bad_res = client.post(
        "/api/blacklist",
        json={"domain_or_url": "https://www.linkedin.com/jobs/view/123", "reason": "test"},
    )
    assert bad_res.status_code == 400
    assert "агрегатор" in bad_res.json()["detail"]

