#!/usr/bin/env node

/**
 * Comprehensive test script for the points system
 * This script tests all major functionality of the points system
 * Run with: npm run test:points or node test-points-system.ts
 */

import { pointsService } from './lib/services/PointsService';
import { pointsTransactionService, TransactionCategory } from './lib/services/PointsTransactionService';
import { decisionMilestonesService } from './lib/services/DecisionMilestonesService';
import { streakSchedulerService } from './lib/services/StreakSchedulerService';

// Test data
const TEST_USER_ID = '00000000-0000-0000-0000-000000000001';
const TEST_DECISION_ID = '00000000-0000-0000-0000-000000000002';
const TEST_VOTE_ID = '00000000-0000-0000-0000-000000000003';

interface TestResult {
  name: string;
  success: boolean;
  error?: string;
  duration: number;
}

class PointsSystemTester {
  private results: TestResult[] = [];

  async runAllTests(): Promise<void> {
    console.log('🚀 Starting Points System Tests...\n');

    // Basic points operations
    await this.runTest('Points Calculation - Vote Points', () => this.testVotePointsCalculation());
    await this.runTest('Points Calculation - Decision Points', () => this.testDecisionPointsCalculation());
    await this.runTest('Points Awarding - Basic', () => this.testBasicPointsAwarding());
    await this.runTest('Points Awarding - Duplicate Prevention', () => this.testDuplicatePointsPrevention());

    // Transaction logging and history
    await this.runTest('Transaction Logging', () => this.testTransactionLogging());
    await this.runTest('Transaction History Retrieval', () => this.testTransactionHistory());
    await this.runTest('Transaction Enrichment', () => this.testTransactionEnrichment());

    // Milestone system
    await this.runTest('Milestone Detection', () => this.testMilestoneDetection());
    await this.runTest('Milestone Recording', () => this.testMilestoneRecording());

    // Streak system
    await this.runTest('Streak Calculation', () => this.testStreakCalculation());
    await this.runTest('Streak Point Awarding', () => this.testStreakPointAwarding());

    // Admin features
    await this.runTest('Admin Point Adjustment', () => this.testAdminPointAdjustment());
    await this.runTest('Transaction Reversal', () => this.testTransactionReversal());

    // Performance and edge cases
    await this.runTest('Large Transaction History', () => this.testLargeTransactionHistory());
    await this.runTest('Concurrent Points Awarding', () => this.testConcurrentPointsAwarding());

    this.printResults();
  }

  private async runTest(name: string, testFn: () => Promise<void>): Promise<void> {
    const startTime = Date.now();
    try {
      await testFn();
      const duration = Date.now() - startTime;
      this.results.push({ name, success: true, duration });
      console.log(`✅ ${name} (${duration}ms)`);
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      this.results.push({ name, success: false, error: errorMsg, duration });
      console.log(`❌ ${name} (${duration}ms): ${errorMsg}`);
    }
  }

  // Test methods
  private async testVotePointsCalculation(): Promise<void> {
    const calculation = await pointsService.calculateVotePoints(TEST_USER_ID, false);
    if (calculation.base_points !== 1 || calculation.total_points < 1) {
      throw new Error(`Expected base points 1, got ${calculation.base_points}`);
    }

    const calculationWithStreak = await pointsService.calculateVotePoints(TEST_USER_ID, true);
    if (calculationWithStreak.total_points < calculation.total_points) {
      throw new Error('Streak bonus should increase total points');
    }
  }

  private async testDecisionPointsCalculation(): Promise<void> {
    const createdCalc = await pointsService.calculateDecisionPoints(TEST_DECISION_ID, 'created');
    if (createdCalc.base_points !== 2) {
      throw new Error(`Expected 2 points for decision creation, got ${createdCalc.base_points}`);
    }

    const firstVoteCalc = await pointsService.calculateDecisionPoints(TEST_DECISION_ID, 'first_vote');
    if (firstVoteCalc.base_points !== 3) {
      throw new Error(`Expected 3 points for first vote, got ${firstVoteCalc.base_points}`);
    }
  }

  private async testBasicPointsAwarding(): Promise<void> {
    const currentPoints = await pointsService.getUserCurrentPoints(TEST_USER_ID);
    
    const result = await pointsService.awardPoints(
      TEST_USER_ID,
      5,
      'Test points award',
      'test-ref-1',
      'vote'
    );

    if (!result.success || result.points_awarded !== 5) {
      throw new Error(`Expected successful award of 5 points, got: ${JSON.stringify(result)}`);
    }

    const newPoints = await pointsService.getUserCurrentPoints(TEST_USER_ID);
    if (newPoints !== currentPoints + 5) {
      throw new Error(`Expected ${currentPoints + 5} points, got ${newPoints}`);
    }
  }

  private async testDuplicatePointsPrevention(): Promise<void> {
    // First award should succeed
    const result1 = await pointsService.awardPoints(
      TEST_USER_ID,
      3,
      'Test duplicate prevention',
      'test-ref-duplicate',
      'vote'
    );

    if (!result1.success) {
      throw new Error('First award should succeed');
    }

    // Second award with same reference should be prevented
    const result2 = await pointsService.awardPoints(
      TEST_USER_ID,
      3,
      'Test duplicate prevention',
      'test-ref-duplicate',
      'vote'
    );

    if (result2.success) {
      throw new Error('Duplicate award should be prevented');
    }
  }

  private async testTransactionLogging(): Promise<void> {
    const transaction = await pointsTransactionService.logTransaction({
      userId: TEST_USER_ID,
      points: 10,
      reason: 'Test transaction logging',
      category: TransactionCategory.VOTING,
      metadata: { test: true, timestamp: Date.now() }
    });

    if (!transaction.id || transaction.points !== 10) {
      throw new Error('Transaction logging failed or returned incorrect data');
    }
  }

