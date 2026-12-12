# Permission: roles, who can do what, and the rate limit

This file explains the **new files** and the **new concepts** added for
permissions. The goal:

- **ADMIN** can do everything, with no limit.
- **MEMBER** can only read, and is limited to 30 requests per minute.

---

## 1. The new concepts

### Authentication vs authorization

| Word | Question | Wrong answer gives |
|---|---|---|
| **Authentication** | Who are you? (login, token) | `401 Unauthorized` |
| **Authorization** (permission) | What are you allowed to do? | `403 Forbidden` |

You already had authentication (login + token). Permission is the new part.

### Role

A **role** is a label on a user that says what they may do.
This project has two roles: `ADMIN` and `MEMBER`.
Every new user is a `MEMBER`. An admin is made by hand in the database.

### Lookup table (instead of an enum)

The roles live in their own table, not in code:

```text
 Role table                 User table
 +----+--------+            +----+------------------+--------+
 | id | name   |            | id | email            | roleId |
 +----+--------+            +----+------------------+--------+
 |  1 | ADMIN  | <--------- | 10 | admin@test.com   |   1    |
 |  2 | MEMBER | <--------- |  9 | member@test.com  |   2    |
 +----+--------+            +----+------------------+--------+
```

- `User.roleId` points to a row in `Role` (a **foreign key**).
- `roleId` defaults to `2`, so a new user is a MEMBER automatically.
- The database refuses a `roleId` that does not exist in `Role`.
- The rows must exist before any user is created. A migration puts them there
  (`..._seed_lookup_tables`). Without them, register fails with a 500 error.

### Policy

A **policy** is one class that holds the permission rules for one feature.
Each method is an **ability**: a question "may this user do this?" that answers
`true` or `false`.

```ts
read(user)    // may this user read routes?
manage(user)  // may this user create, update or delete routes?
```

Only a literal `true` allows. Anything else denies.

### `before()`: let the admin through

A policy can have a `before()` method that runs **before every ability**.
If it returns `true`, the user is allowed and the other methods are skipped.

```ts
before(user) {
  if (user?.role.name === 'ADMIN') return true;   // admin passes everything
}
```

If it returns nothing, the normal ability decides. This is why `manage()` can
just return `false`: nobody gets in through it except the admin, who already
passed in `before()`.

### `@Can(Policy, 'ability')`

A label you put on a route to say which rule applies:

```ts
@Post()
@Can(RoutedistancePolicy, 'manage')   // admin only
```

### Deny by default

With `@nestjs/authorization`, a route with **no** `@Can(...)` and no `@Public()`
is **closed** (403). So a forgotten rule never leaves a route open by accident.
Remember to add one whenever you create a new route.

### Guard order

Guards run in a fixed order, and each one needs the result of the one before:

```text
 1. Authentication guard   who is it?         (sets request.user)
 2. Authorization guard    may this role do it?  (@Can)
 3. Rate limit guard       too many requests?    (members only)
```

If the rate limit ran first, it would not know the role yet. I tried it as a
global guard and it limited admins too. That is why it is attached **to the
controller** (`@UseGuards`), which runs after the global guards.

### Rate limit (throttling)

Limits how many requests one user can send in a time window. Protects the
server from being flooded.

- Window: 60 seconds. Limit: 30 requests.
- Counted **per user** (not per IP address), so two members do not share a limit.
- **Admins are skipped.**
- Over the limit gives `429 Too Many Requests` and a `Retry-After` header
  (seconds until it resets).
- The counter is kept in memory, so it resets when the app restarts.

---

## 2. The new files

| File | What it does |
|---|---|
| `src/routedistance/routedistance.policy.ts` | **The rules.** `before()` lets admin through, `read()` allows any logged-in user, `manage()` denies everyone else. |
| `src/common/guards/member-throttler.guard.ts` | **The rate limit.** Skips admins and counts requests per user. |
| `prisma/migrations/..._seed_lookup_tables/migration.sql` | **Starting rows** for `Role` (1 ADMIN, 2 MEMBER), `TripStatus` and `BookingStatus`. |
| `prisma/migrations/..._init/migration.sql` | Creates all tables, including `Role`. |
| `docs/permission.md` | This file. |

### Existing files that changed

