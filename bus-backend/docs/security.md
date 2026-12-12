# Security in NestJS: the 7 steps of a request

Every request goes through the same 7 steps in the same order.
Each step is a place where you can protect your API. Learn what each one is for, and you will know where to put each security rule.

```text
Client
  1. Middleware          general work before everything
  2. Guard               "are you allowed in?"
  3. Interceptor (before)  wrap the handler
  4. Pipe                check and clean the input
  5. Controller          the route handler
  6. Interceptor (after)   change the response
  7. Exception filter    turn errors into safe responses
Client
```

**Remember:** a guard runs **before** a pipe. So Nest checks who you are first, and only then checks your input.

Examples marked **(not in your project yet)** are ideas to learn from. Examples marked **(in your project)** are real code.

---

## 0. Two words first: authentication and authorization

| Word | Question | Example |
|---|---|---|
| **Authentication** | Who are you? | Login with email and password, then use the token |
| **Authorization** | What are you allowed to do? | Only an admin may delete a route |

Wrong answer to the first question gives **401 Unauthorized**.
Right identity but not allowed gives **403 Forbidden**.

---

## 1. Middleware

**Concept:** a function that runs first, on every request or on the routes you choose. It sees the request and the response, and must call `next()` to continue.

**Security uses:**
- Security headers (`helmet`)
- CORS (which websites may call your API)
- Logging requests, to see attacks later

**Example: security headers (not in your project yet)**

```bash
npm i helmet
```

```ts
// src/main.ts
import helmet from 'helmet';

const app = await NestFactory.create(AppModule);
app.use(helmet());        // adds safe headers to every response
app.enableCors({ origin: 'http://localhost:5173' });   // only your frontend
```

**Example: request logger (not in your project yet)**

```ts
@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    res.on('finish', () => console.log(req.method, req.originalUrl, res.statusCode));
    next();      // forget this and the request waits forever
  }
}
```

Never log passwords or tokens.

---

## 2. Guard

**Concept:** a guard answers one question: "may this request continue?" It returns `true` or `false` (or throws an error). It does **not** change data.
This is the main place for login checks, roles and rate limits.

### 2a. Protect routes with the login token

Your login gives an access token (a JWT), and the project now **checks it** with the ready-made guard from `@nestjs/authentication`. **(in your project)**

The global guard is on, so **every route needs a token** unless you mark it public. In your project it is set up like this:

```ts
// src/auth/auth.module.ts
AuthenticationModule.forRootAsync({
  // globalGuard is on by default
  useFactory: () => ({ /* accessToken settings as now */ }),
}),
```

A provider that checks the token and loads the user:

```ts
// src/auth/jwt-auth.provider.ts  (simplified)
@Injectable()
export class JwtAuth extends JwtBearerProvider<User> {
  constructor(private readonly users: UsersService, registry: AuthenticationRegistry) {
    super({ realm: 'bus-booking' });
    registry.registerProvider(this);
  }

  // called after the signature and expiry were checked
  validate({ sub }: JwtClaims) {
    return this.users.findById(Number(sub));   // UsersService.findById, no password hash
  }
}
```

Open routes are marked (`AuthController` and `AppController` have it):

```ts
@Public()                       // anyone may call register and login
@Controller('auth')
export class AuthController { /* ... */ }
```

Now:
- no token gives **401**
- expired or changed token gives **401**
- valid token gives access

Postman: add the header `Authorization: Bearer <accessToken>`.

Read the current user in a controller with `@CurrentUser()`.

### 2b. Roles (in your project)

Your `User` has no `role` column yet. Add one, then write a guard:

```ts
// 1. a label for routes
export const Roles = (...roles: string[]) => SetMetadata('roles', roles);

// 2. the guard
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.get<string[]>('roles', context.getHandler());
    if (!roles) return true;                       // route has no label: allow
    const { user } = context.switchToHttp().getRequest();
    return !!user && roles.includes(user.role);    // false gives 403
  }
}

// 3. use it
@Delete(':id')
@Roles('admin')
@UseGuards(RolesGuard)
remove(@Param('id', ParseIntPipe) id: number) { /* ... */ }
```

Now only an admin can delete a route. Right now **any logged-in user** can, because there are no roles yet.

### 2c. Rate limiting (in your project, on /routedistance)

Stops someone from trying thousands of passwords. It is a guard too.

```bash
npm i @nestjs/throttler
```

```ts
// app.module.ts
ThrottlerModule.forRoot({ throttlers: [{ ttl: 60000, limit: 60 }] }),
// ...
providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
```

Stricter on login:

```ts
@Throttle({ default: { limit: 5, ttl: 60000 } })   // 5 tries per minute
@Post('login')
login(...) { /* ... */ }
```

Too many requests gives **429 Too Many Requests**.
Your login password check takes about 270 ms of CPU on purpose, so rate limiting also protects the server from being flooded.

---

## 3. Interceptor (before)

**Concept:** code that wraps the handler. The part before `next.handle()` runs before the controller, and the part after runs once the response is ready. Steps 3 and 6 are the same thing.

**Security uses:**
- Timing and audit logs ("who deleted route 5, and when")
- Timeouts, so a slow request cannot hold the server forever

**Example: audit log (not in your project yet)**

```ts
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const req = context.switchToHttp().getRequest();
    const who = req.user?.id ?? 'anonymous';
    console.log(`[audit] user=${who} ${req.method} ${req.originalUrl}`);   // runs BEFORE
    return next.handle();
  }
}
```

---

## 4. Pipe

**Concept:** a pipe checks or changes the input **before** it reaches your code. Never trust anything the client sends.

**Security uses:**
- Reject bad data (400)
- Remove fields you did not ask for
- Stop attacks that send strange values

