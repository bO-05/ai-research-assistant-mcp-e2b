import 'dotenv/config';
import { Sandbox } from 'e2b';

async function testSandboxCreation() {
  console.log('🚀 Testing E2B Sandbox Creation...\n');
  
  try {
    console.log('📦 Creating sandbox...');
    const startTime = Date.now();
    
    const sbx = await Sandbox.create({
      timeoutMs: 300000, // 5 min for testing
    });
    
    const createTime = Date.now() - startTime;
    console.log(`✅ Sandbox created in ${createTime}ms`);
    console.log(`   ID: ${sbx.sandboxId}`);
    
    // Test basic command
    console.log('\n🔧 Testing command execution...');
    const result = await sbx.commands.run('echo "Hello E2B"');
    console.log(`✅ Command output: ${result.stdout.trim()}`);
    
    // Test file operations
    console.log('\n📁 Testing file operations...');
    await sbx.files.write('/tmp/test.txt', 'Hello from test');
    const content = await sbx.files.read('/tmp/test.txt');
    console.log(`✅ File write/read works: ${content}`);
    
    // Clean up
    console.log('\n🗑️  Cleaning up...');
    await sbx.kill();
    console.log('✅ Sandbox terminated successfully');
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ SANDBOX TEST PASSED');
    console.log('='.repeat(60));
    
    return true;
  } catch (error: any) {
    console.error('\n❌ SANDBOX TEST FAILED:', error.message);
    console.error('Stack:', error.stack);
    return false;
  }
}

testSandboxCreation()
  .then(success => process.exit(success ? 0 : 1))
  .catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
