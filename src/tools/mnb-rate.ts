import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getMnbRate } from '../clients/mnb.js';

const DESCRIPTION = [
  'Get the official MNB exchange rate of one foreign currency in HUF for a given date.',
  'The rate is the HUF price of "unit" units of the currency, and some currencies are quoted per 100 units ' +
    '(e.g. JPY), so 1 unit of the currency = rate / unit HUF.',
  'MNB publishes rates on business days only. For a weekend, holiday or not-yet-published day, ' +
    'the latest earlier rate (up to 7 days back) is returned, and "rateDate" shows its day.',
  'Dates after the current date in Hungary are rejected. HUF is the base currency, so don\'t pass it. ' +
    'For a rate between two foreign currencies, call once for each and divide their rate / unit values.',
].join('\n');

const shape = {
  currency: z.string().regex(/^[A-Za-z]{3}$/, 'Currency must be three letters, e.g. USD')
    .describe('Three-letter ISO 4217 code of the foreign currency, e.g. USD, EUR, GBP. Case-insensitive, not HUF.'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD, e.g. 2025-03-14')
    .describe(
      'The calendar date you need the rate for, as YYYY-MM-DD (e.g. 2025-03-14). ' +
      'It can\'t be later than the current date in Hungary (Europe/Budapest time zone).'
    ),
};

const outputShape = {
  currency: z.string().describe('ISO 4217 code of the foreign currency, in upper case.'),
  requestedDate: z.string().describe('The date that was asked for, as YYYY-MM-DD.'),
  rateDate: z.string().describe(
    'The day the rate belongs to, as YYYY-MM-DD. Earlier than requestedDate if MNB has no rate for that day.'
  ),
  rate: z.number().describe('Official MNB rate: the price of "unit" units of the currency in HUF.'),
  unit: z.number().int().describe('Number of currency units the rate is quoted for, e.g. 1 or 100.'),
};

export function registerMnbRateTool(server: McpServer): void {
  // @ts-ignore — TS2589: MCP SDK 1.29 + Zod 3.25 type inference depth bug
  server.registerTool(
    'get_mnb_rate',
    {
      title: 'Get MNB exchange rate',
      description: DESCRIPTION,
      inputSchema: shape,
      outputSchema: outputShape,
      // Only reads from the external MNB service
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const { currency, date } = args as { currency: string; date: string };
      try {
        const result = await getMnbRate(currency, date);
        const output = {
          currency: result.currency,
          requestedDate: date,
          rateDate: result.rateDate,
          rate: result.rate,
          unit: result.unit,
        };
        // The same JSON as text, for clients that don't read structured content
        return {
          content: [{ type: 'text', text: JSON.stringify(output) }],
          structuredContent: output,
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
          content: [{ type: 'text', text: `Error: ${message}` }],
          isError: true,
        };
      }
    }
  );
}
