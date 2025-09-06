#!/usr/bin/env ts-node
/**
 * Simple test runner for the validation service
 */

import { runAllValidationTests } from './lib/validation/test-examples';

async function main() {
  console.log('🚀 Starting Decision Validation Service Tests...\n');
  
  try {
    const results = runAllValidationTests();
    
    if (results.success) {
      console.log('\n🎉 All tests passed! Validation service is working correctly.');
      process.exit(0);
    } else {
      console.log('\n❌ Some tests failed. Please check the implementation.');
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Test runner failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}