import { NextRequest, NextResponse } from 'next/server';
import {
  extractGeminiErrorMessage,
  GEMINI_MODEL,
  getGeminiClient,
} from '@/lib/gemini';

interface ActiveGoalSnapshot {
  id: string;
  outcome: string;
  deadline: string;
  weeklyHours: number;
  milestones: Array<{
    id: string;
    month: string;
    title: string;
    outcome: string;
    done: boolean;
  }>;
  weeklyTargets: Array<{
    id: string;
    milestoneId: string;
    weekStart: string;
    title: string;
    hours: number;
    done: boolean;
  }>;
  todayStep?: {
    title: string;
    durationMinutes: number;
    done: boolean;
  };
}

interface CheckInRequest {
  whatGotDone: string;
  whatShifted: string;
  hoursNextWeek: number;
  energyLevel: 'steady' | 'lighter' | 'stretched';
  nextWeekStart: string;
  todayDate: string;
  activeGoals: ActiveGoalSnapshot[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CheckInRequest;
    const activeGoals = Array.isArray(body.activeGoals) ? body.activeGoals : [];
    if (activeGoals.length === 0) {
      return NextResponse.json(
        { error: 'Please create at least one goal plan before checking in.' },
        { status: 400 }
      );
    }

    const totalHoursNextWeek = Math.max(
      0.5,
      Math.min(40, Number(body.hoursNextWeek) || 3)
    );

    const ai = getGeminiClient();

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: `You are a gentle, grounded weekly check-in guide for Carryover by Destiny Eze.
Your job is to listen to how the week went and kindly adjust the remaining 2027 plan so it still fits the user's real life.
Rules:
1. Warm, plain language. Never shame, scold, mention streaks, or call anything "overdue" or "failed".
2. Acknowledge real progress (even tiny steps or honest rest).
3. Distribute next week's target hours across all active goals so their combined weekly target hours for ${body.nextWeekStart} do NOT exceed ${totalHoursNextWeek} hours total.
4. If energyLevel is "lighter" or "stretched", shrink scope or shift a milestone forward by 1 month (YYYY-MM) kindly rather than piling tasks up.
5. For every goal you adjust, return:
   - goalId (exact match from input)
   - goalTitle (short readable name)
   - reason (one calm sentence explaining the change)
   - updatedWeeklyHours (optional number, proportional share of next week's hours)
   - updatedTodayStep ({ title, durationMinutes } — one gentle 15–40 min step for ${body.todayDate})
   - milestoneShifts (array of { milestoneId, newMonth, newTitle?, newOutcome? } — only include milestones that genuinely benefit from moving or trimming)
   - weeklyTargetUpdates (include a concrete target for weekStart "${body.nextWeekStart}", either updating an existing targetId or omitting targetId to add a fresh one, using a valid milestoneId from that goal).`,
      input: [
        `Today: ${body.todayDate}`,
        `Next week Monday: ${body.nextWeekStart}`,
        `Total hours available next week across all goals: ${totalHoursNextWeek}`,
        `Energy heading into next week: ${body.energyLevel}`,
        `What got done this week: "${body.whatGotDone || 'A quieter week / still finding rhythm'}"`,
        `What shifted or got in the way: "${body.whatShifted || 'Nothing major noted'}"`,
        `Active goals and remaining plans:\n${JSON.stringify(activeGoals, null, 2)}`,
      ].join('\n\n'),
      generation_config: { thinking_level: 'medium' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: {
              type: 'string',
              description:
                '2–3 calm, encouraging sentences reflecting the week and summarizing the gentle adjustments.',
            },
            proposals: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  goalId: { type: 'string' },
                  goalTitle: { type: 'string' },
                  reason: { type: 'string' },
                  updatedWeeklyHours: { type: 'number' },
                  updatedTodayStep: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      durationMinutes: { type: 'number' },
                    },
                    required: ['title', 'durationMinutes'],
                  },
                  milestoneShifts: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        milestoneId: { type: 'string' },
                        newMonth: { type: 'string' },
                        newTitle: { type: 'string' },
                        newOutcome: { type: 'string' },
                      },
                      required: ['milestoneId', 'newMonth'],
                    },
                  },
                  weeklyTargetUpdates: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        targetId: { type: 'string' },
                        milestoneId: { type: 'string' },
                        weekStart: { type: 'string' },
                        title: { type: 'string' },
                        hours: { type: 'number' },
                      },
                      required: ['milestoneId', 'weekStart', 'title', 'hours'],
                    },
                  },
                },
                required: [
                  'goalId',
                  'goalTitle',
                  'reason',
                  'milestoneShifts',
                  'weeklyTargetUpdates',
                ],
              },
            },
          },
          required: ['summary', 'proposals'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    return NextResponse.json(parsed);
  } catch (err) {
    const { message, status } = extractGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
