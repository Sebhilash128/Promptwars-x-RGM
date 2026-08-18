import { UserInteraction, UserInteractionSchema } from '@tech-recommender/shared';
import { getDatabase, SQLiteDatabase } from './database.js';

export class InteractionRepository {
  constructor(private customDb?: SQLiteDatabase) {}

  private getDb(): SQLiteDatabase {
    return this.customDb || getDatabase();
  }

  /**
   * Saves a user interaction to SQLite. Validates using UserInteractionSchema.
   */
  save(interaction: UserInteraction): UserInteraction {
    const validated = UserInteractionSchema.parse(interaction);

    const stmt = this.getDb().prepare(`
      INSERT OR REPLACE INTO interactions (id, user_id, reel_id, interaction_type, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(
      validated.id,
      validated.userId,
      validated.reelId,
      validated.interactionType,
      validated.timestamp
    );

    return validated;
  }

  /**
   * Retrieves all interactions for a specific user ID, ordered chronologically.
   */
  getByUserId(userId: string): UserInteraction[] {
    const stmt = this.getDb().prepare(`
      SELECT id, user_id as userId, reel_id as reelId, interaction_type as interactionType, timestamp
      FROM interactions
      WHERE user_id = ?
      ORDER BY timestamp ASC
    `);

    const rows = stmt.all(userId) as unknown as UserInteraction[];
    return rows.map((row) => UserInteractionSchema.parse(row));
  }

  /**
   * Retrieves all stored interactions across all users.
   */
  getAll(): UserInteraction[] {
    const stmt = this.getDb().prepare(`
      SELECT id, user_id as userId, reel_id as reelId, interaction_type as interactionType, timestamp
      FROM interactions
      ORDER BY timestamp ASC
    `);

    const rows = stmt.all() as unknown as UserInteraction[];
    return rows.map((row) => UserInteractionSchema.parse(row));
  }

  /**
   * Clears interactions (for a specific user or completely).
   */
  clear(userId?: string): void {
    if (userId) {
      const stmt = this.getDb().prepare(`DELETE FROM interactions WHERE user_id = ?`);
      stmt.run(userId);
    } else {
      this.getDb().exec(`DELETE FROM interactions`);
    }
  }
}

export const interactionRepository = new InteractionRepository();
