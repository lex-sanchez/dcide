// Simple Node.js script to test API endpoints
const API_BASE_URL = 'http://localhost:3000';

async function testEndpoint(endpoint, description) {
  console.log(`\n🧪 Testing ${description}`);
  console.log(`   URL: ${API_BASE_URL}${endpoint}`);
  
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      }
    });
    
    console.log(`   Status: ${response.status} ${response.statusText}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log(`   ✅ Success:`, data);
    } else {
      const error = await response.text();
      console.log(`   ❌ Error:`, error);
    }
  } catch (error) {
    console.log(`   ❌ Network Error:`, error.message);
  }
}

async function runTests() {
  console.log('🚀 Testing Backend API Endpoints\n');
  console.log(`Base URL: ${API_BASE_URL}`);
  
  // Test basic endpoints
  await testEndpoint('/api/health', 'Health Check');
  await testEndpoint('/api/decisions/vote', 'Get Voting Decision (may require auth)');
  
  console.log('\n📝 Instructions:');
  console.log('1. Make sure your backend server is running on localhost:3000');
  console.log('2. If you see network errors, check the backend server is started');
  console.log('3. If you see 401/403 errors, authentication may be required');
  console.log('4. Run the seed.sql file in your database if no decisions are available');
  console.log('\n🔧 To run this test:');
  console.log('   cd apps/mobile && node debug-api.js');
}

runTests();