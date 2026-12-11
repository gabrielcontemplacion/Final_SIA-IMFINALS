# Contemplacion MCHILL Movie API

REST API for the **MCHILL Movie Management System** (SIA Final Project).
**Author:** Contemplacion · BSIT 3 · San Pablo Colleges

The API and the MCHILL React website use the **same Firestore database**
(project `my-react-app-7f5d6`), the same collections, the same numeric IDs and the same
`counters`. A movie added through the API shows up on the website, and the other way round.

```
 MCHILL website (React) ──Firebase Web SDK + Security Rules──┐
                                                             ├──> Cloud Firestore (my-react-app-7f5d6)
 This REST API (Express) ──Firebase Admin SDK────────────────┘    movies · genres · directors · actors
        ▲                                                         movieActors · reviews · counters
        │ HTTP + JSON, Authorization: Bearer <token>
 Postman / other systems
```

| Final Project requirement | Where |
|---|---|
| API endpoints / server | `server.js` (Express 5), routes in `routes/` |
| **GET** | every resource: list, one record, filters, search |
| **POST** | every resource: create |
| **PUT** | every resource: replace (send every field) |
| **PATCH** | every resource: change only the fields you send |
| **DELETE** | every resource |
| **Authentication (Bearer token)** | `middleware/requireAuth.js` checks the Firebase ID token; get one from `POST /api/auth/login` |

## Run it

1. Put your Firebase service account key at `credentials/serviceAccountKey.json`
   (Firebase console › Project settings › Service accounts › Generate new private key, project
   `my-react-app-7f5d6`). **Never share, zip or commit this file.**
2. `npm install` (first time only)
3. `npm start` (or `npm run dev` to restart on file changes). It listens on http://localhost:3000
4. Optional: `npm run test:firestore` lists the collections and how many documents each has.

