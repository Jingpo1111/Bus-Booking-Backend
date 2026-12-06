# Route Distance: how it works

This feature lets you create, read, update and delete **bus routes** with their distance.
It is a CRUD API: **C**reate, **R**ead, **U**pdate, **D**elete.

## 1. The big picture

```text
Client (Postman)
  -> DTO + ValidationPipe     is the input correct?
  -> RoutedistanceController  which URL and method?
  -> RoutedistanceService     the logic, and turning errors into 404 / 409
  -> PrismaService            talks to the database
  -> PostgreSQL               table "Route"
```

It follows the same layers as `auth`. Each layer has one job.

## 2. The database table

In `prisma/schema.prisma`:

```prisma
model Route {
  id        Int      @id @default(autoincrement())
  routeName String   @unique
  distance  Int
  createdAt DateTime @default(now())
}
```

| Column | Meaning |
|---|---|
| `id` | Number made by the database: 1, 2, 3... |
| `routeName` | Name of the route, for example `Phnom Penh - Siem Reap`. `@unique` means no two routes can have the same name. |
| `distance` | A whole number. Pick one unit (for example km) and always use it. |
| `createdAt` | Time the row was created. Filled in automatically. |

The migration that created this table is in `prisma/migrations/..._add_route/`.

## 3. Files

| File | What it does |
|---|---|
| `src/routedistance/routedistance.module.ts` | Groups the controller and service. Registered in `src/app.module.ts`. |
| `src/routedistance/routedistance.controller.ts` | The 5 URLs. Only receives requests and passes them on. |
| `src/routedistance/routedistance.service.ts` | The logic. Calls Prisma and turns database errors into HTTP errors. |
| `src/routedistance/dto/create-routedistance.dto.ts` | Rules for the create request. |
| `src/routedistance/dto/update-routedistance.dto.ts` | Rules for the update request. All fields are optional. |

Other files it depends on:

| File | Why |
|---|---|
| `src/prisma/prisma.service.ts` | The database connection. `PrismaModule` is global, so no import is needed. |
| `src/common/utils/transforms.ts` | Shared input cleaners (`trim`) used by the DTOs. |
| `src/app.module.ts` | Registers `RoutedistanceModule` and the `ValidationPipe`. |

## 4. The 5 endpoints

Base URL: `http://127.0.0.1:3000`

| Method | URL | Body | Success |
|---|---|---|---|
| POST | `/routedistance` | `{"routeName":"Phnom Penh - Siem Reap","distance":314}` | 201 and the new route |
| GET | `/routedistance` | none | 200 and a list of routes |
| GET | `/routedistance/:id` | none | 200 and one route |
| PATCH | `/routedistance/:id` | any of `routeName`, `distance` | 200 and the updated route |
| DELETE | `/routedistance/:id` | none | 200 and the deleted route |

### Errors

| Code | When |
|---|---|
| 400 | Bad input: empty `routeName`, `distance` below 1 or not a whole number, or an id that is not a number (`/routedistance/abc`) |
| 404 | No route with that id (get, update or delete) |
| 409 | `routeName` already exists (create or update) |

## 5. Test in Postman

1. Start the database and the app: `docker compose up -d`, then `npm run start:dev`.
2. For every request with a body, choose **Body -> raw -> JSON**. Without it, the server cannot read the data.
3. **Log in first.** Send `POST /auth/login`, copy the `accessToken`, then in every `/routedistance` request open the **Authorization** tab, choose **Bearer Token** and paste it. Without a token you get 401.
4. Use these requests in order:

| Step | Request | Expect |
|---|---|---|
| 1 | POST `/routedistance` with `{"routeName":"Phnom Penh - Siem Reap","distance":314}` | 201 |
| 2 | Send step 1 again | 409 |
| 3 | GET `/routedistance` | 200, a list with the route |
| 4 | GET `/routedistance/1` | 200 |
| 5 | PATCH `/routedistance/1` with `{"distance":320}` | 200, distance is 320 |
| 6 | POST with `{"routeName":"","distance":0}` | 400 |
| 7 | GET `/routedistance/99` | 404 |
| 8 | DELETE `/routedistance/1` | 200 |
| 9 | DELETE `/routedistance/1` again | 404 |

Use the `id` from your own step 1 response if it is not `1`.

## 6. How it works, step by step

### Create

1. The client sends `{ "routeName", "distance" }`.
2. `CreateRoutedistanceDto` checks it:
   - `routeName` is trimmed, not empty and at most 128 characters.
   - `distance` is a whole number of at least 1.
3. The controller calls `service.create()`.
4. The service calls `prisma.route.create()`.
5. If the name already exists, Prisma raises error `P2002` and the service answers 409.

### Read one

1. `:id` comes from the URL as text. `ParseIntPipe` turns it into a number, or answers 400.
2. The service calls `prisma.route.findUnique()`.
3. If the result is `null`, the service throws `NotFoundException` (404).

### Update

1. `UpdateRoutedistanceDto` makes every field optional, so you can send only `distance`.
2. The service calls `prisma.route.update()`.
3. Prisma raises `P2025` when the id does not exist (404). It raises `P2002` when the new name is taken (409).

### Delete

1. The service calls `prisma.route.delete()`.
2. `P2025` becomes 404.
3. The response is the route that was deleted.

## 7. Concepts used here

| Concept | Meaning |
|---|---|
| CRUD | The 4 basic data actions: create, read, update, delete |
| `@Param('id')` | Takes `:id` from the URL |
| `@Body()` | Takes the JSON the client sent |
| `ParseIntPipe` | Turns text like `"1"` into the number `1`, or gives 400 |
| PATCH vs PUT | PATCH changes only the fields you send. PUT usually replaces the whole thing |
| `whitelist: true` | Removes fields that are not in the DTO. Fields without a decorator are removed too |
| `@Transform(trim)` | Removes spaces around `routeName` |
| `P2002` | Prisma code for "unique rule broken" |
| `P2025` | Prisma code for "record not found" |
| `private run()` | A small helper in the service so the error handling is written once |

## 8. How to add a field

Example: add `price` to a route.

1. Add the field to `model Route` in `prisma/schema.prisma`. If the table already has rows, make it optional (`Int?`) or give it a default (`@default(0)`).
2. Migrate:
   ```bash
   npx prisma migrate dev --name add_route_price
   npx prisma generate
   ```
3. Add the field with a decorator to both DTO files.
4. Pass it in `create` and `update` in `routedistance.service.ts`.
5. Restart the app and test in Postman.

## 9. Not built yet

- **Every logged-in user can create and delete routes.** The token check is on, but there are no roles yet. Later, only an admin should be able to change routes (see `docs/security.md`, section 2b).
- **No pagination.** `GET /routedistance` returns every route. Add `skip` and `take` when the list grows.
- **Distance has no unit.** Decide on km and say so in your docs.
- **Delete is permanent.** Later, when bookings refer to a route, deleting it may need to be blocked.
