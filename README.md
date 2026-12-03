# nassauTickets

Sistema de controle de atendimento (senhas) para um **Laboratório de Análises Clínicas**, desenvolvido para a disciplina da UNINASSAU (Projeto — Fase 2 FINAL).

## Descrição
O cliente retira a senha no **totem**, acompanha a chamada no **painel** (com áudio) e é atendido em um **guichê** pelo atendente, que chama, inicia e finaliza cada atendimento. O gestor consulta relatórios diário e mensal, auditoria e desempenho, e cadastra usuários.

## Objetivo
Organizar a fila com regras de prioridade (SP, SE e SG), registrar todo o ciclo de vida das senhas (máquina de estados) e entregar relatórios e auditoria, aplicando práticas de documentação, versionamento (Git/GitHub) e desenvolvimento Web com React.

## Membros
> Preencher com os dados reais do grupo (máximo de 6). Deve existir apenas **um** Scrum Master.

| Nome | Matrícula | Papel |
|---------------|-----------|---------------|
| Tarsilio Aureliano | 01803880 | Scrum Master |
| Tarsilio Aureliano | 01803880 | Documentador |
| Tarsilio Aureliano | 01803880 | Desenvolvedor |
| Tarsilio Aureliano | 01803880 | Testador |

## Tecnologias
| Camada | Tecnologia | Justificativa |
|---|---|---|
| Frontend | React 19 + Vite + React Router | Exigido pela atividade |
| Backend | **Node.js 22 LTS + Express** | Mesma linguagem do frontend (JavaScript), menor tempo de configuração, driver `mysql2` com transações e `FOR UPDATE` para tratar a concorrência, e suporte listado pelo laboratório |
| Banco | MySQL 8.0 | Infraestrutura indicada pelo laboratório; InnoDB oferece transações e bloqueio de linhas |
| Autenticação | JWT + bcrypt | Sessão sem estado e hash seguro das senhas |
| Áudio | Web Speech API do navegador | Sem dependências externas |

## Arquitetura
```
Totem / Painel / Guichê / Gestor (React)  --HTTP/JSON-->  API REST (Express)  --SQL-->  MySQL 8
                                                           ├─ routes/      rotas e autenticação
                                                           ├─ services/    regras de negócio e relatórios
                                                           └─ db.js        pool e transações
```
- **AS (Agente Sistema):** backend (`backend/`).
- **AA (Atendente) / Gestor:** tela `/atendimento`, `/relatorios`, `/cadastros` (login obrigatório).
- **AC (Cliente):** telas `/totem` e `/painel` (anônimas).
- Regras puras (fila, numeração, estados) ficam em `backend/src/services/regras.js` e têm testes automatizados.

## Estrutura do repositório
```
nassauTickets/
├── backend/        API Node.js/Express, SQL e testes
├── docs/           requisitos, MER, UML, mockups, branding
├── frontend/       aplicação React (Vite)
├── scripts/        utilitários de Git
├── .gitignore
├── LICENSE         MIT
└── README.md
```

## Pré-requisitos
Node.js 22+, npm 10+ e MySQL 8.0 em execução.

## Instalação
```bash
git clone https://github.com/TarsilioDev/nassauTickets.git
cd nassauTickets

# Backend
cd backend
npm install
cp .env.example .env        # edite DB_PASSWORD e JWT_SECRET
npm run db:init             # cria o banco, as tabelas e o usuário gestor

# Frontend
cd ../frontend
npm install
```

## Execução
Em dois terminais:
```bash
cd backend  && npm run dev      # API em http://localhost:3001/api
cd frontend && npm run dev      # app em http://localhost:5173
```
Acesse `http://localhost:5173`. Login inicial do gestor/atendente (de `.env`): **gestor / gestor123** — troque após o primeiro acesso (crie outros usuários em *Cadastros*).

## Configuração (`backend/.env`)
| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | 3001 | Porta da API |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | localhost, 3306, root, —, nassau_tickets | Conexão MySQL |
| `JWT_SECRET` | — | Segredo dos tokens (obrigatório em produção) |
| `CORS_ORIGIN` | http://localhost:5173 | Origem(ns) permitida(s) |
| `EXPEDIENTE_ATIVO` | true | Com `false`, ignora o horário 7h–17h (demonstrações) |
| `HORA_INICIO` / `HORA_FIM` | 7 / 17 | Expediente |
| `NUM_GUICHES` | 5 | Quantidade de guichês |
| `TZ` | America/Recife | Fuso horário do servidor |

No frontend, `VITE_API_URL` (opcional) muda a URL base da API.

## Como usar (roteiro de demonstração)
1. `/totem`: retire senhas SP, SG e SE.
2. `/painel` em outra aba (clique em *Ativar áudio*).
3. `/login` → `/atendimento`: escolha o guichê, **Chamar próxima**, **Chamar novamente** (áudio "Última chamada"), **Iniciar** e **Finalizar**, ou **Cliente não compareceu**.
4. `/relatorios`: relatório diário/mensal, auditoria e desempenho.
5. Opcional: `cd backend && npm run simular` gera um dia de atendimento (≈5% de não comparecimento).

## Regras de atendimento implementadas
- Ordem `[SP] → [SE|SG] → [SP] → [SE|SG]`, com SE antes de SG e fallback quando uma fila está vazia.
- Numeração `YYMMDD-PPSQ` com sequência diária por tipo.
- Duas chamadas sem comparecimento → `NAO_COMPARECEU`; fim do expediente → `DESCARTADA`.
- Painel com as 5 últimas chamadas, sem mostrar a próxima.
- Concorrência tratada com transação + `SELECT … FOR UPDATE` (detalhes em `docs/requirements/requisitos.md`).
- Falhas do backend/banco: painel, totem e atendimento reagem com avisos e reconexão automática.

## API (resumo)
| Método e rota | Acesso | Função |
|---|---|---|
| `POST /api/senhas` | público | Emite senha `{tipo}` |
| `GET /api/painel` | público | 5 últimas chamadas |
| `GET /api/saude` | público | Verifica API e banco |
| `POST /api/auth/login` | público | Login |
| `POST /api/atendimento/chamar-proxima` | atendente | `{guiche}` |
| `POST /api/atendimento/:id/chamar-novamente`, `/iniciar`, `/finalizar`, `/nao-compareceu` | atendente | Ciclo do atendimento |
| `GET /api/relatorios?tipo=diario&data=AAAA-MM-DD` ou `tipo=mensal&mes=AAAA-MM` | gestor | Relatórios |
| `GET /api/desempenho` | gestor | Desempenho do dia |
| `GET/POST /api/usuarios`, `PATCH /api/usuarios/:id/ativo` | gestor | Cadastros |

## Testes
```bash
cd backend && npm test
```
Cobrem alternância de prioridade, numeração, máquina de estados, expediente e texto do áudio.

## Branches
- `main`: versão estável/entregue (recebe apenas merges da `dev`).
- `dev`: desenvolvimento; todo código entra primeiro aqui.

Fluxo: commits pequenos na `dev` → merge (`--no-ff`) na `main`. Padrão de commits: `feat:`, `fix:`, `docs:`, `chore:`, `test:`. O script `scripts/publicar-git.sh` faz esse fluxo.

## Vídeo de apresentação
Arquivo `apresentacao.mp4` (até 1 minuto) na raiz do repositório.

## Licença
[MIT](LICENSE)
