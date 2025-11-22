import { Redis } from '@upstash/redis';
import { KnowledgeGraph } from '../utils/graph.js';
import { withRetry } from '../utils/retry.js';

export interface SessionMetadata {
  id: string;
  timestamp: string;
  query: string;
  entityCount: number;
}

export class SessionManager {
  private redis: Redis;
  
  constructor(redisUrl?: string, redisToken?: string) {
    this.redis = new Redis({
      url: redisUrl || process.env.UPSTASH_REDIS_REST_URL!,
      token: redisToken || process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  
  async saveSession(sessionId: string, graph: KnowledgeGraph, query: string): Promise<void> {
    // Save the graph using Redis SDK
    await withRetry(async () => {
      await this.redis.set(`session:${sessionId}`, JSON.stringify(graph));
    });
    
    // Update session index
    await this.addToIndex(sessionId, graph, query);
  }
  
  async loadSession(sessionId: string): Promise<KnowledgeGraph | null> {
    try {
      return await withRetry(async () => {
        const data = await this.redis.get(`session:${sessionId}`);
        if (!data) return null;
        return typeof data === 'string' ? JSON.parse(data) : data;
      });
    } catch (err) {
      console.warn(`⚠️  Failed to load session ${sessionId}:`, err);
      return null;
    }
  }
  
  async listSessions(): Promise<SessionMetadata[]> {
    try {
      return await withRetry(async () => {
        const data = await this.redis.get('session_index');
        if (!data) return [];
        return typeof data === 'string' ? JSON.parse(data) : data;
      });
    } catch (err) {
      console.warn('⚠️  Failed to list sessions:', err);
      return [];
    }
  }
  
  async deleteSession(sessionId: string): Promise<void> {
    try {
      await withRetry(async () => {
        // Delete the session data
        await this.redis.del(`session:${sessionId}`);
        
        // Remove from index
        const sessions = await this.listSessions();
        const updated = sessions.filter(s => s.id !== sessionId);
        
        await this.redis.set('session_index', JSON.stringify(updated));
      });
      
      console.log(`✅ Deleted session: ${sessionId}`);
    } catch (err) {
      console.error(`❌ Failed to delete session ${sessionId}:`, err);
    }
  }
  
  private async addToIndex(sessionId: string, graph: KnowledgeGraph, query: string): Promise<void> {
    const sessions = await this.listSessions();
    
    // Check if session already exists in index
    const existingIndex = sessions.findIndex(s => s.id === sessionId);
    
    const metadata: SessionMetadata = {
      id: sessionId,
      timestamp: graph.timestamp,
      query: query.substring(0, 100), // Limit query length
      entityCount: graph.entities.length,
    };
    
    if (existingIndex >= 0) {
      // Update existing entry
      sessions[existingIndex] = metadata;
    } else {
      // Add new entry
      sessions.push(metadata);
    }
    
    await withRetry(async () => {
      await this.redis.set('session_index', JSON.stringify(sessions));
    });
  }
}
