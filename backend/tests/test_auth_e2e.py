"""
Weave End-to-End Authentication Test Suite
Validates registration, password hashing, JWT access tokens, rotating HTTP-only
refresh cookies, token revocation, logout, and protected route authorization.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import settings
from backend.app.core.database import Base, get_db
from backend.app.main import app
from backend.app.repositories.user_repository import UserRepository


@pytest.fixture(scope="module")
def auth_test_env(tmp_path_factory):
    """Sets up an isolated SQLite database and test client."""
    tmp_dir = tmp_path_factory.mktemp("auth_e2e_tests")
    db_path = tmp_dir / "auth_test.db"

    orig_allow_demo = settings.ALLOW_DEMO_USER
    settings.ALLOW_DEMO_USER = False

    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _set_fk(dbapi_conn, _):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    # Seed default sample designer
    db = TestingSession()
    user_repo = UserRepository(db)
    user_repo.create(
        email="maya@weave.studio",
        password="atelierstudio26",
        display_name="Maya Lin",
        role="designer",
    )
    db.close()

    def override_get_db():
        session = TestingSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    settings.ALLOW_DEMO_USER = orig_allow_demo
    engine.dispose()


def test_seed_sample_designer_login(auth_test_env):
    """Verifies that the pre-seeded sample designer (maya@weave.studio) can log in immediately."""
    client = auth_test_env
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "maya@weave.studio", "password": "atelierstudio26"},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["user"]["email"] == "maya@weave.studio"
    assert data["user"]["display_name"] == "Maya Lin"
    assert "access_token" in data
    assert "weave_refresh_token" in client.cookies


def test_user_signup_and_cookie_issuance(auth_test_env):
    """Verifies new user registration, access token response, and HTTP-only cookie."""
    client = auth_test_env
    res = client.post(
        "/api/v1/auth/signup",
        json={
            "email": "elena.couture@weave.fashion",
            "password": "SecurePassword2026!",
            "display_name": "Elena Rostova",
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["user"]["email"] == "elena.couture@weave.fashion"
    assert data["user"]["display_name"] == "Elena Rostova"
    assert "access_token" in data
    assert client.cookies.get("weave_refresh_token") is not None


def test_duplicate_signup_rejected(auth_test_env):
    """Verifies that duplicate email registration returns 409 Conflict."""
    client = auth_test_env
    res = client.post(
        "/api/v1/auth/signup",
        json={
            "email": "elena.couture@weave.fashion",
            "password": "AnotherPassword123!",
            "display_name": "Elena Clone",
        },
    )
    assert res.status_code == 409
    assert "already exists" in res.json()["detail"].lower()


def test_invalid_login_rejected(auth_test_env):
    """Verifies wrong password or nonexistent user returns 401 Unauthorized."""
    client = auth_test_env
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "elena.couture@weave.fashion", "password": "WrongPassword!"},
    )
    assert res.status_code == 401
    assert "invalid email or password" in res.json()["detail"].lower()


def test_get_current_user_profile(auth_test_env):
    """Verifies /me endpoint returns user profile when Bearer token is provided."""
    client = auth_test_env
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "elena.couture@weave.fashion", "password": "SecurePassword2026!"},
    )
    token = login_res.json()["access_token"]

    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    user_data = me_res.json()
    assert user_data["email"] == "elena.couture@weave.fashion"
    assert user_data["display_name"] == "Elena Rostova"


def test_refresh_token_rotation(auth_test_env):
    """Verifies that /refresh rotates the refresh token and returns a fresh access token."""
    client = auth_test_env
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "elena.couture@weave.fashion", "password": "SecurePassword2026!"},
    )
    first_refresh = client.cookies.get("weave_refresh_token")
    assert first_refresh is not None

    refresh_res = client.post("/api/v1/auth/refresh")
    assert refresh_res.status_code == 200, refresh_res.text
    second_refresh = client.cookies.get("weave_refresh_token")
    assert second_refresh is not None
    assert second_refresh != first_refresh
    assert "access_token" in refresh_res.json()


def test_logout_and_revocation(auth_test_env):
    """Verifies that logout revokes the active refresh token and prevents reuse."""
    client = auth_test_env
    client.post(
        "/api/v1/auth/login",
        json={"email": "elena.couture@weave.fashion", "password": "SecurePassword2026!"},
    )
    saved_cookie = client.cookies.get("weave_refresh_token")
    assert saved_cookie is not None

    # Logout
    logout_res = client.post("/api/v1/auth/logout")
    assert logout_res.status_code == 200

    # Attempting to refresh with the old revoked cookie must fail
    client.cookies.set("weave_refresh_token", saved_cookie)
    failed_refresh = client.post("/api/v1/auth/refresh")
    assert failed_refresh.status_code == 401


def test_protected_route_blocks_unauthenticated_request(auth_test_env):
    """Verifies that protected API routes (e.g. /boards) reject unauthenticated requests."""
    client = auth_test_env
    client.cookies.clear()
    res = client.get("/api/v1/boards")
    assert res.status_code == 401

