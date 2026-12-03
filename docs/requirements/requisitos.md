# Requisitos do sistema nassauTickets

Base: documento *Sistema para controle de atendimento* (v06) e documento da atividade.

## 1. Agentes e tipos de senha
| Sigla | Papel |
|---|---|
| AS | Agente Sistema: emite senhas, aplica regras, atualiza o painel, acessa o banco |
| AA | Agente Atendente: chama, inicia e finaliza atendimentos no guichê |
| AC | Agente Cliente: retira a senha no totem (anônimo) e aguarda no painel |

Tipos: **SP** (prioritária), **SG** (geral), **SE** (retirada de exames).

## 2. Requisitos funcionais
| ID | Descrição |
|---|---|
| RF01 | O AC emite senha SP, SG ou SE no totem, sem identificação. |
| RF02 | A senha segue o formato `YYMMDD-PPSQ` (SQ com 3 dígitos, reinício diário por tipo). |
| RF03 | A fila segue `[SP] → [SE\|SG] → [SP] → [SE\|SG]`; SE é chamada antes de SG; se uma fila estiver vazia, o sistema segue a ordem de prioridade. |
| RF04 | Qualquer guichê atende qualquer tipo de senha. |
| RF05 | O AA chama a próxima senha, inicia e finaliza o atendimento. |
| RF06 | "Chamar novamente" realiza a 2ª e última chamada e repete o áudio precedido por "Última chamada". |
| RF07 | Após duas chamadas sem comparecimento, o AA registra "Cliente não compareceu" e a senha passa a `NAO_COMPARECEU` (abandonada). |
| RF08 | O painel exibe as 5 últimas senhas chamadas (com guichê) e **nunca** a próxima. |
| RF09 | Áudio na chamada informando prioridade, número da senha e guichê. |
| RF10 | Máquina de estados: EMITIDA → AGUARDANDO → CHAMADA → CHAMADA_NOVAMENTE → EM_ATENDIMENTO → ATENDIDA, ou NAO_COMPARECEU. |
| RF11 | Expediente das 7h às 17h: fora dele não há emissão nem chamada; atendimentos iniciados são concluídos pelo AA. |
| RF12 | No fim do expediente, as senhas que restarem na fila são descartadas (`DESCARTADA`). |
| RF13 | Login para o AA; um único AA com perfil adicional de gestor, responsável por cadastros e relatórios. |
| RF14 | Relatório diário e mensal: emitidas e atendidas (geral e por prioridade), detalhado, tempo médio e auditoria. |
| RF15 | No detalhado, senhas não atendidas têm atendimento e guichê em branco. |
| RF16 | Auditoria: atendente, guichê, senha, 1ª e 2ª chamadas, início e fim do atendimento. |
| RF17 | Proposta de desempenho: espera média, tempo médio × meta, vazão por hora e taxa de não comparecimento. |
| RF18 | Cadastro de usuários (atendentes/gestores) pelo gestor. |

## 3. Regras de negócio
| ID | Regra |
|---|---|
| RN01 | SP tem maior prioridade, SG a menor; SE tem prioridade operacional especial e vem após uma SP. |
| RN02 | Duas chamadas sem comparecimento → senha abandonada; o sistema passa à próxima prioridade. |
| RN03 | Cerca de 5% das senhas emitidas não são atendidas (dado histórico); são medidas pela taxa de não comparecimento nos relatórios e reproduzidas no simulador (`npm run simular`). |
| RN04 | Tempos médios de referência: SG 5 min (±3), SP 15 min (±5), SE 1 min (95%) ou 5 min (5%). |
| RN05 | Um atendente só pode ter uma senha em andamento; um guichê só atende um atendente por vez. |
| RN06 | Transições de estado só são válidas conforme a máquina de estados (ver `docs/models/uml`). |
| RN07 | Fila e numeração reiniciam diariamente. |

## 4. Requisitos não funcionais
| ID | Categoria | Descrição |
|---|---|---|
| RNF01 | Segurança | Senhas com bcrypt; autenticação JWT com expiração; perfis ATENDENTE/GESTOR; limite de 5 tentativas de login por 15 min; consultas parametrizadas (sem SQL injection); cabeçalhos de segurança e CORS restrito. |
| RNF02 | Disponibilidade | Painel e totem detectam falha do backend/banco (ver §5) e continuam informando o usuário. |
| RNF03 | Auditoria | Toda transição de estado é gravada em `eventos_senha`; relatório de auditoria disponível ao gestor. |
| RNF04 | Desempenho | Emissão e chamada em transações curtas; índices em `senhas(estado,tipo,id)`; painel consulta apenas 5 linhas. |
| RNF05 | Concorrência | Ver §6. |
| RNF06 | LGPD | O cliente é anônimo: nenhum dado pessoal dele é coletado. Dados pessoais restritos a atendentes (nome e login), com finalidade de controle de acesso e auditoria; senhas nunca em texto puro; acesso restrito por perfil. |
| RNF07 | Acessibilidade | Fonte legível (Atkinson Hyperlegible), contraste alto, alvos de toque ≥ 44 px, foco visível, `aria-live` no painel, `role="alert"` em erros, link "Pular para o conteúdo", áudio como apoio (não único canal), respeito a `prefers-reduced-motion` (referência: Lei 13.146/2015 e WCAG 2.1 AA). |
| RNF08 | Portabilidade | Node.js 22 LTS, MySQL 8.0, React 19. |

## 5. Recuperação de desastres (falha do backend ou do banco)
| Componente | Comportamento |
|---|---|
| API | Erros de conexão com o banco retornam HTTP 503 com mensagem clara; `GET /api/saude` verifica o banco. |
| Painel | Mantém o último estado válido (memória + `localStorage`), mostra faixa "Sistema em recuperação" com o horário da última atualização e tenta reconectar com intervalo crescente (até 10 s). Não toca áudio durante a falha. |
| Totem | Desabilita os botões e orienta o cliente a procurar a recepção; volta sozinho quando `/api/saude` responde. |
| Atendimento | Bloqueia as ações, informa que nada foi alterado e repete as consultas automaticamente. |
| Dados | Transações com rollback: uma falha nunca deixa senha em estado intermediário. Recomenda-se backup diário do MySQL (`mysqldump`) e réplica de leitura. |
| Fim de expediente | Rotina de varredura roda também ao subir o servidor, descartando senhas pendentes de dias anteriores. |

## 6. Concorrência
Duas chamadas simultâneas nunca recebem a mesma senha:
1. A transação bloqueia a linha única de `estado_fila` (`SELECT … FOR UPDATE`), serializando as chamadas.
2. A senha candidata também é lida com `FOR UPDATE`.
3. A sequência diária da emissão usa `INSERT … ON DUPLICATE KEY UPDATE` na tabela `contadores_diarios`, atômico por (data, tipo); `codigo` é `UNIQUE`.
4. O atendente que chegou primeiro leva a senha; o segundo recebe a seguinte (ou "não há senhas").
