import { boardPdfFilename, createBoardPdf } from './boardPdf.js';
import { calculateOfferComparison } from './offer.js';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const amount = (value) => value == null ? 'Not specified' : currency.format(value);

export function createExchangeOfferPdf(offer, event) {
  const title = 'Exchange offer';
  const reportEvent = event || { title: 'Private negotiation' };
  const date = offer.createdAt ? new Date(offer.createdAt).toLocaleDateString('en-US') : '';
  const { oursEquity, theirsEquity, oursBoot, theirsBoot } = calculateOfferComparison(offer.offeredAsset, offer.requestedAsset);
  const pdf = createBoardPdf({
    title,
    event: reportEvent,
    orientation: 'portrait',
    tables: [
      {
        heading: 'Private offer',
        columns: [['Field', 0.26], ['Details', 0.74]],
        rows: [
          ['Offer ID', offer.id],
          ['Status', offer.status],
          ...(date ? [['Created', date]] : []),
          ['Proposed boot', amount(offer.boot)],
        ],
      },
      {
        columns: [['Terms', 0.22], ['Offered', 0.39], ['Requested', 0.39]],
        rows: [
          ['Participant', offer.from, offer.to],
          ['Asset', offer.offered, offer.requested],
          ['Value', amount(offer.offeredAsset?.value), amount(offer.requestedAsset?.value)],
          ['Debt', amount(offer.offeredAsset?.debt), amount(offer.requestedAsset?.debt)],
          ['Equity', amount(oursEquity), amount(theirsEquity)],
          ['Boot to add', amount(oursBoot), amount(theirsBoot)],
          ['Notes', offer.oursNotes, offer.theirsNotes],
        ],
      },
    ],
  });
  return { pdf, filename: boardPdfFilename(title + ' ' + offer.id.slice(0, 8), reportEvent) };
}
