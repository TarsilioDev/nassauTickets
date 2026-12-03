-- nassauTickets - MySQL 8.0
CREATE DATABASE IF NOT EXISTS nassau_tickets CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE nassau_tickets;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  usuario VARCHAR(40) NOT NULL UNIQUE,
  senha_hash VARCHAR(100) NOT NULL,
  perfil ENUM('ATENDENTE','GESTOR') NOT NULL DEFAULT 'ATENDENTE',
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Contador atômico da sequência diária por tipo (reinício diário)
CREATE TABLE IF NOT EXISTS contadores_diarios (
  data DATE NOT NULL,
  tipo CHAR(2) NOT NULL,
  ultima_seq INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (data, tipo)
) ENGINE=InnoDB;

-- Linha única que serializa a chamada da próxima senha (concorrência)
CREATE TABLE IF NOT EXISTS estado_fila (
  id TINYINT UNSIGNED PRIMARY KEY,
  ultimo_grupo ENUM('SP','OUTRAS') NULL,
  atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
INSERT IGNORE INTO estado_fila (id, ultimo_grupo) VALUES (1, NULL);

CREATE TABLE IF NOT EXISTS senhas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(16) NOT NULL UNIQUE,         -- YYMMDD-PPSQ
  tipo CHAR(2) NOT NULL,                      -- SP | SG | SE
  sequencia INT UNSIGNED NOT NULL,
  estado ENUM('EMITIDA','AGUARDANDO','CHAMADA','CHAMADA_NOVAMENTE',
              'EM_ATENDIMENTO','ATENDIDA','NAO_COMPARECEU','DESCARTADA')
         NOT NULL DEFAULT 'EMITIDA',
  emitida_em DATETIME NOT NULL,
  guiche TINYINT UNSIGNED NULL,
  atendente_id INT UNSIGNED NULL,
  primeira_chamada_em DATETIME NULL,
  segunda_chamada_em DATETIME NULL,
  inicio_atendimento_em DATETIME NULL,
  fim_atendimento_em DATETIME NULL,
  CONSTRAINT fk_senha_atendente FOREIGN KEY (atendente_id) REFERENCES usuarios(id),
  INDEX idx_fila (estado, tipo, id),
  INDEX idx_emissao (emitida_em),
  INDEX idx_chamadas (primeira_chamada_em)
) ENGINE=InnoDB;

-- Trilha de auditoria (cada transição de estado)
CREATE TABLE IF NOT EXISTS eventos_senha (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  senha_id BIGINT UNSIGNED NOT NULL,
  estado ENUM('EMITIDA','AGUARDANDO','CHAMADA','CHAMADA_NOVAMENTE',
              'EM_ATENDIMENTO','ATENDIDA','NAO_COMPARECEU','DESCARTADA') NOT NULL,
  atendente_id INT UNSIGNED NULL,
  guiche TINYINT UNSIGNED NULL,
  ocorrido_em DATETIME NOT NULL,
  CONSTRAINT fk_evento_senha FOREIGN KEY (senha_id) REFERENCES senhas(id),
  INDEX idx_evento_senha (senha_id)
) ENGINE=InnoDB;