  private async testTransactionHistory(): Promise<void> {
    const history = await pointsTransactionService.getUserTransactionHistory(TEST_USER_ID, {
      limit: 10
    });

    if (!Array.isArray(history.transactions)) {
      throw new Error('Transaction history should return array');
    }

    if (typeof history.total !== 'number' || typeof history.hasMore !== 'boolean') {
      throw new Error('Transaction history should include pagination info');
    }
  }

  private async testTransactionEnrichment(): Promise<void> {
    // Create a basic transaction first
    const transaction = await pointsTransactionService.logTransaction({
      userId: TEST_USER_ID,
      points: 5,
      reason: 'Test enrichment',
      referenceId: TEST_VOTE_ID,
      referenceType: 'vote',
      category: TransactionCategory.VOTING
    });

    const enriched = await pointsTransactionService.enrichTransaction(transaction);
    
    // Should have all original properties
    if (enriched.id !== transaction.id || enriched.points !== transaction.points) {
      throw new Error('Enriched transaction missing original properties');
    }
  }

  private async testMilestoneDetection(): Promise<void> {
    const result = await decisionMilestonesService.checkMilestones(TEST_DECISION_ID);
    
    if (!Array.isArray(result.milestonesReached) || typeof result.pointsAwarded !== 'number') {
      throw new Error('Milestone check should return proper structure');
    }
  }

  private async testMilestoneRecording(): Promise<void> {
    const stats = await decisionMilestonesService.getMilestoneStats(TEST_DECISION_ID);
    
    if (!Array.isArray(stats)) {
      throw new Error('Milestone stats should return array');
    }
  }

  private async testStreakCalculation(): Promise<void> {
    const stats = await streakSchedulerService.getUserStreakStats(TEST_USER_ID);
    
    if (typeof stats.current_streak !== 'number' || typeof stats.longest_streak !== 'number') {
      throw new Error('Streak stats should include numeric streak values');
    }
  }

  private async testStreakPointAwarding(): Promise<void> {
    // This would normally be called by the scheduler
    const result = await streakSchedulerService.calculateDailyStreaks();
    
    if (typeof result.usersProcessed !== 'number' || !Array.isArray(result.errors)) {
      throw new Error('Streak calculation should return proper result structure');
    }
  }

  private async testAdminPointAdjustment(): Promise<void> {
    const currentPoints = await pointsService.getUserCurrentPoints(TEST_USER_ID);
    
    const transaction = await pointsTransactionService.logTransaction({
      userId: TEST_USER_ID,
      points: -2,
      reason: 'Admin adjustment test',
      category: TransactionCategory.ADMIN,
      adminUserId: TEST_USER_ID,
      adminNote: 'Test adjustment'
    });

    if (transaction.points !== -2) {
      throw new Error('Admin adjustment should support negative points');
    }
  }

  private async testTransactionReversal(): Promise<void> {
    // Create transaction to reverse
    const transaction = await pointsTransactionService.logTransaction({
      userId: TEST_USER_ID,
      points: 7,
      reason: 'Points to be reversed',
      category: TransactionCategory.VOTING
    });

    // Reverse it
    const reversal = await pointsTransactionService.reverseTransaction(
      transaction.id,
      TEST_USER_ID,
      'Test reversal'
    );

    if (!reversal.id || reversal.points !== -7) {
      throw new Error('Transaction reversal failed or incorrect reversal points');
    }
  }

  private async testLargeTransactionHistory(): Promise<void> {
    // Test pagination with large limits
    const history = await pointsTransactionService.getUserTransactionHistory(TEST_USER_ID, {
      limit: 100
    });

    if (history.transactions.length > 100) {
      throw new Error('Should respect limit parameter');
    }
  }

  private async testConcurrentPointsAwarding(): Promise<void> {
    // Test concurrent point awards to ensure no race conditions
    const promises = Array.from({ length: 5 }, (_, i) => 
      pointsService.awardPoints(
        TEST_USER_ID,
        1,
        `Concurrent test ${i}`,
        `concurrent-${i}`,
        'vote'
      )
    );

    const results = await Promise.all(promises);
    const successCount = results.filter(r => r.success).length;
    
    if (successCount !== 5) {
      throw new Error(`Expected 5 successful concurrent awards, got ${successCount}`);
    }
  }

  private printResults(): void {
    console.log('\n📊 Test Results Summary');
    console.log('========================');
    
    const totalTests = this.results.length;
    const passedTests = this.results.filter(r => r.success).length;
    const failedTests = totalTests - passedTests;
    
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed: ${passedTests} ✅`);
    console.log(`Failed: ${failedTests} ❌`);
    
    const totalTime = this.results.reduce((sum, r) => sum + r.duration, 0);
    console.log(`Total Time: ${totalTime}ms`);
    
    if (failedTests > 0) {
      console.log('\n❌ Failed Tests:');
      this.results
        .filter(r => !r.success)
        .forEach(r => console.log(`  - ${r.name}: ${r.error}`));
    }
    
    console.log(`\n🎯 Success Rate: ${Math.round((passedTests / totalTests) * 100)}%`);
    
    if (passedTests === totalTests) {
      console.log('\n🎉 All tests passed! The points system is working correctly.');
    } else {
      console.log('\n⚠️  Some tests failed. Please review the errors above.');
      process.exit(1);
    }
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  const tester = new PointsSystemTester();
  tester.runAllTests().catch(error => {
    console.error('💥 Test suite failed to run:', error);
    process.exit(1);
  });
}

export { PointsSystemTester };