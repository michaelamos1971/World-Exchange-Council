import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePropertyPdf } from '../src/lib/propertyPdfImport.js';

test('extracts wrapped listing details and keeps the owner and listing agent separate', () => {
  const result = parsePropertyPdf([
    'Marketing session', 'https://example.test', 'Oak Circle Land |',
    'Residential Potential', 'Presented by Casey Agent',
    'Type: Land', 'Description: Property designated for', 'residential use.',
    'Address: Oak Circle, North Port, FL 34288; parcels 100 and 101',
    'Value: $24,900 asking price per lot', 'Loan/debt: Unknown Equity: Unknown',
    'Owner: Sample Land Group (confirm by parcel)', 'Control: Exclusive listing',
    'Motivation (1-10): Not rated', 'Counselor: Casey Agent', 'Phone: 555-0100',
    'Email: casey@example.test',
  ].join('\n'));

  assert.equal(result.title, 'Oak Circle Land | Residential Potential');
  assert.equal(result.address, 'Oak Circle');
  assert.equal(result.city, 'North Port');
  assert.equal(result.state, 'FL');
  assert.equal(result.postalCode, '34288');
  assert.equal(result.subtype, 'Land · Residential');
  assert.equal(result.value, '24900');
  assert.equal(result.debt, '');
  assert.equal(result.motivation, '');
  assert.equal(result.ownerName, 'Sample Land Group');
  assert.equal(result.ownerEmail, '');
  assert.equal(result.contactEmail, 'casey@example.test');
  assert.equal(result.reviewParcels, true);
});

test('uses explicitly labelled owner details and retains known zero debt', () => {
  const result = parsePropertyPdf([
    'Property name: Cedar House', 'Type: Residential', 'Value: $100,000',
    'Loan/debt: $0', 'Owner: Pat Owner', 'Owner email: pat@example.test',
    'Owner phone: 555-0140', 'Email: agent@example.test', 'Motivation (1-10): 4 - Flexible',
  ].join('\n'));
  assert.equal(result.ownerEmail, 'pat@example.test');
  assert.equal(result.ownerPhone, '555-0140');
  assert.equal(result.debt, '0');
  assert.equal(result.motivation, '4');
});
