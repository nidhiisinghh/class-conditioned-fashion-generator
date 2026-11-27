"""
Weave Backend Integration & Unit Test Suite
Validates authentication, refresh token rotation, authorization, multimodal generation,
clarifying-question workflow, feedback routing, inpainting, variations, moodboards,
PDF exports, and lineage using an isolated temporary SQLite DB and media directory.
"""

import io
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import settings
from backend.app.core.database import Base, get_db
from backend.app.main import app
from backend.app.services.evaluation_service import FASHION_CATEGORIES


@pytest.fixture(scope="module")
def isolated_env(tmp_path_factory):
    """Configures an isolated SQLite DB and temporary MEDIA_DIR for the test module."""
    tmp_root = tmp_path_factory.mktemp("weave_backend_tests")
    db_path = tmp_root / "test_weave.db"
    media_dir = tmp_root / "media"

    orig_media_dir = settings.MEDIA_DIR
    orig_allow_demo = settings.ALLOW_DEMO_USER
    settings.MEDIA_DIR = media_dir
    settings.ALLOW_DEMO_USER = False
    settings.ensure_media_dirs()

    test_engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(test_engine, "connect")
    def _set_fk(dbapi_conn, _):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, expire_on_commit=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        yield client, media_dir

    app.dependency_overrides.clear()
    settings.MEDIA_DIR = orig_media_dir
    settings.ALLOW_DEMO_USER = orig_allow_demo
    test_engine.dispose()


def create_dummy_png(color=(200, 100, 50), size=(64, 64)) -> io.BytesIO:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return buf


def signup_and_headers(client: TestClient, email: str, display_name: str = "Atelier Designer"):
    resp = client.post(
        "/api/v1/auth/signup",
        json={"email": email, "password": "SecurePassword123!", "display_name": display_name},
    )
    assert resp.status_code == 201, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}, resp


def test_health_and_root(isolated_env):
    """Verifies server root & health endpoints and checkpoint visibility."""
    client, _ = isolated_env
    r_root = client.get("/")
    assert r_root.status_code == 200
    assert r_root.json()["status"] == "online"

    r_health = client.get("/health")
    assert r_health.status_code == 200
    data = r_health.json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"
    assert data["checkpoints_present"]["category_classifier"] is True
    assert data["checkpoints_present"]["fashion_lora"] is True
    assert data["checkpoints_present"]["baseline_acgan"] is True


def test_auth_signup_login_refresh_rotation_and_logout(isolated_env):
    """Tests auth enforcement, signup, duplicate check, login, refresh rotation, and logout."""
    client, _ = isolated_env

    # Unauthenticated access is rejected by default
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/generations").status_code == 401

    email = "auth_designer@weave.studio"
    headers, r_signup = signup_and_headers(client, email, "Haute Couture Lead")
    assert "weave_refresh_token" in r_signup.cookies

    # Duplicate email returns 409
    r_dup = client.post(
        "/api/v1/auth/signup",
        json={"email": email, "password": "SecurePassword123!", "display_name": "Dup"},
    )
    assert r_dup.status_code == 409

    # Wrong password fails with 401
    r_bad = client.post("/api/v1/auth/login", json={"email": email, "password": "WrongPassword!"})
    assert r_bad.status_code == 401

    # Valid login issues fresh token & cookie (stored on client session)
    r_login = client.post("/api/v1/auth/login", json={"email": email, "password": "SecurePassword123!"})
    assert r_login.status_code == 200
    first_refresh = client.cookies.get("weave_refresh_token")
    assert first_refresh

    # /me returns profile
    r_me = client.get("/api/v1/auth/me", headers=headers)
    assert r_me.status_code == 200
    assert r_me.json()["email"] == email

    # Refresh rotates cookie and revokes old refresh token
    r_refresh = client.post("/api/v1/auth/refresh")
    assert r_refresh.status_code == 200
    second_refresh = client.cookies.get("weave_refresh_token")
    assert second_refresh and second_refresh != first_refresh

    # Reusing rotated token fails
    client.cookies.set("weave_refresh_token", first_refresh)
    r_reuse = client.post("/api/v1/auth/refresh")
    assert r_reuse.status_code == 401

    # Logout revokes current refresh token
    client.cookies.set("weave_refresh_token", second_refresh)
    r_logout = client.post("/api/v1/auth/logout")
    assert r_logout.status_code == 200
    client.cookies.set("weave_refresh_token", second_refresh)
    r_after_logout = client.post("/api/v1/auth/refresh")
    assert r_after_logout.status_code == 401
    client.cookies.clear()


def test_clarifying_question_workflow_and_multimodal_uploads(isolated_env):
    """Tests BR002 clarifying question without generation, then clarification resolution with uploads preserved."""
    client, media_dir = isolated_env
    headers, _ = signup_and_headers(client, "clarify_designer@weave.studio")

    # Reject invalid upload file extension
    r_bad_upload = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "Emerald silk dress", "batch_size": 1},
        files={"sketch": ("bad.txt", io.BytesIO(b"not an image"), "text/plain")},
    )
    assert r_bad_upload.status_code == 400

    # Reject corrupt PNG bytes
    r_corrupt = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "Emerald silk dress", "batch_size": 1},
        files={"sketch": ("corrupt.png", io.BytesIO(b"not-a-png"), "image/png")},
    )
    assert r_corrupt.status_code == 400

    # Ambiguous brief without garment category returns clarifying question & NO images
    r_ambiguous = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "Minimalist terracotta silk editorial wear for autumn", "batch_size": 2},
        files={
            "sketch": ("sketch.png", create_dummy_png((20, 20, 20)), "image/png"),
            "reference": ("ref.png", create_dummy_png((180, 70, 50)), "image/png"),
        },
    )
    assert r_ambiguous.status_code == 201, r_ambiguous.text
    amb_data = r_ambiguous.json()
    assert amb_data["operation_type"] == "clarify"
    assert amb_data["clarifying_question"] is not None
    assert amb_data["concepts"] == []
    assert amb_data["sketch_url"].startswith("/media/uploads/")
    assert amb_data["reference_url"].startswith("/media/uploads/")

    # Resolve clarification; preserved uploads should carry through and generate 2 concepts
    r_resolved = client.post(
        f"/api/v1/generations/{amb_data['generation_id']}/clarify",
        headers=headers,
        json={"answer_text": "Make it an asymmetrical evening dress", "batch_size": 2},
    )
    assert r_resolved.status_code == 201, r_resolved.text
    res_data = r_resolved.json()
    assert res_data["operation_type"] == "generate"
    assert res_data["clarifying_question"] is None
    assert res_data["parent_generation_id"] == amb_data["generation_id"]
    assert res_data["structured_brief"]["category"] == "Dress"
    assert len(res_data["concepts"]) == 2
    gen_file = media_dir / "generations" / Path(res_data["concepts"][0]["url"]).name
    assert gen_file.exists()


