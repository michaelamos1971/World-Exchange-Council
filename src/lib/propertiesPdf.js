import { boardPdfFilename, createBoardPdf } from './boardPdf.js';
import { motivationLabel } from './motivation.js';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const currencyValue = (value) => value == null || value === '' || !Number.isFinite(Number(value))
  ? '' : currency.format(Number(value));
const control = {
  owner: 'Owner', listed: 'Listed', option: 'Option',
  proposed_exchange: 'Proposed exchange', no_control: 'No control',
};

function propertyRows(property) {
  const debtUnknown = /Debt was not confirmed during PDF import\./i.test(property.description || '');
  const formatSize = (amount, label) => amount > 0 ? number.format(amount) + ' ' + label : '';
  const size = [formatSize(property.squareFeet, 'sq ft'), formatSize(property.acreage, 'acres')].filter(Boolean).join(' · ');

  return [
    ['Property', property.title],
    ['Address', property.address],
    ['Type', property.type],
    ['Owner', property.ownerName],
    ['Status', property.status],
    ['Market value', currencyValue(property.value)],
    ['Debt', debtUnknown ? 'Not confirmed' : currencyValue(property.debt)],
    ['Equity', debtUnknown ? 'Not verified' : property.value != null && property.debt != null
      ? currencyValue(Number(property.value) - Number(property.debt)) : ''],
    ['NOI', property.noi ? currencyValue(property.noi) : ''],
    ['Rent', property.rent ? currencyValue(property.rent) + (property.rentPeriod === 'annual' ? ' / year' : ' / month') : ''],
    ['Size', size || property.size],
    ['Zoning', property.zoning],
    ['Bedrooms', property.bedrooms],
    ['Bathrooms', property.bathrooms],
    ['Loading docks', property.loadingBayDoors],
    ['Roll-up doors', property.rollUpDoors],
    ['Tenants', property.tenantCount],
    ['Type of control', control[property.controlType]],
    ['Motivation', motivationLabel(property.motivation)],
    ['Description', property.description],
    ['Property website', property.websiteUrl],
  ].filter(([, value]) => value != null && value !== '' && value !== '—');
}

export function createPropertiesPdf(properties, event) {
  if (!properties.length) throw new Error('Select at least one property.');
  const title = 'Property details';
  const context = event || { title: 'Selected properties' };
  const tables = properties.map((property, index) => ({
    heading: 'Property ' + (index + 1) + ' of ' + properties.length,
    columns: [['Field', 0.27], ['Details', 0.73]],
    rows: propertyRows(property),
    newPage: index > 0,
  }));
  const pdf = createBoardPdf({ title, event: context, tables, orientation: 'portrait' });
  const filename = boardPdfFilename(properties.length === 1 ? properties[0].title : title, context);
  return { pdf, filename };
}
