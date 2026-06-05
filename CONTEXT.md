# Fleet Management

Este contexto define a linguagem de dominio do modulo de gestao de frota da Aivacol.

## Language

**Fleet Management**:
Dominio responsavel por manter informacoes da frota, incluindo veiculos, modelos e marcas.
_Avoid_: Vehicle Administration, Car Management

**Vehicle Model**:
Modelo comercial ou operacional que classifica um veiculo dentro da frota.
_Avoid_: Model

**Brand**:
Fabricante ou marca comercial associada a um Vehicle Model.
_Avoid_: Manufacturer, Maker

**User**:
Pessoa autorizada a acessar o sistema internamente, autenticar-se e assumir responsabilidade por registros criados.
_Avoid_: Customer, Driver, Fleet Owner

**Authentication**:
Processo que identifica um User interno e concede acesso autenticado a API.
_Avoid_: Customer Login, Public Access

**Audit Event**:
Registro imutavel de uma interacao relevante com o servico, incluindo operacoes de dominio e tentativas de autenticacao.
_Avoid_: Log, History Entry

**Domain Event**:
Mensagem publicada apos uma mudanca relevante no dominio de frota, como criacao, atualizacao ou remocao logica.
_Avoid_: Queue Message, Notification

**Vehicle Cache**:
Cache Redis das consultas de Vehicle, com expiracao configuravel e invalidacao quando a frota muda.
_Avoid_: Global Cache, Model Cache

**Vehicle**:
Ativo real da frota identificado de forma unica entre registros ativos por placa, chassi e Renavam.
_Avoid_: Car, Automobile, Catalog Vehicle
