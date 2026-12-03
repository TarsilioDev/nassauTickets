# Mockups (wireframes) das telas

Telas implementadas em `frontend/src/pages`.

## Totem (`/totem`)
```
+------------------------------------------------------+
|        Toque para retirar sua senha                  |
| +--------------------------------------------------+ |
| | Atendimento prioritário            (fundo âmbar) | |
| | Idosos, gestantes, pessoas com deficiência...    | |
| +--------------------------------------------------+ |
| | Atendimento geral                                | |
| +--------------------------------------------------+ |
| | Retirada de exames                               | |
| +--------------------------------------------------+ |
+------------------------------------------------------+
Após tocar: "Sua senha é  261202-SG004" (some em 10 s)
Falha do servidor: aviso "Totem temporariamente indisponível. Procure a recepção."
```

## Painel (`/painel`)
```
+-----------------------------------+------------------+
| Chamando agora                    | Últimas chamadas |
| 261202-SP002                      | 261202-SG003  G1 |
| Guichê 2                          | 261202-SE001  G3 |
| Prioritária                       | 261202-SP001  G2 |
+-----------------------------------+------------------+
Falha: faixa âmbar "Sistema em recuperação. Exibindo a última informação..."
```

## Atendimento (`/atendimento`)
```
+---------------------+--------------------------------+
| Seu guichê: [ 2 v ] | Senha em andamento             |
| [x] áudio           | 261202-SP002                   |
| Fila de hoje        | Prioritária · Guichê 2         |
| SP 1 | SE 0 | SG 4  | [Chamar próxima] [Chamar novamente] |
|                     | [Iniciar] [Finalizar] [Não compareceu] |
+---------------------+--------------------------------+
```

## Relatórios (`/relatorios`)
Filtro (diário/mensal + data) → totais, tabela por prioridade, detalhado, auditoria (CSV e impressão) e "Desempenho de hoje".

## Login (`/login`) e Cadastros (`/cadastros`)
Formulários simples com validação e mensagens de erro acessíveis.
