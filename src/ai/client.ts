import Anthropic from '@anthropic-ai/sdk';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { z } from 'zod';

const client = new Anthropic();

export const MODEL = 'claude-sonnet-4-6';

export async function callClaude<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T>,
  maxTokens = 2048,
): Promise<T> {
  const jsonSchema = zodToJsonSchema(schema, { $refStrategy: 'none' });
  // Remove $schema meta key — Anthropic rejects it
  const { $schema: _omit, ...inputSchema } = jsonSchema as Record<string, unknown>;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system: systemPrompt,
    tools: [
      {
        name: 'structured_output',
        description: 'Return the structured result.',
        input_schema: inputSchema as Anthropic.Tool['input_schema'],
      },
    ],
    tool_choice: { type: 'tool', name: 'structured_output' },
    messages: [{ role: 'user', content: userPrompt }],
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error(`Claude output truncated — increase maxTokens (currently ${maxTokens})`);
  }

  const toolUse = response.content.find((b) => b.type === 'tool_use');
  if (!toolUse || toolUse.type !== 'tool_use') {
    throw new Error(`Claude returned no tool_use block (stop_reason: ${response.stop_reason})`);
  }

  return schema.parse(toolUse.input) as T;
}
