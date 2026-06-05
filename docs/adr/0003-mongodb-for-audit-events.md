# MongoDB for audit events

Audit Event sera persistido em MongoDB, separado do SQL Server usado pelo dominio relacional. A escolha atende ao bonus de auditoria em banco nao relacional, reduz acoplamento com o modelo transacional e facilita armazenar payloads variaveis de interacoes do servico.
