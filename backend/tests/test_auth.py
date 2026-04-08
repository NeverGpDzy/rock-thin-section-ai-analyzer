from fastapi.testclient import TestClient


def test_register_and_login_flow(client: TestClient):
    register_response = client.post(
        "/api/auth/register",
        json={
            "username": "test_user",
            "password": "secret123",
            "nickname": "Test User",
            "email": "test@example.com",
        },
    )
    assert register_response.status_code == 201
    assert register_response.json()["data"]["username"] == "test_user"

    login_response = client.post(
        "/api/auth/login",
        json={"username": "test_user", "password": "secret123"},
    )
    assert login_response.status_code == 200
    assert login_response.json()["data"]["access_token"]


def test_read_and_update_current_user(client: TestClient, auth_headers: dict[str, str]):
    me_response = client.get("/api/users/me", headers=auth_headers)
    assert me_response.status_code == 200
    assert me_response.json()["data"]["username"] == "demo_user"

    update_response = client.put(
        "/api/users/me",
        headers=auth_headers,
        json={"nickname": "Updated Demo User", "email": "new@example.com"},
    )
    assert update_response.status_code == 200
    assert update_response.json()["data"]["nickname"] == "Updated Demo User"


def test_admin_can_list_and_manage_users(
    client: TestClient,
    admin_headers: dict[str, str],
):
    register_response = client.post(
        "/api/auth/register",
        json={
            "username": "managed_user",
            "password": "secret123",
            "nickname": "Managed User",
            "email": "managed@example.com",
        },
    )
    user_id = register_response.json()["data"]["id"]

    list_response = client.get("/api/users", headers=admin_headers)
    assert list_response.status_code == 200
    assert any(item["id"] == user_id for item in list_response.json()["data"]["items"])

    update_response = client.put(
        f"/api/users/{user_id}",
        headers=admin_headers,
        json={
            "nickname": "Managed User Updated",
            "role": "admin",
            "is_active": False,
        },
    )
    assert update_response.status_code == 200
    assert update_response.json()["data"]["nickname"] == "Managed User Updated"
    assert update_response.json()["data"]["role"] == "admin"
    assert update_response.json()["data"]["is_active"] is False

    login_response = client.post(
        "/api/auth/login",
        json={"username": "managed_user", "password": "secret123"},
    )
    assert login_response.status_code == 401
