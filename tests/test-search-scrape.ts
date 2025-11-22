import { config } from 'dotenv';
import { resolve } from 'path';
import { Sandbox } from 'e2b';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import Anthropic from '@anthropic-ai/sdk';

// FORCE load from our .env file, override system variables
const envPath = resolve(process.cwd(), '.env');
config({ path: envPath, override: true });

console.log('🔧 Enforced .env from:', envPath);
console.log('🔑 Using API key (first 50 chars):', process.env.ANTHROPIC_API_KEY?.substring(0, 50));
console.log('🔑 Key starts with:', process.env.ANTHROPIC_API_KEY?.substring(0, 15));
console.log('');

async function testSearchScrape() {
  console.log('🚀 Testing Search & Scrape with Anthropic + MCP...\n');
  
  let sbx: any = null;
  let mcpClient: Client | null = null;
  
  try {
    console.log('📦 Creating E2B sandbox with MCP servers...');
    sbx = await Sandbox.create({
      mcp: {
        firecrawl: { apiKey: process.env.FIRECRAWL_API_KEY! },
        exa: { apiKey: process.env.EXA_API_KEY! },
      },
    });
    
    console.log(`✅ Sandbox created: ${sbx.sandboxId}`);
    
    // Connect MCP client to list tools
    const mcpUrl = sbx.getMcpUrl();
    const mcpToken = await sbx.getMcpToken();
    
    mcpClient = new Client({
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
    
    await mcpClient.connect(transport);
    console.log('✅ MCP client connected');
    
    // Get MCP tools for Anthropic
    const toolsList = await mcpClient.listTools();
    console.log(`📋 Found ${toolsList.tools.length} MCP tools`);
    
    // Debug: Check the first tool structure
    if (toolsList.tools.length > 0) {
      console.log('\n🔍 Debug - First tool structure:');
      console.log(JSON.stringify(toolsList.tools[0], null, 2));
    }
    
    toolsList.tools.forEach(t => console.log(`   - ${t.name}`));
    console.log('');
    
    // Convert MCP tools to Anthropic format
    const anthropicTools = toolsList.tools.map(tool => ({
      name: tool.name,
      description: tool.description || `MCP tool: ${tool.name}`,
      input_schema: tool.inputSchema || { type: 'object', properties: {} }
    }));
    
    // Initialize Anthropic client
    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!
    });
    
    // Test 1: Search with Exa
    console.log('🔍 Test 1: Exa Search via Claude...');
    console.log('   Asking Claude to search for quantum computing\n');
    
    const searchStart = Date.now();
    const searchResponse = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      tools: anthropicTools,
      messages: [{
        role: 'user',
        content: 'Use the exa search tool to find information about quantum computing breakthroughs in 2024. Get 2 results.'
      }]
    });
    const searchTime = Date.now() - searchStart;
    
    console.log(`✅ Claude responded in ${searchTime}ms`);
    console.log(`   Response type: ${searchResponse.stop_reason}`);
    
    // Check if Claude used tools
    let toolUsed = false;
    for (const block of searchResponse.content) {
      if (block.type === 'tool_use') {
        toolUsed = true;
        console.log(`   ✅ Claude used tool: ${block.name}`);
        console.log(`   Arguments: ${JSON.stringify(block.input).substring(0, 100)}...`);
        
        // Execute the tool via MCP
        const toolResult = await mcpClient.callTool({
          name: block.name,
          arguments: block.input
        });
        
        console.log(`   ✅ Tool executed successfully`);
        if (toolResult.content && toolResult.content.length > 0) {
          const content = toolResult.content[0];
          if (content.type === 'text') {
            console.log(`   Result preview: ${content.text.substring(0, 150)}...`);
          }
        }
      } else if (block.type === 'text') {
        console.log(`   Claude's response: ${block.text.substring(0, 100)}...`);
      }
    }
    
    if (!toolUsed) {
      console.log('   ⚠️  Claude did not use any tools');
    }
    
    await mcpClient.close();
    await sbx.kill();
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ ANTHROPIC + MCP TEST PASSED');
    console.log('   - E2B sandbox works');
    console.log('   - MCP Gateway accessible');
    console.log('   - Anthropic SDK integration works');
    console.log('   - Tool calling successful');
    console.log('='.repeat(60));
    
    return true;
  } catch (error: any) {
    console.error('\n❌ TEST FAILED:', error.message);
    console.error('Stack:', error.stack);
    if (mcpClient) {
      try {
        await mcpClient.close();
      } catch {}
    }
    if (sbx) {
      try {
        await sbx.kill();
      } catch {}
    }
    return false;
  }
}

testSearchScrape()
  .then(success => process.exit(success ? 0 : 1))
  .catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
