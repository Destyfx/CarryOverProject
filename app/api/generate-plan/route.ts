import { NextRequest, NextResponse } from 'next/server';
import {
  extractGeminiErrorMessage,
  GEMINI_MODEL,
  getGeminiClient,
} from '@/lib/gemini';

interface GeneratePlanRequest {
  outcome: string;
  deadline: string;
  startingPoint: string;
  weeklyHours: number;
  constraints: string;
  whatHelped?: string;
  whatGotInTheWay?: string;
  todayDate: string;
  planningStartWeek: string; // Monday ISO
  availableWeeks: number;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as GeneratePlanRequest;
    const outcome = (body.outcome || '').trim();
    const deadline = (body.deadline || '').trim();
    const weeklyHours = Math.max(0.5, Math.min(40, Number(body.weeklyHours) || 2));
    const availableWeeks = Math.max(1, Math.min(52, Number(body.availableWeeks) || 12));
    const availableTotalHours = Number((weeklyHours * availableWeeks).toFixed(1));

    if (!outcome || !deadline) {
      return NextResponse.json(
        { error: 'Please define a specific outcome and deadline first.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: `You are a calm, kind, realistic 2027 goal planner for Carryover by Destiny Eze.
Rules you must follow:
1. Plain, kind, everyday language. Never use guilt, hustle slogans, streaks, "overdue", or shaming language.
2. Respect the user's real available time strictly: total weekly hours per week = ${weeklyHours}, available weeks until deadline = ${availableWeeks}, total available hours ≈ ${availableTotalHours}.
3. Honestly estimate the total hours realistically needed to reach the outcome from the starting point.
4. If estimatedTotalHours > availableTotalHours * 1.1 (or the deadline feels rushed given constraints), set isRealistic to false, explain kindly why in realism.summary, and provide BOTH a realistic suggestedDeadline (YYYY-MM-DD in 2027 or early 2028) AND a smaller suggestedScope (trimmed outcome that WOULD fit the original deadline).
5. Even if it is tight, keep the generated monthly milestones and weekly targets scaled to fit <= ${weeklyHours} hrs/week. Never schedule more than ${weeklyHours} hours in any single week.
6. Generate 1 milestone per month covering from the planning start month up to the deadline month (minimum 2, maximum 12 milestones). Each milestone needs a stable id like "m-1", "m-2", etc., month as "YYYY-MM", title, outcome, and estimatedHours.
7. Generate 4 to 6 concrete weekly targets for the first 4–6 weeks starting at ${body.planningStartWeek} (stepping by 7 days each week: Monday ISO dates YYYY-MM-DD). Each weekly target links to a valid milestoneId from milestones, and its hours MUST be <= ${weeklyHours}.
8. Generate exactly ONE small, calm next step for today (${body.todayDate}), between 15 and 45 minutes, that builds gentle momentum without feeling overwhelming.
9. Take what helped and what got in the way in 2026 seriously when shaping the milestones and today's step.`,
      input: [
        `Specific 2027 outcome: "${outcome}"`,
        `Target deadline: ${deadline}`,
        `Starting point today: "${body.startingPoint || 'Starting from the beginning'}"`,
        `Weekly time budget: ${weeklyHours} hours per week`,
        `Available weeks between ${body.planningStartWeek} and ${deadline}: ${availableWeeks} weeks (${availableTotalHours} total available hours)`,
        `Constraints & life context: "${body.constraints || 'No special constraints noted'}"`,
        body.whatHelped ? `What helped in 2026: "${body.whatHelped}"` : '',
        body.whatGotInTheWay ? `What got in the way in 2026: "${body.whatGotInTheWay}"` : '',
        `Today's date: ${body.todayDate}`,
      ]
        .filter(Boolean)
        .join('\n'),
      generation_config: { thinking_level: 'medium' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            realism: {
              type: 'object',
              properties: {
                isRealistic: { type: 'boolean' },
                summary: { type: 'string' },
                suggestedDeadline: { type: 'string' },
                suggestedScope: { type: 'string' },
                estimatedTotalHours: { type: 'number' },
              },
              required: ['isRealistic', 'summary', 'estimatedTotalHours'],
            },
            milestones: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  month: { type: 'string', description: 'YYYY-MM' },
                  title: { type: 'string' },
                  outcome: { type: 'string' },
                  estimatedHours: { type: 'number' },
                },
                required: ['id', 'month', 'title', 'outcome', 'estimatedHours'],
              },
            },
            weeklyTargets: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  milestoneId: { type: 'string' },
                  weekStart: { type: 'string', description: 'Monday ISO YYYY-MM-DD' },
                  title: { type: 'string' },
                  hours: { type: 'number' },
                },
                required: ['id', 'milestoneId', 'weekStart', 'title', 'hours'],
              },
            },
            todayStep: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                durationMinutes: { type: 'number' },
              },
              required: ['title', 'durationMinutes'],
            },
          },
          required: ['realism', 'milestones', 'weeklyTargets', 'todayStep'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');

    // Normalize IDs & enforce time cap safety on the server
    const milestones = (Array.isArray(parsed.milestones) ? parsed.milestones : []).map(
      (m: Record<string, unknown>, idx: number) => ({
        id: String(m.id || `m-${idx + 1}`),
        month: String(m.month || '2027-01').slice(0, 7),
        title: String(m.title || `Step ${idx + 1}`),
        outcome: String(m.outcome || ''),
        estimatedHours: Math.max(1, Number(m.estimatedHours) || weeklyHours * 2),
        done: false,
      })
    );

    const validMilestoneIds = new Set(milestones.map((m: { id: string }) => m.id));
    const fallbackMilestoneId = milestones[0]?.id || 'm-1';

    const weeklyTargets = (
      Array.isArray(parsed.weeklyTargets) ? parsed.weeklyTargets : []
    ).map((w: Record<string, unknown>, idx: number) => ({
      id: String(w.id || `w-${idx + 1}`),
      milestoneId: validMilestoneIds.has(String(w.milestoneId))
        ? String(w.milestoneId)
        : fallbackMilestoneId,
      weekStart: String(w.weekStart || body.planningStartWeek),
      title: String(w.title || 'Focused progress session'),
      hours: Number(
        Math.max(0.5, Math.min(weeklyHours, Number(w.hours) || weeklyHours)).toFixed(1)
      ),
      done: false,
    }));

    const todayStep = {
      id: `today-${Date.now().toString(36)}`,
      targetId: weeklyTargets[0]?.id,
      date: body.todayDate,
      title: String(parsed.todayStep?.title || 'Write down a calm first step for this goal'),
      durationMinutes: Math.max(
        10,
        Math.min(60, Math.round(Number(parsed.todayStep?.durationMinutes) || 20))
      ),
      done: false,
    };

    const estimatedTotalHours = Math.max(
      1,
      Math.round(Number(parsed.realism?.estimatedTotalHours) || availableTotalHours)
    );

    const isRealistic =
      Boolean(parsed.realism?.isRealistic) &&
      estimatedTotalHours <= availableTotalHours * 1.15;

    return NextResponse.json({
      startingPoint: body.startingPoint || '',
      weeklyHours,
      constraints: body.constraints || '',
      generatedAt: new Date().toISOString(),
      realism: {
        isRealistic,
        summary: String(
          parsed.realism?.summary ||
            (isRealistic
              ? 'This pace fits comfortably inside your available weekly hours.'
              : 'This deadline looks a bit tight for your available weekly hours.')
        ),
        suggestedDeadline: parsed.realism?.suggestedDeadline
          ? String(parsed.realism.suggestedDeadline)
          : undefined,
        suggestedScope: parsed.realism?.suggestedScope
          ? String(parsed.realism.suggestedScope)
          : undefined,
        estimatedTotalHours,
        availableTotalHours,
      },
      milestones,
      weeklyTargets,
      todayStep,
    });
  } catch (err) {
    const { message, status } = extractGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
