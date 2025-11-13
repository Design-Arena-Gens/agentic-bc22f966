import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { parseCommand, GenerateAction } from '@/lib/commandParser';

export async function POST(req: NextRequest) {
  const { message } = await req.json();
  const key = process.env.OPENAI_API_KEY;

  // Try natural-language parsing via OpenAI if key present, else fallback to regex parser
  if (key) {
    try {
      const client = new OpenAI({ apiKey: key });
      const system = `You are a command parser for a video generator. Extract a structured action in JSON with keys: type ("generate"), prompt (string), duration (seconds, number), aspect ("16:9" or "9:16"). If not a generation request, respond with {"type":"none"}.`;
      const user = String(message);
      const resp = await client.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      });
      const content = resp.choices[0]?.message?.content || '{}';
      const parsed = JSON.parse(content);
      if (parsed?.type === 'generate' && parsed?.prompt && parsed?.duration && parsed?.aspect) {
        const action: GenerateAction = {
          type: 'generate',
          prompt: String(parsed.prompt),
          duration: Number(parsed.duration),
          aspect: parsed.aspect === '9:16' ? '9:16' : '16:9',
        };
        return NextResponse.json({ action });
      }
      return NextResponse.json({ action: { type: 'none' } });
    } catch (err) {
      // Fall through to local parser
    }
  }

  const local = parseCommand(String(message || ''));
  if (local) return NextResponse.json({ action: local });
  return NextResponse.json({ action: { type: 'none' } });
}
