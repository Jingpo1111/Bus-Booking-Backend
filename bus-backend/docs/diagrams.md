# Diagrams: how your project works

Plain-text diagrams. Read them top to bottom.

---

## 1. The whole system

```text
  Postman / Frontend
         |
         |  HTTP request (JSON)
         v
 +--------------------------------------------------+
 |  NestJS app  (bus-backend)                       |
 |                                                  |
 |   Controller  ->  Service  ->  PrismaService     |
 |   (URLs)          (logic)      (database door)   |
 +------------------------------+-------------------+
                                |
                                |  SQL (by Prisma)
                                v
                       +------------------+
                       |   PostgreSQL     |
                       |   (in Docker,    |
                       |    port 5433)    |
                       +------------------+
```

Each layer has one job. Controllers never touch the database.

---

## 2. The journey of one request (protected route)

Example: `GET /routedistance` with a token.

```text
 Request
    |
    v
 [1] Authentication guard      Is there a valid token?
    |                          no token / bad token  --> 401 Unauthorized
    |  yes: loads the user (and the role) from the database
    v
 [2] Authorization guard       Does the @Can(...) rule allow this role?
    |                          not allowed           --> 403 Forbidden
    |  yes
    v
 [3] Rate limit guard          Member: under 30 requests per minute?
    |                          too many              --> 429 Too Many Requests
    |  yes (admin is never limited)
    v
 [4] Pipes                     Is the input correct? (DTO, ParseIntPipe)
    |                          bad input             --> 400 Bad Request
    |  yes
    v
 [5] Controller                receives the request, calls the service
    |
    v
 [6] Service                   the logic + Prisma query
    |                          not found --> 404     duplicate --> 409
    v
 [7] PostgreSQL
    |
    v
 Response  (200 / 201 + JSON)
```

Order matters: the token check must run before the role check,
and the role check before the rate limit, because each one needs the
result of the one before it.

---

## 3. Register

```text
 Client                Controller        AuthService        UsersService      PostgreSQL
   |                       |                  |                  |                |
   | POST /auth/register   |                  |                  |                |
   | {email, username,     |                  |                  |                |
   |  password}            |                  |                  |                |
   |---------------------->|                  |                  |                |
   |   DTO checks the input (email format, password 6-128 chars)                    |
   |   email is trimmed + lowercased                                                |
   |                       |----------------->|                  |                |
   |                       |   hash(password) |                  |                |
   |                       |                  |----------------->|                |
   |                       |                  |  create(email,   |--------------->|
   |                       |                  |  hash, username) |  INSERT User   |
   |                       |                  |                  |  roleId = 2    |
   |                       |                  |                  |  (MEMBER)      |
   |                       |                  |<-----------------|<---------------|
   |<----------------------|<-----------------|                  |                |
   | 201 {id, email, createdAt}               |                  |                |
   |   (never the password hash)              |                  |                |
   |                                                                                |
   |   Email already exists?  database refuses (unique)  --> 409 Conflict          |
```

---

## 4. Login and the token

```text
 Client                       Server                              Database
   |                            |                                     |
   | POST /auth/login           |                                     |
   | {email, password}          |                                     |
   |--------------------------->|                                     |
   |                            | find user by email  --------------->|
   |                            |<------------------- user + hash ----|
   |                            |                                     |
   |                            | hash the typed password again and   |
   |                            | compare it with the saved hash      |
   |                            |                                     |
   |                            | wrong email OR wrong password:      |
   |<---------------------------|   401  "Invalid email or password"  |
   |                            |   (same message for both)           |
   |                            |                                     |
   |                            | correct:                            |
   |                            |   sign a token with JWT_SECRET      |
   |                            |   (holds the user id, expires 1 day)|
   |<---------------------------|                                     |
   | 200 {accessToken,          |                                     |
   |      expiresIn: 86400}     |                                     |
   |                            |                                     |
   |  The client keeps the token and sends it with every request:     |
   |     Authorization: Bearer <accessToken>                          |
```

The server does not save the token. It checks the signature each time.

---

## 5. What the token check does on every request

