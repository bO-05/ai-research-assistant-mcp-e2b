import Anthropic from '@anthropic-ai/sdk';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { Redis } from '@upstash/redis';
import { withRetry } from '../utils/retry.js';
import { MOCK_SEARCH_RESULTS, MOCK_SCRAPED_CONTENT } from '../mocks/research-data.js';

const USE_MOCK_DATA = process.env.USE_MOCK_DATA === 'true';

export interface ResearchResult {
  sessionId: string;
  sources: Array<{ url: string; title: string; snippet: string }>;
  entities: Array<{ name: string; type: string; observations: string[] }>;
  relations: Array<{ from: string; to: string; type: string }>;
  report: string;
}

export class ResearchAgent {
  private anthropic: Anthropic;
  private mcpClient: Client;
  private redis: Redis;
  
  constructor(apiKey: string, mcpClient: Client, redisUrl?: string, redisToken?: string) {
    this.anthropic = new Anthropic({ apiKey });
    this.mcpClient = mcpClient;
    
    // Initialize Upstash Redis for persistence
    this.redis = new Redis({
      url: redisUrl || process.env.UPSTASH_REDIS_REST_URL!,
      token: redisToken || process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
  }
  
  async research(query: string, sessionId?: string): Promise<ResearchResult> {
    console.log(`🔬 Starting research: "${query}"`);
    
    // Step 1: Load existing context if session exists
    let existingGraph = null;
    if (sessionId) {
      existingGraph = await this.loadSession(sessionId);
    } else {
      sessionId = this.generateSessionId();
    }
    
    // Step 2: Plan research strategy
    const plan = await this.planResearch(query, existingGraph);
    console.log('📋 Research plan:', plan);
    
    // Step 3: Execute search
    const searchResults = await this.executeSearch(plan.searchQuery);
    console.log(`🔍 Found ${searchResults.length} sources`);
    
    // Step 4: Scrape top results
    const scrapedContent = await this.scrapeContent(
      searchResults.slice(0, 3).map(r => r.url)
    );
    console.log('📄 Scraped content from 3 sources');
    
    // Step 5: Extract entities and relations
    const knowledge = await this.extractKnowledge(scrapedContent, query);
    console.log(`🧠 Extracted ${knowledge.entities.length} entities`);
    
    // Step 6: Store in Redis
    await this.storeKnowledge(sessionId, knowledge, searchResults);
    console.log('💾 Stored knowledge in Redis');
    
    // Step 7: Generate report
    const report = await this.synthesizeReport(sessionId, query);
    console.log('📊 Generated research report');
    
    return {
      sessionId,
      sources: searchResults,
      entities: knowledge.entities,
      relations: knowledge.relations,
      report,
    };
  }
  
  private async planResearch(query: string, existingGraph: any): Promise<any> {
    const context = existingGraph 
      ? `Previous research context: ${JSON.stringify(existingGraph)}`
      : 'Starting new research';
    
    const response = await this.anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: `You are a research planning assistant. Given this query: "${query}"
        
${context}

Generate a focused search query (5-7 keywords) to find the most relevant information.
Return only the search query, nothing else.`,
      }],
    });
    
    const searchQuery = response.content[0].type === 'text' 
      ? response.content[0].text 
      : query;
    
    return { searchQuery };
  }
  
  private async executeSearch(query: string): Promise<any[]> {
    if (USE_MOCK_DATA) {
      console.log('🎭 Using mock search data');
      return MOCK_SEARCH_RESULTS;
    }
    
    return withRetry(async () => {
      const result = await this.mcpClient.callTool({
        name: 'exa-web_search_exa',
        arguments: {
          query,
          numResults: 5,
        }
      });
      
      const text = result.content[0].type === 'text' 
        ? result.content[0].text 
        : '{"results":[]}';
      
      const parsed = JSON.parse(text);
      
      // Exa returns { results: [...] }, extract the results array
      return parsed.results || parsed || [];
    });
  }
  
  private async scrapeContent(urls: string[]): Promise<string[]> {
    if (USE_MOCK_DATA) {
      console.log('🎭 Using mock scraped content');
      return MOCK_SCRAPED_CONTENT;
    }
    
    const scrapePromises = urls.map(async (url) => {
      return withRetry(async () => {
        try {
          const result = await this.mcpClient.callTool({
            name: 'firecrawl-firecrawl_scrape',
            arguments: {
              url,
              formats: ['markdown'],
              maxAge: 172800000, // 48hr cache
            }
          });
          
          return result.content[0].type === 'text' 
            ? result.content[0].text 
            : '';
        } catch (err: any) {
          console.warn(`⚠️  Failed to scrape ${url}:`, err.message);
          return '';
        }
      }, 2, 500); // Only 2 retries for scraping
    });
    
    return Promise.all(scrapePromises);
  }
  
  private async extractKnowledge(contents: string[], query: string) {
    const combined = contents.join('\n\n---\n\n');
    
    const response = await this.anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      messages: [{
        role: 'user',
        content: `Extract structured knowledge from this research content about: "${query}"

Content:
${combined.substring(0, 10000)}

Extract:
1. Entities: people, organizations, concepts, papers (with observations)
2. Relations: connections between entities

CRITICAL: Return ONLY valid JSON in this exact format, NO other text:
{
  "entities": [{"name": "...", "type": "...", "observations": ["..."]}],
  "relations": [{"from": "...", "to": "...", "type": "..."}]
}`,
      }],
    });
    
    let text = response.content[0].type === 'text' 
      ? response.content[0].text 
      : '{"entities":[],"relations":[]}';
    
    // Extract JSON from markdown code blocks if present
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      text = jsonMatch[1].trim();
    }
    
    try {
      return JSON.parse(text);
    } catch (err) {
      console.warn('⚠️  Failed to parse knowledge extraction, returning empty');
      return { entities: [], relations: [] };
    }
  }
  
  private async storeKnowledge(sessionId: string, knowledge: any, sources: any[]) {
    const graph = {
      entities: knowledge.entities,
      relations: knowledge.relations,
      sources,
      timestamp: new Date().toISOString(),
    };
    
    // Store directly in Upstash Redis (not via MCP)
    await withRetry(async () => {
      await this.redis.set(`research:${sessionId}`, JSON.stringify(graph));
    });
  }
  
  private async loadSession(sessionId: string): Promise<any> {
    try {
      return await withRetry(async () => {
        const data = await this.redis.get(`research:${sessionId}`);
        if (!data) return null;
        
        // Upstash Redis SDK may return already parsed JSON or string
        return typeof data === 'string' ? JSON.parse(data) : data;
      });
    } catch (err) {
      console.warn(`⚠️  Failed to load session ${sessionId}:`, err);
      return null;
    }
  }
  
  private async synthesizeReport(sessionId: string, query: string): Promise<string> {
    const graph = await this.loadSession(sessionId);
    
    const response = await this.anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      messages: [{
        role: 'user',
        content: `Synthesize a research report for: "${query}"

Knowledge Graph:
${JSON.stringify(graph, null, 2)}

Write a clear, structured report (300-500 words) with:
1. Key findings
2. Important entities and their relationships
3. Citations from sources`,
      }],
    });
    
    return response.content[0].type === 'text' 
      ? response.content[0].text 
      : 'Failed to generate report';
  }
  
  private generateSessionId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }
}
