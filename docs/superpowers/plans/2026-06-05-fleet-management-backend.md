# Fleet Management Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir o backend completo de gestao de frota da Aivacol, com requisitos obrigatorios, bonus, Swagger detalhado e documentacao em portugues.

**Architecture:** Monolito modular em NestJS 10+ com modulos isolados para auth, users, brands, vehicle-models, vehicles, audit, messaging, cache e health. SQL Server sera o banco transacional via TypeORM; Redis sera usado apenas para cache de consultas de Vehicle; MongoDB armazenara Audit Event; RabbitMQ publicara Domain Event.

**Tech Stack:** Node.js 18+, NestJS 10+, TypeScript, TypeORM, SQL Server, JWT, Jest, Redis, MongoDB, RabbitMQ, Docker Compose, Swagger/OpenAPI.

---

## Task 1: Scaffold NestJS Base, Config, Health e Swagger

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.build.json`
- Create: `jest.config.js`
- Create: `.eslintrc.cjs`
- Create: `.prettierrc`
- Create: `src/main.ts`
- Create: `src/app.module.ts`
- Create: `src/config/env.validation.ts`
- Create: `src/health/health.controller.ts`
- Create: `src/health/health.module.ts`
- Test: `test/health.e2e-spec.ts`

- [ ] **Step 1: Write failing health e2e test**

Create `test/health.e2e-spec.ts` asserting `GET /health` returns `200` with `{ status: "ok" }`.

Run: `npm test -- health.e2e-spec.ts --runInBand`
Expected: FAIL because project/app files do not exist yet.

- [ ] **Step 2: Create project skeleton and install dependencies**

Run:

```powershell
npm init -y
npm install @nestjs/common@^10 @nestjs/core@^10 @nestjs/platform-express@^10 @nestjs/config@^3 @nestjs/typeorm@^10 typeorm@^0.3 mssql reflect-metadata rxjs class-validator class-transformer @nestjs/swagger swagger-ui-express
npm install -D typescript ts-node ts-jest jest @types/jest @nestjs/testing supertest @types/supertest @types/node eslint prettier
```

Create base TypeScript/Jest config and Nest app module.

- [ ] **Step 3: Implement health endpoint and global app setup**

Implement `HealthController`, `HealthModule`, `AppModule`, and `main.ts`.

`main.ts` must enable:
- global validation pipe with whitelist and transform
- Swagger at `/docs`
- OpenAPI title `Aivacol Fleet Management API`
- Bearer auth scheme

- [ ] **Step 4: Verify**

Run:

```powershell
npm test -- health.e2e-spec.ts --runInBand
npm run build
```

Expected: health e2e passes; build exits `0`.

- [ ] **Step 5: Commit**

```powershell
git add package.json package-lock.json tsconfig.json tsconfig.build.json jest.config.js .eslintrc.cjs .prettierrc src test
git commit -m "chore: scaffold nestjs backend"
```

## Task 2: SQL Server Persistence, Base Entities e Migrations

**Files:**
- Create: `src/database/database.module.ts`
- Create: `src/database/data-source.ts`
- Create: `src/common/entities/base.entity.ts`
- Create: `src/common/decorators/current-user.decorator.ts`
- Create: `src/common/interfaces/authenticated-user.interface.ts`
- Create: `src/migrations/1710000000000-CreateInitialSchema.ts`
- Modify: `src/app.module.ts`
- Test: `test/database-config.spec.ts`

- [ ] **Step 1: Write failing database config test**

Create `test/database-config.spec.ts` asserting environment variables map to SQL Server TypeORM options and migrations are enabled outside test.

Run: `npm test -- database-config.spec.ts --runInBand`
Expected: FAIL because database module does not exist.

- [ ] **Step 2: Implement database module**

Create `DatabaseModule` using `TypeOrmModule.forRootAsync`.

Required env vars:
- `DB_HOST`
- `DB_PORT`
- `DB_USERNAME`
- `DB_PASSWORD`
- `DB_DATABASE`

Set SQL Server options:
- `type: "mssql"`
- `synchronize: false`
- `migrationsRun: false`
- `options.encrypt: false`
- `options.trustServerCertificate: true`

- [ ] **Step 3: Implement base entity contract**

Create abstract `BaseEntity` with:
- `id`
- `created_at`
- `updated_at`
- `deleted_at`
- `created_by`

Do not add domain-specific fields here.

- [ ] **Step 4: Add initial migration with final table names**

Migration must create:
- `users`
- `brands`
- `models`
- `vehicles`

Include `deleted_at` for soft delete and FK from `created_by` to `users.id`.

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test -- database-config.spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "chore: configure sql server persistence"
```

