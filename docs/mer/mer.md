# Modelo Entidade-Relacionamento (MER)

O script físico está em `backend/sql/schema.sql`.

```mermaid
erDiagram
    USUARIOS ||--o{ SENHAS : atende
    SENHAS ||--|{ EVENTOS_SENHA : registra
    USUARIOS ||--o{ EVENTOS_SENHA : executa
    USUARIOS {
        int id PK
        varchar nome
        varchar usuario UK
        varchar senha_hash
        enum perfil "ATENDENTE|GESTOR"
        bool ativo
    }
    SENHAS {
        bigint id PK
        varchar codigo UK "YYMMDD-PPSQ"
        char tipo "SP|SG|SE"
        int sequencia
        enum estado
        datetime emitida_em
        tinyint guiche
        int atendente_id FK
        datetime primeira_chamada_em
        datetime segunda_chamada_em
        datetime inicio_atendimento_em
        datetime fim_atendimento_em
    }
    EVENTOS_SENHA {
        bigint id PK
        bigint senha_id FK
        enum estado
        int atendente_id FK
        tinyint guiche
        datetime ocorrido_em
    }
    CONTADORES_DIARIOS {
        date data PK
        char tipo PK
        int ultima_seq
    }
    ESTADO_FILA {
        tinyint id PK "linha única (lock)"
        enum ultimo_grupo "SP|OUTRAS"
    }
```

- `CONTADORES_DIARIOS` garante a sequência (SQ) por tipo com reinício diário.
- `ESTADO_FILA` guarda o último grupo chamado (SP ou outras) para a alternância e serve de trava para a concorrência.
- `EVENTOS_SENHA` é a trilha de auditoria de cada transição de estado.