| File | Change |
|---|---|
| `prisma/schema.prisma` | New `Role`, `TripStatus`, `BookingStatus` tables. `User.roleId` points to `Role`. |
| `src/users/users.service.ts` | `findById` now also loads `role: { select: { name: true } }`. |
| `src/auth/auth-user.type.ts` | `AuthUser` now has `role: { name: string }`. |
| `src/auth/auth.module.ts` | Added `AuthorizationModule.forRoot()` after `AuthenticationModule`. |
| `src/routedistance/routedistance.controller.ts` | Added `@Can(...)` on every route and `@UseGuards(MemberThrottlerGuard)`. |
| `src/routedistance/routedistance.module.ts` | Added `RoutedistancePolicy` to `providers`. |
| `src/app.module.ts` | Added `ThrottlerModule.forRoot(...)` (30 requests per 60 seconds). |

### Files that did **not** change

`auth.service.ts`, `jwt-auth.provider.ts`, `register.dto.ts` and `login.dto.ts`.
Register never accepts a role, so nobody can register as admin.

### Packages added

| Package | Used for |
|---|---|
| `@nestjs/authorization` | `@Policy`, `@Can`, `before()` |
| `@nestjs/throttler` | The rate limit |

---

## 3. How one request is decided

Example: a member sends `POST /routedistance`.

```text
 Request  +  Authorization: Bearer <member token>
    |
    v
 Authentication guard   token valid? yes
    |                   loads the user from the database, including role
    |                   request.user = { id: 9, role: { name: 'MEMBER' } }
    v
 Authorization guard    route says @Can(RoutedistancePolicy, 'manage')
    |                   before(): user is not ADMIN  -> no decision
    |                   manage(): returns false
    v
 403 Forbidden          (the controller never runs)
```

Same route, but the user is an admin:

```text
 Authentication guard   request.user = { id: 10, role: { name: 'ADMIN' } }
 Authorization guard    before(): ADMIN  -> true  -> allowed
 Rate limit guard       shouldSkip(): ADMIN -> not counted
 Pipes, controller, service ...  -> 201 Created
```

---

## 4. Who can do what

| Action | ADMIN | MEMBER | No token |
|---|---|---|---|
| Register, login | yes | yes | yes |
| `GET /routedistance`, `GET /routedistance/:id` | yes, no limit | yes, 30 per minute | 401 |
| `POST /routedistance` | yes | 403 | 401 |
| `PATCH /routedistance/:id` | yes | 403 | 401 |
| `DELETE /routedistance/:id` | yes | 403 | 401 |

Why the role is **not stored in the token:** it is read from the database on
every request. If you change a user's role, it works immediately, even with an
old token. The cost is one small database lookup per request.

---

## 5. How to use it

**Make an admin:** `npx prisma studio` -> table `User` -> set `roleId` to `1`.

**Test in Postman:**
1. Log in as admin and as member (`POST /auth/login`) and copy each `accessToken`.
2. On `/routedistance`, open **Authorization**, choose **Bearer Token**, paste a token.
3. Member `POST` -> 403. Admin `POST` -> 201.
4. Member `GET` more than 30 times in one minute -> 429.

**Change the limit:** `limit: 30` in `src/app.module.ts`.

**Add the same protection to a new feature** (for example `buses`):
1. Create `buses.policy.ts` with `before()`, `read()` and `manage()`.
2. Add the policy to the module's `providers`.
3. Put `@Can(BusesPolicy, 'read')` or `'manage'` on each route.
4. Add `@UseGuards(MemberThrottlerGuard)` on the controller if you want the member limit.

---

## 6. Not done yet

- **Login has no rate limit.** Someone can keep guessing passwords. This is the
  biggest gap left.
- **No endpoint to change a role.** Today you do it in Prisma Studio. Later:
  `PATCH /users/:id/role`, allowed only for admin.
- **A member can read everything.** Later, a member should only see and cancel
  their own bookings. That is a different rule: it checks the record
  (`booking.userId === user.id`), not just the role.
- **The rate limit resets on restart** and does not work across several servers.
  For production, store the counter in Redis.

---

## 7. Quick words

| Word | Meaning |
|---|---|
| Role | A label on a user: ADMIN or MEMBER |
| Policy | A class with the permission rules for one feature |
| Ability | One rule inside a policy, like `read` or `manage` |
| `before()` | A rule that runs first. Returning `true` allows everything |
| `@Can()` | Puts a policy rule on a route |
| Guard | Code that decides whether a request may continue |
| Deny by default | A route with no rule is closed |
| Foreign key | A column that must match a row in another table |
| Lookup table | A small table of fixed values, like roles |
| Throttling | Limiting requests per time window |
| 401 / 403 / 429 | Not logged in / not allowed / too many requests |