## Task 3: Users, Auth, JWT e Route Protection

**Files:**
- Create: `src/users/user.entity.ts`
- Create: `src/users/dto/create-user.dto.ts`
- Create: `src/users/dto/update-user.dto.ts`
- Create: `src/users/dto/user-response.dto.ts`
- Create: `src/users/users.service.ts`
- Create: `src/users/users.controller.ts`
- Create: `src/users/users.module.ts`
- Create: `src/auth/dto/login.dto.ts`
- Create: `src/auth/dto/login-response.dto.ts`
- Create: `src/auth/jwt.strategy.ts`
- Create: `src/auth/jwt-auth.guard.ts`
- Create: `src/auth/auth.service.ts`
- Create: `src/auth/auth.controller.ts`
- Create: `src/auth/auth.module.ts`
- Create: `src/seeds/seed.service.ts`
- Modify: `src/app.module.ts`
- Modify: `src/migrations/1710000000000-CreateInitialSchema.ts`
- Test: `test/auth.e2e-spec.ts`
- Test: `test/users.service.spec.ts`

- [ ] **Step 1: Write failing auth tests**

Tests:
- login with nickname `aivacol` and configured seed password returns JWT
- protected `/users` rejects missing token with `401`
- protected `/users` accepts valid token
- duplicate active email returns `409`

Run: `npm test -- auth.e2e-spec.ts users.service.spec.ts --runInBand`
Expected: FAIL because auth/users modules do not exist.

- [ ] **Step 2: Install auth dependencies**

Run:

```powershell
npm install @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt
npm install -D @types/passport-jwt @types/bcrypt
```

- [ ] **Step 3: Implement User entity and service**

Fields:
- `nickname`
- `name`
- `email`
- `password_hash`
- base metadata

Expose response DTO without `password_hash`.

- [ ] **Step 4: Implement auth**

Login input:
- `nickname`
- `password`

JWT payload:
- `sub`
- `nickname`
- `email`

Env vars:
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `SEED_USER_PASSWORD`

- [ ] **Step 5: Protect routes globally except login and health**

Use JWT guard on controllers or global guard with public decorator. Keep `/auth/login`, `/health`, and `/docs` publicly accessible.

- [ ] **Step 6: Verify and commit**

Run:

```powershell
npm test -- auth.e2e-spec.ts users.service.spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "feat: add users and jwt authentication"
```

## Task 4: Brands CRUD com Soft Delete e Swagger

**Files:**
- Create: `src/brands/brand.entity.ts`
- Create: `src/brands/dto/create-brand.dto.ts`
- Create: `src/brands/dto/update-brand.dto.ts`
- Create: `src/brands/dto/brand-response.dto.ts`
- Create: `src/brands/brands.service.ts`
- Create: `src/brands/brands.controller.ts`
- Create: `src/brands/brands.module.ts`
- Modify: `src/app.module.ts`
- Modify: `src/migrations/1710000000000-CreateInitialSchema.ts`
- Test: `test/brands.e2e-spec.ts`
- Test: `test/brands.service.spec.ts`

- [ ] **Step 1: Write failing brand tests**

