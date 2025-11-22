#!/usr/bin/env node
import 'dotenv/config';
import { Sandbox } from 'e2b';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { ResearchAgent } from './agent/ResearchAgent.js';
import { SessionManager } from './services/SessionManager.js';
import { graphToText } from './utils/graph.js';
import * as readline from 'readline/promises';

async function main() {
  console.log('🚀 AI Research Assistant Starting...\n');
  
  // Create E2B sandbox with MCP servers
  console.log('📦 Creating E2B sandbox...');
  const sbx = await Sandbox.create({
    mcp: {
      firecrawl: { apiKey: process.env.FIRECRAWL_API_KEY! },
      exa: { apiKey: process.env.EXA_API_KEY! },
    },
  });
  
  console.log('✅ Sandbox created:', sbx.sandboxId);
  
  // Connect MCP client
  const mcpUrl = sbx.getMcpUrl();
  const mcpToken = await sbx.getMcpToken();
  
  const client = new Client({ name: 'research-assistant', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(
    new URL(mcpUrl),
    { requestInit: { headers: { Authorization: `Bearer ${mcpToken}` } } }
  );
  await client.connect(transport);
  console.log('✅ MCP client connected');
  
  // Wait for MCP servers to fully initialize
  console.log('⏳ Waiting for MCP servers to initialize...');
  await new Promise(resolve => setTimeout(resolve, 10000)); // 10 second delay
  
  // List available tools to verify
  const tools = await client.listTools();
  console.log(`✅ ${tools.tools.length} MCP tools available\n`);
  
  // Create agent and session manager
  const agent = new ResearchAgent(
    process.env.ANTHROPIC_API_KEY!,
    client,
    process.env.UPSTASH_REDIS_REST_URL!,
    process.env.UPSTASH_REDIS_REST_TOKEN!
  );
  
  const sessionManager = new SessionManager(
    process.env.UPSTASH_REDIS_REST_URL!,
    process.env.UPSTASH_REDIS_REST_TOKEN!
  );
  
  // Interactive CLI loop
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  let currentSessionId: string | undefined;
  
  console.log('🎯 Ready! Commands:');
  console.log('  - Type your research query');
  console.log('  - "sessions" - list past sessions');
  console.log('  - "load <session-id>" - continue past research');
  console.log('  - "exit" - quit\n');
  
  while (true) {
    const input = await rl.question('🔬 > ');
    
    if (input.trim() === 'exit') {
      console.log('👋 Goodbye!');
      rl.close();
      await sbx.kill();
      process.exit(0);
    }
    
    if (input.trim() === 'sessions') {
      const sessions = await sessionManager.listSessions();
      console.log('\n📚 Past Sessions:');
      if (sessions.length === 0) {
        console.log('  (No sessions yet)');
      } else {
        sessions.forEach(s => {
          console.log(`  ${s.id} - ${new Date(s.timestamp).toLocaleString()}`);
          console.log(`    Query: ${s.query}`);
          console.log(`    Entities: ${s.entityCount}`);
        });
      }
      console.log();
      continue;
    }
    
    if (input.trim().startsWith('load ')) {
      currentSessionId = input.substring(5).trim();
      console.log(`📂 Loaded session: ${currentSessionId}\n`);
      continue;
    }
    
    if (!input.trim()) continue;
    
    // Execute research
    console.log('\n🔍 Researching...\n');
    
    try {
      const result = await agent.research(input, currentSessionId);
      currentSessionId = result.sessionId;
      
      console.log('\n✅ Research Complete!\n');
      console.log('📊 Session ID:', result.sessionId);
      console.log(`📚 Sources: ${result.sources.length}`);
      result.sources.forEach(s => {
        console.log(`  • ${s.title}`);
        console.log(`    ${s.url}`);
      });
      
      console.log('\n' + graphToText({
        entities: result.entities,
        relations: result.relations,
        sources: result.sources,
        timestamp: new Date().toISOString(),
      }));
      
      console.log('\n📝 Research Report:\n');
      console.log(result.report);
      console.log('\n' + '='.repeat(60) + '\n');
    } catch (err: any) {
      console.error('❌ Error:', err.message);
    }
  }
}

main().catch(console.error);
