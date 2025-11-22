import 'dotenv/config';
import { Sandbox } from 'e2b';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { ResearchAgent } from '../src/agent/ResearchAgent.js';
import { SessionManager } from '../src/services/SessionManager.js';

async function testCLI() {
  console.log('🧪 Testing CLI with pre-filled query\n');
  
  try {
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
    console.log(`✅ ${tools.tools.length} MCP tools available`);
    console.log('Tools:', tools.tools.map(t => t.name).join(', '));
    console.log();
    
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
    
    console.log('🎯 Ready! Starting research...\n');
    
    // Pre-filled query
    const query = 'list 10 most important ML papers';
    console.log(`🔬 Query: "${query}"\n`);
    console.log('🔍 Researching...\n');
    
    // Execute research
    const result = await agent.research(query);
    
    console.log('\n✅ Research Complete!\n');
    console.log('📊 Session ID:', result.sessionId);
    console.log(`📚 Sources: ${result.sources.length}`);
    result.sources.slice(0, 3).forEach(s => {
      console.log(`  • ${s.title}`);
      console.log(`    ${s.url}`);
    });
    
    console.log(`\n🧠 Knowledge Graph:`);
    console.log(`  Entities: ${result.entities.length}`);
    console.log(`  Relations: ${result.relations.length}`);
    
    console.log('\n📝 Research Report (first 500 chars):');
    console.log(result.report.substring(0, 500) + '...\n');
    
    // Test sessions command
    console.log('🔬 Testing "sessions" command...');
    const sessions = await sessionManager.listSessions();
    console.log(`📚 Found ${sessions.length} past session(s)\n`);
    
    // Cleanup
    await sbx.kill();
    console.log('✅ Test complete!');
    
  } catch (error: any) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

testCLI().catch(console.error);
