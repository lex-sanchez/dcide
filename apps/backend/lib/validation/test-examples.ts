/**
 * Comprehensive test examples for the validation service
 * This file demonstrates usage and validates functionality
 */

import { DecisionValidator } from './decisionValidator';
import { InputSanitizer } from './sanitizer';

// Test data for various validation scenarios
export const validationTestCases = {
  // Valid decision creation data
  validDecision: {
    title: "What should I have for lunch?",
    description: "I can't decide between these options",
    options: ["Pizza", "Sushi", "Burger"],
    timeLimit: "1h" as const
  },

  // Valid minimal decision (no description)
  minimalDecision: {
    title: "Quick choice needed",
    options: ["Yes", "No"],
    timeLimit: "10m" as const
  },

  // Valid decision with maximum options
  maxOptionsDecision: {
    title: "Complex decision with many options",
    description: "This is a decision with the maximum number of allowed options",
    options: ["Option A", "Option B", "Option C", "Option D", "Option E"],
    timeLimit: "24h" as const
  },

  // Invalid cases for testing error handling
  invalidCases: {
    // Title too long
    titleTooLong: {
      title: "This is a very long title that exceeds the one hundred character limit and should definitely fail validation because it is way too long for the system to accept",
      options: ["Option 1", "Option 2"],
      timeLimit: "1h" as const
    },

    // Description too long
    descriptionTooLong: {
      title: "Valid title",
      description: "This is a very long description that exceeds the five hundred character limit. ".repeat(10),
      options: ["Option 1", "Option 2"],
      timeLimit: "1h" as const
    },

    // Not enough options
    tooFewOptions: {
      title: "Valid title",
      options: ["Only one option"],
      timeLimit: "1h" as const
    },

    // Too many options
    tooManyOptions: {
      title: "Valid title",
      options: ["Option 1", "Option 2", "Option 3", "Option 4", "Option 5", "Option 6"],
      timeLimit: "1h" as const
    },

    // Empty title
    emptyTitle: {
      title: "",
      options: ["Option 1", "Option 2"],
      timeLimit: "1h" as const
    },

    // Invalid time limit
    invalidTimeLimit: {
      title: "Valid title",
      options: ["Option 1", "Option 2"],
      timeLimit: "2h" as any // Invalid time limit
    },

    // Duplicate options
    duplicateOptions: {
      title: "Valid title",
      options: ["Option 1", "Option 2", "option 1"], // Case-insensitive duplicate
      timeLimit: "1h" as const
    },

    // Option too long
    optionTooLong: {
      title: "Valid title",
      options: ["This is a very long option text that exceeds fifty characters", "Valid option"],
      timeLimit: "1h" as const
    },

    // HTML injection attempt (should pass validation after sanitization)
    htmlInjection: {
      title: "<script>alert('xss')</script>Valid title",
      description: "<b>Bold description</b> with HTML",
      options: ["<i>Italic option</i>", "Normal option"],
      timeLimit: "1h" as const
    },

    // XSS attempt (should pass validation after sanitization)
    xssAttempt: {
      title: "Valid title",
      options: ["javascript:alert('xss')", "Valid option"],
      timeLimit: "1h" as const
    }
  }
};

/**
 * Run all validation tests
 */