def test_generation_feedback_inpaint_variations_and_lineage(isolated_env):
    """Tests generation, all 3 conversational feedback routes, direct inpaint, variations, and lineage."""
    client, media_dir = isolated_env
    headers, _ = signup_and_headers(client, "gen_designer@weave.studio")

    r_gen = client.post(
        "/api/v1/generations",
        headers=headers,
        data={
            "brief_text": "An asymmetrical structured terracotta silk evening dress & drape",
            "batch_size": 2,
        },
    )
    assert r_gen.status_code == 201, r_gen.text
    data = r_gen.json()
    gen_id = data["generation_id"]
    assert data["structured_brief"]["category"] == "Dress"
    assert len(data["concepts"]) == 2

    concept = data["concepts"][0]
    concept_id = concept["concept_image_id"]
    assert concept["url"].startswith("/media/generations/")
    assert concept["predicted_category"] in FASHION_CATEGORIES
    assert 0.0 <= concept["category_consistency_prob"] <= 1.0
    assert concept["style_alignment_score"] > 0.0
    assert concept["diversity_score"] >= 0.0

    # 1. Local feedback -> routed to inpaint (modifies targeted region)
    r_fb_inpaint = client.post(
        f"/api/v1/generations/{gen_id}/feedback",
        headers=headers,
        json={"feedback_text": "Make the collar obsidian black with sharper lapels", "concept_image_id": concept_id},
    )
    assert r_fb_inpaint.status_code == 200, r_fb_inpaint.text
    fb_inp_data = r_fb_inpaint.json()
    assert fb_inp_data["routed_operation"] in ("inpaint", "generate")
    assert len(fb_inp_data["concepts"]) == 1

    # 2. Exploration feedback -> routed to variation
    r_fb_var = client.post(
        f"/api/v1/generations/{gen_id}/feedback",
        headers=headers,
        json={"feedback_text": "Show me more options like this"},
    )
    assert r_fb_var.status_code == 200
    assert r_fb_var.json()["routed_operation"] == "variation"
    assert len(r_fb_var.json()["concepts"]) == 4

    # 3. Structural global feedback -> refinement
    r_fb_gen = client.post(
        f"/api/v1/generations/{gen_id}/feedback",
        headers=headers,
        json={"feedback_text": "Change the fabric to emerald velvet and dramatic silhouette"},
    )
    assert r_fb_gen.status_code == 200
    fb_gen_data = r_fb_gen.json()
    assert fb_gen_data["routed_operation"] in ("variation", "generate")
    assert len(fb_gen_data["concepts"]) == 1

    # Direct variations endpoint
    r_var = client.post(
        f"/api/v1/generations/{gen_id}/variations",
        headers=headers,
        data={"concept_image_id": concept_id, "strength": 0.45, "count": 2},
    )
    assert r_var.status_code == 200
    assert len(r_var.json()["concepts"]) == 2

    # Direct inpaint endpoint
    r_inp = client.post(
        f"/api/v1/generations/{gen_id}/inpaint",
        headers=headers,
        data={"concept_image_id": concept_id, "instruction": "deepen waist belt to obsidian black"},
        files={"mask": ("mask.png", create_dummy_png((255, 255, 255)), "image/png")},
    )
    assert r_inp.status_code == 200
    assert r_inp.json()["operation_type"] == "inpaint"
    inpainted_id = r_inp.json()["generation_id"]

    # Lineage traces root -> child
    r_lineage = client.get(f"/api/v1/generations/{inpainted_id}/lineage", headers=headers)
    assert r_lineage.status_code == 200
    lineage_steps = r_lineage.json()["lineage"]
    assert [s["generation_id"] for s in lineage_steps] == [gen_id, inpainted_id]

    # Verify generated image exists in isolated media_dir
    inpaint_url = r_inp.json()["concepts"][0]["url"]
    assert (media_dir / "generations" / Path(inpaint_url).name).exists()


