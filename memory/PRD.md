# SavèMond - Product Requirements Document

## Overview
SavèMond is a global culinary discovery mobile application focused on connecting users with diverse cuisines worldwide, with a special emphasis on Haitian culinary culture.

## Phase 1 - MVP (Current)

### Architecture
- **Frontend**: React Native (Expo SDK 54) with Expo Router
- **Backend**: Python FastAPI with MongoDB
- **Auth**: JWT (email/password)
- **Design**: Warm orange (#FF6B35) / green (#2EC4B6) / cream (#FFF8F0) palette

### Features Implemented
1. **Onboarding**: 3 slides with Haitian Creole text, skip/next navigation
2. **Authentication**: JWT-based login/register with language preference selection
3. **Home Screen**: Greeting, search, countries carousel, featured dishes, all dishes list with pull-to-refresh
4. **Explore Screen**: Filter by country (pills) or category (dish/drink/dessert)
5. **Dish Detail**: Hero image, description, rating/likes/difficulty badges, time info, ingredients list, preparation steps with tabs
6. **Submit Recipe**: 3-step wizard (info → ingredients → steps) with country/category/difficulty selection
7. **Favorites**: Like/unlike dishes, view favorites list with empty state
8. **Profile**: User stats (submissions, likes, countries explored), badge system, language settings, logout

### Seed Data
- 5 countries: Haiti, Jamaica, Mexico, Italy, Japan
- 12 dishes with ingredients & preparation steps in French/English

### API Endpoints
- `POST /api/auth/register` - Register user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user
- `GET /api/countries` - List countries
- `GET /api/countries/{id}` - Country detail with dishes
- `GET /api/dishes` - List/search/filter dishes
- `GET /api/dishes/featured` - Featured dishes
- `GET /api/dishes/{id}` - Dish detail
- `POST /api/dishes/{id}/like` - Toggle like
- `GET /api/dishes/{id}/liked` - Check if liked
- `GET /api/favorites` - User favorites
- `POST /api/submissions` - Submit recipe
- `GET /api/submissions` - User's submissions
- `GET /api/profile` - User profile with stats
- `PUT /api/profile` - Update profile

### i18n
- Haitian Creole (ht) for UI labels
- French (fr) and English (en) for dish content
- User-selectable language preference

## Phase 2 - Implemented
1. **Commentaires**: CRUD complet sur les plats (ajouter, lister, supprimer)
2. **Ratings**: Système d'étoiles 1-5 avec moyenne calculée dynamiquement
3. **Notifications**: Panel de notifications avec compteur non-lus + mark all read
4. **Mode offline**: Cache AsyncStorage pour les favoris avec bannière hors-ligne
5. **Badges avancés**: 10 badges (soumission, likes, commentaires, ratings, exploration) avec progression
6. **Navigation améliorée**: Tab bar avec safe area insets, bouton central (+) élevé, pas de chevauchement

## Future Phases
- **Phase 3**: Premium subscription (RevenueCat), AI ingredient scan, unlimited collections
- **Phase 4**: All 16 countries, interactive map, iOS/Android widgets, public API

## Tech Notes
- MongoDB used for current environment (Neon PostgreSQL planned for production - user will add keys to .env)
- Cloudinary integration ready (user will add API keys to .env)
- Image URLs from Unsplash for seed data