`.env` already holds `FIREBASE_API_KEY` (the website's public web key), which `POST /api/auth/login`
needs. Optional variables: `PORT` (default 3000), `CORS_ORIGIN`.

## Authentication

Reading (`GET`) is public. `POST`, `PUT`, `PATCH` and `DELETE` need the header

```
Authorization: Bearer <Firebase ID token>
```

Get a token with the same email and password you use on the MCHILL website:

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "you@example.com", "password": "your-password" }
```

The answer contains `idToken`. It lasts 1 hour. In the Postman collection, the login request saves
it into the `token` variable automatically.

| No token | Invalid / expired token | Not the movie's owner |
|---|---|---|
| `401` | `401` | `403` |

## Who can edit a movie

Every movie has exactly **one owner**: the user who added it (`createdBy` = Firebase uid,
`createdByEmail` = their email). The owner never changes.

- Only the owner can `PUT`, `PATCH` or `DELETE` the movie, or add, change or remove its cast.
  Anyone else gets `403`.
- Everyone else can read the movie and write reviews.
- Each movie the API returns includes `canEdit: true/false` for the person asking
  (send your token on `GET` to get your own answer).
- Movies with no recorded owner (made before owners existed) can't be changed by anyone.
- The website's Firestore Security Rules enforce the same rule, so the two stay consistent.

### Setting the owner of existing movies

Movies made before owners existed (or by a test account) can be given an owner with a script that
runs on your computer with the service account key (it is not an API endpoint, so other users can't
use it):

```bash
npm run set-owner -- you@example.com          # movies with no owner yet
npm run set-owner -- you@example.com 22 23    # only these movies
npm run set-owner -- you@example.com --all    # every movie
```

The email must belong to an account in Firebase Authentication (sign up on the website first).

## Endpoints

`:id` is the document ID, the same number as `movieId`, `genreId`, and so on.

| Resource | GET | POST | PUT | PATCH | DELETE |
|---|---|---|---|---|---|
| Movies `/api/movies` | list (`?title=` `?genreId=` `?directorId=` `?search=`), `/:id`, `/:id/cast`, `/:id/reviews` | create (you become the owner) | `/:id` owner only | `/:id` owner only | `/:id` owner only; also deletes its cast and reviews |
| Genres `/api/genres` | list, `/:id` | create | `/:id` | `/:id` | `/:id` (blocked while movies use it) |
| Directors `/api/directors` | list, `/:id` | create | `/:id` | `/:id` | `/:id` (blocked while movies use it) |
| Actors `/api/actors` | list, `/:id` | create | `/:id` | `/:id` | `/:id` (blocked while in a cast) |
| Cast `/api/cast` | list (`?movieId=` `?actorId=`), `/:id` | create (movie owner only) | `/:id` character name only | `/:id` | `/:id` |
| Reviews `/api/reviews` | list (`?movieId=`), `/:id` | create (any logged-in user; date set by the server) | `/:id` | `/:id` | `/:id` |
| Auth `/api/auth/login` | – | log in, returns `idToken` | – | – | – |
| Maintenance `/api/admin` | – | `/migrate-legacy`, `/remove-duplicates` (login needed) | – | – | – |

`?search=` matches a movie's title, genre, director or any actor in its cast.

**PUT vs PATCH:** `PUT` replaces the record, so send every required field. `PATCH` changes only the
fields you send, for example `{ "rating": 9 }`.

## Fields (same as the website)

| Resource | Fields |
|---|---|
| Movie | `title`, `releaseYear` (1888–2100), `genreId`, `directorId`, `duration` (whole minutes, 1–600), `rating` (0–10), `receivedOscar` (true/false), optional `description`, `posterURL`, `trailerURL` (`trailerUrl` is accepted too) |
| Director / Actor | `firstName`, `lastName`, `nationality`, `birthyear` (1850–2100), optional `photoURL` |
| Genre | `genreName` (unique), optional `description` |
| Cast (`movieActors`) | `movieId`, `actorId`, `characterName` |
| Review | `movieId`, `reviewerName`, `rating` (whole stars 1–5), optional `comment`; `reviewDate` is set by the server |

New IDs come from `counters/<collection> = { lastId: n }`, the same counters the website uses,
inside a transaction so two requests can't get the same number.

## Answers and errors

Success: `{ "message": "...", "movie": { ... } }` (the key is `genre`, `director`, `actor`, `cast`
or `review` for the other resources). Errors: `{ "message": "..." }` with

| Code | Meaning |
|---|---|
| 400 | Bad input (wrong type, missing field, a referenced ID that doesn't exist) |
| 401 | Not logged in, or the token is invalid or expired |
| 403 | Logged in, but not the owner of this movie |
| 404 | Record or route not found |
| 409 | Duplicate, or still in use (e.g. deleting a genre that movies use) |

### Example

```bash
# public
curl "http://localhost:3000/api/movies?search=nolan"

# log in
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"your-password"}'

# change one field of your own movie
curl -X PATCH http://localhost:3000/api/movies/21 \
  -H "Authorization: Bearer <idToken>" -H "Content-Type: application/json" \
  -d '{"rating": 9}'
```

## Testing with Postman

Import `tests/Contemplacion_MCHILL_Movie_API.postman_collection.json`, open **0. Login**, put your
email and password in the body and send it (the token is saved for you). Then run the other folders.
Folder **7. Error cases** should all fail with the status shown in each request's name.

## Firestore Security Rules

Keep the website's own `firestore.rules` published: the website reads and writes Firestore directly
and needs them. The API is not affected by those rules (the Admin SDK bypasses them), which is why
the API repeats the same checks itself (login, owner, references, IDs).

## Project layout

```
server.js                        app setup, routes, error handler
routes/                          URL -> controller (index.js lists them all)
controllers/                     request handling (crudFactory.js builds the standard handlers)
services/dataService.js          Firestore access: numeric IDs, counters, references, delete rules
services/validators.js           checks every request body
services/ownership.js            one owner per movie
services/maintenanceService.js   migrate old movies, remove duplicates
middleware/                      requireAuth / optionalAuth (Firebase token), errorHandler
configuration/                   Firebase Admin setup
tests/                           Postman collection
credentials/                     serviceAccountKey.json goes here (not included)
```

## Publishing on GitHub

1. Create a new repository on github.com (leave "Add a README" unchecked).
2. In this folder:
   ```bash
   git init
   git add .
   git status        # serviceAccountKey.json must NOT be listed
   git commit -m "Contemplacion MCHILL Movie API"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
GitHub shows this README on the repository page as the API documentation.
