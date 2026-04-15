import pytest
import requests
import os
from pathlib import Path

# Read BASE_URL from frontend .env file
frontend_env = Path('/app/frontend/.env')
BASE_URL = 'https://python-cloud-stack.preview.emergentagent.com'
if frontend_env.exists():
    with open(frontend_env) as f:
        for line in f:
            if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                BASE_URL = line.split('=', 1)[1].strip().rstrip('/')
                break

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture
def admin_token(api_client):
    """Get admin token for authenticated requests"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "admin@savemond.com",
        "password": "admin123"
    })
    if response.status_code == 200:
        data = response.json()
        return data.get("access_token")
    return None

@pytest.fixture
def test_user_token(api_client):
    """Create a test user and return token"""
    import uuid
    email = f"test_{uuid.uuid4().hex[:8]}@savemond.com"
    response = api_client.post(f"{BASE_URL}/api/auth/register", json={
        "name": "Test User",
        "email": email,
        "password": "testpass123",
        "preferred_language": "fr"
    })
    if response.status_code == 200:
        data = response.json()
        return data.get("access_token"), email
    return None, None