```text
 Authorization: Bearer eyJhbGci...
        |
        v
 Signature valid?  -- no -->  401  "invalid signature"
        |
        yes
        v
 Expired?          -- yes --> 401  "token expired"
        |
        no
        v
 Read the user id from the token
        |
        v
 Load the user from the database (with role name)
        |
        +-- user deleted? --> 401
        |
        v
 request.user = { id, email, username, role: { name: 'ADMIN' | 'MEMBER' } }
```

The role is read from the database each time, not stored in the token.
So changing someone's role works immediately.

---

## 6. Who can do what on /routedistance

```text
                       |   ADMIN        |   MEMBER
 ----------------------+----------------+-------------------------
 GET    (read)         |   yes          |   yes  (30 per minute)
 POST   (create)       |   yes          |   no  -> 403
 PATCH  (update)       |   yes          |   no  -> 403
 DELETE (delete)       |   yes          |   no  -> 403
 Rate limit            |   none         |   30 requests / minute
 ----------------------+----------------+-------------------------
 No token at all       |   401          |   401
```

How the rule is written (`routedistance.policy.ts`):

```text
 before(user)   if user is ADMIN  -> allow everything
 read(user)     any logged-in user
 manage(user)   false             -> only ADMIN gets in, through before()
```

---

## 7. The database tables

```text
 +-------------+          +-------------+
 |    Role     |          |  TripStatus |        +----------------+
 |-------------|          |-------------|        | BookingStatus  |
 | id (1,2)    |          | id (1,2,3)  |        |----------------|
 | name        |          | name        |        | id (1,2)       |
 | ADMIN/MEMBER|          | SCHEDULED.. |        | name           |
 +------+------+          +------+------+        | CONFIRMED/...  |
        | 1                      | 1             +--------+-------+
        |                        |                        | 1
        | many                   | many                   | many
 +------v------+          +------v------+          +------v-------+
 |    User     |          |    Trip     |          |   Booking    |
 |-------------|   1      |-------------|    1     |--------------|
 | id          |<--+      | id          |<----+    | id           |
 | email (uniq)|   |      | routeId     |     |    | userId       |
 | username    |   |      | busId       |     +----| tripId       |
 | passwordHash|   |      | departureAt |  many     | seatNumber   |
 | roleId = 2  |   +------| arrivalAt   |           | statusId     |
 +-------------+  many    | price       |           +--------------+
                  Booking | statusId    |
                          +--+------+---+      UNIQUE (tripId, seatNumber)
                       many  |      | many     = a seat can't be booked twice
                             | 1    | 1
                      +------v--+  +v-------+
                      |  Route  |  |  Bus   |
                      |---------|  |--------|
                      | id      |  | id     |
                      | routeName  | plateNumber (uniq)
                      | distance|  | type   |
                      +---------+  | totalSeats
                                   +--------+
```

Read it as: a User makes many Bookings. A Booking is for one Trip.
A Trip runs one Bus on one Route.

---

## 8. Files and who calls who

```text
 main.ts
   |
 app.module.ts  (ConfigModule, ThrottlerModule, ValidationPipe)
   |
   +-- AuthModule
   |     auth.controller.ts   -->  auth.service.ts  -->  UsersService
   |     jwt-auth.provider.ts       (hash, token)
   |
   +-- UsersModule
   |     users.service.ts     -->  PrismaService
   |
   +-- RoutedistanceModule
   |     routedistance.controller.ts  (@Can, rate limit guard)
   |     routedistance.policy.ts      (who may do what)
   |     routedistance.service.ts --> PrismaService
   |
   +-- PrismaModule (global)
   |     prisma.service.ts  -->  PostgreSQL
   |
   +-- common/
         utils/transforms.ts          (normalizeEmail, trim)
         guards/member-throttler.guard.ts
```

Rule: a controller calls its own service. A service may call another
module's service (like AuthService -> UsersService), but never another
module's table directly.

---

## 9. Password: hash, never the real password

```text
 Register:   "secret123"  --scrypt + random salt-->  $scrypt$ln=17...$abc...
                                                         |
                                                    saved in User.passwordHash

 Login:      "secret123"  --same scrypt + saved salt-->  compare  --> match? yes/no

 You can check a password against a hash, but you cannot turn a hash back
 into the password. This is why a leaked database does not leak passwords.
```
