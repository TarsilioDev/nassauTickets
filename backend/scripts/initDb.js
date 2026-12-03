// Cria o banco/tabelas (sql/schema.sql) e o usuário gestor inicial.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(dir, '../sql/schema.sql'), 'utf8')
  .replace(/nassau_tickets/g, config.db.database);

const { database, ...semBanco } = config.db;
const conn = await mysql.createConnection({ ...semBanco, multipleStatements: true });
try {
  await conn.query(sql);
  await conn.query(`USE \`${database}\``);
  const [[existe]] = await conn.query('SELECT COUNT(*) AS n FROM usuarios WHERE usuario = ?', [config.admin.usuario]);
  if (!existe.n) {
    const hash = await bcrypt.hash(config.admin.senha, 10);
    await conn.query('INSERT INTO usuarios (nome, usuario, senha_hash, perfil) VALUES (?,?,?,?)',
      [config.admin.nome, config.admin.usuario, hash, 'GESTOR']);
    console.log(`Usuário gestor criado: ${config.admin.usuario}`);
  }
  console.log(`Banco "${database}" pronto.`);
} finally {
  await conn.end();
}