Tests:
- create brand sets `created_by`
- list excludes soft-deleted brands
- duplicate active brand name returns `409`
- deleted brand name can be reused
- Swagger decorators expose `Brands` tag and Bearer auth

Run: `npm test -- brands.e2e-spec.ts brands.service.spec.ts --runInBand`
Expected: FAIL because brands module does not exist.

- [ ] **Step 2: Implement Brand entity and DTOs**

Fields:
- `id`
- `name`
- base metadata

DTO validation:
- `name` required
- trim non-empty string

- [ ] **Step 3: Implement controller and service**

Endpoints:
- `POST /brands`
- `GET /brands`
- `GET /brands/:id`
- `PATCH /brands/:id`
- `DELETE /brands/:id`

Delete uses soft delete.

- [ ] **Step 4: Add Swagger details**

Use:
- `@ApiTags("Brands")`
- `@ApiBearerAuth()`
- `@ApiOperation()`
- `@ApiResponse()`
- `@ApiProperty({ example })` on DTOs

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test -- brands.e2e-spec.ts brands.service.spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "feat: add brands crud"
```

## Task 5: Vehicle Models CRUD usando tabela `models`

**Files:**
- Create: `src/vehicle-models/vehicle-model.entity.ts`
- Create: `src/vehicle-models/dto/create-vehicle-model.dto.ts`
- Create: `src/vehicle-models/dto/update-vehicle-model.dto.ts`
- Create: `src/vehicle-models/dto/vehicle-model-response.dto.ts`
- Create: `src/vehicle-models/vehicle-models.service.ts`
- Create: `src/vehicle-models/vehicle-models.controller.ts`
- Create: `src/vehicle-models/vehicle-models.module.ts`
- Modify: `src/app.module.ts`
- Modify: `src/migrations/1710000000000-CreateInitialSchema.ts`
- Test: `test/vehicle-models.e2e-spec.ts`
- Test: `test/vehicle-models.service.spec.ts`

- [ ] **Step 1: Write failing vehicle-model tests**

Tests:
- `POST /vehicle-models` requires active `brand_id`
- returned DTO includes brand summary
- `GET /vehicle-models` excludes soft-deleted models
- API route is `/vehicle-models`, not `/models`
- DB entity table name is `models`

Run: `npm test -- vehicle-models.e2e-spec.ts vehicle-models.service.spec.ts --runInBand`
Expected: FAIL because vehicle-models module does not exist.

- [ ] **Step 2: Implement VehicleModel entity**

Class name: `VehicleModel`.

Table name: `models`.

Fields:
- `name`
- `brand`
- base metadata

- [ ] **Step 3: Implement service and controller**

Endpoints:
- `POST /vehicle-models`
- `GET /vehicle-models`
- `GET /vehicle-models/:id`
- `PATCH /vehicle-models/:id`
- `DELETE /vehicle-models/:id`

Reject missing/inactive Brand with `404`.

- [ ] **Step 4: Add Swagger details**

Use tag `Vehicle Models`, Bearer auth, DTO examples, and responses for `400`, `401`, `404`, `409`.

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test -- vehicle-models.e2e-spec.ts vehicle-models.service.spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "feat: add vehicle models crud"
```

## Task 6: Vehicles CRUD, Validacoes e Unicidade Ativa

**Files:**
- Create: `src/vehicles/vehicle.entity.ts`
- Create: `src/vehicles/dto/create-vehicle.dto.ts`
- Create: `src/vehicles/dto/update-vehicle.dto.ts`
- Create: `src/vehicles/dto/vehicle-response.dto.ts`
- Create: `src/vehicles/vehicles.service.ts`
- Create: `src/vehicles/vehicles.controller.ts`
- Create: `src/vehicles/vehicles.module.ts`
- Create: `src/vehicles/utils/normalize-license-plate.ts`
- Modify: `src/app.module.ts`
- Modify: `src/migrations/1710000000000-CreateInitialSchema.ts`
- Test: `test/vehicles.e2e-spec.ts`
- Test: `test/vehicles.service.spec.ts`
- Test: `test/normalize-license-plate.spec.ts`