export function runValidationTests(): {
  passed: number;
  failed: number;
  results: Array<{ name: string; passed: boolean; error?: string }>;
} {
  const results = [];
  let passed = 0;
  let failed = 0;

  // Test valid cases
  const validTests = [
    { name: 'Valid decision', data: validationTestCases.validDecision },
    { name: 'Minimal decision', data: validationTestCases.minimalDecision },
    { name: 'Max options decision', data: validationTestCases.maxOptionsDecision }
  ];

  for (const test of validTests) {
    try {
      const result = DecisionValidator.validateCreate(test.data);
      if (result.success) {
        results.push({ name: test.name, passed: true });
        passed++;
      } else {
        results.push({ 
          name: test.name, 
          passed: false, 
          error: `Expected valid but got errors: ${JSON.stringify(result.errors)}` 
        });
        failed++;
      }
    } catch (error) {
      results.push({ 
        name: test.name, 
        passed: false, 
        error: `Exception: ${error}` 
      });
      failed++;
    }
  }

  // Test invalid cases (should fail validation)
  const invalidTests = Object.entries(validationTestCases.invalidCases)
    .filter(([key]) => !['htmlInjection', 'xssAttempt'].includes(key)) // These should pass after sanitization
    .map(([key, data]) => ({
      name: `Invalid: ${key}`,
      data
    }));

  for (const test of invalidTests) {
    try {
      const result = DecisionValidator.validateCreate(test.data);
      if (!result.success) {
        results.push({ name: test.name, passed: true });
        passed++;
      } else {
        results.push({ 
          name: test.name, 
          passed: false, 
          error: 'Expected validation to fail but it passed' 
        });
        failed++;
      }
    } catch (error) {
      results.push({ 
        name: test.name, 
        passed: false, 
        error: `Exception: ${error}` 
      });
      failed++;
    }
  }

  // Test HTML sanitization cases (should pass after cleaning)
  const sanitizationTests = [
    { name: 'HTML injection sanitized', data: validationTestCases.invalidCases.htmlInjection },
    { name: 'XSS attempt sanitized', data: validationTestCases.invalidCases.xssAttempt }
  ];

  for (const test of sanitizationTests) {
    try {
      const result = DecisionValidator.validateCreate(test.data);
      if (result.success) {
        results.push({ name: test.name, passed: true });
        passed++;
      } else {
        results.push({ 
          name: test.name, 
          passed: false, 
          error: `Expected validation to pass after sanitization but got errors: ${JSON.stringify(result.errors)}` 
        });
        failed++;
      }
    } catch (error) {
      results.push({ 
        name: test.name, 
        passed: false, 
        error: `Exception: ${error}` 
      });
      failed++;
    }
  }

  return { passed, failed, results };
}

/**
 * Run sanitization tests
 */
export function runSanitizationTests(): {
  passed: number;
  failed: number;
  results: Array<{ name: string; passed: boolean; error?: string }>;
} {
  const results = [];
  let passed = 0;
  let failed = 0;

  const sanitizationTests = [
    {
      name: 'HTML removal',
      input: '<script>alert("xss")</script>Hello',
      expected: 'Hello',
      method: 'sanitizeText'
    },
    {
      name: 'Whitespace normalization',
      input: '  Multiple   spaces   normalized  ',
      expected: 'Multiple spaces normalized',
      method: 'sanitizeText'
    },
    {
      name: 'Email normalization',
      input: 'Test.Email+tag@EXAMPLE.COM',
      expected: 'test.email+tag@example.com', // validator.normalizeEmail preserves + and . in local part
      method: 'sanitizeEmail'
    },
    {
      name: 'Invalid email handling',
      input: 'not-an-email',
      expected: null,
      method: 'sanitizeEmail'
    },
    {
      name: 'Username sanitization',
      input: 'User@Name#123!',
      expected: 'username123',
      method: 'sanitizeUsername'
    },
    {
      name: 'UUID validation - valid',
      input: '550e8400-e29b-41d4-a716-446655440000',
      expected: '550e8400-e29b-41d4-a716-446655440000',
      method: 'sanitizeUUID'
    },
    {
      name: 'UUID validation - invalid',
      input: 'not-a-uuid',
      expected: null,
      method: 'sanitizeUUID'
    }
  ];

  for (const test of sanitizationTests) {
    try {
      const method = InputSanitizer[test.method as keyof typeof InputSanitizer] as Function;
      const result = method(test.input);
      
      if (result === test.expected) {
        results.push({ name: test.name, passed: true });
        passed++;
      } else {
        results.push({ 
          name: test.name, 
          passed: false, 
          error: `Expected "${test.expected}" but got "${result}"` 
        });
        failed++;
      }
    } catch (error) {
      results.push({ 
        name: test.name, 
        passed: false, 
        error: `Exception: ${error}` 
      });
      failed++;
    }
  }

  return { passed, failed, results };
}

/**
 * Test time limit utilities
 */