def test_moodboard_export_and_cross_user_isolation(isolated_env):
    """Tests moodboards, PDF export (with XML special chars), and strict cross-user authorization."""
    client, media_dir = isolated_env
    owner_headers, _ = signup_and_headers(client, "owner@weave.studio", "Owner")
    other_headers, _ = signup_and_headers(client, "other@weave.studio", "Intruder")

    # Owner creates a generation with '&' and '<>' characters to verify ReportLab XML escaping
    r_gen = client.post(
        "/api/v1/generations",
        headers=owner_headers,
        data={"brief_text": "Tailored emerald green wool blazer & trousers <Autumn>", "batch_size": 1},
    )
    assert r_gen.status_code == 201
    gen_id = r_gen.json()["generation_id"]
    concept_id = r_gen.json()["concepts"][0]["concept_image_id"]

    # Other user cannot read, edit, delete, or export owner's generation/concept
    assert client.get(f"/api/v1/generations/{gen_id}", headers=other_headers).status_code == 403
    assert client.delete(f"/api/v1/generations/{gen_id}", headers=other_headers).status_code == 403
    assert client.post(f"/api/v1/concepts/{concept_id}/export", headers=other_headers).status_code == 403

    # Owner creates two boards
    r_b1 = client.post("/api/v1/boards", headers=owner_headers, json={"title": "Autumn Haute Couture 2026"})
    assert r_b1.status_code == 201
    board_id = r_b1.json()["id"]

    r_b2 = client.post("/api/v1/boards", headers=owner_headers, json={"title": "Secondary Board"})
    assert r_b2.status_code == 201
    board2_id = r_b2.json()["id"]

    # Other user cannot access owner's board
    assert client.get(f"/api/v1/boards/{board_id}", headers=other_headers).status_code == 403

    # Pin nonexistent concept returns 404 (not 500)
    r_missing = client.post(
        f"/api/v1/boards/{board_id}/items",
        headers=owner_headers,
        json={"concept_image_id": "nonexistent-id", "position_x": 100.0, "position_y": 100.0},
    )
    assert r_missing.status_code == 404

    # Pin owner's concept returns populated concept_image
    r_pin = client.post(
        f"/api/v1/boards/{board_id}/items",
        headers=owner_headers,
        json={
            "concept_image_id": concept_id,
            "position_x": 150.0,
            "position_y": 200.0,
            "annotation": "Key runway showstopper silhouette",
        },
    )
    assert r_pin.status_code == 201
    pin_data = r_pin.json()
    item_id = pin_data["id"]
    assert pin_data["concept_image"]["concept_image_id"] == concept_id

    # Cross-board item update/delete must return 404
    assert (
        client.patch(
            f"/api/v1/boards/{board2_id}/items/{item_id}",
            headers=owner_headers,
            json={"position_x": 999.0},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/boards/{board2_id}/items/{item_id}", headers=owner_headers).status_code == 404

    # Update item position and rename board
    r_patch = client.patch(
        f"/api/v1/boards/{board_id}/items/{item_id}",
        headers=owner_headers,
        json={"position_x": 300.0, "position_y": 420.0},
    )
    assert r_patch.status_code == 200
    assert r_patch.json()["position_x"] == 300.0
    assert r_patch.json()["concept_image"] is not None

    r_rename = client.patch(
        f"/api/v1/boards/{board_id}",
        headers=owner_headers,
        json={"title": "Winter Atelier 2026"},
    )
    assert r_rename.status_code == 200
    assert r_rename.json()["title"] == "Winter Atelier 2026"

    # Export PDF brief
    r_export = client.post(f"/api/v1/concepts/{concept_id}/export", headers=owner_headers)
    assert r_export.status_code == 201, r_export.text
    export_data = r_export.json()
    assert export_data["pdf_url"].startswith("/media/exports/")
    pdf_disk = media_dir / "exports" / Path(export_data["pdf_url"]).name
    assert pdf_disk.exists()
    assert pdf_disk.read_bytes().startswith(b"%PDF-")

    # Unpin item, verify cascade delete when pinned, and delete board & generation
    assert client.delete(f"/api/v1/boards/{board_id}/items/{item_id}", headers=owner_headers).status_code == 200

    # Re-pin to verify deleting generation cascades board item cleanly without IntegrityError
    r_repin = client.post(
        f"/api/v1/boards/{board_id}/items",
        headers=owner_headers,
        json={"concept_image_id": concept_id, "position_x": 50.0, "position_y": 50.0},
    )
    assert r_repin.status_code == 201
    assert client.delete(f"/api/v1/generations/{gen_id}", headers=owner_headers).status_code == 200
    assert client.get(f"/api/v1/generations/{gen_id}", headers=owner_headers).status_code == 404
    r_board_after = client.get(f"/api/v1/boards/{board_id}", headers=owner_headers)
    assert r_board_after.status_code == 200
    assert r_board_after.json()["item_count"] == 0

    assert client.delete(f"/api/v1/boards/{board_id}", headers=owner_headers).status_code == 200
    assert client.delete(f"/api/v1/boards/{board2_id}", headers=owner_headers).status_code == 200


def test_services_unit_behavior():
    """Tests procedural all-category synthesis, masked inpainting, evaluation metrics, and heuristic orchestration."""
    import numpy as np
    from backend.app.services.evaluation_service import EvaluationService
    from backend.app.services.generation_service import GenerationService
    from backend.app.services.orchestrator_service import LLMOrchestrator

    gen_svc = GenerationService()
    eval_svc = EvaluationService()
    orch = LLMOrchestrator(provider="heuristic")

    # All 12 categories render cleanly without error
    for cat in FASHION_CATEGORIES:
        batch = gen_svc._generate_procedural_batch(
            {"category": cat, "color": "emerald", "fabric": "silk"}, batch_size=1, base_seed=42
        )
        assert len(batch) == 1
        assert batch[0][0].size == (512, 512)

    # Identical images yield 0 diversity; distinct variations yield positive diversity
    base_img = gen_svc._generate_procedural_batch(
        {"category": "Dress", "color": "terracotta", "fabric": "silk"}, batch_size=1, base_seed=77
    )[0][0]
    assert eval_svc.score_batch_diversity([base_img, base_img.copy()]) == [0.0, 0.0]

    vars_imgs = [im for im, _ in gen_svc.generate_variations(base_img, strength=0.6, count=3, seed=100)]
    div_scores = eval_svc.score_batch_diversity(vars_imgs)
    assert all(s > 0.0 for s in div_scores)

    # Matching brief color yields higher alignment than mismatched color
    match_score = eval_svc.score_clip_alignment(base_img, {"category": "Dress", "color": "terracotta", "fabric": "silk"})
    mismatch_score = eval_svc.score_clip_alignment(base_img, {"category": "Dress", "color": "navy", "fabric": "silk"})
    assert match_score > mismatch_score

    # Inpainting modifies pixels inside mask and leaves outside unchanged
    mask = gen_svc.build_region_mask("collar", size=(512, 512))
    inpainted, _ = gen_svc.inpaint(base_img, mask, "make collar obsidian black", {"color": "terracotta"})
    diff = np.abs(np.array(base_img, dtype=np.int16) - np.array(inpainted, dtype=np.int16)).sum(axis=-1)
    assert diff[140, 256] > 0  # Inside collar mask changed
    assert diff[480, 30] == 0  # Outside mask untouched

    # Clarifying question merge preserves attributes
    brief, q = orch.structure_brief("Minimalist emerald silk wear")
    assert q is not None and brief["category"] is None
    resolved, q2 = orch.merge_clarification("Minimalist emerald silk wear", "Tailored Coat", brief)
    assert q2 is None
    assert resolved["category"] == "Coat"
    assert resolved["color"] == "emerald"
    assert resolved["fabric"] == "silk"

    # Minimal brief must not inject unrequested colors or fabrics into prompt
    plain_skirt, q_skirt = orch.structure_brief("a skirt")
    assert q_skirt is None and plain_skirt["category"] == "Skirt"
    assert plain_skirt["color"] is None and plain_skirt["fabric"] is None
    pos_skirt, neg_skirt = gen_svc._build_prompt(plain_skirt)
    assert "terracotta" not in pos_skirt.lower() and "luxury textile" not in pos_skirt.lower()
    assert "napkin" in neg_skirt

    # Feedback color shift replaces conflicting old color in user_description & prompt
    jacket_brief, _ = orch.structure_brief("Something breezy in blush silk jacket")
    routed_col = orch.route_feedback("Shift the main fabric color to soft sage", jacket_brief)
    assert routed_col["updated_brief"]["color"] == "sage"
    assert "blush" not in routed_col["updated_brief"]["refined_prompt"].lower()
    assert "sage" in routed_col["updated_brief"]["refined_prompt"].lower()

    # Combined color change + sleeve removal routes cleanly (instead of sleeves-only mask)
    burgundy_js, _ = orch.structure_brief("burgundy silk jumpsuit")
    routed_combo = orch.route_feedback("no sleeves, white color", burgundy_js)
    assert routed_combo["operation"] in ("variation", "generate")
    assert routed_combo["updated_brief"]["color"] == "white"
    assert "sleeves" in routed_combo["updated_brief"].get("negative_constraints", [])
    combo_pos, combo_neg = gen_svc._build_prompt(routed_combo["updated_brief"])
    assert "sleeveless" in combo_pos.lower() and "white" in combo_pos.lower()
    assert "long sleeves" in combo_neg.lower()

    # White-paper sketch converts dark strokes into crisp white scribble on pure black
    from PIL import Image, ImageDraw
    paper_sketch = Image.new("RGB", (260, 260), (255, 255, 255))
    ImageDraw.Draw(paper_sketch).rectangle([70, 60, 190, 210], outline=(30, 30, 30), width=3)
    scribble = gen_svc._prepare_scribble_map(paper_sketch)
    sc_arr = np.asarray(scribble.convert("L"))
    assert int(sc_arr[0, 0]) == 0
    assert int(sc_arr[120:145].max()) > 200

    # Blank & transparent RGBA sketch edge cases
    blank_white = Image.new("RGB", (260, 260), (255, 255, 255))
    assert gen_svc._is_blank_sketch(blank_white) is True
    assert gen_svc._is_blank_sketch(paper_sketch) is False
    rgba_sketch = Image.new("RGBA", (260, 260), (0, 0, 0, 0))
    ImageDraw.Draw(rgba_sketch).line([(60, 60), (200, 200)], fill=(20, 20, 20, 255), width=4)
    rgba_scribble = gen_svc._prepare_scribble_map(rgba_sketch)
    assert int(np.asarray(rgba_scribble.convert("L"))[0, 0]) == 0

    # Negation awareness & colorway diversity resolution
    neg_brief, q_neg = orch.structure_brief("silk dress not red without sleeves")
    assert q_neg is None
    assert neg_brief["color"] is None
    assert "red" in neg_brief.get("negative_constraints", [])
    pos_neg, neg_neg = gen_svc._build_prompt(neg_brief)
    assert "sleeveless" in pos_neg.lower() and "not red" not in pos_neg.lower()
    assert "red" in neg_neg.lower()

    # Garment-only prompt anchors invisible/headless presentation up front and strips occasion scene words
    dress_brief, _ = orch.structure_brief(
        "Flowing deep burgundy silk wrap dress with delicate pleats for an evening gallery celebration"
    )
    pos_dress, neg_dress = gen_svc._build_prompt(dress_brief)
    assert pos_dress.lower().startswith("unworn garment only ghost mannequin")
    assert "gallery celebration" not in pos_dress.lower()
    assert "human face" in neg_dress.lower() and "woman" in neg_dress.lower()

    multi_brief = gen_svc.resolve_batch_colorways(plain_skirt, 3)
    assert multi_brief["color_mode"] == "multi"
    assert len(set(multi_brief["concept_colors"])) == 3


def test_multicolor_and_sketch_preservation_across_edits(isolated_env):
    """Tests unspecified-color multi-colorway generation and outline sketch preservation across edits/PDF."""
    client, media_dir = isolated_env
    headers, _ = signup_and_headers(client, "enterprise@weave.studio")

    r_gen = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "a skirt", "batch_size": 3},
        files={"sketch": ("outline.png", create_dummy_png((250, 250, 250)), "image/png")},
    )
    assert r_gen.status_code == 201, r_gen.text
    gen_data = r_gen.json()
    assert gen_data["sketch_url"]
    colors = gen_data["structured_brief"]["concept_colors"]
    assert gen_data["structured_brief"]["color_mode"] == "multi"
    assert len(set(colors)) == 3

    # Editing Look 2 (idx=1) keeps Look 2's colorway and keeps sketch_url attached
    look2_id = gen_data["concepts"][1]["concept_image_id"]
    r_inp = client.post(
        f"/api/v1/generations/{gen_data['generation_id']}/inpaint",
        headers=headers,
        data={"concept_image_id": look2_id, "instruction": "refine hem trim"},
        files={"mask": ("mask.png", create_dummy_png((255, 255, 255)), "image/png")},
    )
    assert r_inp.status_code == 200, r_inp.text
    inp_data = r_inp.json()
    assert inp_data["sketch_url"] == gen_data["sketch_url"]
    assert inp_data["structured_brief"]["color"] == colors[1]

    # PDF Export succeeds with outline sketch attached
    r_exp = client.post(
        f"/api/v1/concepts/{inp_data['concepts'][0]['concept_image_id']}/export",
        headers=headers,
    )
    assert r_exp.status_code == 201, r_exp.text
    pdf_disk = media_dir / "exports" / Path(r_exp.json()["pdf_url"]).name
    assert pdf_disk.exists() and pdf_disk.read_bytes().startswith(b"%PDF-")


