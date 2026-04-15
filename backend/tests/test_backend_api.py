"""
Backend API tests for SavèMond
Tests: Auth, Countries, Dishes, Likes, Favorites, Submissions, Profile, Comments, Ratings, Badges, Notifications
"""
import pytest
import requests
import os
import uuid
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

class TestAuth:
    """Authentication endpoint tests"""

    def test_login_admin_success(self, api_client):
        """Test admin login with correct credentials"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@savemond.com",
            "password": "admin123"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        
        data = response.json()
        assert "access_token" in data, "No access_token in response"
        assert "refresh_token" in data, "No refresh_token in response"
        assert "user" in data, "No user in response"
        assert data["user"]["email"] == "admin@savemond.com"
        assert data["user"]["role"] == "admin"
        print("✓ Admin login successful")

    def test_login_invalid_credentials(self, api_client):
        """Test login with invalid credentials"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "admin@savemond.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401, "Should return 401 for invalid credentials"
        print("✓ Invalid credentials rejected correctly")

    def test_register_new_user(self, api_client):
        """Test user registration"""
        email = f"test_{uuid.uuid4().hex[:8]}@savemond.com"
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Test User",
            "email": email,
            "password": "testpass123",
            "preferred_language": "fr"
        })
        assert response.status_code == 200, f"Registration failed: {response.text}"
        
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == email
        assert data["user"]["role"] == "user"
        print(f"✓ User registration successful: {email}")

    def test_register_duplicate_email(self, api_client):
        """Test registration with existing email"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Admin Duplicate",
            "email": "admin@savemond.com",
            "password": "testpass123",
            "preferred_language": "fr"
        })
        assert response.status_code == 400, "Should return 400 for duplicate email"
        print("✓ Duplicate email registration rejected")

    def test_get_me_with_token(self, api_client, admin_token):
        """Test GET /api/auth/me with valid token"""
        if not admin_token:
            pytest.skip("Admin token not available")
        
        response = api_client.get(f"{BASE_URL}/api/auth/me", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200, f"GET /me failed: {response.text}"
        
        data = response.json()
        assert "user" in data
        assert data["user"]["email"] == "admin@savemond.com"
        print("✓ GET /api/auth/me successful")

    def test_get_me_without_token(self, api_client):
        """Test GET /api/auth/me without token"""
        response = api_client.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401, "Should return 401 without token"
        print("✓ Unauthorized access rejected")


class TestCountries:
    """Countries endpoint tests"""

    def test_get_countries(self, api_client):
        """Test GET /api/countries returns 5 countries"""
        response = api_client.get(f"{BASE_URL}/api/countries")
        assert response.status_code == 200, f"GET countries failed: {response.text}"
        
        data = response.json()
        assert "countries" in data
        countries = data["countries"]
        assert len(countries) == 5, f"Expected 5 countries, got {len(countries)}"
        
        # Verify country structure
        for country in countries:
            assert "id" in country
            assert "code" in country
            assert "name" in country
            assert "flag_emoji" in country
            assert "image_url" in country
        
        # Verify specific countries
        codes = [c["code"] for c in countries]
        expected_codes = ["HT", "JM", "MX", "IT", "JP"]
        for code in expected_codes:
            assert code in codes, f"Country {code} not found"
        
        print(f"✓ GET /api/countries successful: {len(countries)} countries")

    def test_get_country_by_id(self, api_client):
        """Test GET /api/countries/{id}"""
        # First get all countries
        response = api_client.get(f"{BASE_URL}/api/countries")
        countries = response.json()["countries"]
        
        if countries:
            country_id = countries[0]["id"]
            response = api_client.get(f"{BASE_URL}/api/countries/{country_id}")
            assert response.status_code == 200, f"GET country by ID failed: {response.text}"
            
            data = response.json()
            assert "country" in data
            assert "dishes" in data
            assert data["country"]["id"] == country_id
            print(f"✓ GET /api/countries/{country_id} successful")


class TestDishes:
    """Dishes endpoint tests"""

    def test_get_all_dishes(self, api_client):
        """Test GET /api/dishes returns 12 dishes"""
        response = api_client.get(f"{BASE_URL}/api/dishes")
        assert response.status_code == 200, f"GET dishes failed: {response.text}"
        
        data = response.json()
        assert "dishes" in data
        assert "total" in data
        dishes = data["dishes"]
        assert len(dishes) >= 12, f"Expected at least 12 dishes, got {len(dishes)}"
        
        # Verify dish structure
        for dish in dishes[:3]:  # Check first 3
            assert "id" in dish
            assert "name" in dish
            assert "country_id" in dish
            assert "category" in dish
            assert "image_url" in dish
            assert "difficulty" in dish
            assert "prep_time" in dish
            assert "cook_time" in dish
        
        print(f"✓ GET /api/dishes successful: {len(dishes)} dishes")

    def test_get_featured_dishes(self, api_client):
        """Test GET /api/dishes/featured"""
        response = api_client.get(f"{BASE_URL}/api/dishes/featured")
        assert response.status_code == 200, f"GET featured dishes failed: {response.text}"
        
        data = response.json()
        assert "dishes" in data
        dishes = data["dishes"]
        assert len(dishes) > 0, "No featured dishes found"
        
        # Verify all are featured
        for dish in dishes:
            assert dish.get("is_featured") == True, f"Dish {dish['id']} is not featured"
        
        print(f"✓ GET /api/dishes/featured successful: {len(dishes)} featured dishes")

    def test_get_dish_by_id(self, api_client):
        """Test GET /api/dishes/{id}"""
        # First get all dishes
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            response = api_client.get(f"{BASE_URL}/api/dishes/{dish_id}")
            assert response.status_code == 200, f"GET dish by ID failed: {response.text}"
            
            data = response.json()
            assert "dish" in data
            assert data["dish"]["id"] == dish_id
            assert "ingredients" in data["dish"]
            assert "steps" in data["dish"]
            print(f"✓ GET /api/dishes/{dish_id} successful")

    def test_get_dishes_by_country(self, api_client):
        """Test GET /api/dishes?country_id=X"""
        # Get a country first
        response = api_client.get(f"{BASE_URL}/api/countries")
        countries = response.json()["countries"]
        
        if countries:
            country_id = countries[0]["id"]
            response = api_client.get(f"{BASE_URL}/api/dishes?country_id={country_id}")
            assert response.status_code == 200
            
            data = response.json()
            dishes = data["dishes"]
            # Verify all dishes belong to the country
            for dish in dishes:
                assert dish["country_id"] == country_id
            print(f"✓ GET /api/dishes?country_id={country_id} successful: {len(dishes)} dishes")


class TestLikesAndFavorites:
    """Likes and favorites endpoint tests"""

    def test_toggle_like_dish(self, api_client, test_user_token):
        """Test POST /api/dishes/{id}/like"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        # Get a dish
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            
            # Like the dish
            response = api_client.post(
                f"{BASE_URL}/api/dishes/{dish_id}/like",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200, f"Like failed: {response.text}"
            data = response.json()
            assert "liked" in data
            first_like_status = data["liked"]
            print(f"✓ First like toggle: {first_like_status}")
            
            # Unlike the dish (toggle again)
            response = api_client.post(
                f"{BASE_URL}/api/dishes/{dish_id}/like",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200
            data = response.json()
            assert data["liked"] != first_like_status, "Like status should toggle"
            print(f"✓ Second like toggle: {data['liked']}")

    def test_get_favorites(self, api_client, test_user_token):
        """Test GET /api/favorites"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        response = api_client.get(
            f"{BASE_URL}/api/favorites",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"GET favorites failed: {response.text}"
        
        data = response.json()
        assert "dishes" in data
        print(f"✓ GET /api/favorites successful: {len(data['dishes'])} favorites")


class TestSubmissions:
    """Recipe submission endpoint tests"""

    def test_create_submission(self, api_client, test_user_token):
        """Test POST /api/submissions"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        # Get a country for submission
        response = api_client.get(f"{BASE_URL}/api/countries")
        countries = response.json()["countries"]
        
        if countries:
            country_id = countries[0]["id"]
            
            submission_data = {
                "name_fr": "TEST_Plat Test",
                "name_en": "TEST_Test Dish",
                "country_id": country_id,
                "category": "dish",
                "description_fr": "Description test",
                "description_en": "Test description",
                "difficulty": "medium",
                "prep_time": 30,
                "cook_time": 30,
                "servings": 4,
                "is_vegetarian": False,
                "ingredients": [
                    {"name_fr": "Ingrédient 1", "name_en": "Ingredient 1", "quantity": "100", "unit": "g"}
                ],
                "steps": [
                    {"order": "1", "description_fr": "Étape 1", "description_en": "Step 1"}
                ],
                "image_url": "https://example.com/image.jpg"
            }
            
            response = api_client.post(
                f"{BASE_URL}/api/submissions",
                json=submission_data,
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200, f"Create submission failed: {response.text}"
            
            data = response.json()
            assert "submission" in data
            submission = data["submission"]
            assert submission["status"] == "pending"
            assert submission["name"]["fr"] == "TEST_Plat Test"
            print(f"✓ POST /api/submissions successful: {submission['id']}")
            
            # Verify submission persisted - GET to check
            response = api_client.get(
                f"{BASE_URL}/api/submissions",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200
            data = response.json()
            assert "submissions" in data
            assert len(data["submissions"]) > 0, "Submission not persisted"
            print(f"✓ Submission persisted: {len(data['submissions'])} submissions found")

    def test_get_submissions(self, api_client, test_user_token):
        """Test GET /api/submissions"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        response = api_client.get(
            f"{BASE_URL}/api/submissions",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"GET submissions failed: {response.text}"
        
        data = response.json()
        assert "submissions" in data
        print(f"✓ GET /api/submissions successful: {len(data['submissions'])} submissions")


class TestProfile:
    """Profile endpoint tests"""

    def test_get_profile(self, api_client, test_user_token):
        """Test GET /api/profile"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        response = api_client.get(
            f"{BASE_URL}/api/profile",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"GET profile failed: {response.text}"
        
        data = response.json()
        assert "user" in data
        assert "stats" in data
        assert "submissions_count" in data["stats"]
        assert "likes_given" in data["stats"]
        assert "countries_explored" in data["stats"]
        print(f"✓ GET /api/profile successful")

    def test_update_profile(self, api_client, test_user_token):
        """Test PUT /api/profile"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        update_data = {
            "name": "Updated Test User",
            "bio": "This is my test bio",
            "preferred_language": "en"
        }
        
        response = api_client.put(
            f"{BASE_URL}/api/profile",
            json=update_data,
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"PUT profile failed: {response.text}"
        
        data = response.json()
        assert "user" in data
        assert data["user"]["name"] == "Updated Test User"
        assert data["user"]["bio"] == "This is my test bio"
        print(f"✓ PUT /api/profile successful")
        
        # Verify update persisted - GET to check
        response = api_client.get(
            f"{BASE_URL}/api/profile",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["user"]["name"] == "Updated Test User", "Profile update not persisted"
        print(f"✓ Profile update persisted")



class TestComments:
    """Comments endpoint tests - Phase 2"""

    def test_add_comment_to_dish(self, api_client, test_user_token):
        """Test POST /api/dishes/{id}/comments"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        # Get a dish
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            
            # Add comment
            comment_data = {"text": "TEST_Great recipe! Very delicious."}
            response = api_client.post(
                f"{BASE_URL}/api/dishes/{dish_id}/comments",
                json=comment_data,
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200, f"Add comment failed: {response.text}"
            
            data = response.json()
            assert "comment" in data
            comment = data["comment"]
            assert comment["text"] == "TEST_Great recipe! Very delicious."
            assert comment["dish_id"] == dish_id
            assert "id" in comment
            assert "user_name" in comment
            assert "created_at" in comment
            print(f"✓ POST /api/dishes/{dish_id}/comments successful: {comment['id']}")
            
            # Verify comment persisted - GET to check
            response = api_client.get(f"{BASE_URL}/api/dishes/{dish_id}/comments")
            assert response.status_code == 200
            data = response.json()
            assert "comments" in data
            assert "total" in data
            assert data["total"] > 0, "Comment not persisted"
            print(f"✓ Comment persisted: {data['total']} total comments")
            
            return comment["id"]

    def test_get_dish_comments(self, api_client):
        """Test GET /api/dishes/{id}/comments"""
        # Get a dish
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            
            response = api_client.get(f"{BASE_URL}/api/dishes/{dish_id}/comments")
            assert response.status_code == 200, f"GET comments failed: {response.text}"
            
            data = response.json()
            assert "comments" in data
            assert "total" in data
            assert isinstance(data["comments"], list)
            assert isinstance(data["total"], int)
            
            # Verify comment structure if any exist
            if data["comments"]:
                comment = data["comments"][0]
                assert "id" in comment
                assert "text" in comment
                assert "user_name" in comment
                assert "created_at" in comment
            
            print(f"✓ GET /api/dishes/{dish_id}/comments successful: {data['total']} comments")

    def test_delete_own_comment(self, api_client, test_user_token):
        """Test DELETE /api/comments/{id}"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        # Get a dish and add a comment first
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            
            # Add comment
            comment_data = {"text": "TEST_Comment to delete"}
            response = api_client.post(
                f"{BASE_URL}/api/dishes/{dish_id}/comments",
                json=comment_data,
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200
            comment_id = response.json()["comment"]["id"]
            
            # Delete comment
            response = api_client.delete(
                f"{BASE_URL}/api/comments/{comment_id}",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200, f"Delete comment failed: {response.text}"
            
            data = response.json()
            assert data.get("deleted") == True
            print(f"✓ DELETE /api/comments/{comment_id} successful")


class TestRatings:
    """Ratings endpoint tests - Phase 2"""

    def test_rate_dish(self, api_client, test_user_token):
        """Test POST /api/dishes/{id}/rate"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        # Get a dish
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            
            # Rate the dish
            rating_data = {"score": 5}
            response = api_client.post(
                f"{BASE_URL}/api/dishes/{dish_id}/rate",
                json=rating_data,
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200, f"Rate dish failed: {response.text}"
            
            data = response.json()
            assert "score" in data
            assert "average" in data
            assert data["score"] == 5
            assert isinstance(data["average"], (int, float))
            print(f"✓ POST /api/dishes/{dish_id}/rate successful: score={data['score']}, avg={data['average']}")
            
            # Verify rating persisted - GET to check
            response = api_client.get(
                f"{BASE_URL}/api/dishes/{dish_id}/rating",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200
            data = response.json()
            assert data["score"] == 5, "Rating not persisted"
            print(f"✓ Rating persisted: score={data['score']}")

    def test_get_user_rating(self, api_client, test_user_token):
        """Test GET /api/dishes/{id}/rating"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        # Get a dish
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            
            response = api_client.get(
                f"{BASE_URL}/api/dishes/{dish_id}/rating",
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 200, f"GET rating failed: {response.text}"
            
            data = response.json()
            assert "score" in data
            assert isinstance(data["score"], int)
            print(f"✓ GET /api/dishes/{dish_id}/rating successful: score={data['score']}")

    def test_rate_dish_invalid_score(self, api_client, test_user_token):
        """Test POST /api/dishes/{id}/rate with invalid score"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        # Get a dish
        response = api_client.get(f"{BASE_URL}/api/dishes")
        dishes = response.json()["dishes"]
        
        if dishes:
            dish_id = dishes[0]["id"]
            
            # Try invalid score (>5)
            rating_data = {"score": 10}
            response = api_client.post(
                f"{BASE_URL}/api/dishes/{dish_id}/rate",
                json=rating_data,
                headers={"Authorization": f"Bearer {token}"}
            )
            assert response.status_code == 400, "Should return 400 for invalid score"
            print(f"✓ Invalid score rejected correctly")


class TestBadges:
    """Badges endpoint tests - Phase 2"""

    def test_get_badges(self, api_client, test_user_token):
        """Test GET /api/badges"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        response = api_client.get(
            f"{BASE_URL}/api/badges",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"GET badges failed: {response.text}"
        
        data = response.json()
        assert "badges" in data
        assert "stats" in data
        
        # Verify badges structure
        badges = data["badges"]
        assert isinstance(badges, list)
        
        if badges:
            badge = badges[0]
            assert "id" in badge
            assert "name" in badge
            assert "description" in badge
            assert "icon" in badge
            assert "color" in badge
            assert "earned" in badge
            assert isinstance(badge["earned"], bool)
        
        # Verify stats structure
        stats = data["stats"]
        assert "submissions" in stats
        assert "likes_given" in stats
        assert "comments" in stats
        assert "ratings" in stats
        assert "countries_explored" in stats
        
        earned_count = sum(1 for b in badges if b["earned"])
        unearned_count = sum(1 for b in badges if not b["earned"])
        print(f"✓ GET /api/badges successful: {len(badges)} total badges ({earned_count} earned, {unearned_count} unearned)")


class TestNotifications:
    """Notifications endpoint tests - Phase 2"""

    def test_get_notifications(self, api_client, test_user_token):
        """Test GET /api/notifications"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        response = api_client.get(
            f"{BASE_URL}/api/notifications",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"GET notifications failed: {response.text}"
        
        data = response.json()
        assert "notifications" in data
        assert "unread_count" in data
        assert isinstance(data["notifications"], list)
        assert isinstance(data["unread_count"], int)
        
        # Verify notification structure if any exist
        if data["notifications"]:
            notif = data["notifications"][0]
            assert "id" in notif
            assert "title" in notif
            assert "body" in notif
            assert "type" in notif
            assert "read" in notif
            assert "created_at" in notif
        
        print(f"✓ GET /api/notifications successful: {len(data['notifications'])} notifications, {data['unread_count']} unread")

    def test_mark_all_notifications_read(self, api_client, test_user_token):
        """Test PUT /api/notifications/read-all"""
        token, email = test_user_token
        if not token:
            pytest.skip("Test user token not available")
        
        response = api_client.put(
            f"{BASE_URL}/api/notifications/read-all",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, f"Mark all read failed: {response.text}"
        
        data = response.json()
        assert data.get("read_all") == True
        print(f"✓ PUT /api/notifications/read-all successful")
        
        # Verify unread count is now 0
        response = api_client.get(
            f"{BASE_URL}/api/notifications",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["unread_count"] == 0, "Unread count should be 0 after marking all read"
        print(f"✓ Unread count verified: {data['unread_count']}")

