import { test, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { getMnbRate } from '../src/clients/mnb';

const escapeXml = (xml: string) => xml.replace(/</g, '&lt;').replace(/>/g, '&gt;');

let post: ReturnType<typeof mock.method>;

// Fakes the MNB SOAP response: the rates XML is escaped inside the result element
function mockMnbResponse(rateText: string) {
  mockMnbDays(`<Day date="2025-03-14"><Rate unit="1" curr="EUR">${rateText}</Rate></Day>`);
}

function mockMnbDays(days: string) {
  const inner = `<MNBExchangeRates>${days}</MNBExchangeRates>`;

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

test('rejects a currency code that is not three letters without calling MNB', async () => {
  mockMnbResponse('400,5');

  for (const currency of ['A<B', 'A&B', 'EU', 'EURO', 'E1R']) {
    await assert.rejects(getMnbRate(currency, '2025-03-14'), /invalid currency/i);
  }
  assert.equal(post.mock.callCount(), 0);
});

test('accepts a lowercase currency code', async () => {
  mockMnbResponse('400,5');

  const result = await getMnbRate('eur', '2025-03-14');

  assert.equal(result.currency, 'EUR');
});

// MNB answers an unknown code with days that contain no Rate element
test('suggests checking the code for an unknown currency', async () => {
  mockMnbDays('<Day date="2025-03-14" /><Day date="2025-03-13" />');

  await assert.rejects(getMnbRate('XYZ', '2025-03-14'), /check that the currency code/i);
});

test('suggests checking the code when MNB returns no days', async () => {
  mockMnbDays('');

  await assert.rejects(getMnbRate('XYZ', '2025-03-14'), /check that the currency code/i);
});