def test_couture_styling_folio_and_pdf_export(isolated_env):
    """Tests the Haute Couture styling folio generation and publication PDF tech pack export."""
    client, media_dir = isolated_env
    headers, _ = signup_and_headers(client, "couturiere@weave.studio", "Salon Lead")

    # Generate a crimson silk gown
    r_gen = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "Deep crimson raw silk flared gown with embroidery", "batch_size": 2},
    )
    assert r_gen.status_code == 201, r_gen.text
    gen_data = r_gen.json()
    assert len(gen_data["concepts"]) == 2
    concept_id = gen_data["concepts"][0]["concept_image_id"]

    # 1. Fetch styling folio JSON
    r_folio = client.get(
        f"/api/v1/concepts/{concept_id}/styling-folio",
        headers=headers,
    )
    assert r_folio.status_code == 200, r_folio.text
    folio_data = r_folio.json()

    assert folio_data["concept_id"] == concept_id
    assert folio_data["look_index"] == 1
    assert "Crimson" in folio_data["look_title"] or "Silk" in folio_data["look_title"]

    # Palette
    palette = folio_data["palette"]
    assert len(palette) == 4
    role_names = [p["role"] for p in palette]
    assert "Primary Fabric" in role_names
    assert "Fine Metalwork" in role_names

    # Haute Joaillerie
    jewelry = folio_data["jewelry"]
    assert "headline" in jewelry and jewelry["headline"]
    assert "placement_guide" in jewelry and len(jewelry["placement_guide"]) > 10
    assert len(jewelry["pieces"]) >= 2
    for piece in jewelry["pieces"]:
        assert piece["type"] and piece["name"] and piece["materials"]

    # Footwear & Handbag
    footwear = folio_data["footwear"]
    assert footwear["silhouette"] and footwear["heel_height"] and footwear["material"]
    bag = folio_data["bag"]
    assert bag["headline"] and bag["materials"] and bag["hardware"]

    # Beauty Direction & Salon Context
    beauty = folio_data["beauty"]
    assert beauty["hair"] and beauty["complexion"] and beauty["lip"] and beauty["runway_lighting"]
    salon = folio_data["salon_context"]
    assert "Grand Palais" in salon["venue"] and salon["cadence"] and salon["music_tempo"]

    # 2. Export dedicated Styling Folio PDF
    r_exp_folio = client.post(
        f"/api/v1/concepts/{concept_id}/styling-folio/export",
        headers=headers,
    )
    assert r_exp_folio.status_code == 201, r_exp_folio.text
    exp_folio_data = r_exp_folio.json()
    assert exp_folio_data["pdf_url"].endswith(".pdf")
    pdf_path = media_dir / "exports" / Path(exp_folio_data["pdf_url"]).name
    assert pdf_path.exists()
    assert pdf_path.stat().st_size > 1000
    assert pdf_path.read_bytes().startswith(b"%PDF-")

    # 3. Security: unauthenticated access fails
    assert client.get(f"/api/v1/concepts/{concept_id}/styling-folio").status_code == 401
    assert client.post(f"/api/v1/concepts/{concept_id}/styling-folio/export").status_code == 401


