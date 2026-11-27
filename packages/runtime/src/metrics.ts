import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface ExecutionMetric {
  id?: number;
  skillName: string;
  durationMs: number;
  success: boolean;
  drifted: boolean;
  estimatedSavingsUsd: number;
  executedAt: string;
}

export interface MetricsSummary {
  totalRuns: number;
  successfulRuns: number;
  driftEvents: number;
  avgDurationMs: number;
  totalSavingsUsd: number;
}

const VISION_AGENT_BASELINE_COST_USD = 1.4;

export class MetricsStore {
  private db: DatabaseSync;

  constructor(dbPath = path.join(os.homedir(), ".ghostskill", "metrics.db")) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS executions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        skill_name TEXT NOT NULL,
        duration_ms REAL NOT NULL,
        success INTEGER NOT NULL,
        drifted INTEGER NOT NULL,
        estimated_savings_usd REAL NOT NULL,
        executed_at TEXT NOT NULL
      );
    `);
  }

  recordExecution(metric: Omit<ExecutionMetric, "estimatedSavingsUsd" | "executedAt">): void {
    const savings = metric.success ? VISION_AGENT_BASELINE_COST_USD : 0;
    const stmt = this.db.prepare(`
      INSERT INTO executions (skill_name, duration_ms, success, drifted, estimated_savings_usd, executed_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      metric.skillName,
      metric.durationMs,
      metric.success ? 1 : 0,
      metric.drifted ? 1 : 0,
      savings,
      new Date().toISOString(),
    );
  }

  getSummary(): MetricsSummary {
    const row = this.db
      .prepare(
        `SELECT
          COUNT(*) AS totalRuns,
          COALESCE(SUM(success), 0) AS successfulRuns,
          COALESCE(SUM(drifted), 0) AS driftEvents,
          COALESCE(AVG(duration_ms), 0) AS avgDurationMs,
          COALESCE(SUM(estimated_savings_usd), 0) AS totalSavingsUsd
        FROM executions`,
      )
      .get() as Record<string, number>;

    return {
      totalRuns: Number(row.totalRuns ?? 0),
      successfulRuns: Number(row.successfulRuns ?? 0),
      driftEvents: Number(row.driftEvents ?? 0),
      avgDurationMs: Math.round(Number(row.avgDurationMs ?? 0)),
      totalSavingsUsd: Number((row.totalSavingsUsd ?? 0).toFixed(2)),
    };
  }

  getRecentExecutions(limit = 20): ExecutionMetric[] {
    const rows = this.db
      .prepare(
        `SELECT id, skill_name, duration_ms, success, drifted, estimated_savings_usd, executed_at
         FROM executions ORDER BY id DESC LIMIT ?`,
      )
      .all(limit) as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: Number(r.id),
      skillName: String(r.skill_name),
      durationMs: Number(r.duration_ms),
      success: Boolean(r.success),
      drifted: Boolean(r.drifted),
      estimatedSavingsUsd: Number(r.estimated_savings_usd),
      executedAt: String(r.executed_at),
    }));
  }

  close(): void {
    this.db.close();
  }
}
