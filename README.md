# Fleet Management Backend

API NestJS para gestao de frota, usuarios, marcas, modelos de veiculos e veiculos. O projeto usa SQL Server para dados transacionais, Redis para cache de consultas de veiculos, MongoDB para auditoria e RabbitMQ para eventos de dominio.

## Tecnologias

- Node.js 22, NestJS 10 e TypeScript
- SQL Server com TypeORM e migrations
- Redis com `ioredis`
- MongoDB com Mongoose
- RabbitMQ com exchange `topic` duravel
- Swagger em `/docs`
- Jest para testes unitarios e e2e

## Requisitos

- Docker e Docker Compose
- Node.js 22 e npm, se executar fora do Docker

## Variaveis de ambiente

Copie `.env.example` para `.env` e ajuste os valores quando necessario. O arquivo inclui `PORT`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SEED_USER_PASSWORD`, variaveis `DB_*`, `REDIS_*`, `MONGODB_URI`, `RABBITMQ_URL` e `RABBITMQ_EXCHANGE`.

## Docker

```bash
docker compose up --build
```

Servicos expostos:

- API: `http://localhost:3000`
- SQL Server: `localhost:1433`
- Redis: `localhost:6379`
- MongoDB: `localhost:27017`
- RabbitMQ Management: `http://localhost:15672`

## Migrations e seed

Com as dependencias em execucao:

```bash
npm run migration:run
npm run seed
```

O seed cria marcas, modelos e pelo menos cinco veiculos realistas a partir de `seed_vehicles.json`. O usuario inicial `aivacol` e criado na inicializacao usando `SEED_USER_PASSWORD`.

## Autenticacao

Faça login em `POST /auth/login` com:

```json
{
  "nickname": "aivacol",
  "password": "valor-de-SEED_USER_PASSWORD"
}
```

Use o token JWT retornado como Bearer Token nas rotas protegidas.

## Swagger

A documentacao OpenAPI fica em `GET /docs`. Ela declara autenticacao Bearer e tags para Auth, Users, Brands, Vehicle Models, Vehicles e Health.

## Testes

```bash
npm test -- --runInBand
npm run build
npm run lint
docker compose config
```

## Endpoints principais

- `POST /auth/login`
- `GET /health`
- `POST /users`, `GET /users`, `GET /users/:id`, `PATCH /users/:id`
- `POST /brands`, `GET /brands`, `GET /brands/:id`, `PATCH /brands/:id`, `DELETE /brands/:id`
- `POST /vehicle-models`, `GET /vehicle-models`, `GET /vehicle-models/:id`, `PATCH /vehicle-models/:id`, `DELETE /vehicle-models/:id`
- `POST /vehicles`, `GET /vehicles`, `GET /vehicles/:id`, `PATCH /vehicles/:id`, `DELETE /vehicles/:id`

## Decisoes tecnicas

- Exclusao logica via `deleted_at` preserva historico e evita reaproveitamento acidental de registros ativos.
- Unicidade ativa e aplicada em marcas, modelos por marca e identificadores de veiculos.
- Cache Redis cobre listagem e busca por id de veiculos; mutacoes em marca, modelo ou veiculo invalidam o cache.
- Auditoria HTTP e persistida no MongoDB.
- Eventos de dominio sao publicados no RabbitMQ apos mutacao e invalidacao de cache; falhas no broker nao bloqueiam a API.