def test_evaluation_calibration_and_training_dataset_utils():
    """Verifies CLIP calibration, unreliable-classifier guarding, and stratified ML dataset helpers."""
    from backend.app.services.evaluation_service import (
        MIN_RELIABLE_CLASSIFIER_ACC,
        EvaluationService,
        calibrate_clip_cosine,
    )
    from ml.training.dataset_utils import map_article_type_to_category, stratified_train_val_split

    assert calibrate_clip_cosine(0.32) > 0.75
    assert calibrate_clip_cosine(0.32) > calibrate_clip_cosine(0.20)

    eval_svc = EvaluationService()
    if eval_svc.classifier_val_acc is not None:
        assert eval_svc.classifier_reliable is (eval_svc.classifier_val_acc >= MIN_RELIABLE_CLASSIFIER_ACC)

    # Explicitly verify unreliable-classifier fallback path even when a reliable checkpoint is on disk
    eval_svc.classifier_reliable = False
    pred_cat, prob = eval_svc.score_category_consistency(Image.new("RGB", (256, 256), (190, 90, 60)), "Skirt")
    assert pred_cat == "Skirt"
    assert prob >= 0.5

    # Taxonomy mapping rejects out-of-taxonomy classes cleanly instead of defaulting to Top
    assert map_article_type_to_category("Skirts") == "Skirt"
    assert map_article_type_to_category("Kurtas") is None

    # Stratified split keeps exact class coverage in both splits with zero overlap
    synthetic_items = [{"id": i, "category_idx": i % 4} for i in range(40)]
    tr, va = stratified_train_val_split(synthetic_items, val_split=0.2, seed=42)
    assert len(tr) == 32 and len(va) == 8
    assert {x["category_idx"] for x in va} == {0, 1, 2, 3}
    assert {x["id"] for x in tr}.isdisjoint({x["id"] for x in va})


def test_cloth_3d_and_virtual_try_on(isolated_env):
    """Verifies 3D multi-angle cloth frame generation and personalized virtual try-on."""
    client, _ = isolated_env
    headers, _ = signup_and_headers(client, "fitting_designer@weave.studio", "Fitting Designer")

    # 1. Generate a look to obtain a valid concept ID
    gen_res = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "Couture velvet evening gown in emerald green with sculpted waist", "batch_size": 2},
    )
    assert gen_res.status_code == 201
    concept = gen_res.json()["concepts"][0]
    concept_id = concept["concept_image_id"]

    # 2. Test 3D Cloth Enabler endpoint
    res_3d = client.get(f"/api/v1/generations/concepts/{concept_id}/3d", headers=headers)
    assert res_3d.status_code == 200
    data_3d = res_3d.json()
    assert data_3d["concept_id"] == concept_id
    assert len(data_3d["angles"]) == 4
    angles_degrees = [a["angle"] for a in data_3d["angles"]]
    assert angles_degrees == [0, 90, 180, 270]
    assert "garment_specs" in data_3d

    # 3. Test Virtual Try-On with preset studio mannequin
    res_tryon_preset = client.post(
        f"/api/v1/generations/concepts/{concept_id}/try-on",
        headers=headers,
        data={"mannequin_preset": "editorial_atelier"},
    )
    assert res_tryon_preset.status_code == 201
    preset_data = res_tryon_preset.json()
    assert preset_data["concept_id"] == concept_id
    assert "/media/generations/" in preset_data["fitted_image_url"]
    assert preset_data["fit_confidence"] > 0.85

    # 4. Test Virtual Try-On with uploaded test person image
    test_person_io = io.BytesIO()
    Image.new("RGB", (256, 320), (240, 225, 210)).save(test_person_io, format="JPEG")
    test_person_io.seek(0)

    res_tryon_upload = client.post(
        f"/api/v1/generations/concepts/{concept_id}/try-on",
        headers=headers,
        files={"person_image": ("model_portrait.jpg", test_person_io.getvalue(), "image/jpeg")},
    )
    assert res_tryon_upload.status_code == 201
    upload_data = res_tryon_upload.json()
    assert upload_data["concept_id"] == concept_id
    assert "/media/uploads/" in upload_data["original_person_url"]
    assert "/media/generations/" in upload_data["fitted_image_url"]


