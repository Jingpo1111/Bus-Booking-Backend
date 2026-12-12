# Whole system diagram

One page that shows everything: who calls the API, what happens inside,
and where the data lives.

## The big picture

```text
 +----------------------------+        +----------------------------+
 |  Frontend  (Bus-Booking)   |        |  Postman  (testing)        |
 |  Vite app                  |        |                            |
 +-------------+--------------+        +-------------+--------------+
               |                                     |
               |   HTTP + JSON                       |
               |   Authorization: Bearer <token>     |
               +------------------+------------------+
                                  |
                                  v
 +-----------------------------------------------------------------------------+
 |  NestJS app  (bus-backend)                              port 3000           |
 |                                                                             |
 |  .env  -->  ConfigService   DATABASE_URL | JWT_SECRET | PORT                |
 |                                                                             |
 |  EVERY REQUEST PASSES THESE STEPS, IN ORDER                                 |
 |  ------------------------------------------------------------------------   |
 |   1. Authentication guard   valid token?               no -> 401            |
 |   2. Authorization guard    role allowed (@Can)?       no -> 403            |
 |   3. Rate limit guard       member < 30 / minute?      no -> 429            |
 |   4. Pipes                  input valid (DTO)?         no -> 400            |
 |   5. Controller             the URL handler                                 |
 |   6. Service                the logic                  not found -> 404     |
 |                                                        duplicate -> 409     |
 |  ------------------------------------------------------------------------   |
 |  (/auth/register, /auth/login and GET / are @Public: they skip 1-3)         |
 |                                                                             |
 |  MODULES                                                                    |
 |  +------------------+  +----------------+  +---------------------------+    |
 |  | AuthModule       |  | UsersModule    |  | RoutedistanceModule       |    |
 |  | POST /auth/      |  | UsersService   |  | GET    /routedistance     |    |
 |  |   register       |  |  findByEmail   |  | GET    /routedistance/:id |    |
 |  |   login          |  |  findById      |  | POST   /routedistance     |    |
 |  | AuthService      |  |  create        |  | PATCH  /routedistance/:id |    |
 |  | JwtAuth (token)  |  |                |  | DELETE /routedistance/:id |    |
 |  | password hashing |  |                |  | policy: admin / member    |    |
 |  +--------+---------+  +-------+--------+  +-------------+-------------+    |
 |           |                    |                         |                  |
 |           +--------------------+-------------------------+                  |
 |                                |                                            |
 |                  +-------------v--------------+                             |
 |                  |  PrismaModule (global)     |                             |
 |                  |  PrismaService             |                             |
 |                  +-------------+--------------+                             |
 +--------------------------------|--------------------------------------------+
                                  |  SQL, through Prisma 7
                                  |  (@prisma/adapter-pg)
                                  v
 +-----------------------------------------------------------------------------+
 |  PostgreSQL 17  (Docker container "bus-booking-db", port 5433)              |
 |                                                                             |
 |   Role        TripStatus      BookingStatus        <- lookup tables         |
 |   (ADMIN,     (SCHEDULED,     (CONFIRMED,                                   |
 |    MEMBER)     CANCELLED,      CANCELLED)                                   |
 |                COMPLETED)                                                   |
 |                                                                             |
 |   User --------< Booking >-------- Trip >-------- Route                     |
 |   (email,        (seatNumber)       |  (departureAt,  (routeName,           |
 |    passwordHash,                    |   price)         distance)            |
 |    roleId)                          +------< Bus                            |
 |                                              (plateNumber, totalSeats)      |
 |                                                                             |
 |   UNIQUE (tripId, seatNumber):  the same seat can't be booked twice         |
 +-----------------------------------------------------------------------------+
```

## Who may do what

```text
                    |  ADMIN          |  MEMBER                 |  NO TOKEN
 -------------------+-----------------+-------------------------+------------
 Register / login   |  yes            |  yes                    |  yes
 Read routes        |  yes, no limit  |  yes, 30 per minute     |  401
 Create route       |  yes            |  403                    |  401
 Update route       |  yes            |  403                    |  401
 Delete route       |  yes            |  403                    |  401
```

## Login in one line

```text
 email + password --> check hash in User table --> signed token (1 day)
 --> client sends "Authorization: Bearer <token>" on every later request
 --> server verifies the signature and loads the user + role from the database
```

## How the project is built (not part of a request)

```text
 prisma/schema.prisma ---- npx prisma migrate dev ----> SQL tables in PostgreSQL
        |                                               (saved in prisma/migrations/)
        +------- npx prisma generate ----> src/generated/prisma  (TypeScript client)

 docker compose up -d  ---->  starts PostgreSQL
 npm run start:dev     ---->  starts the NestJS app on port 3000
```

## Folder map

```text
 bus-backend/
 +-- prisma/                 schema.prisma + migrations/
 +-- prisma.config.ts        tells Prisma where the schema and database are
 +-- docs/                   these documents
 +-- src/
     +-- main.ts             starts the app
     +-- app.module.ts       joins the modules, turns on validation and rate limit
     +-- auth/               register, login, token check
     +-- users/              find and create users
     +-- routedistance/      routes CRUD + who may do what (policy)
     +-- prisma/             the database connection
     +-- common/             shared helpers (transforms, rate limit guard)
     +-- generated/prisma/   made by "prisma generate" (don't edit)
```
