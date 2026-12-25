import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getMnbRate } from '../clients/mnb.js';

const DESCRIPTION = [
  'Get the official MNB exchange rate of one foreign currency in HUF for a given date.',
  'Some currencies are quoted per 100 units (e.g. JPY), so the response also gives the value of 1 unit.',
  'MNB publishes rates on business days only. For a weekend, holiday or not-yet-published day, ' +
    'the latest earlier rate (up to 7 days back) is returned, and "Rate date" shows its day.',
  'Dates after the current date in Hungary are rejected. HUF is the base currency, so don\'t pass it. ' +
    'For a rate between two foreign currencies, call once for each and divide the 1-unit values.',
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

export function registerMnbRateTool(server: McpServer): void {
  // @ts-ignore — TS2589: MCP SDK 1.29 + Zod 3.25 type inference depth bug
  server.registerTool(
    'get_mnb_rate',
    {
      title: 'Get MNB exchange rate',
      description: DESCRIPTION,
      inputSchema: shape,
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
        const hufAmount = result.rate / result.unit;
        const lines = [
          `Currency: ${result.currency}`,
          `Rate date: ${result.rateDate}${result.rateDate !== date ? ` (requested: ${date})` : ''}`,
          `Rate: ${result.rate} HUF / ${result.unit} ${result.currency}`,
          `1 ${result.currency} = ${hufAmount.toFixed(4)} HUF`,
        ];
        return { content: [{ type: 'text', text: lines.join('\n') }] };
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
