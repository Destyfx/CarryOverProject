import { NextRequest, NextResponse } from 'next/server';
import {
  extractGeminiErrorMessage,
  GEMINI_MODEL,
  getGeminiClient,
} from '@/lib/gemini';

interface DefineGoalRequest {
  title2026: string;
  whatHelped?: string;
  whatGotInTheWay?: string;
  mode: 'questions' | 'suggest';
  answers?: Array<{ question: string; answer: string }>;
  todayDate: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as DefineGoalRequest;
    const rawGoal = (body.title2026 || '').trim();
    if (!rawGoal) {
      return NextResponse.json(
        { error: 'Please share a goal or broad intention first.' },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();

    if (body.mode === 'questions') {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction:
          'You are a warm, calm, practical planning guide for Carryover by Destiny Eze. Help someone turn a broad intention into a clear, realistic 2027 goal without guilt or hustle language. Use plain, kind English. Never lecture. Return exactly 3 short, easy-to-answer clarifying questions that help nail down a specific outcome, comfortable pace, and realistic timing.',
        input: [
          `Broad goal or intention: "${rawGoal}"`,
          body.whatHelped ? `What helped in 2026: "${body.whatHelped}"` : '',
          body.whatGotInTheWay
            ? `What got in the way in 2026: "${body.whatGotInTheWay}"`
            : '',
          `Current date: ${body.todayDate || '2026-12-31'}`,
        ]
          .filter(Boolean)
          .join('\n'),
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: { type: 'string' },
                description:
                  'Exactly 3 short, warm questions (under 14 words each) to make the goal concrete.',
              },
              gentleNote: {
                type: 'string',
                description: 'One reassuring sentence explaining why sharpening the goal helps.',
              },
            },
            required: ['questions', 'gentleNote'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      return NextResponse.json(parsed);
    }

    // mode === 'suggest'
    const qaText = (body.answers || [])
      .filter((item) => item.answer.trim())
      .map((item) => `Q: ${item.question}\nA: ${item.answer.trim()}`)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are a warm, calm, practical planning guide for Carryover by Destiny Eze. Turn a broad intention and short answers into one concrete, measurable, realistic 2027 goal outcome with a sensible deadline (YYYY-MM-DD in 2027). Plain, kind language only — no hype, no guilt, no corporate jargon.',
      input: [
        `Original goal or intention: "${rawGoal}"`,
        body.whatHelped ? `What helped in 2026: "${body.whatHelped}"` : '',
        body.whatGotInTheWay
          ? `What got in the way in 2026: "${body.whatGotInTheWay}"`
          : '',
        qaText ? `User answers:\n${qaText}` : 'User did not add extra answers; suggest a modest, realistic starter outcome.',
        `Today: ${body.todayDate || '2026-12-31'}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            suggestedOutcome: {
              type: 'string',
              description:
                'One clear, specific, achievable 2027 outcome sentence starting with an action or finished state.',
            },
            suggestedDeadline: {
              type: 'string',
              description: 'Realistic target deadline in YYYY-MM-DD format within 2027.',
            },
            rationale: {
              type: 'string',
              description:
                'One or two calm sentences explaining why this scope and date feel sustainable.',
            },
          },
          required: ['suggestedOutcome', 'suggestedDeadline', 'rationale'],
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