- [ ] **Step 1: Write failing vehicle tests**

Tests:
- plate is normalized to uppercase without spaces
- duplicate active `license_plate`, `chassis`, or `renavam` returns `409`
- soft-deleted vehicle does not appear in list
- deleted identifiers can be reused
- `year` below `1900` fails validation
- `year` above current year + 1 fails validation
- inactive model returns `404`

Run: `npm test -- vehicles.e2e-spec.ts vehicles.service.spec.ts normalize-license-plate.spec.ts --runInBand`
Expected: FAIL because vehicles module does not exist.

- [ ] **Step 2: Implement Vehicle entity and DTOs**

Fields:
- `license_plate`
- `chassis`
- `renavam`
- `year`
- `model`
- base metadata

DTO examples must match Swagger docs.

- [ ] **Step 3: Implement normalization and validation**

`normalizeLicensePlate(" abc 1d23 ")` returns `ABC1D23`.

Use DTO validators for required fields and numeric year range.

- [ ] **Step 4: Implement service and controller**

Endpoints:
- `POST /vehicles`
- `GET /vehicles`
- `GET /vehicles/:id`
- `PATCH /vehicles/:id`
- `DELETE /vehicles/:id`

List supports optional filters:
- `license_plate`
- `model_id`
- `brand_id`
- `year`

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test -- vehicles.e2e-spec.ts vehicles.service.spec.ts normalize-license-plate.spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "feat: add vehicles crud"
```

## Task 7: Redis Vehicle Cache e Invalidacao

**Files:**
- Create: `src/cache/cache.module.ts`
- Create: `src/cache/vehicle-cache.service.ts`
- Create: `src/cache/cache-key.builder.ts`
- Modify: `src/vehicles/vehicles.service.ts`
- Modify: `src/app.module.ts`
- Test: `test/vehicle-cache.service.spec.ts`
- Test: `test/vehicles-cache.e2e-spec.ts`

- [ ] **Step 1: Write failing cache tests**

Tests:
- first vehicle list query hits repository and writes Redis key
- second same query reads Redis
- `create`, `update`, and `remove` invalidate vehicle cache
- TTL uses `REDIS_VEHICLE_CACHE_TTL_SECONDS`

Run: `npm test -- vehicle-cache.service.spec.ts vehicles-cache.e2e-spec.ts --runInBand`
Expected: FAIL because cache module does not exist.

- [ ] **Step 2: Install Redis dependencies**

Run:

```powershell
npm install ioredis
```

- [ ] **Step 3: Implement cache module**

Env vars:
- `REDIS_HOST`
- `REDIS_PORT`
- `REDIS_PASSWORD`
- `REDIS_VEHICLE_CACHE_TTL_SECONDS`

Cache key format:
- `vehicles:list:<stable-json-filters>`
- `vehicles:id:<id>`

- [ ] **Step 4: Integrate VehiclesService**

Apply cache to:
- list/search
- get by id

Invalidate all `vehicles:*` keys after create/update/delete.

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test -- vehicle-cache.service.spec.ts vehicles-cache.e2e-spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "feat: cache vehicle queries with redis"
```

## Task 8: MongoDB Audit Events

**Files:**
- Create: `src/audit/audit-event.schema.ts`
- Create: `src/audit/audit-event.type.ts`
- Create: `src/audit/audit.service.ts`
- Create: `src/audit/audit.module.ts`
- Create: `src/audit/audit.interceptor.ts`
- Modify: `src/auth/auth.service.ts`
- Modify: `src/brands/brands.service.ts`
- Modify: `src/vehicle-models/vehicle-models.service.ts`
- Modify: `src/vehicles/vehicles.service.ts`
- Modify: `src/app.module.ts`
- Test: `test/audit.service.spec.ts`
- Test: `test/audit.interceptor.spec.ts`

