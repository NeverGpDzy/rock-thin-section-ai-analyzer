from fastapi.testclient import TestClient


def test_register_and_login_flow(client: TestClient):
    register_response = client.post(
        "/api/auth/register",
        json={
            "username": "test_user",
            "password": "secret123",
            "nickname": "测试用户",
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
        json={"nickname": "已更新用户", "email": "new@example.com"},
    )
    assert update_response.status_code == 200
    assert update_response.json()["data"]["nickname"] == "已更新用户"
