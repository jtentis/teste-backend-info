# created_by references User

O campo created_by sera modelado como referencia para User nas entidades de dominio, em vez de texto livre. A escolha conecta autenticacao, autoria e metadados auditaveis, evitando valores inconsistentes entre registros criados pela API e dados de seed.
