#!/usr/bin/env tsx
import 'dotenv/config';

interface TestResult {
  name: string;
  status: 'pass' | 'fail';
  message: string;
}

const results: TestResult[] = [];

async function testAnthropicKey(): Promise<void> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  
  if (!apiKey) {
    results.push({
      name: 'Anthropic',
      status: 'fail',
      message: 'ANTHROPIC_API_KEY not found in .env'
    });
    return;
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Hi' }]
      })
    });

    if (response.ok) {
      results.push({
        name: 'Anthropic',
        status: 'pass',
        message: 'API key valid, Claude is accessible'
      });
    } else {
      const error = await response.text();
      results.push({
        name: 'Anthropic',
        status: 'fail',
        message: `API error: ${response.status} - ${error.substring(0, 100)}`
      });
    }
  } catch (error: any) {
    results.push({
      name: 'Anthropic',
      status: 'fail',
      message: `Connection error: ${error.message}`
    });
  }
}

async function testFirecrawlKey(): Promise<void> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  
  if (!apiKey) {
    results.push({
      name: 'Firecrawl',
      status: 'fail',
      message: 'FIRECRAWL_API_KEY not found in .env'
    });
    return;
  }

  try {
    const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url: 'https://example.com' })
    });

    if (response.ok) {
      const data = await response.json();
      results.push({
        name: 'Firecrawl',
        status: 'pass',
        message: `API key valid, scraping works (${data.success ? 'success' : 'pending'})`
      });
    } else {
      const error = await response.text();
      results.push({
        name: 'Firecrawl',
        status: 'fail',
        message: `API error: ${response.status} - ${error.substring(0, 100)}`
      });
    }
  } catch (error: any) {
    results.push({
      name: 'Firecrawl',
      status: 'fail',
      message: `Connection error: ${error.message}`
    });
  }
}

async function testExaKey(): Promise<void> {
  const apiKey = process.env.EXA_API_KEY;
  
  if (!apiKey) {
    results.push({
      name: 'Exa',
      status: 'fail',
      message: 'EXA_API_KEY not found in .env'
    });
    return;
  }

  try {
    const response = await fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        query: 'test',
        numResults: 1
      })
    });

    if (response.ok) {
      const data = await response.json();
      results.push({
        name: 'Exa',
        status: 'pass',
        message: `API key valid, found ${data.results?.length || 0} results`
      });
    } else {
      const error = await response.text();
      results.push({
        name: 'Exa',
        status: 'fail',
        message: `API error: ${response.status} - ${error.substring(0, 100)}`
      });
    }
  } catch (error: any) {
    results.push({
      name: 'Exa',
      status: 'fail',
      message: `Connection error: ${error.message}`
    });
  }
}

async function testUpstashRedis(): Promise<void> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  
  if (!url || !token) {
    results.push({
      name: 'Upstash Redis',
      status: 'fail',
      message: 'UPSTASH_REDIS_REST_URL or TOKEN not found in .env'
    });
    return;
  }

  try {
    const response = await fetch(`${url}/SET/test_key/hello`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.ok) {
      const data = await response.json();
      results.push({
        name: 'Upstash Redis',
        status: 'pass',
        message: `Connection successful (${data.result})`
      });
    } else {
      const error = await response.text();
      results.push({
        name: 'Upstash Redis',
        status: 'fail',
        message: `API error: ${response.status} - ${error.substring(0, 100)}`
      });
    }
  } catch (error: any) {
    results.push({
      name: 'Upstash Redis',
      status: 'fail',
      message: `Connection error: ${error.message}`
    });
  }
}

async function testE2BKey(): Promise<void> {
  const apiKey = process.env.E2B_API_KEY;
  
  if (!apiKey) {
    results.push({
      name: 'E2B',
      status: 'fail',
      message: 'E2B_API_KEY not found in .env'
    });
    return;
  }

  try {
    const response = await fetch('https://api.e2b.dev/sandboxes', {
      headers: {
        'X-API-Key': apiKey
      }
    });

    if (response.ok) {
      results.push({
        name: 'E2B',
        status: 'pass',
        message: 'API key valid, sandbox access available'
      });
    } else {
      const error = await response.text();
      results.push({
        name: 'E2B',
        status: 'fail',
        message: `API error: ${response.status} - ${error.substring(0, 100)}`
      });
    }
  } catch (error: any) {
    results.push({
      name: 'E2B',
      status: 'fail',
      message: `Connection error: ${error.message}`
    });
  }
}

async function main() {
  console.log('🔍 Verifying API Keys...\n');

  await testAnthropicKey();
  await testFirecrawlKey();
  await testExaKey();
  await testUpstashRedis();
  await testE2BKey();

  console.log('\n📊 Results:\n');
  
  let allPassed = true;
  
  for (const result of results) {
    const icon = result.status === 'pass' ? '✅' : '❌';
    console.log(`${icon} ${result.name}: ${result.message}`);
    if (result.status === 'fail') allPassed = false;
  }

  console.log('\n' + '='.repeat(60));
  
  if (allPassed) {
    console.log('✅ All API keys verified successfully!');
    console.log('🚀 Ready to start building!');
    process.exit(0);
  } else {
    console.log('❌ Some API keys failed verification.');
    console.log('📝 Please check API_KEYS_SETUP.md for instructions.');
    process.exit(1);
  }
}

main().catch(console.error);
