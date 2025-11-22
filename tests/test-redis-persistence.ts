import 'dotenv/config';
import { Redis } from '@upstash/redis';

async function testRedisPersistence() {
  console.log('🚀 Testing Redis Persistence...\n');
  
  try {
    // Connect to Upstash Redis
    console.log('🔌 Connecting to Upstash Redis...');
    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
    
    console.log('✅ Connected to Redis');
    
    // Test write
    console.log('\n📝 Testing write operation...');
    const testData = {
      entities: [
        { name: 'Quantum Computing', type: 'concept', observations: ['Test observation'] },
        { name: 'IBM', type: 'organization', observations: ['Leading quantum research'] },
      ],
      relations: [
        { from: 'IBM', to: 'Quantum Computing', type: 'researches' },
      ],
      timestamp: new Date().toISOString(),
    };
    
    const sessionId = `test_session_${Date.now()}`;
    await redis.set(`research:${sessionId}`, JSON.stringify(testData));
    console.log(`✅ Data written to key: research:${sessionId}`);
    
    // Test read
    console.log('\n🔍 Testing read operation...');
    const retrieved = await redis.get(`research:${sessionId}`);
    
    if (!retrieved) {
      throw new Error('Failed to retrieve data from Redis');
    }
    
    // Redis client already parses JSON, but we stored as string
    const parsedData = typeof retrieved === 'string' ? JSON.parse(retrieved) : retrieved;
    console.log('✅ Data retrieved successfully');
    console.log(`   Entities: ${parsedData.entities.length}`);
    console.log(`   Relations: ${parsedData.relations.length}`);
    
    // Verify data integrity
    console.log('\n✓  Verifying data integrity...');
    if (parsedData.entities.length !== testData.entities.length) {
      throw new Error('Entity count mismatch');
    }
    if (parsedData.relations.length !== testData.relations.length) {
      throw new Error('Relation count mismatch');
    }
    console.log('✅ Data integrity verified');
    
    // Test persistence simulation (delete and recreate connection)
    console.log('\n🔄 Simulating connection recreation...');
    const redis2 = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    });
    
    const retrieved2 = await redis2.get(`research:${sessionId}`);
    if (!retrieved2) {
      throw new Error('Data did not persist across connections');
    }
    console.log('✅ Data persisted across connection recreation');
    
    // Cleanup
    console.log('\n🗑️  Cleaning up test data...');
    await redis.del(`research:${sessionId}`);
    console.log('✅ Test data deleted');
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ REDIS PERSISTENCE TEST PASSED');
    console.log('   - Write operations work');
    console.log('   - Read operations work');
    console.log('   - Data persists across connections');
    console.log('   - Data integrity maintained');
    console.log('='.repeat(60));
    
    return true;
  } catch (error: any) {
    console.error('\n❌ REDIS PERSISTENCE TEST FAILED:', error.message);
    console.error('Stack:', error.stack);
    return false;
  }
}

testRedisPersistence()
  .then(success => process.exit(success ? 0 : 1))
  .catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