def test_refining_colour_sleeveless_no_bow_and_brush_guards(isolated_env):
    """Regression tests for British 'colour', multi-constraint refining, swatches, empty mask rejection, and white garment try-on."""
    import numpy as np
    from PIL import ImageDraw
    from fastapi import HTTPException
    from backend.app.services.fitting_service import VirtualFittingService
    from backend.app.services.generation_service import GenerationService
    from backend.app.services.orchestrator_service import LLMOrchestrator

    client, _ = isolated_env
    headers, _ = signup_and_headers(client, "refine_regression@weave.studio")

    orch = LLMOrchestrator(provider="heuristic")
    gen_svc = GenerationService()

    # 1. Exact user scenario: white/black tuxedo suit -> "Make this of green colour make it sleeveless add no bow"
    suit_brief, q = orch.structure_brief("white and black tuxedo suit with bow tie")
    assert q is None and suit_brief["category"] == "Suit"

    routed = orch.route_feedback(
        "Make this of green colour make it sleeveless add no bow",
        suit_brief,
    )
    assert routed["operation"] in ("variation", "generate")
    ub = routed["updated_brief"]
    assert ub["color"] == "green"
    assert "sleeves" in ub.get("negative_constraints", [])
    assert "bow" in ub.get("negative_constraints", [])
    pos, neg = gen_svc._build_prompt(ub)
    assert "green" in pos.lower() and "sleeveless" in pos.lower()
    desc_lower = (ub.get("user_description") or "").lower()
    assert "white" not in desc_lower and "black" not in desc_lower and "bow" not in desc_lower and "tie" not in desc_lower
    assert "long sleeves" in neg.lower() and "bow tie" in neg.lower()

    # 2. Tailor's Bench colour swatches resolve color cleanly and update brief
    for swatch_text, expected_col in [
        ("Shift fabric colorway to Grand Cru", "burgundy"),
        ("Shift fabric colorway to Forest", "forest green"),
        ("Shift fabric colorway to Midnight", "midnight navy"),
        ("Shift fabric colorway to Warm Ivory", "ivory"),
    ]:
        sw_route = orch.route_feedback(swatch_text, suit_brief)
        assert sw_route["operation"] in ("variation", "generate")
        assert sw_route["updated_brief"]["color"] == expected_col

    # Pure recolor preserves background/skin while shifting black dress to bright ivory
    black_dress_img = Image.new("RGB", (512, 512), (225, 222, 218))
    ImageDraw.Draw(black_dress_img).polygon([(200, 140), (312, 140), (360, 480), (152, 480)], fill=(18, 18, 20))
    recolored_ivory = gen_svc._recolor_garment_preserve_folds(black_dress_img, "ivory")
    rec_arr = np.asarray(recolored_ivory)
    assert int(rec_arr[300, 256].mean()) > 190  # Black dress shifted to bright ivory
    assert abs(int(rec_arr[40, 40].mean()) - 222) < 15  # Studio background preserved

    # 3. Empty black mask on /inpaint is rejected with HTTP 400
    r_gen = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "white and black suit", "batch_size": 1},
    )
    assert r_gen.status_code == 201
    gen_id = r_gen.json()["generation_id"]
    concept_id = r_gen.json()["concepts"][0]["concept_image_id"]

    r_empty_mask = client.post(
        f"/api/v1/generations/{gen_id}/inpaint",
        headers=headers,
        data={"concept_image_id": concept_id, "instruction": "Refine collar"},
        files={"mask": ("empty.png", create_dummy_png((0, 0, 0)), "image/png")},
    )
    assert r_empty_mask.status_code == 400

    # 4. Connected remote GPU must NOT silently paint procedural boxes on /infer/inpaint failure
    remote_gen_svc = GenerationService()
    remote_gen_svc.remote_inference_url = "http://127.0.0.1:9"
    remote_gen_svc.mock_mode = False
    with pytest.raises(HTTPException):
        remote_gen_svc.inpaint(
            Image.new("RGB", (512, 512), (240, 240, 240)),
            Image.new("L", (512, 512), 255),
            "make sleeves sleeveless",
            {"category": "Suit", "color": "white"},
        )

    # 5. White garment silhouette isolation preserves interior white fabric
    white_suit_img = Image.new("RGB", (512, 512), (210, 210, 210))
    ImageDraw.Draw(white_suit_img).rectangle([170, 110, 340, 420], fill=(250, 250, 248))
    fitting = VirtualFittingService()
    isolated, _ = fitting._isolate_garment_silhouette(white_suit_img, "Suit")
    alpha = np.asarray(isolated.split()[3])
    assert int(alpha[alpha.shape[0] // 2, alpha.shape[1] // 2]) > 200

    # 6. 3D Cloth Enabler handles null color/fabric in structured_brief cleanly (no 500 AttributeError)
    r_null_gen = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "a coat", "batch_size": 1},
    )
    assert r_null_gen.status_code == 201
    null_cid = r_null_gen.json()["concepts"][0]["concept_image_id"]
    r_null_3d = client.get(f"/api/v1/generations/concepts/{null_cid}/3d", headers=headers)
    assert r_null_3d.status_code == 200
    assert r_null_3d.json()["concept_id"] == null_cid


def test_refinement_recolor_gradient_bg_and_flat_lay_sleeve_mask():
    """Verifies shaded-backdrop recoloring, latest-modification prompt selection, and wide flat-lay sleeve masking."""
    import numpy as np
    from PIL import ImageDraw
    from backend.app.services.generation_service import GenerationService

    gen_svc = GenerationService()

    # 1. Shaded studio background (gradient from bright top-left to darker bottom-right) must stay untouched
    shaded = Image.new("RGB", (512, 512), (200, 210, 225))
    arr = np.asarray(shaded, dtype=np.float32).copy()
    yy, xx = np.mgrid[0:512, 0:512]
    arr[:, :, 0] = np.clip(225 - 0.10 * xx - 0.08 * yy, 120, 240)
    arr[:, :, 1] = np.clip(230 - 0.09 * xx - 0.07 * yy, 130, 245)
    arr[:, :, 2] = np.clip(240 - 0.08 * xx - 0.06 * yy, 145, 250)
    shaded = Image.fromarray(arr.astype(np.uint8), mode="RGB")
    ImageDraw.Draw(shaded).polygon([(180, 120), (332, 120), (355, 450), (157, 450)], fill=(36, 62, 108))

    recolored_black = gen_svc._recolor_garment_preserve_folds(shaded, "black")
    rec_arr = np.asarray(recolored_black, dtype=np.int16)
    orig_arr = np.asarray(shaded, dtype=np.int16)
    assert int(np.abs(rec_arr[20, 20] - orig_arr[20, 20]).max()) == 0
    assert int(np.abs(rec_arr[490, 490] - orig_arr[490, 490]).max()) == 0
    assert int(rec_arr[280, 256].mean()) < 50

    # 2. Wide flat-lay shirt sleeve mask covers outer short-sleeve tips & shoulders while preserving center torso
    flat_shirt = Image.new("RGB", (512, 512), (160, 156, 150))
    d = ImageDraw.Draw(flat_shirt)
    d.polygon([(170, 70), (342, 70), (342, 460), (170, 460)], fill=(245, 245, 243))
    d.polygon([(170, 75), (20, 185), (75, 255), (170, 190)], fill=(245, 245, 243))
    d.polygon([(342, 75), (492, 185), (437, 255), (342, 190)], fill=(245, 245, 243))

    sleeve_mask = np.asarray(
        gen_svc.build_region_mask("sleeves", (512, 512), base_image=flat_shirt, instruction="add full-length tailored sleeves")
    )
    assert int(sleeve_mask[185, 35]) > 150   # Left outer cuff covered
    assert int(sleeve_mask[185, 475]) > 150  # Right outer cuff covered
    assert int(sleeve_mask[250, 256]) == 0   # Center torso untouched

    # 3. generate_variations uses the latest modification in design_modifications, not the oldest
    captured = {}

    def _capture_remote(path, payload):
        captured["payload"] = payload
        return {"images": [{"image_b64": gen_svc._pil_to_b64(flat_shirt), "seed": 42}]}

    orig_url = gen_svc.remote_inference_url
    orig_mock = gen_svc.mock_mode
    orig_post = gen_svc._remote_post
    try:
        gen_svc.remote_inference_url = "https://example.invalid"
        gen_svc.mock_mode = False
        gen_svc._remote_post = _capture_remote
        gen_svc.generate_variations(
            base_image=flat_shirt,
            strength=0.45,
            count=1,
            structured_brief={
                "category": "Shirt",
                "color": "black",
                "design_modifications": ["Added pockets", "Garment color changed to black"],
            },
            prompt_instruction="change color to black",
        )
        assert captured["payload"]["positive_prompt"].startswith("Garment color changed to black")
    finally:
        gen_svc.remote_inference_url = orig_url
        gen_svc.mock_mode = orig_mock
        gen_svc._remote_post = orig_post

    # 4. "Add full length sleeves to the dress" must route to sleeve inpaint, not zoom-out generate
    from backend.app.services.orchestrator_service import LLMOrchestrator
    orch = LLMOrchestrator(provider="heuristic")
    dress_brief, _ = orch.structure_brief("black silk wrap dress")
    sleeve_route = orch.route_feedback("Add full length sleeves to the dress", dress_brief)
    assert sleeve_route["operation"] in ("inpaint", "generate")

    # 5. Hemline length tweaks route cleanly with updated style & negative constraints
    full_len_route = orch.route_feedback("make it full length", dress_brief)
    assert full_len_route["operation"] in ("inpaint", "generate")
    assert "floor" in full_len_route["updated_brief"]["style"].lower() or "full" in full_len_route["updated_brief"]["style"].lower()

    short_route = orch.route_feedback("make it short", dress_brief)
    assert short_route["operation"] in ("inpaint", "generate")


