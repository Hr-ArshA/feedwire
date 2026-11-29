import { isSchemaReady, query } from '../utils/db.js';

/**
 * Liveness/readiness probe used by Docker Compose. Reports 503 until
 * PostgreSQL answers and the initial schema migration has completed.
 */
export default defineEventHandler(async (event) => {
  try {
    await query('SELECT 1');
    if (!isSchemaReady()) {
      setResponseStatus(event, 503);
      return { ok: false, db: 'initializing' };
    }
    return { ok: true, db: 'up' };
  } catch {
    setResponseStatus(event, 503);
    return { ok: false, db: 'down' };
  }
});
