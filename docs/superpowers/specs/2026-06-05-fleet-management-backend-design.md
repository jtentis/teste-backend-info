# Design do Backend de Gestao de Frota

## Contexto

O projeto implementara o backend do modulo de gestao de frota da Aivacol a partir do PDF `avaliacao-backend-pleno  05.2026.pdf`. O codigo, entidades, rotas e identificadores serao escritos em ingles. A documentacao sera escrita em portugues.

O dominio usara a linguagem registrada em `CONTEXT.md`: Fleet Management, Vehicle, Vehicle Model, Brand, User, Authentication, Audit Event, Domain Event e Vehicle Cache.

## Escopo

O backend contemplara todos os requisitos obrigatorios e os bonus do desafio:

- CRUD protegido por JWT para Vehicle, Vehicle Model, Brand e User.
- Autenticacao JWT com usuario seed `aivacol`.
- Persistencia relacional em SQL Server via TypeORM.
- Cache Redis nas consultas de Vehicle.
- Auditoria em MongoDB.
- Mensageria com RabbitMQ.
- Dockerfile multistage e Docker Compose com app, SQL Server, Redis, MongoDB e RabbitMQ.
- Testes Jest para regras, servicos, validacoes e integracoes minimas.
- `seed_vehicles.json`, migrations, `.env.example` e README em portugues.

## Abordagem Escolhida

A solucao sera um monolito modular em NestJS 10+ com modulos separados por responsabilidade: auth, users, brands, vehicle-models, vehicles, audit, messaging, cache e health.

Foram consideradas tres abordagens:

- Implementar apenas requisitos obrigatorios: menor esforco, mas menor aderencia aos criterios de bonus.
- Implementar obrigatorios e bonus em um monolito modular: melhor equilibrio entre entrega avaliavel, clareza e complexidade.
- Separar auditoria/mensageria em servicos independentes: mais escalavel, mas excessivo para o tamanho do desafio.

A abordagem escolhida e o monolito modular com todos os bonus.

## Modelo de Dados

As tabelas relacionais principais serao:

- `users`: usuario interno autenticavel, com `nickname`, `name`, `email`, senha armazenada como hash e metadados.
- `brands`: marca associada a Vehicle Model.
- `models`: tabela exigida pelo PDF para Vehicle Model, relacionada obrigatoriamente a uma Brand ativa.
- `vehicles`: ativo real da frota, relacionado a Vehicle Model.

Todas as entidades de dominio terao `created_at`, `updated_at`, `deleted_at` para soft delete e `created_by` como referencia a User. Vehicle tera unicidade ativa para `license_plate`, `chassis` e `renavam`.

## API

Rotas principais:

- `POST /auth/login`
- `/users`
- `/brands`
- `/vehicle-models`
- `/vehicles`
- `/health`

Todas as rotas serao protegidas por JWT, exceto login e health check. A API usara `/vehicle-models` para evitar ambiguidade, mesmo que a tabela relacional se chame `models`.

## Swagger e OpenAPI

O projeto tera documentacao Swagger detalhada via `@nestjs/swagger`, exposta em `/docs`. O documento OpenAPI devera descrever autenticacao JWT Bearer, tags por modulo, DTOs de entrada e saida, codigos de resposta, exemplos de payload e erros esperados.

Cada controller tera tags claras:

- `Auth`
- `Users`
- `Brands`
- `Vehicle Models`
- `Vehicles`
- `Health`

DTOs terao exemplos representativos para criacao, atualizacao, listagem e retorno por id. Endpoints protegidos indicarao `BearerAuth`. Respostas documentadas incluirao, conforme aplicavel, `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `404 Not Found` e `409 Conflict`.

O README em portugues apontara para `/docs`, explicara como autenticar no Swagger com o token JWT e indicara o usuario seed `aivacol` para testes locais.

## Validacoes

Vehicle exigira `license_plate`, `chassis`, `renavam`, `year` e `model_id`. A placa sera normalizada para uppercase. `year` aceitara valores inteiros entre `1900` e `ano atual + 1`. `model_id` deve apontar para Vehicle Model ativo.

Brand, Vehicle Model e User exigirao nomes validos. Vehicle Model exigira uma Brand ativa. Email sera obrigatorio e unico entre usuarios ativos.

## Cache

Vehicle Cache usara Redis apenas para consultas de Vehicle, incluindo listagem/filtros e busca por id. O TTL sera configuravel por `REDIS_VEHICLE_CACHE_TTL_SECONDS`. Criacao, atualizacao e remocao logica de Vehicle invalidara o cache de Vehicle.

## Auditoria

Audit Event sera persistido em MongoDB. Eventos relevantes incluem criacao, atualizacao, remocao logica e tentativas de login com sucesso ou falha. O audit trail nao substitui metadados relacionais; ele registra interacoes do servico em armazenamento nao relacional, como pedido no bonus.

## Mensageria

RabbitMQ publicara Domain Event apos criacao, atualizacao e remocao logica de Vehicle, Vehicle Model e Brand. Os eventos serao demonstraveis no ambiente Docker Compose. Consumidores externos nao fazem parte do escopo inicial.

## Erros

DTOs e pipes de validacao retornarao erros HTTP consistentes. Conflitos de unicidade ativa retornarao `409 Conflict`. Recursos inexistentes ou removidos logicamente retornarao `404 Not Found`. Falhas de autenticacao retornarao `401 Unauthorized`.

## Testes

Os testes cobrirao:

- Servicos e regras de negocio.
- Validacoes de DTO.
- Autenticacao e protecao de rotas.
- CRUD principal de Vehicle, Vehicle Model, Brand e User.
- Invalidacao de Vehicle Cache.
- Auditoria e mensageria com mocks em testes unitarios.
- Integracoes minimas quando dependencias Docker estiverem disponiveis.

## Entrega

O README em portugues explicara instalacao, variaveis de ambiente, Docker Compose, migrations, seed, execucao, testes, Swagger e exemplos de uso. A entrega incluira scripts de execucao, `.env.example`, migrations e `seed_vehicles.json`.
