import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { getMnbRate } from '../clients/mnb.js';

const shape = {
  currency: z.string().regex(/^[A-Za-z]{3}$/, 'Currency must be three letters, e.g. USD')
    .describe('ISO 4217 currency code, e.g. USD, EUR, GBP'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
    .describe('Date in YYYY-MM-DD format'),
};

export function registerMnbRateTool(server: McpServer): void {
  // @ts-ignore — TS2589: MCP SDK 1.29 + Zod 3.25 type inference depth bug
  server.registerTool(
    'get_mnb_rate',
    {
      description:
        'Returns the official MNB (Magyar Nemzeti Bank) exchange rate for a currency on a given date. ' +
        'If the date falls on a weekend or public holiday, the last available business day rate is returned.',
      inputSchema: shape,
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
