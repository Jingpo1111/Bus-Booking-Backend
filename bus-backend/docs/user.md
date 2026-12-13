# Register and Login: how it works
1. Create the folders
mkdir -p src/buses/dto

2. Generate the files into that folder
npx nest g module trip/trip --flat
npx nest g controller trip/trip --flat --no-spec
npx nest g service trip/trip --flat --no-spec
npx nest g class trip/dto/create-trip.dto --flat --no-spec
npx nest g class trip/dto/update-trip.dto --flat --no-spec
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
| 5 | `src/auth/dto/register.dto.ts` | Input rules for register. The email cleaner `normalizeEmail` is in `src/common/utils/transforms.ts`. |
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
| `prisma.config.ts` | Tells the Prisma commands where the schema and database are. Prisma finds it by itself. |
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
| `@nestjs/config` | Reads `.env` through `ConfigService` (`DATABASE_URL`, `JWT_SECRET`, `PORT`). |
| `dotenv` | Used by `prisma.config.ts` to read `.env`. |

## 5. Run it

```bash
docker compose up -d                                      # start the database
npx prisma generate            # create the Prisma client
npx prisma migrate deploy      # create the tables
npm run start:dev                                         # start the app
npm test                                                  # run the tests


npx prisma migrate dev --name add_route  #after change or edit or add new
npx prisma generate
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

---

## 8. Explained again, slowly

### 8.1 Think of a bus ticket office

| In real life | In your code |
|---|---|
| The customer | The client (browser, app, curl) |
| The staff member who checks your form is filled in | DTO + `ValidationPipe` |
| The counter you walk up to | Controller |
| The clerk who decides what to do | `AuthService` |
| The person who looks after the customer records | `UsersService` |
| The key to the records room | `PrismaService` |
| The records room | PostgreSQL |
| A stamped day pass | The access token (JWT) |

**Register** = "I am new. Please make a record for me."
**Login** = "I already have a record. Here is proof. Please give me a day pass."

### 8.2 HTTP in one minute

A request has these parts:

```text
POST /auth/login                    <- method + path
Content-Type: application/json      <- header: "my body is JSON"

{"email":"a@test.com","password":"secret123"}    <- body
```

- `POST` means "I am sending data".
- The response has a **status code** and a body.

| Code | Meaning | When you see it here |
|---|---|---|
| 200 | OK | Login worked |
| 201 | Created | Register worked |
| 400 | Bad request | Input broke a rule |
| 401 | Unauthorized | Wrong email or password |
| 409 | Conflict | Email already registered |
| 500 | Server error | Something broke, often the database is not running |

### 8.3 The controller

From `src/auth/auth.controller.ts`:

```ts
@Controller('auth')                  // every URL here starts with /auth
export class AuthController {
  constructor(private readonly auth: AuthService) {}   // Nest gives us the service

  @Post('login')                     // POST /auth/login
  @HttpCode(200)                     // answer 200 (a POST gives 201 by default)
  login(@Body() body: LoginDto) {    // take the JSON body
    return this.auth.login(body.email, body.password); // pass the work on
  }
}
```

The controller only **receives and passes on**. It does not know about passwords or the database.

### 8.4 Dependency injection

Without it, you would build everything yourself:

```ts
const prisma = new PrismaService();
const users = new UsersService(prisma);
const auth = new AuthService(users, hasher, tokens);
```

With Nest, you only say **what you need**:

```ts
constructor(private readonly users: UsersService) {}
```

Nest reads this, creates the object once, and gives it to you. Benefits:

- Less setup code.
- Everyone shares the same database connection.
- In tests, you can give a **fake** `UsersService`, so no real database is needed.

If Nest says `can't resolve dependencies`, check the module: the service must be in `providers`, or come from an imported module that `exports` it.

### 8.5 The register logic

From `src/auth/auth.service.ts` (shortened):

```ts
const passwordHash = await this.passwordHasher.hash(password);  // 1. hide the password
try {
  const user = await this.users.create(email, passwordHash);    // 2. save it
  return { id: user.id, email: user.email, createdAt: user.createdAt }; // 3. safe fields only
} catch (error) {
  // 4. if the database says "email already used" (P2002), answer 409
}
```

Why not first ask "does this email exist?" and then save? Two requests at the same moment could both get "no". The database's unique rule cannot be tricked this way.

### 8.6 The login logic

```ts
const user = await this.users.findByEmail(email);          // 1. find the record
const valid = await this.passwordHasher.verify(
  password,                                                 // what was typed
  user?.passwordHash,                                       // what was saved
);
if (!user || !valid) {
  throw new UnauthorizedException('Invalid email or password');  // 2. refuse
}
return this.tokens.issue(String(user.id), { method: 'password' }); // 3. give the pass
```

- `user?.passwordHash` means "if there is a user, take the hash; if not, use `undefined`".
- Even with no user, `verify()` still does the slow work. So an attacker cannot learn which emails exist by timing the answer.
- `throw` stops the function. Nest turns the exception into the `401` response.

### 8.7 `async` and `await`

Talking to the database and hashing take time. `await` means "wait for the result before going to the next line". Meanwhile the server can serve other users. A function that uses `await` must be marked `async`.

If you forget `await` on `verify()`, `valid` is a Promise, which always counts as true. Then **any password would work**. Be careful with this.

### 8.8 Hash and token are different things

| | Password hash | Access token |
|---|---|---|
| Purpose | Check the password | Prove you already logged in |
| Saved where | Database | By the client |
| Sent to the client | Never | Yes |
| Can be reversed | No | The payload can be read by anyone |
| Expires | No | After 1 day |

Why a token? HTTP does not remember you between requests. Instead of sending the password every time, the client sends the token:

```text
Authorization: Bearer <accessToken>
```

Your app does **not check this header yet**, because no route is protected.

### 8.9 One login, from start to end

```text
1. Client sends  POST /auth/login  {"email":" A@Test.com ","password":"secret123"}
2. LoginDto      cleans the email to "a@test.com" and checks the rules
3. Controller    calls auth.login(...)
4. AuthService   asks users.findByEmail("a@test.com")
5. UsersService  asks Prisma, Prisma runs a SELECT in PostgreSQL
6. AuthService   verifies the password against the saved hash
7. TokenService  signs a token with JWT_SECRET
8. Client gets   200 {"accessToken":"eyJ...","expiresIn":86400}
```

### 8.10 Words to remember

| Word | Short meaning |
|---|---|
| Endpoint / route | A method and URL the API answers |
| Request body | The data the client sends |
| DTO | The shape and rules of that data |
| Controller | Receives requests |
| Service | Does the logic |
| Module | Groups them together |
| Hash | One-way scrambled password |
| JWT | Signed pass with an expiry time |
| ORM | A tool like Prisma that talks to the database for you |
| Migration | A saved change to the database tables |

### 8.11 How to learn it yourself

1. Start the database and the app.
2. Add `console.log('login called', email);` at the top of `login()` in `AuthService`. Never log the password.
3. Send a login request and watch the terminal.
4. Send a bad email. Notice your log does **not** appear, because validation stopped the request first.
5. Run `npx prisma studio` to see the `User` table.
6. Remove the log when you finish.
