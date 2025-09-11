import { NextApiRequest, NextApiResponse } from 'next';
import { streakSchedulerService } from '../../lib/services/StreakSchedulerService';

/**
 * POST /api/cron/daily-streaks
 * Vercel cron job endpoint for daily streak calculations
 * Should be called once per day at midnight
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Verify this is a legitimate cron request
  const authHeader = req.headers.authorization;
  const cronSecret = process.env.CRON_SECRET;

  if (!authHeader || !authHeader.startsWith('Bearer ') || !cronSecret) {
    return res.status(401).json({ error: 'Unauthorized - Invalid or missing cron secret' });
  }

  const token = authHeader.replace('Bearer ', '');
  if (token !== cronSecret) {
    return res.status(401).json({ error: 'Unauthorized - Invalid cron secret' });
  }

  try {
    console.log('[Cron] Starting daily streak calculation job...');
    const startTime = Date.now();

    const result = await streakSchedulerService.calculateDailyStreaks();

    const executionTime = Date.now() - startTime;
    console.log(`[Cron] Daily streak calculation completed in ${executionTime}ms`);

    // Log summary for monitoring
    console.log('[Cron] Streak calculation summary:', {
      usersProcessed: result.usersProcessed,
      streaksUpdated: result.streaksUpdated,
      pointsAwarded: result.pointsAwarded,
      bonusesAwarded: result.bonusesAwarded,
      errorCount: result.errors.length,
      executionTime
    });

    res.status(200).json({
      success: true,
      message: 'Daily streak calculation completed successfully',
      summary: {
        usersProcessed: result.usersProcessed,
        streaksUpdated: result.streaksUpdated,
        pointsAwarded: result.pointsAwarded,
        bonusesAwarded: result.bonusesAwarded,
        errorCount: result.errors.length,
        executionTime
      },
      errors: result.errors.length > 0 ? result.errors : undefined
    });

  } catch (error) {
    console.error('[Cron] Daily streak calculation failed:', error);
    
    res.status(500).json({
      success: false,
      error: 'Daily streak calculation failed',
      message: error instanceof Error ? error.message : 'Unknown error occurred',
      timestamp: new Date().toISOString()
    });
  }
}