export function testTimeLimitUtils(): {
  passed: number;
  failed: number;
  results: Array<{ name: string; passed: boolean; error?: string }>;
} {
  const results = [];
  let passed = 0;
  let failed = 0;

  const timeLimitTests = [
    {
      name: '10 minutes conversion',
      timeLimit: '10m' as const,
      expectedMs: 10 * 60 * 1000
    },
    {
      name: '1 hour conversion',
      timeLimit: '1h' as const,
      expectedMs: 60 * 60 * 1000
    },
    {
      name: '24 hours conversion',
      timeLimit: '24h' as const,
      expectedMs: 24 * 60 * 60 * 1000
    }
  ];

  for (const test of timeLimitTests) {
    try {
      const ms = DecisionValidator.timeLimitToMs(test.timeLimit);
      if (ms === test.expectedMs) {
        results.push({ name: test.name, passed: true });
        passed++;
      } else {
        results.push({ 
          name: test.name, 
          passed: false, 
          error: `Expected ${test.expectedMs}ms but got ${ms}ms` 
        });
        failed++;
      }
    } catch (error) {
      results.push({ 
        name: test.name, 
        passed: false, 
        error: `Exception: ${error}` 
      });
      failed++;
    }
  }

  return { passed, failed, results };
}

/**
 * Test batch validation
 */
export function testBatchValidation(): {
  passed: number;
  failed: number;
  results: Array<{ name: string; passed: boolean; error?: string }>;
} {
  const results = [];
  let passed = 0;
  let failed = 0;

  try {
    const mixedData = [
      validationTestCases.validDecision,
      validationTestCases.invalidCases.tooFewOptions, // Use a case that definitely fails
      validationTestCases.minimalDecision
    ];

    const result = DecisionValidator.validateBatch(mixedData);

    // Should fail overall due to invalid item
    if (!result.success && result.errors && result.errors.length > 0) {
      results.push({ name: 'Batch validation with mixed data', passed: true });
      passed++;
    } else {
      results.push({ 
        name: 'Batch validation with mixed data', 
        passed: false, 
        error: `Expected batch validation to fail with mixed data. Got success: ${result.success}, errors: ${JSON.stringify(result.errors)}` 
      });
      failed++;
    }
  } catch (error) {
    results.push({ 
      name: 'Batch validation with mixed data', 
      passed: false, 
      error: `Exception: ${error}` 
    });
    failed++;
  }

  return { passed, failed, results };
}

/**
 * Run all tests
 */
export function runAllValidationTests() {
  console.log('🧪 Running Decision Validation Tests...\n');

  const validationResults = runValidationTests();
  const sanitizationResults = runSanitizationTests();
  const timeLimitResults = testTimeLimitUtils();
  const batchResults = testBatchValidation();

  const totalPassed = validationResults.passed + sanitizationResults.passed + 
                     timeLimitResults.passed + batchResults.passed;
  const totalFailed = validationResults.failed + sanitizationResults.failed + 
                     timeLimitResults.failed + batchResults.failed;

  console.log('📊 Test Results Summary:');
  console.log(`✅ Validation Tests: ${validationResults.passed}/${validationResults.passed + validationResults.failed}`);
  console.log(`🧽 Sanitization Tests: ${sanitizationResults.passed}/${sanitizationResults.passed + sanitizationResults.failed}`);
  console.log(`⏱️  Time Limit Tests: ${timeLimitResults.passed}/${timeLimitResults.passed + timeLimitResults.failed}`);
  console.log(`📦 Batch Tests: ${batchResults.passed}/${batchResults.passed + batchResults.failed}`);
  console.log(`\n🎯 Overall: ${totalPassed}/${totalPassed + totalFailed} tests passed`);

  if (totalFailed > 0) {
    console.log('\n❌ Failed Tests:');
    [...validationResults.results, ...sanitizationResults.results, 
     ...timeLimitResults.results, ...batchResults.results]
      .filter(r => !r.passed)
      .forEach(r => console.log(`   - ${r.name}: ${r.error}`));
  }

  return {
    success: totalFailed === 0,
    totalPassed,
    totalFailed,
    details: {
      validation: validationResults,
      sanitization: sanitizationResults,
      timeLimit: timeLimitResults,
      batch: batchResults
    }
  };
}