from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import bcrypt
import jwt as pyjwt
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from bson import ObjectId

# === CONFIG ===
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'savemond')]

JWT_SECRET = os.environ.get('JWT_SECRET', 'savemond-default-secret')
JWT_ALGORITHM = "HS256"

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = FastAPI(title="SavèMond API")
api_router = APIRouter(prefix="/api")


# === AUTH UTILITIES ===
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode('utf-8'), hashed.encode('utf-8'))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id, "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
        "type": "access"
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=30),
        "type": "refresh"
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(request: Request) -> dict:
    token = None
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:]
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["id"] = str(user["_id"])
        del user["_id"]
        user.pop("password_hash", None)
        # Convert datetime to string
        if "created_at" in user and isinstance(user["created_at"], datetime):
            user["created_at"] = user["created_at"].isoformat()
        return user
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")


def serialize_doc(doc):
    """Remove _id and convert datetime fields for JSON serialization."""
    if doc is None:
        return None
    doc.pop("_id", None)
    for key, val in doc.items():
        if isinstance(val, datetime):
            doc[key] = val.isoformat()
    return doc


# === PYDANTIC MODELS ===
class RegisterInput(BaseModel):
    name: str
    email: EmailStr
    password: str
    preferred_language: str = "fr"


class LoginInput(BaseModel):
    email: EmailStr
    password: str


class DishSubmission(BaseModel):
    name_fr: str
    name_en: str = ""
    country_id: str
    category: str = "dish"
    description_fr: str = ""
    description_en: str = ""
    difficulty: str = "medium"
    prep_time: int = 30
    cook_time: int = 30
    servings: int = 4
    is_vegetarian: bool = False
    ingredients: List[Dict[str, str]] = []
    steps: List[Dict[str, str]] = []
    image_url: str = ""


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    preferred_language: Optional[str] = None
    avatar_url: Optional[str] = None


class CommentInput(BaseModel):
    text: str


class RatingInput(BaseModel):
    score: int  # 1-5


class PushTokenInput(BaseModel):
    token: str
    platform: str = "unknown"