**In your project: `ValidationPipe` + DTO**

```ts
// app.module.ts
new ValidationPipe({ whitelist: true, transform: true })
```

```ts
// register.dto.ts  (normalizeEmail lives in src/common/utils/transforms.ts)
export class RegisterDto {
  @Transform(normalizeEmail)     // clean first
  @IsEmail()                     // then check
  email: string;

  @IsString() @MinLength(6) @MaxLength(128)
  password: string;
}
```

Why each rule matters:

| Rule | Protects against |
|---|---|
| `whitelist: true` | A client sending `{"role":"admin"}` to promote itself. Unknown fields are removed. |
| `@MaxLength(128)` on password | Huge passwords that make the server hash for a very long time |
| `@IsEmail()` | Garbage data in the database |
| `@Transform(normalizeEmail)` | `A@x.com` and `a@x.com` becoming two accounts |
| `ParseIntPipe` on `:id` | `/routedistance/abc` reaching your database code |

**Stronger option (not in your project yet):** `forbidNonWhitelisted: true` returns 400 when unknown fields are sent, instead of quietly removing them.

**SQL injection:** Prisma sends values to PostgreSQL as separate parameters, not by gluing text into SQL. So queries like `findUnique({ where: { email } })` are safe. Never build SQL by hand with the client's text (`$queryRawUnsafe`).

---

## 5. Controller

**Concept:** the route handler. It receives the clean input and calls the service. It has no logic of its own.

**Security rule:** keep it thin. Put checks in guards and pipes, and logic in the service, so a rule is never forgotten on one route.

```ts
@Post('login')
@HttpCode(200)
login(@Body() body: LoginDto) {
  return this.auth.login(body.email, body.password);
}
```

The service is where the secure logic lives (`auth.service.ts`):

```ts
const valid = await this.passwordHasher.verify(password, user?.passwordHash);
if (!user || !valid) {
  throw new UnauthorizedException('Invalid email or password');   // same message for both
}
```

Why:
- **Hash, never plain text.** The database stores `passwordHash` (scrypt), so a leaked database does not leak passwords.
- **Same message for unknown email and wrong password.** An attacker cannot find out which emails are registered.
- **`verify` runs even with no user.** The answer takes the same time either way.

---

## 6. Interceptor (after)

**Concept:** the same interceptor, now working on the **response** on its way out.

**Security use:** make sure sensitive fields never leave the server.

Your register code already does this by hand:

```ts
return { id: user.id, email: user.email, createdAt: user.createdAt };   // no passwordHash
```

A safer way is to make it automatic **(not in your project yet)**:

```ts
// 1. in the response class, hide secrets
export class UserResponse {
  id: number;
  email: string;
  @Exclude() passwordHash: string;     // never sent
}

// 2. turn it on
@UseInterceptors(ClassSerializerInterceptor)
@Controller('users')
export class UsersController { /* ... */ }
```

(Needs `class-transformer`, which you have.)

---

## 7. Exception filter

**Concept:** catches an error and decides what the client sees.

**Security rule:** the client should see a **short, safe message**. Never a stack trace, a file path or an SQL error.

What you have today:

| Situation | What the client sees |
|---|---|
| `throw new UnauthorizedException(...)` | 401 with your message |
| `P2002` duplicate email | 409 `Email already registered` (turned into a clean error by the service) |
| Any error you did not expect | `500 Internal server error`, nothing more |

The last line is Nest's default and it is good: the real error (like the `ECONNREFUSED` you saw) is shown only in your **terminal**, not to the client.

**Example: your own filter (not in your project yet)**

```ts
@Catch()
export class SafeExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const status = error instanceof HttpException ? error.getStatus() : 500;
    console.error(error);                                  // full detail stays on the server
    res.status(status).json({
      statusCode: status,
      message: error instanceof HttpException ? error.message : 'Internal server error',
    });
  }
}
```

---

## 8. Where your project is now

| Step | Status in your project |
|---|---|
| 1. Middleware | not used. `helmet` and CORS are missing |
| 2. Guard | **done: login token, roles (admin / member), rate limit for members on /routedistance. Not yet: rate limit on login** |
| 3. Interceptor (before) | not used |
| 4. Pipe | done: `ValidationPipe`, DTOs, `ParseIntPipe` |
| 5. Controller | done: thin controllers |
| 6. Interceptor (after) | done by hand (no hash in the register response) |
| 7. Exception filter | Nest default (safe) |

Also done outside the 7 steps:
- Passwords hashed with scrypt
- `.env` ignored by git (`JWT_SECRET`, `DATABASE_URL` stay secret)
- Token signed with a secret and a 1 day expiry

## 9. What to do next, in order

1. ~~Guard the routes (2a)~~ done.
2. ~~Roles and member rate limit~~ done for `/routedistance`.
3. **Rate limit login (2c).** Stops password guessing. It is the biggest gap today.
4. **Add `helmet` and CORS (1).** Two small lines in `main.ts`.
5. **Production:** use a long random `JWT_SECRET`, use HTTPS, and keep the database port closed to the internet.

## 10. Quick words

| Word | Meaning |
|---|---|
| 401 | "I don't know who you are" |
| 403 | "I know you, but you may not do this" |
| 429 | "Too many requests" |
| JWT | A signed pass. Anyone can read it, nobody can change it without the secret |
| Bearer token | Sending the JWT in the `Authorization: Bearer ...` header |
| Brute force | Trying many passwords until one works |
| CORS | Rules for which websites may call your API from a browser |
| Whitelist | Allow only the fields you list, remove the rest |
| Hash | One-way scrambled password. You can check it, but not reverse it |
