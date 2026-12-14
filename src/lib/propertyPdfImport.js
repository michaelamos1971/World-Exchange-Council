const labels = {
  title: 'property name|property title|title',
  type: 'property type|type',
  description: 'property description|description',
  address: 'property address|address',
  city: 'city',
  state: 'state',
  postal: 'zip(?: code)?|postal code',
  value: 'market value|asking price|value',
  debt: String.raw`loan\s*[/&]\s*debt|mortgage|debt`,
  equity: 'equity',
  loanDetails: 'loan details',
  noi: 'gross income or noi|net operating income|noi',
  cap: 'cap rate',
  acreage: 'acreage|acres',
  squareFeet: 'square footage|square feet|sq\\.? ft\\.?',
  zoning: 'zoning',
  benefits: 'benefits to new owner',
  sought: 'benefits sought',
  control: 'type of control|control',
  expiration: 'expiration',
  ownerEmail: '(?:property )?owner[’\x27]?(?:s)? e-?mail',
  ownerPhone: '(?:property )?owner[’\x27]?(?:s)? (?:mobile |cell )?phone',
  owner: 'property owner|owner name|owner',
  contribution: 'can add',
  motivation: String.raw`motivation(?:\s*\([^)]*\))?`,
  remarks: 'remarks|notes',
  website: 'website(?: address| url)?',
  contact: 'counselor|listing agent|contact(?: name)?|broker',
  phone: 'phone|telephone|mobile phone',
  email: 'e-?mail',
  date: 'date uploaded',
  parcel: 'parcel(?: ids?| numbers?)?',
};
// Field labels are parsed as data. PDF text is never treated as commands.
const names = Object.entries(labels);
const expression = names.map(([key, label]) => '(?<' + key + '>' + label + ')').join('|');
const fieldsPattern = new RegExp('(?:^|\\n)\\s*(?:' + expression + ')\\s*:', 'gi');
const emailPattern = /[^\s<>;,]+@[^\s<>;,]+\.[^\s<>;,]+/;
const blank = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const numeric = (value) => {
  const match = /^\s*\$?\s*([\d,]+(?:\.\d+)?)(?=\s|$)/.exec(value);
  return match ? match[1].replace(/,/g, '') : '';
};

export const importPropertyTypes = [
  'Commercial', 'Apartments', 'Multifamily 2–4 units', 'Residential', 'Residential · SFH',
  'Residential · Townhome', 'Residential · Condo', 'Land · Residential', 'Land · Commercial', 'Land · Unrestricted',
];

export function parsePropertyPdf(text) {
  text = text.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ');
  const matches = [...text.matchAll(fieldsPattern)];
  const fields = Object.create(null);
  matches.forEach((match, index) => {
    const key = names.find(([name]) => match.groups[name] !== undefined)[0];
    const end = matches[index + 1]?.index ?? text.length;
    if (!fields[key]) fields[key] = blank(text.slice(match.index + match[0].length, end));
  });

  const preamble = text.slice(0, matches[0]?.index ?? 0).split('\n').map(blank).filter(Boolean);
  const presenterIndex = preamble.findIndex((line) => /^presented by\b/i.test(line));
  const presenter = presenterIndex >= 0 ? blank(preamble[presenterIndex].replace(/^presented by/i, '')) : '';
  const lastHeader = preamble.slice(0, presenterIndex).map((line) => /(?:https?:\/\/|www\.)/i.test(line)).lastIndexOf(true);
  const heading = presenterIndex >= 0 ? preamble.slice(Math.max(lastHeader + 1, presenterIndex - 3), presenterIndex).join(' ') : '';
  const address = fields.address || '';
  const location = /^(.+?),\s*([^,]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)(.*)$/i.exec(address);
  const ownerHint = fields.owner || '';
  const ownerName = ownerHint.replace(/\s*\([^)]*\)\s*$/, '');
  const contactName = fields.contact || presenter;
  const contactEmail = fields.email?.match(emailPattern)?.[0] || '';
  const sameContact = Boolean(ownerName && contactName && ownerName.toLowerCase() === contactName.toLowerCase());
  const parcel = fields.parcel || (location?.[5] || '').replace(/^\s*[;,]\s*/, '');
  const type = fields.type || '';
  let subtype = importPropertyTypes.find((option) => option.toLowerCase() === type.toLowerCase()) || '';
  if (!subtype && /\bland\b/i.test(type) && /residential use/i.test(fields.description || '')) subtype = 'Land · Residential';
  const details = [
    fields.description,
    parcel && 'Parcel information: ' + parcel,
    fields.value && 'Source value: ' + fields.value,
    fields.loanDetails && 'Loan details: ' + fields.loanDetails,
    fields.benefits && 'Benefits to new owner: ' + fields.benefits,
    fields.sought && 'Benefits sought: ' + fields.sought,
    fields.remarks && 'Remarks: ' + fields.remarks,
  ].filter(Boolean).join('\n\n');
  return {
    title: (fields.title || heading).slice(0, 200),
    subtype,
    address: location?.[1] || address,
    city: fields.city || location?.[2] || '',
    state: (fields.state || location?.[3] || '').toUpperCase(),
    postalCode: fields.postal || location?.[4] || '',
    value: numeric(fields.value || ''),
    debt: numeric((fields.debt || '').replace(/\s+equity:.*$/i, '')),
    noi: numeric(fields.noi || ''),
    acreage: numeric(fields.acreage || ''),
    squareFeet: numeric(fields.squareFeet || ''),
    zoning: fields.zoning || '',
    websiteUrl: (fields.website || '').match(/(?:https?:\/\/|www\.)[^\s]+/i)?.[0] || '',
    controlType: /\blist(?:ed|ing)\b/i.test(fields.control || '') ? 'listed' :
      /^(?:owner|owned)$/i.test(fields.control || '') ? 'owner' : '',
    motivation: /^(10|[1-9])\b/.exec(fields.motivation || '')?.[1] || '',
    description: details,
    ownerHint, ownerName,
    ownerEmail: fields.ownerEmail?.match(emailPattern)?.[0] || (sameContact ? contactEmail : ''),
    ownerPhone: fields.ownerPhone || (sameContact ? fields.phone || '' : ''),
    contactName, contactEmail, contactPhone: fields.phone || '',
    reviewParcels: /\bper\b.*\blot\b/i.test(fields.value || '') || /\bparcels\b/i.test(parcel),
  };
}
