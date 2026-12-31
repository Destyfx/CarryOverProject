import { NextRequest, NextResponse } from 'next/server';
import {
  extractGeminiErrorMessage,
  GEMINI_MODEL,
  getGeminiClient,
} from '@/lib/gemini';

interface RegenerateItemRequest {
  itemType: 'milestone' | 'weeklyTarget' | 'todayStep';
  goalOutcome: string;
  goalDeadline: string;
  weeklyHours: number;
  constraints?: string;
  currentItem: {
    title: string;
    outcome?: string;
    month?: string;
    weekStart?: string;
    hours?: number;
    durationMinutes?: number;
  };
  userPreference?: string;
  contextNotes?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RegenerateItemRequest;
    const ai = getGeminiClient();

    const maxHours = Math.max(0.5, Number(body.weeklyHours) || 2);

    const schema =
      body.itemType === 'milestone'
        ? {
            type: 'object',
            properties: {
              title: { type: 'string' },
              outcome: { type: 'string' },
              estimatedHours: { type: 'number' },
            },
            required: ['title', 'outcome', 'estimatedHours'],
          }
        : body.itemType === 'weeklyTarget'
          ? {
              type: 'object',
              properties: {
                title: { type: 'string' },
                hours: { type: 'number' },
              },
              required: ['title', 'hours'],
            }
          : {
              type: 'object',
              properties: {
                title: { type: 'string' },
                durationMinutes: { type: 'number' },
              },
              required: ['title', 'durationMinutes'],
            };

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are a kind, practical planner for Carryover by Destiny Eze. Suggest a fresh, calmer, concrete alternative for a single piece of a 2027 plan. Respect the weekly hour budget strictly. Plain English, zero guilt, zero fluff.',
      input: [
        `Item to replace: ${body.itemType}`,
        `Overall goal: "${body.goalOutcome}" (by ${body.goalDeadline})`,
        `Weekly time budget: ${maxHours} hrs/week`,
        body.constraints ? `Constraints: "${body.constraints}"` : '',
        `Current item: "${body.currentItem.title}"${
          body.currentItem.outcome ? ` — ${body.currentItem.outcome}` : ''
        }`,
        body.currentItem.month ? `Month: ${body.currentItem.month}` : '',
        body.currentItem.weekStart ? `Week of: ${body.currentItem.weekStart}` : '',
        body.userPreference
          ? `User asked to adjust it like this: "${body.userPreference}"`
          : 'Suggest a simpler, more approachable alternative.',
        body.contextNotes ? `Extra context: ${body.contextNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    if (body.itemType === 'weeklyTarget' && typeof parsed.hours === 'number') {
      parsed.hours = Number(
        Math.max(0.5, Math.min(maxHours, parsed.hours)).toFixed(1)
      );
    }
    if (body.itemType === 'todayStep' && typeof parsed.durationMinutes === 'number') {
      parsed.durationMinutes = Math.max(
        10,
        Math.min(60, Math.round(parsed.durationMinutes))
      );
    }

    return NextResponse.json(parsed);
  } catch (err) {
    const { message, status } = extractGeminiErrorMessage(err);
    return NextResponse.json({ error: message }, { status });
  }
}
