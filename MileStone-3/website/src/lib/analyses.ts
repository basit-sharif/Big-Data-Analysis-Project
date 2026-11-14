// Saving and reading each user's video analyses in TiDB (tables app_analyses and app_comments).
// Every read is filtered by the signed-in user's email, so users only ever see their own analyses.
import "server-only";
import { execute, query } from "./db";
import { RETENTION_DAYS } from "./retention";
import type { AnalysedComment, AnalysisResult, SavedAnalysis } from "./analysis-types";

const LIST_COLUMNS = `CAST(id AS CHAR) AS id, video_id, title, channel, thumbnail, views, comments_analyzed,
  positive_pct, neutral_pct, negative_pct, video_score, DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS created_at`;

/** Save a finished job once (the job id is unique), with all its comments. Returns the analysis id. */
export async function saveAnalysis(jobId: string, user: { email: string; name: string | null }, full: AnalysisResult & { comments: AnalysedComment[] }) {
  const { comments, ...result } = full;
  const v = result.video;
  const inserted = await execute(
    `INSERT IGNORE INTO app_analyses
       (job_id, user_email, user_name, video_id, title, channel, thumbnail, views, comments_analyzed,
        positive_pct, neutral_pct, negative_pct, video_score, result)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [jobId, user.email, user.name, v.id, v.title.slice(0, 300), v.channel.slice(0, 200), v.thumbnail, v.views,
      result.counts.clean, result.sentiment.positive, result.sentiment.neutral, result.sentiment.negative,
      result.score?.score ?? null, JSON.stringify(result)],
  );
  const [{ id }] = await query<{ id: string }>("SELECT CAST(id AS CHAR) AS id FROM app_analyses WHERE job_id = ?", [jobId]);
  if (inserted.rowsAffected === 1) await purgeExpired().catch(() => {}); // keep data no longer than RETENTION_DAYS

  // Only the request that actually inserted the row writes the comments (polls can overlap)
  if (inserted.rowsAffected === 1) {
    for (let i = 0; i < comments.length; i += 100) {
      const batch = comments.slice(i, i + 100);
      await execute(
        `INSERT INTO app_comments (analysis_id, comment, likes, replies, published, language, sentiment, confidence) VALUES ${batch.map(() => "(?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}`,
        batch.flatMap((c) => [id, c.comment, c.comment_likes, c.replies, c.published, c.language, c.sentiment, c.confidence]),
      );
    }
  }
  return id;
}

export async function listAnalyses(email: string, limit = 50): Promise<SavedAnalysis[]> {
  return query<SavedAnalysis>(`SELECT ${LIST_COLUMNS} FROM app_analyses WHERE user_email = ? ORDER BY created_at DESC LIMIT ${Number(limit)}`, [email]);
}

export async function getAnalysis(id: string, email: string): Promise<(SavedAnalysis & { result: AnalysisResult }) | null> {
  if (!/^\d{1,20}$/.test(id)) return null;
  const [row] = await query<SavedAnalysis & { result: AnalysisResult | string }>(
    `SELECT ${LIST_COLUMNS}, result FROM app_analyses WHERE id = ? AND user_email = ?`, [id, email]);
  if (!row) return null;
  return { ...row, result: typeof row.result === "string" ? JSON.parse(row.result) : row.result };
}

export async function getAnalysisComments(id: string, email: string): Promise<AnalysedComment[]> {
  return query<AnalysedComment>(
    `SELECT c.comment, c.likes AS comment_likes, c.replies, DATE_FORMAT(c.published, '%Y-%m-%d') AS published,
            c.language, c.sentiment, c.confidence
     FROM app_comments c JOIN app_analyses a ON a.id = c.analysis_id
     WHERE c.analysis_id = ? AND a.user_email = ?
     ORDER BY c.likes DESC LIMIT 2000`, [id, email]);
}


/** Delete every analysis older than RETENTION_DAYS, for all users. Runs whenever a new analysis is saved. */
export async function purgeExpired() {
  await execute(`DELETE c FROM app_comments c JOIN app_analyses a ON a.id = c.analysis_id
                 WHERE a.created_at < NOW() - INTERVAL ${RETENTION_DAYS} DAY`);
  await execute(`DELETE FROM app_analyses WHERE created_at < NOW() - INTERVAL ${RETENTION_DAYS} DAY`);
}

/** Delete one of the user's analyses and its comments. Returns false if it isn't theirs. */
export async function deleteAnalysis(id: string, email: string) {
  if (!/^\d{1,20}$/.test(id)) return false;
  await execute(`DELETE c FROM app_comments c JOIN app_analyses a ON a.id = c.analysis_id
                 WHERE a.id = ? AND a.user_email = ?`, [id, email]);
  const res = await execute("DELETE FROM app_analyses WHERE id = ? AND user_email = ?", [id, email]);
  return (res.rowsAffected ?? 0) > 0;
}

/** Delete everything Sentify has stored for this user. */
export async function deleteAllAnalyses(email: string) {
  await execute(`DELETE c FROM app_comments c JOIN app_analyses a ON a.id = c.analysis_id WHERE a.user_email = ?`, [email]);
  const res = await execute("DELETE FROM app_analyses WHERE user_email = ?", [email]);
  return res.rowsAffected ?? 0;
}