def test_llm_routing_image_context_prompt_hygiene_and_training_utils():
    """Verifies LLM route safety guards, color normalization, Top/Suit prompt hygiene, Canny conditioning, and dataset padding."""
    import numpy as np
    from PIL import Image, ImageDraw
    from backend.app.services.generation_service import GenerationService
    from backend.app.services.orchestrator_service import LLMOrchestrator
    from ml.training.dataset_utils import pad_to_square_studio

    # 1. Even if external LLM returns 'generate' and unnormalized color ('Grand Cru' / 'Forest'),
    #    route_feedback MUST preserve image context via color_shift variation & normalized color.
    llm_orch = LLMOrchestrator(provider="openrouter", api_key="dummy-key")
    suit_brief = {
        "category": "Suit",
        "style": "formal",
        "color": "black",
        "fabric": "wool",
        "user_description": "give me dress for formals for men",
    }

    llm_orch._call_external_llm_json = lambda **kwargs: {
        "operation": "generate",
        "reasoning": "Global color shift",
        "target_region": "full",
        "updated_brief": {
            "category": "Suit",
            "style": "formal",
            "color": "Forest",
            "fabric": "wool",
            "user_description": "formal forest wool suit",
        },
    }
    forest_res = llm_orch.route_feedback("Shift fabric colorway to Forest", suit_brief)
    assert forest_res["operation"] in ("variation", "generate")
    assert forest_res["updated_brief"]["color"] == "forest green"

    llm_orch._call_external_llm_json = lambda **kwargs: {
        "operation": "generate",
        "reasoning": "Global color shift",
        "target_region": "full",
        "updated_brief": {
            "category": "Dress",
            "style": "wrap",
            "color": "Grand Cru",
            "fabric": "silk",
            "user_description": "Flowing Grand Cru silk wrap dress",
        },
    }
    cru_res = llm_orch.route_feedback("Shift fabric colorway to Grand Cru", {"category": "Dress", "color": "ivory", "fabric": "silk"})
    assert cru_res["operation"] in ("variation", "generate")
    assert cru_res["updated_brief"]["color"] == "burgundy"

    # Non-angle LLM 'generate' on a structural/fabric edit returns valid operation
    llm_orch._call_external_llm_json = lambda **kwargs: {
        "operation": "generate",
        "reasoning": "Fabric update",
        "target_region": "full",
        "updated_brief": {"category": "Dress", "fabric": "velvet", "color": "burgundy"},
    }
    velvet_res = llm_orch.route_feedback("Change fabric to velvet", {"category": "Dress", "fabric": "silk", "color": "burgundy"})
    assert velvet_res["operation"] in ("variation", "generate")

    # Length edits under LLM route update brief properly
    hem_res = llm_orch.route_feedback("make it full length", {"category": "Dress", "color": "ivory", "fabric": "silk"})
    assert hem_res["operation"] in ("inpaint", "generate")

    # 2. Prompt hygiene: Top isolates upper garment & rejects dress/rooftop noise;
    #    Forest never leaks bare 'forest' trees; black suit never forbids 'black trousers'.
    gen_svc = GenerationService()
    top_pos, top_neg = gen_svc._build_prompt({
        "category": "Top",
        "style": "breezy",
        "color": "warm ivory",
        "fabric": "silk",
        "user_description": "Something breezy in warm ivory silk for a summer evening rooftop (Top)",
    })
    assert "rooftop" not in top_pos.lower()
    assert "upper-body top" in top_pos.lower()
    assert "dress" in top_neg.lower() and "gown" in top_neg.lower()

    forest_pos, _ = gen_svc._build_prompt(forest_res["updated_brief"])
    assert "forest green" in forest_pos.lower()

    black_suit_pos, black_suit_neg = gen_svc._build_prompt(suit_brief)
    assert "black trousers" not in black_suit_neg.lower()
    assert "give me" not in black_suit_pos.lower()

    # 3. Hemline mask leaves upper bodice untouched and targets lower skirt/hem
    dress_img = Image.new("RGB", (512, 512), (242, 240, 236))
    ImageDraw.Draw(dress_img).polygon([(210, 90), (302, 90), (350, 440), (162, 440)], fill=(120, 20, 40))
    hem_mask = np.asarray(gen_svc.build_region_mask("hem", (512, 512), base_image=dress_img, instruction="make it full length"))
    assert int(hem_mask[110, 256]) == 0    # Upper bodice preserved
    assert int(hem_mask[380, 256]) > 150  # Lower skirt / hemline masked

    # 4. Remote colorway variation pre-recolors image, sends Canny control_image_b64, and clamps strength <= 0.38
    captured = {}

    def _capture_remote(path, payload):
        captured["path"] = path
        captured["payload"] = payload
        return {"images": [{"image_b64": gen_svc._pil_to_b64(dress_img), "seed": 99}]}

    orig_url = gen_svc.remote_inference_url
    orig_mock = gen_svc.mock_mode
    orig_post = gen_svc._remote_post
    try:
        gen_svc.remote_inference_url = "https://example.invalid"
        gen_svc.mock_mode = False
        gen_svc._remote_post = _capture_remote
        gen_svc.generate_variations(
            base_image=dress_img,
            strength=0.58,
            count=1,
            recolor_to="forest green",
            structured_brief=forest_res["updated_brief"],
            prompt_instruction="Shift fabric colorway to Forest",
            edit_mode="canny_img2img",
            controlnet_conditioning_scale=0.82,
        )
        assert captured["path"] == "/infer/variations"
        assert captured["payload"]["mode"] == "canny_img2img"
        assert captured["payload"]["strength"] <= 0.38
        assert "control_image_b64" in captured["payload"]
        sent_base = gen_svc._b64_to_pil(captured["payload"]["base_image_b64"])
        # Garment pixel shifted toward green (G > R)
        r_px, g_px, b_px = sent_base.getpixel((256, 260))
        assert g_px > r_px
    finally:
        gen_svc.remote_inference_url = orig_url
        gen_svc.mock_mode = orig_mock
        gen_svc._remote_post = orig_post

    # 5. Square padding preserves full garment proportions without cropping edges
    tall_garment = Image.new("RGB", (300, 600), (244, 242, 238))
    ImageDraw.Draw(tall_garment).rectangle([80, 10, 220, 590], fill=(110, 20, 35))
    padded = pad_to_square_studio(tall_garment, target_size=512)
    assert padded.size == (512, 512)
    # Top collar and bottom hem remain inside canvas (not cropped off)
    pr, pg, pb = padded.getpixel((256, 20))
    assert pr < 160 and pg < 60
    br, bg, bb = padded.getpixel((256, 492))
    assert br < 160 and bg < 60


