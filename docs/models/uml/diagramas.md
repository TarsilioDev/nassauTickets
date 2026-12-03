# Diagramas UML

## Casos de uso
```mermaid
flowchart LR
    AC([Cliente AC]) --> UC1(Emitir senha no totem)
    AC --> UC2(Acompanhar painel)
    AA([Atendente AA]) --> UC3(Fazer login)
    AA --> UC4(Chamar próxima senha)
    AA --> UC5(Chamar novamente)
    AA --> UC6(Iniciar atendimento)
    AA --> UC7(Finalizar atendimento)
    AA --> UC8(Registrar não comparecimento)
    GE([Gestor]) --> UC3
    GE --> UC9(Consultar relatórios e auditoria)
    GE --> UC10(Acompanhar desempenho)
    GE --> UC11(Cadastrar usuários)
    AS([Sistema AS]) --> UC12(Aplicar regra de prioridade)
    AS --> UC13(Descartar senhas no fim do expediente)
    UC4 -.inclui.-> UC12
```

## Máquina de estados da senha
```mermaid
stateDiagram-v2
    [*] --> EMITIDA
    EMITIDA --> AGUARDANDO
    AGUARDANDO --> CHAMADA : AA chama próxima
    AGUARDANDO --> DESCARTADA : fim do expediente
    CHAMADA --> CHAMADA_NOVAMENTE : AA chama novamente
    CHAMADA --> EM_ATENDIMENTO : cliente comparece
    CHAMADA_NOVAMENTE --> EM_ATENDIMENTO : cliente comparece
    CHAMADA_NOVAMENTE --> NAO_COMPARECEU : 2ª chamada sem resposta
    EM_ATENDIMENTO --> ATENDIDA : AA finaliza
    ATENDIDA --> [*]
    NAO_COMPARECEU --> [*]
    DESCARTADA --> [*]
```

## Sequência: chamada concorrente de dois atendentes
```mermaid
sequenceDiagram
    participant A1 as AA 1 (guichê 1)
    participant A2 as AA 2 (guichê 2)
    participant API as AS (API)
    participant DB as MySQL
    A1->>API: chamar-proxima
    A2->>API: chamar-proxima
    API->>DB: BEGIN; SELECT estado_fila FOR UPDATE (AA 1 obtém o lock)
    Note over API,DB: a transação do AA 2 espera o lock
    API->>DB: escolhe tipo, SELECT senha FOR UPDATE, UPDATE CHAMADA, COMMIT
    API-->>A1: senha SP001, guichê 1 + áudio
    API->>DB: (AA 2 obtém o lock) escolhe a próxima, COMMIT
    API-->>A2: senha SE001, guichê 2 + áudio
```

## Sequência: emissão de senha
```mermaid
sequenceDiagram
    participant C as Cliente (totem)
    participant API as AS (API)
    participant DB as MySQL
    C->>API: POST /api/senhas {tipo}
    API->>DB: UPSERT contadores_diarios (atômico)
    API->>DB: INSERT senhas (AGUARDANDO) + eventos
    API-->>C: 261202-SG004
```

## Diagrama de classes (camadas do backend)
```mermaid
classDiagram
    class Rotas { +POST /senhas +GET /painel +POST /atendimento/* +GET /relatorios }
    class SenhaService { +emitir() +chamarProxima() +chamarNovamente() +iniciarAtendimento() +finalizarAtendimento() +registrarNaoComparecimento() +painel() +descartarPendentes() }
    class RelatorioService { +gerarRelatorio() +desempenhoDoDia() }
    class Regras { +escolherProximoTipo() +podeTransitar() +montarCodigo() +textoDeAudio() }
    Rotas --> SenhaService
    Rotas --> RelatorioService
    SenhaService --> Regras
    SenhaService --> MySQL
    RelatorioService --> MySQL
```
