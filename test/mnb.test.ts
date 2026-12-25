import { test, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { getMnbRate } from '../src/clients/mnb';

const escapeXml = (xml: string) => xml.replace(/</g, '&lt;').replace(/>/g, '&gt;');

let post: ReturnType<typeof mock.method>;

// Fakes the MNB SOAP response: the rates XML is escaped inside the result element
function mockMnbResponse(rateText: string) {
  const inner =
    '<MNBExchangeRates><Day date="2025-03-14">' +
    `<Rate unit="1" curr="EUR">${rateText}</Rate>` +
    '</Day></MNBExchangeRates>';

  const soap =
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body>' +
    '<GetExchangeRatesResponse xmlns="http://www.mnb.hu/webservices/">' +
    `<GetExchangeRatesResult>${escapeXml(inner)}</GetExchangeRatesResult>` +
    '</GetExchangeRatesResponse></s:Body></s:Envelope>';

  post = mock.method(axios, 'post', async () => ({ data: soap }));
}

afterEach(() => mock.restoreAll());

test('parses a rate with a comma decimal separator', async () => {
  mockMnbResponse('400,5');

  const result = await getMnbRate('EUR', '2025-03-14');

  assert.equal(result.rate, 400.5);
});

test('parses a whole-number rate', async () => {
  mockMnbResponse('400');

  const result = await getMnbRate('EUR', '2025-03-14');

  assert.equal(result.rate, 400);
});

test('rejects a day that does not exist without calling MNB', async () => {
  mockMnbResponse('400,5');

  await assert.rejects(getMnbRate('EUR', '2025-02-30'), /invalid date/i);
  assert.equal(post.mock.callCount(), 0);
});

test('rejects a month that does not exist with a clear error', async () => {
  mockMnbResponse('400,5');

  await assert.rejects(getMnbRate('EUR', '2025-00-10'), /invalid date/i);
  assert.equal(post.mock.callCount(), 0);
});

test('accepts a leap day', async () => {
  mockMnbResponse('400,5');

  const result = await getMnbRate('EUR', '2024-02-29');

  assert.equal(result.rate, 400.5);
});
