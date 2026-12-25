import axios from 'axios';
import { XMLParser } from 'fast-xml-parser';

// Plain HTTP on purpose: MNB answers 404 to SOAP calls over HTTPS (checked 2026-12-25)
const SOAP_URL = 'http://www.mnb.hu/arfolyamok.asmx';
const SOAP_ACTION_NS = 'http://www.mnb.hu/webservices/MNBArfolyamServiceSoap';

export interface MnbRateResult {
  currency: string;
  unit: number;
  rate: number;
  rateDate: string;
}

interface ParsedRate {
  '@_unit': string;
  '@_curr': string;
  '#text': string;
}

interface ParsedDay {
  '@_date': string;
  Rate?: ParsedRate | ParsedRate[];
}

interface ParsedRates {
  MNBExchangeRates: {
    Day?: ParsedDay | ParsedDay[];
  };
}

function subtractDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

// new Date() rolls 2025-02-30 over to March, so require an exact round trip
function isCalendarDate(dateStr: string): boolean {
  const d = new Date(dateStr);
  return !Number.isNaN(d.getTime()) && d.toISOString().split('T')[0] === dateStr;
}

// MNB publishes rates by Hungarian date, which is ahead of UTC by 1-2 hours
function todayInBudapest(): string {
  // The sv-SE locale formats dates as YYYY-MM-DD
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Budapest' }).format(new Date());
}

function buildSoapEnvelope(startDate: string, endDate: string, currency: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <GetExchangeRates xmlns="http://www.mnb.hu/webservices/">
      <startDate>${startDate}</startDate>
      <endDate>${endDate}</endDate>
      <currencyNames>${currency}</currencyNames>
    </GetExchangeRates>
  </soap:Body>
</soap:Envelope>`;
}

export async function getMnbRate(currency: string, date: string): Promise<MnbRateResult> {
  // The code is inserted into the SOAP XML, so only letters are allowed
  if (!/^[A-Za-z]{3}$/.test(currency)) {
    throw new Error(`Invalid currency code: "${currency}". Use three letters, e.g. USD.`);
  }

  if (!isCalendarDate(date)) {
    throw new Error(`Invalid date: ${date}`);
  }

  const today = todayInBudapest();
  if (date > today) {
    throw new Error(`Cannot fetch rate for a future date: ${date}`);
  }

  // Look back up to 7 days to handle weekends and public holidays
  const startDate = subtractDays(date, 7);
  const envelope = buildSoapEnvelope(startDate, date, currency.toUpperCase());

  const response = await axios.post(SOAP_URL, envelope, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: `${SOAP_ACTION_NS}/GetExchangeRates`,
    },
    timeout: 10_000,
  });

  const outerParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const outerDoc = outerParser.parse(response.data as string);

  // MNB uses the `s:` prefix; find keys regardless of namespace prefix
  const outerDocTyped = outerDoc as Record<string, Record<string, Record<string, Record<string, string>>>>;
  const envelopeKey = Object.keys(outerDocTyped).find(k => k.endsWith('Envelope'));
  const soapEnvelope = envelopeKey ? outerDocTyped[envelopeKey] : {};
  const bodyKey = Object.keys(soapEnvelope).find(k => k.endsWith('Body'));
  const body = bodyKey ? soapEnvelope[bodyKey] : {};

  const innerXml: string = body?.GetExchangeRatesResponse?.GetExchangeRatesResult ?? '';

  if (!innerXml) {
    throw new Error('Unexpected response structure from MNB service');
  }

  // parseTagValue: false keeps rates as strings; otherwise "400" becomes a number
  const innerParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    parseTagValue: false,
  });
  const parsed: ParsedRates = innerParser.parse(innerXml);
  const daysRaw = parsed?.MNBExchangeRates?.Day ?? [];
  const days: ParsedDay[] = Array.isArray(daysRaw) ? daysRaw : [daysRaw];

  // Sort descending by date, most recent first
  days.sort((a, b) => b['@_date'].localeCompare(a['@_date']));

  for (const day of days) {
    // For an unknown currency, MNB returns days without any Rate
    const rates: ParsedRate[] = [day.Rate ?? []].flat();
    const match = rates.find(r => r['@_curr'] === currency.toUpperCase());
    if (match) {
      return {
        currency: match['@_curr'],
        unit: parseInt(match['@_unit'], 10),
        rate: parseFloat(match['#text'].replace(',', '.')),
        rateDate: day['@_date'],
      };
    }
  }

  throw new Error(
    `No MNB rate found for currency "${currency}" on or before ${date}. ` +
    'Check that the currency code is valid (e.g. USD, EUR, GBP).'
  );
}