- [ ] **Step 1: Write failing audit tests**

Tests:
- audit event stores action, actor, resource, resource id, status and timestamp
- failed login creates failed auth audit event
- create/update/delete service calls create audit events
- audit failures do not break successful domain operation

Run: `npm test -- audit.service.spec.ts audit.interceptor.spec.ts --runInBand`
Expected: FAIL because audit module does not exist.

- [ ] **Step 2: Install Mongo dependencies**

Run:

```powershell
npm install @nestjs/mongoose mongoose
```

- [ ] **Step 3: Implement audit schema and service**

Mongo collection: `audit_events`.

Fields:
- `actor_user_id`
- `actor_nickname`
- `action`
- `resource`
- `resource_id`
- `status`
- `metadata`
- `created_at`

- [ ] **Step 4: Integrate audit writes**

Record:
- login success
- login failure
- create/update/delete for Brand
- create/update/delete for Vehicle Model
- create/update/delete for Vehicle

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test -- audit.service.spec.ts audit.interceptor.spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "feat: add mongodb audit events"
```

## Task 9: RabbitMQ Domain Events

**Files:**
- Create: `src/messaging/domain-event.type.ts`
- Create: `src/messaging/rabbitmq.service.ts`
- Create: `src/messaging/messaging.module.ts`
- Modify: `src/brands/brands.service.ts`
- Modify: `src/vehicle-models/vehicle-models.service.ts`
- Modify: `src/vehicles/vehicles.service.ts`
- Modify: `src/app.module.ts`
- Test: `test/rabbitmq.service.spec.ts`
- Test: `test/domain-events.spec.ts`

- [ ] **Step 1: Write failing messaging tests**

Tests:
- create/update/delete Brand publishes domain event
- create/update/delete Vehicle Model publishes domain event
- create/update/delete Vehicle publishes domain event
- publish failure is logged and does not break successful domain transaction

Run: `npm test -- rabbitmq.service.spec.ts domain-events.spec.ts --runInBand`
Expected: FAIL because messaging module does not exist.

- [ ] **Step 2: Install RabbitMQ dependency**

Run:

```powershell
npm install amqplib
npm install -D @types/amqplib
```

- [ ] **Step 3: Implement RabbitMQ service**

Env vars:
- `RABBITMQ_URL`
- `RABBITMQ_EXCHANGE`

Exchange:
- type `topic`
- durable `true`

Routing keys:
- `brand.created`
- `brand.updated`
- `brand.deleted`
- `vehicle_model.created`
- `vehicle_model.updated`
- `vehicle_model.deleted`
- `vehicle.created`
- `vehicle.updated`
- `vehicle.deleted`

- [ ] **Step 4: Integrate domain services**

Publish event after successful DB mutation and cache invalidation where applicable.

- [ ] **Step 5: Verify and commit**

Run:

```powershell
npm test -- rabbitmq.service.spec.ts domain-events.spec.ts --runInBand
npm run build
```

Commit:

```powershell
git add src test
git commit -m "feat: publish domain events with rabbitmq"
```

## Task 10: Docker, Seeds, README, Swagger Final e Full Verification

**Files:**
- Create: `Dockerfile`
- Create: `docker-compose.yml`
- Create: `.dockerignore`
- Create: `.env.example`
- Create: `seed_vehicles.json`
- Create: `README.md`
- Modify: `src/main.ts`
- Modify: `src/auth/auth.controller.ts`
- Modify: `src/users/users.controller.ts`
- Modify: `src/brands/brands.controller.ts`
- Modify: `src/vehicle-models/vehicle-models.controller.ts`
- Modify: `src/vehicles/vehicles.controller.ts`
- Modify: `src/health/health.controller.ts`
- Modify: `package.json`
- Test: `test/swagger.spec.ts`

- [ ] **Step 1: Write failing Swagger/docs test**

Create `test/swagger.spec.ts` asserting generated OpenAPI contains:
- `bearer` auth scheme
- tags `Auth`, `Users`, `Brands`, `Vehicle Models`, `Vehicles`, `Health`
- `/docs` reachable in running app
- documented `/vehicles` paths

Run: `npm test -- swagger.spec.ts --runInBand`
Expected: FAIL until Swagger metadata is complete.

- [ ] **Step 2: Add Docker assets**

`docker-compose.yml` services:
- `app`
- `sqlserver`
- `redis`
- `mongodb`
- `rabbitmq`

Expose:
- app `3000`
- SQL Server `1433`
- Redis `6379`
- MongoDB `27017`
- RabbitMQ management `15672`

- [ ] **Step 3: Add env and scripts**

`.env.example` must include:
- `PORT`
- `DB_HOST`
- `DB_PORT`
- `DB_USERNAME`
- `DB_PASSWORD`
- `DB_DATABASE`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `SEED_USER_PASSWORD`
- `REDIS_HOST`
- `REDIS_PORT`
- `REDIS_PASSWORD`
- `REDIS_VEHICLE_CACHE_TTL_SECONDS`
- `MONGODB_URI`
- `RABBITMQ_URL`
- `RABBITMQ_EXCHANGE`

`package.json` scripts:
- `start`
- `start:dev`
- `build`
- `test`
- `test:e2e`
- `migration:run`
- `seed`

- [ ] **Step 4: Add seed_vehicles.json**

Include at least 5 vehicles with realistic:
- `license_plate`
- `chassis`
- `renavam`
- `year`
- `model`
- `brand`

- [ ] **Step 5: Write README in Portuguese**

README sections:
- Visao geral
- Tecnologias
- Requisitos
- Variaveis de ambiente
- Como executar com Docker Compose
- Como rodar migrations
- Como rodar seed
- Como autenticar
- Como usar Swagger em `/docs`
- Como rodar testes
- Endpoints principais
- Decisoes arquiteturais com links para ADRs

- [ ] **Step 6: Complete Swagger details**

Every controller must include:
- tag
- operation summary
- Bearer auth where protected
- success response
- validation/auth/conflict/not-found responses where applicable

Every DTO must include `@ApiProperty` examples.

- [ ] **Step 7: Full verification**

Run:

```powershell
npm run build
npm test -- --runInBand
docker compose config
```

If Docker is available locally, also run:

```powershell
docker compose up -d --build
npm run migration:run
npm run seed
npm test -- --runInBand
docker compose down
```

Expected:
- build exits `0`
- Jest exits `0`
- Docker Compose config exits `0`
- if Docker run executed, app starts and tests pass against services

- [ ] **Step 8: Final git status and commit**

Run:

```powershell
git status --short
```

Commit:

```powershell
git add .
git commit -m "docs: finalize delivery assets"
```

## Final Completion Checklist

- [ ] `CONTEXT.md` reflects accepted domain language.
- [ ] ADRs explain soft delete, `created_by`, MongoDB audit, RabbitMQ, and `/vehicle-models`.
- [ ] Required tables exist: `models`, `vehicles`.
- [ ] Bonus tables exist: `brands`, `users`.
- [ ] JWT protects all routes except `/auth/login`, `/health`, `/docs`.
- [ ] Redis caches Vehicle reads and invalidates on Vehicle mutation.
- [ ] MongoDB stores Audit Event records.
- [ ] RabbitMQ publishes Domain Event messages.
- [ ] Swagger at `/docs` documents auth, DTOs, responses and examples.
- [ ] `seed_vehicles.json` exists.
- [ ] README is in Portuguese.
- [ ] Tests pass.
- [ ] Build passes.
- [ ] Docker Compose validates.
