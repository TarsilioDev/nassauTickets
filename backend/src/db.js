import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,        // datas voltam como 'YYYY-MM-DD HH:MM:SS' (sem conversão de fuso)
  connectTimeout: 5000,
});

/** Executa fn(conn) dentro de uma transação, com rollback em caso de erro. */
export async function comTransacao(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await fn(conn);
    await conn.commit();
    return resultado;
  } catch (e) {
    try { await conn.rollback(); } catch { /* conexão já perdida */ }
    throw e;
  } finally {
    conn.release();
  }
}
