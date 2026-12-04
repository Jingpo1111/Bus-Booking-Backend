# Register and Login: how it works

## 1. The big picture

Your app is an **API**. A client (browser, mobile app, Postman, curl) sends a request with JSON, and the app sends JSON back.

```
Client
  -> Validation      is the input correct?          (DTO)
  -> Controller      which URL was called?          (AuthController)
  -> Service         what is the logic?             (AuthService)
  -> UsersService    read or write users            (UsersService)
  -> PrismaService   talk to the database           (PrismaService)
  -> PostgreSQL      store the data                 (table "User")
```

Each layer has **one job**. This is the most important idea in the project.

## 2. Concepts

### NestJS building blocks

| Concept | Meaning |
|---|---|
| **Module** | A box that groups related code (`AuthModule`, `UsersModule`, `PrismaModule`). |
| **Controller** | Receives HTTP requests. It has the URLs. It should have no heavy logic. |
| **Service** (provider) | Holds the logic. |
| **Dependency injection** | You do not write `new UsersService()`. You ask for it in the `constructor`, and Nest creates it and gives it to you. |
| **Decorator** | The `@Something` labels, such as `@Controller`, `@Post`, `@Body`, `@Injectable`. They tell Nest what the code is for. |
| **imports / providers / exports** | `providers` are the services a module creates. `exports` are the ones other modules may use. `imports` brings in other modules. |
| **Global module** | `PrismaModule` is `@Global()`, so every module can use `PrismaService`. |

### Validation

- A **DTO** (Data Transfer Object) is a class that describes the input you accept.
- `@IsEmail()`, `@MinLength(6)` and the others are the rules.
- `ValidationPipe` checks the rules **before** your controller runs. Bad input gets a `400` error.
- `whitelist: true` removes fields that are not in the DTO. A client cannot sneak in extra data.
- `@Transform` trims and lowercases the email, so `A@Test.com` and `a@test.com` are the same user.

### Password hashing

- **Never save the real password.** Save a **hash** of it.
- A hash is one-way: you cannot turn it back into the password.
- A random **salt** is added, so two users with the same password get different hashes.
- This project uses the **scrypt** algorithm. It is slow on purpose, so guessing passwords is expensive.
- At login, the app does not "decrypt" anything. `verify()` hashes the typed password the same way and compares the results.

### Token (JWT)

- After login the server returns an **access token**.
- A JWT has three parts: `header.payload.signature`.
- The payload says who the user is (`sub` = user id) and when the token expires (`exp`).
- The payload is **not secret**. Anyone with the token can read it.
- The **signature** is made with `JWT_SECRET`. If someone changes the token, the signature no longer matches.
- The server does not save the token in the database.
- The token lasts 1 day.

### Database and Prisma

| Concept | Meaning |
|---|---|
| **PostgreSQL** | The database that stores the data. |
| **Prisma** | A tool that lets you use the database with TypeScript instead of writing SQL. |
| **Schema** | The file where you describe your tables. |
| **Migration** | The SQL that creates or changes tables. |
| **Generated client** | Code Prisma creates from the schema. Do not edit it. |
| **Unique constraint** | The database refuses two users with the same email. |

### Environment variables

Secrets and settings live in `.env`, not in the code:

- `DATABASE_URL`: where the database is.
- `JWT_SECRET`: the key that signs tokens.

Git ignores `.env`. Never commit it or share it.

## 3. The logic, step by step

### Register: `POST /auth/register`

1. The client sends `{ "email", "password" }`.
2. `RegisterDto` checks the input. If it is wrong: `400`.
3. `AuthController.register()` calls `AuthService.register()`.
4. The service hashes the password.
5. `UsersService.create()` saves the email and the hash.
6. If the email already exists, the database raises Prisma error `P2002`, and the service turns it into `409`.
7. The response is `201` with `id`, `email` and `createdAt`. The hash is never sent back.

### Login: `POST /auth/login`

1. The client sends `{ "email", "password" }`.
2. `LoginDto` checks the input. If it is wrong: `400`.
3. `UsersService.findByEmail()` looks for the user.
4. `passwordHasher.verify()` compares the password with the saved hash.
5. If the email or the password is wrong: `401`. The message is the same for both, so an attacker cannot learn which emails exist.
6. If both are correct: `200` with `accessToken` and `expiresIn` (seconds).

## 4. Files

### Files to read, in this order

| # | File | What it does |
|---|---|---|
| 1 | `src/main.ts` | Starting point. Loads `.env`, creates the app, listens on port 3000. |
| 2 | `src/app.module.ts` | Root module. Connects the other modules and turns on validation. |
| 3 | `src/auth/auth.module.ts` | Sets up authentication and the token settings. |
| 4 | `src/auth/auth.controller.ts` | The two URLs: register and login. |
| 5 | `src/auth/dto/register.dto.ts` | Input rules for register. |
| 6 | `src/auth/dto/login.dto.ts` | Input rules for login. |
| 7 | `src/auth/auth.service.ts` | **The main logic.** Study this one carefully. |
| 8 | `src/users/users.service.ts` | Finds and creates users. |
| 9 | `src/users/users.module.ts` | Shares `UsersService` with other modules. |
| 10 | `src/prisma/prisma.service.ts` | Connects to PostgreSQL. |
| 11 | `src/prisma/prisma.module.ts` | Makes the connection available everywhere. |
| 12 | `prisma/schema.prisma` | Describes the `User` table. |

### Setup and support files

| File | What it does |
|---|---|
| `prisma/migrations/` | SQL that creates the tables. |
| `prisma7.config.ts` | Tells the Prisma commands where the schema and database are. |
| `src/generated/prisma/` | Generated by Prisma. Do not edit. |
| `.env` | Your secrets and settings. |
| `docker-compose.yml` | Starts PostgreSQL with Docker. |
| `package.json` | Packages and commands. |
| `src/auth/auth.service.spec.ts` | Tests for register and login. Good examples of how the logic behaves. |

### Packages used

| Package | Used for |
|---|---|
| `@nestjs/common`, `@nestjs/core` | The NestJS framework. |
| `@nestjs/authentication` | `PasswordHasher` (hashing) and `TokenService` (tokens). |
| `class-validator`, `class-transformer` | Input rules and email cleanup. |
| `@prisma/client`, `@prisma/adapter-pg`, `pg` | Database access. |
| `dotenv` | Loads `.env`. |

## 5. Run it

```bash
docker compose up -d                                      # start the database
npx prisma generate --config prisma7.config.ts            # create the Prisma client
npx prisma migrate deploy --config prisma7.config.ts      # create the tables
npm run start:dev                                         # start the app
npm test                                                  # run the tests
```

## 6. Practice, to check you understand

1. Send a register request with a 3-character password. Which file rejects it?
2. Register the same email twice. Which line returns the `409`?
3. Look at the `User` table in the database. What is in `passwordHash`?
4. Change the token lifetime from `1d` to `1h`. Which file do you edit?
5. Add a `name` field to register. Which files must change? (Hint: schema, migration, DTO, both services, controller.)

## 7. What is not built yet

- No route **requires** the token yet. The next step is a "guard" that checks it, for example for a `GET /auth/me` route.
- No logout, refresh token, password reset or email verification.
- No limit on how many times someone can try to log in.
