# Contemplacion MCHILL Movie API – Documentation

REST API for the MCHILL movie website. It reads and changes the same Firebase Firestore database the website uses: movies, genres, directors, actors, cast and reviews.

- Base URL: `http://localhost:3000`
- Every endpoint starts with `/api`
- Requests and responses use JSON
- Every record has a whole-number ID that starts at 1 (`movieId`, `genreId`, `directorId`, `actorId`, `movieActorId`, `reviewId`). The API picks the next number from the `counters` collection, so you never send an ID when creating a record.

Author: Contemplacion

## Contents

**Authentication**
- [POST /api/auth/login](#post-apiauthlogin)

**Movies**
- [GET /api/movies](#get-apimovies)
- [GET /api/movies/:id](#get-apimoviesid)
- [GET /api/movies/:id/cast](#get-apimoviesidcast)
- [GET /api/movies/:id/reviews](#get-apimoviesidreviews)
- [POST /api/movies](#post-apimovies)
- [PUT /api/movies/:id](#put-apimoviesid)
- [PATCH /api/movies/:id](#patch-apimoviesid)
- [DELETE /api/movies/:id](#delete-apimoviesid)

**Other collections**
- [Genres](#genres)
- [Directors](#directors)
- [Actors](#actors)
- [Cast](#cast)
- [Reviews](#reviews)

**Extras**
- [Admin endpoints](#admin-endpoints)
- [Setting the owner of old movies](#setting-the-owner-of-old-movies)
- [Testing in Postman](#testing-in-postman)

---

## Authentication

`GET` requests are public. `POST`, `PUT`, `PATCH` and `DELETE` need a Bearer token in the `Authorization` header:

```
Authorization: Bearer <idToken>
```

Get the token from [POST /api/auth/login](#post-apiauthlogin). A token lasts 1 hour; after that, log in again.

### Who can change what

| Action | Who |
|--------|-----|
| Read anything | Everyone, even without a token |
| Add a movie | Any logged-in user. The user who adds it becomes its **only owner**. |
| Edit or delete a movie | **Only the owner** of that movie (`403` for anyone else) |
| Add, edit or remove a movie's cast | Only the owner of that movie |
| Post a review | Any logged-in user |
| Genres, directors, actors | Any logged-in user |

Each movie in a response includes:
- `createdByEmail`: the email of the owner
- `canEdit`: `true` if the user who sent the request is the owner, otherwise `false`

## Status codes

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Missing or invalid data, or a linked record (genre, director, movie, actor) does not exist. The message names the field. |
| 401 | No token, a wrong or expired token, or a wrong email or password |
| 403 | Logged in, but the movie belongs to another user |
| 404 | The record or route does not exist |
| 409 | Duplicate, or the record is still being used by another record |
| 500 | Server error |

Every error has the same shape:

```json
{ "message": "Only the user who added this movie can change or delete it." }
```

---

## POST /api/auth/login

Logs in with the email and password of an account made on the MCHILL website. No token needed.

Request body:

```json
{
  "email": "you@gmail.com",
  "password": "your-password"
}
```

Response `200`:

```json
{
  "message": "Login successful",
  "email": "you@gmail.com",
  "idToken": "eyJhbGciOi...",
  "refreshToken": "AMf-vBx...",
  "expiresIn": 3600
}
```

Copy `idToken`: that is the Bearer token.

Errors: `400` email or password missing, `401` wrong email or password.

---

## GET /api/movies

Returns all movies, sorted by `movieId`. No token needed. If you send a token, `canEdit` is `true` on your own movies.

Optional query parameters:

| Parameter | Example | What it does |
|-----------|---------|--------------|
| `title` | `?title=dark` | Title contains the text |
| `genreId` | `?genreId=4` | Only that genre |
| `directorId` | `?directorId=1` | Only that director |
| `search` | `?search=nolan` | Matches the title, genre, director or an actor's name |

Response `200`:

```json
[
  {
    "movieId": 23,
    "title": "Tenet",
    "description": "A secret agent manipulates the flow of time to prevent World War III.",
    "releaseYear": 2020,
    "genreId": 4,
    "directorId": 1,
    "duration": 150,
    "rating": 7.3,
    "receivedOscar": true,
    "posterURL": "",
    "trailerURL": "https://youtu.be/LdOM0x0XDMo",
    "createdByEmail": "rojancontemplacion@gmail.com",
    "docId": "23",
    "legacy": false,
    "canEdit": true
  }
]
```

## GET /api/movies/:id

Returns one movie, for example `GET /api/movies/23`.

Errors: `404` movie not found.

## GET /api/movies/:id/cast

Returns the cast of a movie. Each entry includes the actor's details.

```json
[
  {
    "movieActorId": 38,
    "movieId": 23,
    "actorId": 38,
    "characterName": "The Protagonist",
    "docId": "38",
    "actor": { "actorId": 38, "firstName": "John David", "lastName": "Washington", "nationality": "American", "birthyear": 1984, "photoURL": "" }
  }
]
```

## GET /api/movies/:id/reviews

Returns the reviews of a movie, with how many there are and their average stars.

```json
{
  "movieId": 23,
  "count": 1,
  "average": 5,
  "reviews": [
    { "reviewId": 13, "movieId": 23, "reviewerName": "Rojan", "rating": 5, "comment": "Mind-bending!", "reviewDate": "2026-12-11T04:00:00.000Z", "docId": "13" }
  ]
}
```

## POST /api/movies

Adds a movie. **Requires a token.** The API gives it the next `movieId` and saves you as its owner (`createdBy` and `createdByEmail`).

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| title | text | yes | |
| releaseYear | whole number | yes | 1888 to 2100 |
| genreId | number | yes | must be an existing genre |
| directorId | number | yes | must be an existing director |
| duration | whole number | yes | minutes, 1 to 600 |
| rating | number | yes | 0 to 10 (decimals allowed, e.g. 8.5) |
| description | text | no | default `""` |
| receivedOscar | true / false | no | default `false` |
| posterURL | web link | no | `http` / `https` link to an image |
| trailerURL | web link | no | YouTube link (`youtube.com/watch?v=...` or `youtu.be/...`); the website plays it in the movie details |

Example:

```json
{
  "title": "Tenet",
  "description": "A secret agent manipulates the flow of time to prevent World War III.",
  "releaseYear": 2020,
  "genreId": 4,
  "directorId": 1,
  "duration": 150,
  "rating": 7.3,
  "receivedOscar": true,
  "posterURL": "",
  "trailerURL": "https://youtu.be/LdOM0x0XDMo"
}
```

Response `201`:

```json
{ "message": "Movie created successfully", "movie": { "movieId": 23, "title": "Tenet", "...": "...", "canEdit": true } }
```

Errors: `400` invalid field, or the genre or director does not exist; `401` no token.

## PUT /api/movies/:id

Replaces the whole movie. **Requires a token, and you must be the owner.** Send all required fields, like in POST. Optional fields you leave out go back to their defaults.

Response `200`: `{ "message": "Movie updated successfully", "movie": { ... } }`

Errors: `400`, `401`, `403` not your movie, `404`.

## PATCH /api/movies/:id

Changes only the fields you send. **Requires a token, and you must be the owner.**

```json
{ "rating": 9 }
```

Response `200`: `{ "message": "Movie updated successfully", "movie": { ... } }`

Errors: `400` (also when the body has no known field, e.g. `{}`), `401`, `403`, `404`.

## DELETE /api/movies/:id

Deletes the movie **together with its cast entries and reviews**. **Requires a token, and you must be the owner.** No body.

Response `200`: `{ "message": "Movie deleted successfully", "movie": { ... } }`

Errors: `401`, `403`, `404`.

---

## Genres

A category such as Action or Drama. Each movie points to one genre with `genreId`.

| Method | URL | Token |
|--------|-----|-------|
| GET | `/api/genres` | no |
| GET | `/api/genres/:id` | no |
| POST | `/api/genres` | yes |
| PUT | `/api/genres/:id` | yes |
| PATCH | `/api/genres/:id` | yes |
| DELETE | `/api/genres/:id` | yes |

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| genreName | text | yes | unique (not case sensitive) |
| description | text | no | |

Create:

```json
{ "genreName": "Animation", "description": "Animated movies for all ages" }
```

Response `201`: `{ "message": "Genre created successfully", "genre": { "genreId": 11, "genreName": "Animation", "description": "Animated movies for all ages", "docId": "11" } }`

PATCH example: `{ "description": "Cartoons and CGI movies" }`

Delete returns `409` while any movie still uses the genre.

Errors: `400`, `401`, `404`, `409` name already exists or genre still in use.

---

## Directors

The director of a movie. Each movie points to one director with `directorId`.

| Method | URL | Token |
|--------|-----|-------|
| GET | `/api/directors` | no |
| GET | `/api/directors/:id` | no |
| POST | `/api/directors` | yes |
| PUT | `/api/directors/:id` | yes |
| PATCH | `/api/directors/:id` | yes |
| DELETE | `/api/directors/:id` | yes |

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| firstName | text | yes | |
| lastName | text | yes | first + last name must be unique |
| nationality | text | yes | |
| birthyear | whole number | yes | 1850 to 2100 |
| photoURL | web link | no | |

Create:

```json
{ "firstName": "Denis", "lastName": "Villeneuve", "nationality": "Canadian", "birthyear": 1967 }
```

Response `201`: `{ "message": "Director created successfully", "director": { "directorId": 7, ... } }`

PATCH example: `{ "nationality": "French-Canadian" }`

Delete returns `409` while any movie still uses the director.

Errors: `400`, `401`, `404`, `409` same name already exists or director still in use.

---

## Actors

A person who can be added to a movie's cast. Same fields and rules as directors.

| Method | URL | Token |
|--------|-----|-------|
| GET | `/api/actors` | no |
| GET | `/api/actors/:id` | no |
| POST | `/api/actors` | yes |
| PUT | `/api/actors/:id` | yes |
| PATCH | `/api/actors/:id` | yes |
| DELETE | `/api/actors/:id` | yes |

Create:

```json
{ "firstName": "John David", "lastName": "Washington", "nationality": "American", "birthyear": 1984 }
```

Response `201`: `{ "message": "Actor created successfully", "actor": { "actorId": 38, ... } }`

PATCH example: `{ "photoURL": "https://example.com/jdw.jpg" }`

Delete returns `409` while the actor is still in a movie's cast. Remove the cast entry first.

Errors: `400`, `401`, `404`, `409` same name already exists or actor still in a cast.

---

## Cast

Links one actor to one movie, with the character they play. Stored in the `movieActors` collection. One movie's cast can also be read with [GET /api/movies/:id/cast](#get-apimoviesidcast).

Only the owner of the movie can add, change or remove its cast.

| Method | URL | Token |
|--------|-----|-------|
| GET | `/api/cast` | no |
| GET | `/api/cast/:id` | no |
| POST | `/api/cast` | yes (movie owner) |
| PUT | `/api/cast/:id` | yes (movie owner) |
| PATCH | `/api/cast/:id` | yes (movie owner) |
| DELETE | `/api/cast/:id` | yes (movie owner) |

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| movieId | number | yes | must be an existing movie |
| actorId | number | yes | must be an existing actor |
| characterName | text | yes | |

List filters: `GET /api/cast?movieId=23`, `GET /api/cast?actorId=38`

Create:

```json
{ "movieId": 23, "actorId": 38, "characterName": "The Protagonist" }
```

Response `201`: `{ "message": "Cast entry created successfully", "cast": { "movieActorId": 38, "movieId": 23, "actorId": 38, "characterName": "The Protagonist", "docId": "38" } }`

PUT and PATCH change only `characterName`. To move an actor to another movie, delete the entry and add a new one.

```json
{ "characterName": "Protagonist" }
```

Delete removes the actor from that movie only; the actor and the movie stay.

Errors: `400` invalid field, or the movie or actor does not exist; `401`; `403` the movie belongs to another user; `404`; `409` that actor is already in this movie's cast.

---

## Reviews

A star rating and comment for a movie. One movie's reviews can also be read with [GET /api/movies/:id/reviews](#get-apimoviesidreviews). Any logged-in user can post one. The API adds `reviewDate` automatically.

| Method | URL | Token |
|--------|-----|-------|
| GET | `/api/reviews` | no |
| GET | `/api/reviews/:id` | no |
| POST | `/api/reviews` | yes |
| PUT | `/api/reviews/:id` | yes |
| PATCH | `/api/reviews/:id` | yes |
| DELETE | `/api/reviews/:id` | yes |

| Field | Type | Required | Rules |
|-------|------|----------|-------|
| movieId | number | yes | must be an existing movie |
| reviewerName | text | yes | |
| rating | whole number | yes | 1 to 5 stars |
| comment | text | no | |

List filter: `GET /api/reviews?movieId=23`

Create:

```json
{ "movieId": 23, "reviewerName": "Rojan", "rating": 5, "comment": "Mind-bending!" }
```

Response `201`: `{ "message": "Review created successfully", "review": { "reviewId": 13, ..., "reviewDate": "2026-12-11T04:00:00.000Z" } }`

PUT and PATCH can change `reviewerName`, `rating` and `comment`. The review stays on its movie.

```json
{ "rating": 4 }
```

Deleting a movie also deletes its reviews.

Errors: `400` invalid field (e.g. `"rating": 9`), or the movie does not exist; `401`; `404`.

---

## Admin endpoints

Both need a token and no body. They are used by the website's clean-up buttons.

- `POST /api/admin/migrate-legacy`: gives old movies (shown with `"legacy": true`) a numbered `movieId`, the current field names, and the caller as owner.
- `POST /api/admin/remove-duplicates`: removes duplicate records. It never removes movies owned by other users.

## Setting the owner of old movies

Movies added before the owner rule have no owner, so nobody can edit them (`403`). Run this once on your own computer, from the API folder, to make one account their owner:

```
npm run set-owner -- you@gmail.com            # only movies with no owner
npm run set-owner -- you@gmail.com --all      # every movie
npm run set-owner -- you@gmail.com 22 23      # only movies 22 and 23
```

The account must already exist (sign up on the website first). This is a script, not an API endpoint, so only someone with the service account key can run it.

## Testing in Postman

1. Start the API with `npm start`.
2. Send `POST /api/auth/login` and copy the `idToken`.
3. On each `POST`, `PUT`, `PATCH` and `DELETE` request, open **Authorization**, choose **Bearer Token** and paste the token.
4. For `POST`, `PUT` and `PATCH`, open **Body**, choose **raw** and **JSON**.

A ready-made collection is in `tests/Contemplacion_MCHILL_Movie_API.postman_collection.json`. Import it in Postman; its login request saves the token for the other requests automatically.