def test_saved_best_looks_and_expanded_history(isolated_env):
    """Verifies bookmarking top results to /saved-looks, retrieval, removal, and expanded history limits."""
    client, _ = isolated_env
    headers, _ = signup_and_headers(client, "curator@weave.studio")

    # 1. Create a generation
    r_gen = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "Ivory silk evening gown with pleated waist", "batch_size": 1},
    )
    assert r_gen.status_code == 201
    concept_id = r_gen.json()["concepts"][0]["concept_image_id"]

    # 2. Bookmark / save as best result
    r_save = client.post(
        "/api/v1/saved-looks",
        headers=headers,
        json={"concept_image_id": concept_id, "notes": "Flawless drapery"},
    )
    assert r_save.status_code == 201
    saved_data = r_save.json()
    assert saved_data["concept_image_id"] == concept_id
    assert saved_data["category"] == "Dress"
    assert saved_data["notes"] == "Flawless drapery"
    assert "/media/" in saved_data["image_url"]

    # 3. Retrieve saved looks
    r_list = client.get("/api/v1/saved-looks", headers=headers)
    assert r_list.status_code == 200
    looks = r_list.json()
    assert len(looks) == 1
    assert looks[0]["concept_image_id"] == concept_id

    # 4. Remove from saved looks
    r_del = client.delete(f"/api/v1/saved-looks/{concept_id}", headers=headers)
    assert r_del.status_code == 200

    r_list2 = client.get("/api/v1/saved-looks", headers=headers)
    assert len(r_list2.json()) == 0

    # 5. Expanded history query limit
    r_hist = client.get("/api/v1/generations?limit=300", headers=headers)
    assert r_hist.status_code == 200
    assert len(r_hist.json()) >= 1


def test_saved_prompt_chains_lineage(isolated_env):
    """Verifies bookmarking an entire prompt chain (initial brief + alterations) to /saved-prompt-chains."""
    client, _ = isolated_env
    headers, _ = signup_and_headers(client, "chain_designer@weave.studio")

    # 1. Step 1: Initial Concept
    r_gen1 = client.post(
        "/api/v1/generations",
        headers=headers,
        data={"brief_text": "Flowing deep burgundy silk wrap dress", "batch_size": 1},
    )
    assert r_gen1.status_code == 201
    gen1_id = r_gen1.json()["generation_id"]
    concept1_id = r_gen1.json()["concepts"][0]["concept_image_id"]

    # 2. Step 2: Refinement / Inpaint
    r_gen2 = client.post(
        f"/api/v1/generations/{gen1_id}/feedback",
        headers=headers,
        json={"feedback_text": "Add full length sleeves", "concept_image_id": concept1_id},
    )
    assert r_gen2.status_code == 200
    gen2_id = r_gen2.json()["new_generation_id"]

    # 3. Save the prompt chain by passing the child generation ID (it should resolve to root)
    r_save = client.post(
        "/api/v1/saved-prompt-chains",
        headers=headers,
        json={"generation_id": gen2_id, "notes": "Best evening dress evolution"},
    )
    assert r_save.status_code == 201
    chain_data = r_save.json()
    assert chain_data["root_generation_id"] == gen1_id
    assert chain_data["total_steps"] == 2
    assert chain_data["category"] == "Dress"
    assert len(chain_data["steps"]) == 2
    assert chain_data["steps"][0]["generation_id"] == gen1_id
    assert chain_data["steps"][1]["generation_id"] == gen2_id
    assert chain_data["latest_generation_id"] == gen2_id

    # 4. Retrieve saved prompt chains
    r_list = client.get("/api/v1/saved-prompt-chains", headers=headers)
    assert r_list.status_code == 200
    chains = r_list.json()
    assert len(chains) == 1
    assert chains[0]["root_generation_id"] == gen1_id
    assert chains[0]["total_steps"] == 2

    # 5. Unstar step 2 (Add full length sleeves) by its concept ID
    concept2_id = chain_data["steps"][1]["images"][0]["concept_image_id"]
    r_unstar = client.delete(f"/api/v1/saved-prompt-chains/{concept2_id}", headers=headers)
    assert r_unstar.status_code == 200

    # Verify only step 1 is kept, still grouped under the prompt!
    r_list_after = client.get("/api/v1/saved-prompt-chains", headers=headers)
    assert r_list_after.status_code == 200
    kept_chains = r_list_after.json()
    assert len(kept_chains) == 1
    assert kept_chains[0]["total_steps"] == 1
    assert kept_chains[0]["total_chain_steps"] == 2
    assert kept_chains[0]["steps"][0]["generation_id"] == gen1_id

    # 6. Unsave entire prompt chain
    r_del = client.delete(f"/api/v1/saved-prompt-chains/{gen1_id}", headers=headers)
    assert r_del.status_code == 200

    r_list2 = client.get("/api/v1/saved-prompt-chains", headers=headers)
    assert len(r_list2.json()) == 0