# === AUTH ENDPOINTS ===
@api_router.post("/auth/register")
async def register(input: RegisterInput):
    email = input.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(400, "Email already registered")
    user_doc = {
        "email": email,
        "password_hash": hash_password(input.password),
        "name": input.name,
        "role": "user",
        "bio": "",
        "avatar_url": "",
        "preferred_language": input.preferred_language,
        "countries_explored": [],
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    token = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    return {
        "user": {
            "id": user_id, "email": email, "name": input.name,
            "role": "user", "preferred_language": input.preferred_language,
            "bio": "", "avatar_url": "", "countries_explored": []
        },
        "access_token": token,
        "refresh_token": refresh
    }


@api_router.post("/auth/login")
async def login(input: LoginInput):
    email = input.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(input.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    user_id = str(user["_id"])
    token = create_access_token(user_id, email)
    refresh = create_refresh_token(user_id)
    return {
        "user": {
            "id": user_id, "email": email, "name": user.get("name", ""),
            "role": user.get("role", "user"),
            "preferred_language": user.get("preferred_language", "fr"),
            "bio": user.get("bio", ""),
            "avatar_url": user.get("avatar_url", ""),
            "countries_explored": user.get("countries_explored", [])
        },
        "access_token": token,
        "refresh_token": refresh
    }


@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return {"user": user}


# === COUNTRIES ===
@api_router.get("/countries")
async def list_countries():
    countries = await db.countries.find({"is_active": True}, {"_id": 0}).to_list(100)
    for c in countries:
        serialize_doc(c)
    return {"countries": countries}


@api_router.get("/countries/{country_id}")
async def get_country(country_id: str):
    country = await db.countries.find_one({"id": country_id}, {"_id": 0})
    if not country:
        raise HTTPException(404, "Country not found")
    serialize_doc(country)
    dishes = await db.dishes.find({"country_id": country_id, "status": "approved"}, {"_id": 0}).to_list(100)
    for d in dishes:
        serialize_doc(d)
    return {"country": country, "dishes": dishes}


# === DISHES ===
@api_router.get("/dishes")
async def list_dishes(
    country_id: Optional[str] = None,
    category: Optional[str] = None,
    is_featured: Optional[bool] = None,
    is_vegetarian: Optional[bool] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 20
):
    query: dict = {"status": "approved"}
    if country_id:
        query["country_id"] = country_id
    if category:
        query["category"] = category
    if is_featured is not None:
        query["is_featured"] = is_featured
    if is_vegetarian is not None:
        query["is_vegetarian"] = is_vegetarian
    if search:
        query["$or"] = [
            {"name.fr": {"$regex": search, "$options": "i"}},
            {"name.en": {"$regex": search, "$options": "i"}},
            {"name.ht": {"$regex": search, "$options": "i"}}
        ]
    total = await db.dishes.count_documents(query)
    dishes = await db.dishes.find(query, {"_id": 0}).skip(skip).limit(limit).to_list(limit)
    for d in dishes:
        serialize_doc(d)
    return {"dishes": dishes, "total": total}


@api_router.get("/dishes/featured")
async def featured_dishes():
    dishes = await db.dishes.find({"is_featured": True, "status": "approved"}, {"_id": 0}).to_list(10)
    for d in dishes:
        serialize_doc(d)
    return {"dishes": dishes}


@api_router.get("/dishes/{dish_id}")
async def get_dish(dish_id: str):
    dish = await db.dishes.find_one({"id": dish_id}, {"_id": 0})
    if not dish:
        raise HTTPException(404, "Dish not found")
    await db.dishes.update_one({"id": dish_id}, {"$inc": {"views_count": 1}})
    serialize_doc(dish)
    return {"dish": dish}


# === LIKES ===
@api_router.post("/dishes/{dish_id}/like")
async def toggle_like(dish_id: str, user: dict = Depends(get_current_user)):
    existing = await db.likes.find_one({"user_id": user["id"], "dish_id": dish_id})
    if existing:
        await db.likes.delete_one({"user_id": user["id"], "dish_id": dish_id})
        await db.dishes.update_one({"id": dish_id}, {"$inc": {"likes_count": -1}})
        return {"liked": False}
    else:
        await db.likes.insert_one({
            "user_id": user["id"],
            "dish_id": dish_id,
            "created_at": datetime.now(timezone.utc)
        })
        await db.dishes.update_one({"id": dish_id}, {"$inc": {"likes_count": 1}})
        return {"liked": True}


@api_router.get("/dishes/{dish_id}/liked")
async def check_liked(dish_id: str, user: dict = Depends(get_current_user)):
    existing = await db.likes.find_one({"user_id": user["id"], "dish_id": dish_id})
    return {"liked": existing is not None}


@api_router.get("/favorites")
async def get_favorites(user: dict = Depends(get_current_user)):
    likes = await db.likes.find({"user_id": user["id"]}).to_list(1000)
    dish_ids = [l["dish_id"] for l in likes]
    if not dish_ids:
        return {"dishes": []}
    dishes = await db.dishes.find({"id": {"$in": dish_ids}}, {"_id": 0}).to_list(1000)
    for d in dishes:
        serialize_doc(d)
    return {"dishes": dishes}


# === SUBMISSIONS ===
@api_router.post("/submissions")
async def create_submission(input: DishSubmission, user: dict = Depends(get_current_user)):
    submission_id = str(uuid.uuid4())
    doc = {
        "id": submission_id,
        "user_id": user["id"],
        "user_name": user.get("name", ""),
        "name": {"fr": input.name_fr, "en": input.name_en},
        "country_id": input.country_id,
        "category": input.category,
        "description": {"fr": input.description_fr, "en": input.description_en},
        "difficulty": input.difficulty,
        "prep_time": input.prep_time,
        "cook_time": input.cook_time,
        "servings": input.servings,
        "is_vegetarian": input.is_vegetarian,
        "ingredients": input.ingredients,
        "steps": input.steps,
        "image_url": input.image_url,
        "status": "pending",
        "rejection_reason": "",
        "created_at": datetime.now(timezone.utc)
    }
    await db.submissions.insert_one(doc)
    doc.pop("_id", None)
    serialize_doc(doc)
    return {"submission": doc}


@api_router.get("/submissions")
async def list_submissions(user: dict = Depends(get_current_user)):
    subs = await db.submissions.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    for s in subs:
        serialize_doc(s)
    return {"submissions": subs}


# === PROFILE ===
@api_router.get("/profile")
async def get_profile(user: dict = Depends(get_current_user)):
    submissions_count = await db.submissions.count_documents({"user_id": user["id"]})
    likes_given = await db.likes.count_documents({"user_id": user["id"]})
    return {
        "user": user,
        "stats": {
            "submissions_count": submissions_count,
            "likes_given": likes_given,
            "countries_explored": len(user.get("countries_explored", []))
        }
    }


@api_router.put("/profile")
async def update_profile(input: ProfileUpdate, user: dict = Depends(get_current_user)):
    update = {}
    if input.name is not None:
        update["name"] = input.name
    if input.bio is not None:
        update["bio"] = input.bio
    if input.preferred_language is not None:
        update["preferred_language"] = input.preferred_language
    if input.avatar_url is not None:
        update["avatar_url"] = input.avatar_url
    if update:
        await db.users.update_one({"_id": ObjectId(user["id"])}, {"$set": update})
    updated = await db.users.find_one({"_id": ObjectId(user["id"])})
    updated["id"] = str(updated["_id"])
    del updated["_id"]
    updated.pop("password_hash", None)
    if "created_at" in updated and isinstance(updated["created_at"], datetime):
        updated["created_at"] = updated["created_at"].isoformat()
    return {"user": updated}


# === COMMENTS ===
@api_router.post("/dishes/{dish_id}/comments")
async def add_comment(dish_id: str, input: CommentInput, user: dict = Depends(get_current_user)):
    if not input.text.strip():
        raise HTTPException(400, "Comment text required")
    comment_id = str(uuid.uuid4())
    doc = {
        "id": comment_id,
        "dish_id": dish_id,
        "user_id": user["id"],
        "user_name": user.get("name", ""),
        "text": input.text.strip(),
        "created_at": datetime.now(timezone.utc)
    }
    await db.comments.insert_one(doc)
    doc.pop("_id", None)
    serialize_doc(doc)
    return {"comment": doc}


@api_router.get("/dishes/{dish_id}/comments")
async def list_comments(dish_id: str, skip: int = 0, limit: int = 50):
    comments = await db.comments.find(
        {"dish_id": dish_id}, {"_id": 0}
    ).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    for c in comments:
        serialize_doc(c)
    total = await db.comments.count_documents({"dish_id": dish_id})
    return {"comments": comments, "total": total}


@api_router.delete("/comments/{comment_id}")
async def delete_comment(comment_id: str, user: dict = Depends(get_current_user)):
    comment = await db.comments.find_one({"id": comment_id})
    if not comment:
        raise HTTPException(404, "Comment not found")
    if comment["user_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(403, "Not authorized")
    await db.comments.delete_one({"id": comment_id})
    return {"deleted": True}


# === RATINGS ===
@api_router.post("/dishes/{dish_id}/rate")
async def rate_dish(dish_id: str, input: RatingInput, user: dict = Depends(get_current_user)):
    if input.score < 1 or input.score > 5:
        raise HTTPException(400, "Score must be 1-5")
    existing = await db.ratings.find_one({"dish_id": dish_id, "user_id": user["id"]})
    if existing:
        await db.ratings.update_one(
            {"dish_id": dish_id, "user_id": user["id"]},
            {"$set": {"score": input.score, "updated_at": datetime.now(timezone.utc)}}
        )
    else:
        await db.ratings.insert_one({
            "dish_id": dish_id,
            "user_id": user["id"],
            "score": input.score,
            "created_at": datetime.now(timezone.utc)
        })
    # Recalculate average rating
    pipeline = [
        {"$match": {"dish_id": dish_id}},
        {"$group": {"_id": None, "avg": {"$avg": "$score"}, "count": {"$sum": 1}}}
    ]
    result = await db.ratings.aggregate(pipeline).to_list(1)
    if result:
        avg = round(result[0]["avg"], 1)
        await db.dishes.update_one({"id": dish_id}, {"$set": {"rating": avg, "ratings_count": result[0]["count"]}})
    return {"score": input.score, "average": avg if result else input.score}


@api_router.get("/dishes/{dish_id}/rating")
async def get_user_rating(dish_id: str, user: dict = Depends(get_current_user)):
    existing = await db.ratings.find_one({"dish_id": dish_id, "user_id": user["id"]})
    return {"score": existing["score"] if existing else 0}


# === NOTIFICATIONS ===
@api_router.post("/notifications/register")
async def register_push_token(input: PushTokenInput, user: dict = Depends(get_current_user)):
    await db.push_tokens.update_one(
        {"user_id": user["id"]},
        {"$set": {"token": input.token, "platform": input.platform, "updated_at": datetime.now(timezone.utc)}},
        upsert=True
    )
    return {"registered": True}


@api_router.get("/notifications")
async def get_notifications(user: dict = Depends(get_current_user), skip: int = 0, limit: int = 30):
    notifs = await db.notifications.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    for n in notifs:
        serialize_doc(n)
    unread = await db.notifications.count_documents({"user_id": user["id"], "read": False})
    return {"notifications": notifs, "unread_count": unread}


@api_router.put("/notifications/{notif_id}/read")
async def mark_notification_read(notif_id: str, user: dict = Depends(get_current_user)):
    await db.notifications.update_one(
        {"id": notif_id, "user_id": user["id"]},
        {"$set": {"read": True}}
    )
    return {"read": True}


@api_router.put("/notifications/read-all")
async def mark_all_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many(
        {"user_id": user["id"], "read": False},
        {"$set": {"read": True}}
    )
    return {"read_all": True}


# === BADGES ===
@api_router.get("/badges")
async def get_badges(user: dict = Depends(get_current_user)):
    submissions = await db.submissions.count_documents({"user_id": user["id"]})
    likes_given = await db.likes.count_documents({"user_id": user["id"]})
    comments = await db.comments.count_documents({"user_id": user["id"]})
    ratings = await db.ratings.count_documents({"user_id": user["id"]})
    countries_explored = len(user.get("countries_explored", []))

    badges = []
    # Submission badges
    if submissions >= 1:
        badges.append({"id": "first_recipe", "name": "Premye Resèt", "description": "Soumèt premye resèt ou", "icon": "restaurant", "color": "#2EC4B6", "earned": True})
    if submissions >= 5:
        badges.append({"id": "recipe_lover", "name": "Amatè Resèt", "description": "Soumèt 5 resèt", "icon": "book", "color": "#FF6B35", "earned": True})
    if submissions >= 15:
        badges.append({"id": "chef", "name": "Chef Kwizin", "description": "Soumèt 15 resèt", "icon": "trophy", "color": "#FFD700", "earned": True})

    # Like badges
    if likes_given >= 5:
        badges.append({"id": "taste_tester", "name": "Goute Manje", "description": "Like 5 plat", "icon": "heart", "color": "#E63946", "earned": True})
    if likes_given >= 20:
        badges.append({"id": "food_fan", "name": "Fan Manje", "description": "Like 20 plat", "icon": "heart-circle", "color": "#E63946", "earned": True})

    # Comment badges
    if comments >= 3:
        badges.append({"id": "commenter", "name": "Komentatè", "description": "Kite 3 kòmantè", "icon": "chatbubble", "color": "#4A4A68", "earned": True})
    if comments >= 10:
        badges.append({"id": "critic", "name": "Kritik Kwizin", "description": "Kite 10 kòmantè", "icon": "chatbubbles", "color": "#FF6B35", "earned": True})

    # Rating badges
    if ratings >= 5:
        badges.append({"id": "rater", "name": "Evalyatè", "description": "Evalye 5 plat", "icon": "star", "color": "#FFB703", "earned": True})

    # Explorer badges
    if countries_explored >= 3:
        badges.append({"id": "traveler", "name": "Vwayajè", "description": "Eksplore 3 peyi", "icon": "airplane", "color": "#2EC4B6", "earned": True})
    if countries_explored >= 5:
        badges.append({"id": "world_explorer", "name": "Eksploratè Mond", "description": "Eksplore 5 peyi", "icon": "earth", "color": "#1A1A2E", "earned": True})

    # Unearned badges (show next targets)
    if submissions < 1:
        badges.append({"id": "first_recipe", "name": "Premye Resèt", "description": "Soumèt premye resèt ou", "icon": "restaurant", "color": "#E5E0D8", "earned": False, "progress": f"{submissions}/1"})
    if likes_given < 5:
        badges.append({"id": "taste_tester", "name": "Goute Manje", "description": "Like 5 plat", "icon": "heart", "color": "#E5E0D8", "earned": False, "progress": f"{likes_given}/5"})
    if comments < 3:
        badges.append({"id": "commenter", "name": "Komentatè", "description": "Kite 3 kòmantè", "icon": "chatbubble", "color": "#E5E0D8", "earned": False, "progress": f"{comments}/3"})

    return {
        "badges": badges,
        "stats": {
            "submissions": submissions, "likes_given": likes_given,
            "comments": comments, "ratings": ratings,
            "countries_explored": countries_explored
        }
    }


# Helper: create notification for a user
async def create_notification(user_id: str, title: str, body: str, notif_type: str, data: dict = None):
    notif = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "title": title,
        "body": body,
        "type": notif_type,
        "data": data or {},
        "read": False,
        "created_at": datetime.now(timezone.utc)
    }
    await db.notifications.insert_one(notif)


# === SEED DATA ===
async def seed_data():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@savemond.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing_admin = await db.users.find_one({"email": admin_email})
    if not existing_admin:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin SavèMond",
            "role": "admin",
            "bio": "Administrateur de SavèMond",
            "avatar_url": "",
            "preferred_language": "fr",
            "countries_explored": [],
            "created_at": datetime.now(timezone.utc)
        })
        logger.info("Admin user seeded")
    elif not verify_password(admin_password, existing_admin["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}}
        )

    count = await db.countries.count_documents({})
    if count > 0:
        logger.info("Seed data already exists, skipping")
        write_test_credentials(admin_email, admin_password)
        return

    countries = [
        {
            "id": str(uuid.uuid4()), "code": "HT", "flag_emoji": "\U0001f1ed\U0001f1f9",
            "name": {"ht": "Ayiti", "fr": "Ha\u00efti", "en": "Haiti", "es": "Hait\u00ed"},
            "image_url": "https://images.unsplash.com/photo-1702827482755-cb3c3fdef0c7?w=800",
            "description": {"fr": "La perle des Antilles, berceau d'une cuisine riche et \u00e9pic\u00e9e", "en": "Pearl of the Antilles, birthplace of rich and spicy cuisine"},
            "is_active": True, "dish_count": 0, "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()), "code": "JM", "flag_emoji": "\U0001f1ef\U0001f1f2",
            "name": {"ht": "Jamayik", "fr": "Jama\u00efque", "en": "Jamaica", "es": "Jamaica"},
            "image_url": "https://images.unsplash.com/photo-1592415162645-c055a337b613?w=800",
            "description": {"fr": "\u00cele de reggae et de saveurs jerk authentiques", "en": "Island of reggae and authentic jerk flavors"},
            "is_active": True, "dish_count": 0, "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()), "code": "MX", "flag_emoji": "\U0001f1f2\U0001f1fd",
            "name": {"ht": "Meksik", "fr": "Mexique", "en": "Mexico", "es": "M\u00e9xico"},
            "image_url": "https://images.unsplash.com/photo-1768967145720-1eae9fe6ecb7?w=800",
            "description": {"fr": "Terre de tacos, mole et traditions culinaires mill\u00e9naires", "en": "Land of tacos, mole and millennia-old culinary traditions"},
            "is_active": True, "dish_count": 0, "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()), "code": "IT", "flag_emoji": "\U0001f1ee\U0001f1f9",
            "name": {"ht": "Itali", "fr": "Italie", "en": "Italy", "es": "Italia"},
            "image_url": "https://images.unsplash.com/photo-1739986908527-cef1d0d303c9?w=800",
            "description": {"fr": "Patrie de la pasta, pizza et de l'art culinaire", "en": "Home of pasta, pizza and culinary art"},
            "is_active": True, "dish_count": 0, "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()), "code": "JP", "flag_emoji": "\U0001f1ef\U0001f1f5",
            "name": {"ht": "Japon", "fr": "Japon", "en": "Japan", "es": "Jap\u00f3n"},
            "image_url": "https://images.unsplash.com/photo-1770164520620-a5612325635b?w=800",
            "description": {"fr": "Art de la cuisine minimaliste et raffin\u00e9e", "en": "Art of minimalist and refined cuisine"},
            "is_active": True, "dish_count": 0, "created_at": datetime.now(timezone.utc)
        }
    ]
    await db.countries.insert_many(countries)
    country_map = {c["code"]: c["id"] for c in countries}

    dishes = [
        # HAITI
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Griot", "fr": "Griot de porc", "en": "Griot (Fried Pork)", "es": "Griot de cerdo"},
            "country_id": country_map["HT"], "category": "dish",
            "description": {"fr": "Morceaux de porc marin\u00e9s aux agrumes et \u00e9pices, frits jusqu'\u00e0 obtenir une cro\u00fbte dor\u00e9e.", "en": "Citrus and spice-marinated pork chunks, fried until golden crispy."},
            "image_url": "https://images.unsplash.com/photo-1600015835779-c6b36ddeac1f?w=800",
            "difficulty": "medium", "prep_time": 240, "cook_time": 45, "servings": 6,
            "is_vegetarian": False, "is_featured": True,
            "ingredients": [
                {"name_fr": "\u00c9paule de porc", "name_en": "Pork shoulder", "quantity": "1", "unit": "kg"},
                {"name_fr": "Jus d'orange am\u00e8re", "name_en": "Sour orange juice", "quantity": "1/2", "unit": "tasse"},
                {"name_fr": "Ail hach\u00e9", "name_en": "Minced garlic", "quantity": "4", "unit": "gousses"},
                {"name_fr": "Sel et poivre", "name_en": "Salt and pepper", "quantity": "", "unit": "au go\u00fbt"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Couper le porc en morceaux et mariner avec le jus d'orange, ail et \u00e9pices pendant 4h.", "description_en": "Cut pork into chunks and marinate with orange juice, garlic and spices for 4h."},
                {"order": 2, "description_fr": "Faire bouillir les morceaux dans la marinade jusqu'\u00e0 ce qu'ils soient tendres.", "description_en": "Boil the pieces in the marinade until tender."},
                {"order": 3, "description_fr": "Frire les morceaux dans l'huile chaude jusqu'\u00e0 obtenir une cro\u00fbte dor\u00e9e.", "description_en": "Fry in hot oil until golden and crispy."}
            ],
            "rating": 4.8, "likes_count": 245, "views_count": 1200,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Diri ak Djon Djon", "fr": "Riz aux champignons noirs", "en": "Black Mushroom Rice", "es": "Arroz con hongos negros"},
            "country_id": country_map["HT"], "category": "dish",
            "description": {"fr": "Riz parfum\u00e9 aux champignons noirs ha\u00eftiens, un plat embl\u00e9matique du nord d'Ha\u00efti.", "en": "Rice flavored with Haitian black mushrooms, an iconic dish from northern Haiti."},
            "image_url": "https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?w=800",
            "difficulty": "medium", "prep_time": 30, "cook_time": 40, "servings": 4,
            "is_vegetarian": True, "is_featured": True,
            "ingredients": [
                {"name_fr": "Riz", "name_en": "Rice", "quantity": "2", "unit": "tasses"},
                {"name_fr": "Champignons djon djon", "name_en": "Djon djon mushrooms", "quantity": "1", "unit": "tasse"},
                {"name_fr": "Petit pois", "name_en": "Green peas", "quantity": "1", "unit": "tasse"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Faire bouillir les champignons pour obtenir un bouillon noir.", "description_en": "Boil the mushrooms to obtain a black broth."},
                {"order": 2, "description_fr": "Filtrer le bouillon et cuire le riz avec les petits pois.", "description_en": "Filter the broth and cook rice with peas."},
                {"order": 3, "description_fr": "Cuire \u00e0 feu doux jusqu'\u00e0 absorption compl\u00e8te.", "description_en": "Cook on low heat until fully absorbed."}
            ],
            "rating": 4.6, "likes_count": 189, "views_count": 890,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Soup Joumou", "fr": "Soupe au giraumon", "en": "Pumpkin Soup", "es": "Sopa de calabaza"},
            "country_id": country_map["HT"], "category": "dish",
            "description": {"fr": "Soupe traditionnelle du 1er janvier symbolisant la libert\u00e9.", "en": "Traditional January 1st soup symbolizing freedom."},
            "image_url": "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=800",
            "difficulty": "hard", "prep_time": 60, "cook_time": 120, "servings": 8,
            "is_vegetarian": False, "is_featured": False,
            "ingredients": [
                {"name_fr": "Giraumon", "name_en": "Pumpkin", "quantity": "1", "unit": "kg"},
                {"name_fr": "B\u0153uf", "name_en": "Beef", "quantity": "500", "unit": "g"},
                {"name_fr": "P\u00e2tes", "name_en": "Pasta", "quantity": "200", "unit": "g"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Cuire le giraumon et le mixer en pur\u00e9e.", "description_en": "Cook pumpkin and blend into puree."},
                {"order": 2, "description_fr": "Faire revenir la viande et ajouter la pur\u00e9e.", "description_en": "Brown the meat and add puree."},
                {"order": 3, "description_fr": "Ajouter les l\u00e9gumes et p\u00e2tes, cuire jusqu'\u00e0 tendret\u00e9.", "description_en": "Add vegetables and pasta, cook until tender."}
            ],
            "rating": 4.9, "likes_count": 312, "views_count": 1500,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        # JAMAICA
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Poulet Jerk", "fr": "Poulet Jerk", "en": "Jerk Chicken", "es": "Pollo Jerk"},
            "country_id": country_map["JM"], "category": "dish",
            "description": {"fr": "Poulet marin\u00e9 au piment scotch bonnet et \u00e9pices, grill\u00e9 au charbon.", "en": "Scotch bonnet and spice marinated chicken, grilled over charcoal."},
            "image_url": "https://images.unsplash.com/photo-1532550907401-a500c9a57435?w=800",
            "difficulty": "medium", "prep_time": 240, "cook_time": 60, "servings": 4,
            "is_vegetarian": False, "is_featured": True,
            "ingredients": [
                {"name_fr": "Cuisses de poulet", "name_en": "Chicken thighs", "quantity": "1", "unit": "kg"},
                {"name_fr": "Piment scotch bonnet", "name_en": "Scotch bonnet", "quantity": "2", "unit": "pi\u00e8ces"},
                {"name_fr": "Thym frais", "name_en": "Fresh thyme", "quantity": "4", "unit": "branches"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Mixer la marinade et enrober le poulet. Mariner 4h.", "description_en": "Blend marinade and coat chicken. Marinate 4h."},
                {"order": 2, "description_fr": "Griller au charbon en arrosant de marinade.", "description_en": "Grill over charcoal, basting with marinade."},
                {"order": 3, "description_fr": "Servir avec riz aux pois et plantains frits.", "description_en": "Serve with rice and peas and fried plantains."}
            ],
            "rating": 4.7, "likes_count": 198, "views_count": 950,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Ackee ak Mori", "fr": "Ackee et morue sal\u00e9e", "en": "Ackee and Saltfish", "es": "Ackee y bacalao"},
            "country_id": country_map["JM"], "category": "dish",
            "description": {"fr": "Plat national jama\u00efcain: ackee saut\u00e9 avec morue sal\u00e9e.", "en": "Jamaica's national dish: saut\u00e9ed ackee with saltfish."},
            "image_url": "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=800",
            "difficulty": "medium", "prep_time": 30, "cook_time": 20, "servings": 4,
            "is_vegetarian": False, "is_featured": False,
            "ingredients": [
                {"name_fr": "Ackee", "name_en": "Ackee", "quantity": "400", "unit": "g"},
                {"name_fr": "Morue sal\u00e9e", "name_en": "Saltfish", "quantity": "250", "unit": "g"},
                {"name_fr": "Poivron", "name_en": "Bell pepper", "quantity": "1", "unit": "pi\u00e8ce"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Dessaler la morue, puis la faire bouillir.", "description_en": "Desalt the codfish, then boil it."},
                {"order": 2, "description_fr": "Faire sauter les l\u00e9gumes et la morue.", "description_en": "Saut\u00e9 vegetables and codfish."},
                {"order": 3, "description_fr": "Ajouter l'ackee et cuire 5 minutes.", "description_en": "Add ackee and cook 5 minutes."}
            ],
            "rating": 4.5, "likes_count": 156, "views_count": 720,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        # MEXICO
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Tacos al Pastor", "fr": "Tacos al Pastor", "en": "Tacos al Pastor", "es": "Tacos al Pastor"},
            "country_id": country_map["MX"], "category": "dish",
            "description": {"fr": "Tacos de porc marin\u00e9 \u00e0 l'achiote et ananas.", "en": "Achiote and pineapple marinated pork tacos."},
            "image_url": "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?w=800",
            "difficulty": "hard", "prep_time": 120, "cook_time": 60, "servings": 6,
            "is_vegetarian": False, "is_featured": True,
            "ingredients": [
                {"name_fr": "Porc (\u00e9paule)", "name_en": "Pork shoulder", "quantity": "1", "unit": "kg"},
                {"name_fr": "P\u00e2te d'achiote", "name_en": "Achiote paste", "quantity": "100", "unit": "g"},
                {"name_fr": "Ananas", "name_en": "Pineapple", "quantity": "1/2", "unit": "pi\u00e8ce"},
                {"name_fr": "Tortillas de ma\u00efs", "name_en": "Corn tortillas", "quantity": "12", "unit": "pi\u00e8ces"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Mariner le porc avec l'achiote et le jus d'ananas pendant 2h.", "description_en": "Marinate pork with achiote and pineapple juice for 2h."},
                {"order": 2, "description_fr": "Griller le porc et l'ananas.", "description_en": "Grill the pork and pineapple."},
                {"order": 3, "description_fr": "Servir sur tortillas avec oignon et coriandre.", "description_en": "Serve on tortillas with onion and cilantro."}
            ],
            "rating": 4.8, "likes_count": 275, "views_count": 1350,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Guacamole", "fr": "Guacamole", "en": "Guacamole", "es": "Guacamole"},
            "country_id": country_map["MX"], "category": "dish",
            "description": {"fr": "Pur\u00e9e d'avocats frais avec citron vert et coriandre.", "en": "Fresh avocado mash with lime and cilantro."},
            "image_url": "https://images.unsplash.com/photo-1600335895229-6e75511892c8?w=800",
            "difficulty": "easy", "prep_time": 15, "cook_time": 0, "servings": 4,
            "is_vegetarian": True, "is_featured": False,
            "ingredients": [
                {"name_fr": "Avocats m\u00fbrs", "name_en": "Ripe avocados", "quantity": "3", "unit": "pi\u00e8ces"},
                {"name_fr": "Citron vert", "name_en": "Lime", "quantity": "1", "unit": "pi\u00e8ce"},
                {"name_fr": "Coriandre", "name_en": "Cilantro", "quantity": "1/4", "unit": "tasse"}
            ],
            "steps": [
                {"order": 1, "description_fr": "\u00c9craser les avocats \u00e0 la fourchette.", "description_en": "Mash avocados with a fork."},
                {"order": 2, "description_fr": "Ajouter oignon, tomate, coriandre et jus de citron.", "description_en": "Add onion, tomato, cilantro and lime juice."},
                {"order": 3, "description_fr": "Assaisonner et servir avec des chips.", "description_en": "Season and serve with chips."}
            ],
            "rating": 4.4, "likes_count": 230, "views_count": 1100,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        # ITALY
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Pasta Carbonara", "fr": "P\u00e2tes Carbonara", "en": "Pasta Carbonara", "es": "Pasta Carbonara"},
            "country_id": country_map["IT"], "category": "dish",
            "description": {"fr": "Spaghetti avec sauce cr\u00e9meuse aux \u0153ufs, pecorino et guanciale.", "en": "Spaghetti with creamy egg sauce, pecorino and guanciale."},
            "image_url": "https://images.unsplash.com/photo-1612874742237-6526221588e3?w=800",
            "difficulty": "medium", "prep_time": 10, "cook_time": 20, "servings": 4,
            "is_vegetarian": False, "is_featured": True,
            "ingredients": [
                {"name_fr": "Spaghetti", "name_en": "Spaghetti", "quantity": "400", "unit": "g"},
                {"name_fr": "Guanciale", "name_en": "Guanciale", "quantity": "200", "unit": "g"},
                {"name_fr": "\u0152ufs", "name_en": "Eggs", "quantity": "4", "unit": "pi\u00e8ces"},
                {"name_fr": "Pecorino Romano", "name_en": "Pecorino Romano", "quantity": "100", "unit": "g"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Cuire les spaghetti al dente. M\u00e9langer \u0153ufs et pecorino.", "description_en": "Cook spaghetti al dente. Mix eggs and pecorino."},
                {"order": 2, "description_fr": "Faire revenir le guanciale jusqu'\u00e0 ce qu'il soit croustillant.", "description_en": "Fry guanciale until crispy."},
                {"order": 3, "description_fr": "M\u00e9langer les p\u00e2tes avec le guanciale et le m\u00e9lange \u0153ufs-fromage hors du feu.", "description_en": "Mix pasta with guanciale and egg-cheese mixture off heat."}
            ],
            "rating": 4.7, "likes_count": 267, "views_count": 1280,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Tiramisu", "fr": "Tiramisu", "en": "Tiramisu", "es": "Tiramis\u00fa"},
            "country_id": country_map["IT"], "category": "dessert",
            "description": {"fr": "Dessert italien classique: biscuits imbib\u00e9s de caf\u00e9, mascarpone et cacao.", "en": "Classic Italian dessert: coffee-soaked ladyfingers, mascarpone and cocoa."},
            "image_url": "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=800",
            "difficulty": "medium", "prep_time": 30, "cook_time": 0, "servings": 8,
            "is_vegetarian": True, "is_featured": False,
            "ingredients": [
                {"name_fr": "Mascarpone", "name_en": "Mascarpone", "quantity": "500", "unit": "g"},
                {"name_fr": "Biscuits \u00e0 la cuill\u00e8re", "name_en": "Ladyfingers", "quantity": "300", "unit": "g"},
                {"name_fr": "Caf\u00e9 espresso", "name_en": "Espresso", "quantity": "300", "unit": "ml"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Fouetter les jaunes avec le sucre puis incorporer le mascarpone.", "description_en": "Whisk yolks with sugar then fold in mascarpone."},
                {"order": 2, "description_fr": "Tremper les biscuits dans le caf\u00e9 et disposer en couches.", "description_en": "Dip ladyfingers in coffee and layer."},
                {"order": 3, "description_fr": "R\u00e9frig\u00e9rer 4h et saupoudrer de cacao.", "description_en": "Refrigerate 4h and dust with cocoa."}
            ],
            "rating": 4.9, "likes_count": 340, "views_count": 1650,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        # JAPAN
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Ramen", "fr": "Ramen", "en": "Ramen", "es": "Ramen"},
            "country_id": country_map["JP"], "category": "dish",
            "description": {"fr": "Soupe de nouilles japonaise avec bouillon riche et chashu.", "en": "Japanese noodle soup with rich broth and chashu."},
            "image_url": "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=800",
            "difficulty": "hard", "prep_time": 30, "cook_time": 180, "servings": 4,
            "is_vegetarian": False, "is_featured": True,
            "ingredients": [
                {"name_fr": "Nouilles ramen", "name_en": "Ramen noodles", "quantity": "400", "unit": "g"},
                {"name_fr": "Os de porc", "name_en": "Pork bones", "quantity": "1", "unit": "kg"},
                {"name_fr": "Sauce soja", "name_en": "Soy sauce", "quantity": "4", "unit": "c. \u00e0 soupe"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Pr\u00e9parer le bouillon tonkotsu en faisant bouillir les os 3h.", "description_en": "Prepare tonkotsu broth by boiling bones for 3h."},
                {"order": 2, "description_fr": "Braiser la poitrine de porc et pr\u00e9parer les \u0153ufs marin\u00e9s.", "description_en": "Braise pork belly and prepare marinated eggs."},
                {"order": 3, "description_fr": "Assembler: nouilles, bouillon, chashu et garnitures.", "description_en": "Assemble: noodles, broth, chashu and toppings."}
            ],
            "rating": 4.8, "likes_count": 290, "views_count": 1400,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Sushi", "fr": "Sushi", "en": "Sushi", "es": "Sushi"},
            "country_id": country_map["JP"], "category": "dish",
            "description": {"fr": "Art culinaire japonais: riz vinaigr\u00e9 garni de poisson cru.", "en": "Japanese culinary art: vinegared rice topped with fresh raw fish."},
            "image_url": "https://images.unsplash.com/photo-1553621042-f6e147245754?w=800",
            "difficulty": "hard", "prep_time": 60, "cook_time": 30, "servings": 4,
            "is_vegetarian": False, "is_featured": False,
            "ingredients": [
                {"name_fr": "Riz \u00e0 sushi", "name_en": "Sushi rice", "quantity": "400", "unit": "g"},
                {"name_fr": "Saumon frais", "name_en": "Fresh salmon", "quantity": "300", "unit": "g"},
                {"name_fr": "Nori", "name_en": "Nori seaweed", "quantity": "5", "unit": "feuilles"}
            ],
            "steps": [
                {"order": 1, "description_fr": "Cuire le riz et l'assaisonner au vinaigre de riz.", "description_en": "Cook rice and season with rice vinegar."},
                {"order": 2, "description_fr": "Trancher le poisson en fines lamelles.", "description_en": "Slice fish into thin strips."},
                {"order": 3, "description_fr": "Former les nigiri ou rouler les maki.", "description_en": "Shape nigiri or roll maki."}
            ],
            "rating": 4.6, "likes_count": 220, "views_count": 1050,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        },
        {
            "id": str(uuid.uuid4()),
            "name": {"ht": "Mochi", "fr": "Mochi", "en": "Mochi", "es": "Mochi"},
            "country_id": country_map["JP"], "category": "dessert",
            "description": {"fr": "G\u00e2teau de riz gluant japonais fourr\u00e9 de p\u00e2te de haricots rouges.", "en": "Japanese glutinous rice cake filled with red bean paste."},
            "image_url": "https://images.unsplash.com/photo-1631206616829-4b16588e091f?w=800",
            "difficulty": "medium", "prep_time": 20, "cook_time": 15, "servings": 12,
            "is_vegetarian": True, "is_featured": False,
            "ingredients": [
                {"name_fr": "Farine de riz gluant", "name_en": "Glutinous rice flour", "quantity": "200", "unit": "g"},
                {"name_fr": "P\u00e2te de haricots rouges", "name_en": "Red bean paste", "quantity": "200", "unit": "g"}
            ],
            "steps": [
                {"order": 1, "description_fr": "M\u00e9langer farine, sucre et eau. Cuire \u00e0 la vapeur.", "description_en": "Mix flour, sugar and water. Steam cook."},
                {"order": 2, "description_fr": "\u00c9taler et couper en morceaux.", "description_en": "Spread and cut into pieces."},
                {"order": 3, "description_fr": "Garnir de p\u00e2te de haricots et former des boules.", "description_en": "Fill with bean paste and form balls."}
            ],
            "rating": 4.5, "likes_count": 178, "views_count": 820,
            "author_id": None, "is_official": True, "status": "approved",
            "created_at": datetime.now(timezone.utc)
        }
    ]

    await db.dishes.insert_many(dishes)

    for code, country_id in country_map.items():
        cnt = await db.dishes.count_documents({"country_id": country_id})
        await db.countries.update_one({"id": country_id}, {"$set": {"dish_count": cnt}})

    await db.users.create_index("email", unique=True)
    await db.dishes.create_index("country_id")
    await db.dishes.create_index("category")
    await db.dishes.create_index("status")
    await db.likes.create_index([("user_id", 1), ("dish_id", 1)], unique=True)
    await db.submissions.create_index("user_id")
    await db.comments.create_index("dish_id")
    await db.comments.create_index("user_id")
    await db.ratings.create_index([("user_id", 1), ("dish_id", 1)], unique=True)
    await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    await db.push_tokens.create_index("user_id", unique=True)

    logger.info("Seed data created successfully with %d dishes across 5 countries", len(dishes))
    write_test_credentials(admin_email, admin_password)


def write_test_credentials(admin_email, admin_password):
    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write("# SaveMond Test Credentials\n\n")
        f.write(f"## Admin\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n")
        f.write("## Test User\n- Register via POST /api/auth/register\n\n")
        f.write("## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- GET /api/auth/me\n\n")
        f.write("## Other Endpoints\n- GET /api/countries\n- GET /api/dishes\n- GET /api/dishes/featured\n")


@app.on_event("startup")
async def startup():
    await seed_data()


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
