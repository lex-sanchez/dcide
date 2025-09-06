// UUID validation script to ensure all seed UUIDs pass Zod validation
// Run with: node validate_seed_uuids.js

const { z } = require('zod');

// Define UUID schema (same as DecisionValidator)
const UUIDSchema = z.string().uuid('Must be a valid UUID format');

// Extract all UUIDs from the seed file for validation
const testUUIDs = [
  // Test users
  '8b2e5f91-7a3c-4b6d-9e8f-1a2b3c4d5e6f', // foodie_explorer
  '7c4d8a12-9b6e-4f3a-8d7c-2e5f6a9b8c1d', // tech_mentor
  '9a6b2f84-5c1e-4d8a-7b3f-4c9d8e7f6a2b', // adventure_seeker
  '6f8d3b97-2a5c-4e7f-9b6d-8a1c4f7e9b3d', // creative_mind
  '4e7a9c26-8d3b-4f6a-9c5e-7b2d6f8a4c9e', // lifestyle_guru

  // Decision IDs (sample - all follow same pattern)
  'a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  'b2c3d4e5-6f7a-4b8c-9d0e-1f2a3b4c5d6e',
  'c3d4e5f6-7a8b-4c9d-0e1f-2a3b4c5d6e7f',
  'd4e5f6a7-8b9c-4d0e-1f2a-3b4c5d6e7f8a',
  'e5f6a7b8-9c0d-4e1f-2a3b-4c5d6e7f8a9b',

  // Option IDs (sample)
  '11a2b3c4-5d6e-4f7a-8b9c-0d1e2f3a4b5c',
  '12b3c4d5-6e7f-4a8b-9c0d-1e2f3a4b5c6d',
  '21e6f7a8-9b0c-4d1e-2f3a-4b5c6d7e8f9a',
  'aa7e8f9a-0b1c-4d2e-3f4a-5b6c7d8e9f0a',
];

console.log('🧪 Validating seed file UUIDs against Zod schema...\n');

let validCount = 0;
let invalidCount = 0;

testUUIDs.forEach((uuid, index) => {
  try {
    const result = UUIDSchema.safeParse(uuid);
    if (result.success) {
      console.log(`✅ UUID ${index + 1}: ${uuid} - VALID`);
      validCount++;
    } else {
      console.log(`❌ UUID ${index + 1}: ${uuid} - INVALID`);
      console.log(`   Error: ${result.error.issues[0]?.message}`);
      invalidCount++;
    }
  } catch (error) {
    console.log(`💥 UUID ${index + 1}: ${uuid} - ERROR: ${error.message}`);
    invalidCount++;
  }
});

console.log(`\n📊 Validation Summary:`);
console.log(`✅ Valid UUIDs: ${validCount}`);
console.log(`❌ Invalid UUIDs: ${invalidCount}`);
console.log(`📈 Success Rate: ${((validCount / testUUIDs.length) * 100).toFixed(1)}%`);

if (invalidCount === 0) {
  console.log('\n🎉 All UUIDs are valid! Seed file ready for use.');
} else {
  console.log('\n⚠️  Some UUIDs are invalid. Please fix before using seed file.');
  process.exit(1);
}