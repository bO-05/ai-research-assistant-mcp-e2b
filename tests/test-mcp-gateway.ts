import 'dotenv/config';
import { Sandbox } from 'e2b';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

async function testMCPGateway() {
  console.log('🚀 Testing MCP Gateway Connection...\n');
  
  let sbx: any = null;
  
  try {
    console.log('📦 Creating sandbox with MCP servers...');
    sbx = await Sandbox.create({
      envs: {
        UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL!,
        UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN!,
      },
      mcp: {
        firecrawl: { apiKey: process.env.FIRECRAWL_API_KEY! },
        exa: { apiKey: process.env.EXA_API_KEY! },
      },
    });
    
    console.log(`✅ Sandbox created: ${sbx.sandboxId}`);
    
    const mcpUrl = sbx.getMcpUrl();
    const mcpToken = await sbx.getMcpToken();
    
    console.log(`\n🔗 MCP Gateway URL: ${mcpUrl}`);
    console.log(`🔑 MCP Token: ${mcpToken.substring(0, 20)}...`);
    
    // Connect MCP client
    console.log('\n🔌 Connecting MCP client with StreamableHTTPClientTransport...');
    const client = new Client({
      name: 'research-assistant-test',
      version: '1.0.0',
    }, {
      capabilities: {}
    });
    
    const transport = new StreamableHTTPClientTransport(
      new URL(mcpUrl),
      {
        requestInit: {
          headers: {
            'Authorization': `Bearer ${mcpToken}`
          }
        }
      }
    );
    
    await client.connect(transport);
    console.log('✅ MCP client connected');
    
    // List available tools
    console.log('\n📋 Listing available tools...');
    const tools = await client.listTools();
    
    console.log(`\n✅ Found ${tools.tools.length} tools total:\n`);
    
    const toolsByServer: Record<string, string[]> = {};
    
    tools.tools.forEach(tool => {
      const serverName = tool.name.split('_')[0];
      if (!toolsByServer[serverName]) {
        toolsByServer[serverName] = [];
      }
      toolsByServer[serverName].push(tool.name);
    });
    
    Object.entries(toolsByServer).forEach(([server, serverTools]) => {
      console.log(`  ${server} MCP: ${serverTools.length} tools`);
      serverTools.slice(0, 3).forEach(t => console.log(`    - ${t}`));
      if (serverTools.length > 3) {
        console.log(`    ... and ${serverTools.length - 3} more`);
      }
    });
    
    await client.close();
    await sbx.kill();
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ MCP GATEWAY TEST PASSED');
    console.log('='.repeat(60));
    
    return true;
  } catch (error: any) {
    console.error('\n❌ MCP GATEWAY TEST FAILED:', error.message);
    console.error('Details:', error);
    if (sbx) {
      try {
        await sbx.kill();
      } catch {}
    }
    return false;
  }
}

testMCPGateway()
  .then(success => process.exit(success ? 0 : 1))
  .catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
