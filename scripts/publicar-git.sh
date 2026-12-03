#!/usr/bin/env bash
# Publica o projeto no GitHub seguindo o fluxo exigido: commits pequenos na dev e merge na main.
# Uso (na raiz do clone do repositório, com os arquivos do projeto já copiados):
#   bash scripts/publicar-git.sh
set -euo pipefail

git rev-parse --is-inside-work-tree >/dev/null || { echo "Execute dentro do repositório Git."; exit 1; }

# 1) garante main e dev
git fetch origin 2>/dev/null || true
if git show-ref --verify --quiet refs/heads/main || git show-ref --verify --quiet refs/remotes/origin/main; then
  git checkout main 2>/dev/null || git checkout -b main origin/main
else
  git checkout -b main
fi
if git show-ref --verify --quiet refs/heads/dev; then git checkout dev
elif git show-ref --verify --quiet refs/remotes/origin/dev; then git checkout -b dev origin/dev
else git checkout -b dev; fi

# 2) diretórios vazios mantidos com .gitkeep
for d in docs/branding docs/mer docs/mockups docs/models/uml docs/requirements; do
  mkdir -p "$d"
  if [ -z "$(find "$d" -mindepth 1 ! -name .gitkeep -print -quit)" ]; then touch "$d/.gitkeep"; else rm -f "$d/.gitkeep"; fi
done

commit() { # commit "mensagem" caminhos...
  local msg="$1"; shift
  git add -- "$@" 2>/dev/null || true
  git diff --cached --quiet || git commit -m "$msg"
}

commit "chore: cria estrutura inicial, licença MIT e .gitignore" LICENSE .gitignore docs/branding
commit "docs: adiciona requisitos, regras de negócio e plano de recuperação" docs/requirements
commit "docs: adiciona MER, diagramas UML e mockups" docs/mer docs/models docs/mockups
commit "feat(backend): cria esquema MySQL e configuração da API" backend/sql backend/package.json backend/.env.example backend/src/config.js backend/src/db.js backend/src/erros.js
commit "feat(backend): implementa regras de fila, numeração e máquina de estados" backend/src/services/regras.js backend/test
commit "feat(backend): implementa emissão, chamada concorrente e atendimento" backend/src/services/senhaService.js backend/src/middleware
commit "feat(backend): implementa relatórios, auditoria, desempenho e rotas" backend/src/services/relatorioService.js backend/src/routes backend/src/server.js
commit "chore(backend): adiciona scripts de banco e simulador" backend/scripts
commit "feat(frontend): cria projeto React com serviços, hooks e autenticação" frontend/package.json frontend/vite.config.js frontend/index.html frontend/.env.example frontend/src/main.jsx frontend/src/App.jsx frontend/src/services frontend/src/hooks frontend/src/components
commit "feat(frontend): implementa totem, painel de chamadas e áudio" frontend/src/pages/Totem.jsx frontend/src/pages/Painel.jsx
commit "feat(frontend): implementa login e tela de atendimento" frontend/src/pages/Login.jsx frontend/src/pages/Atendimento.jsx frontend/src/pages/Home.jsx
commit "feat(frontend): implementa relatórios e cadastros" frontend/src/pages/Relatorios.jsx frontend/src/pages/Cadastros.jsx
commit "style(frontend): aplica estilos acessíveis" frontend/src/styles.css
commit "docs: adiciona README e scripts de publicação" README.md scripts
[ -f apresentacao.mp4 ] && commit "docs: adiciona vídeo de apresentação" apresentacao.mp4
git add -A && { git diff --cached --quiet || git commit -m "chore: ajustes finais"; }

git push -u origin dev

# 3) merge da dev na main (com commit de merge visível no histórico)
git checkout main
git merge --no-ff dev -m "merge: integra dev na main (entrega final)"
git push -u origin main
git checkout dev
echo "Publicado. Confira: https://github.com/TarsilioDev/nassauTickets"
