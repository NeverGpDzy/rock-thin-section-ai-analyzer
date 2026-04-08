from fastapi.testclient import TestClient


def _upload_image(client: TestClient, auth_headers: dict[str, str], sample_image_bytes: bytes) -> int:
    response = client.post(
        "/api/images/upload",
        headers=auth_headers,
        files={"file": ("sample.jpg", sample_image_bytes, "image/jpeg")},
    )
    assert response.status_code == 201
    return response.json()["data"]["image"]["id"]


def test_upload_and_list_images(client: TestClient, auth_headers: dict[str, str], sample_image_bytes: bytes):
    image_id = _upload_image(client, auth_headers, sample_image_bytes)

    list_response = client.get("/api/images", headers=auth_headers)
    assert list_response.status_code == 200
    assert list_response.json()["data"]["total"] >= 1
    assert any(item["id"] == image_id for item in list_response.json()["data"]["items"])


def test_classification_and_segmentation_flow(
    client: TestClient,
    auth_headers: dict[str, str],
    sample_image_bytes: bytes,
):
    image_id = _upload_image(client, auth_headers, sample_image_bytes)

    classify_response = client.post(f"/api/images/{image_id}/classification", headers=auth_headers)
    assert classify_response.status_code == 200
    assert classify_response.json()["data"]["predicted_class"]

    segment_response = client.post(f"/api/images/{image_id}/segmentation", headers=auth_headers)
    assert segment_response.status_code == 200
    assert segment_response.json()["data"]["overlay_url"]


def test_delete_image_returns_null_and_hides_it_from_list(
    client: TestClient,
    auth_headers: dict[str, str],
    sample_image_bytes: bytes,
):
    image_id = _upload_image(client, auth_headers, sample_image_bytes)

    delete_response = client.delete(f"/api/images/{image_id}", headers=auth_headers)
    assert delete_response.status_code == 200
    assert delete_response.json()["data"] is None

    list_response = client.get("/api/images", headers=auth_headers)
    assert list_response.status_code == 200
    assert all(item["id"] != image_id for item in list_response.json()["data"]["items"])
