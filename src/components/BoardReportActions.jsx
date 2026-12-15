import React, { useState } from 'react';
import { loadEventAttendeeEmails } from '../lib/data';

export default function BoardReportActions({ title, event, makeTables, disabled, live, trailingAction }) {
  const [pdfBusy, setPdfBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [recipients, setRecipients] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const busy = disabled || pdfBusy || emailBusy;

  async function download() {
    setError('');
    setPdfBusy(true);
    try {
      const { boardPdfFilename, createBoardPdf } = await import('../lib/boardPdf');
      const report = createBoardPdf({ title, event, tables: await makeTables() });
      report.save(boardPdfFilename(title, event));
    } catch (failure) {
      setError(failure.message || 'Unable to download the PDF.');
    } finally {
      setPdfBusy(false);
    }
  }

  async function prepareEmail() {
    setError('');
    setCopied(false);
    setEmailBusy(true);
    setRecipients(null);
    try {
      setRecipients(await loadEventAttendeeEmails(event.id));
    } catch (failure) {
      setError(failure.message || 'Unable to load this event’s attendee emails.');
    } finally {
      setEmailBusy(false);
    }
  }

  async function copyRecipients() {
    try {
      await navigator.clipboard.writeText(recipients.join(', '));
      setCopied(true);
    } catch {
      setError('Copy the addresses from the Bcc field below.');
    }
  }

  if (!event) return null;
  const subject = title + ' - ' + event.title;
  const mailto = recipients?.length
    ? 'mailto:?bcc=' + recipients.map(encodeURIComponent).join(',') +
      '&subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent('Hello,\n\nPlease see the attached ' + title + ' report for ' + event.title + '.\n\nWorld Exchange Council')
    : '';

  return <section className="board-report-tools" aria-label={title + ' report'}>
    <div className="board-report-actions">
      <button className="button secondary" type="button" disabled={busy} onClick={download}>{pdfBusy ? 'Creating PDF…' : 'Download PDF'}</button>
      {live && <button className="button secondary" type="button" disabled={busy} onClick={prepareEmail}>{emailBusy ? 'Loading attendees…' : 'Email registered attendees'}</button>}
      {trailingAction && <div className="board-report-trailing">{trailingAction}</div>}
    </div>
    {error && <p role="alert">{error}</p>}
    {recipients?.length === 0 && <p role="status">No confirmed attendees with email addresses were found for this event.</p>}
    {recipients?.length > 0 && <>
      <p>{recipients.length} attendee {recipients.length === 1 ? 'address' : 'addresses'} ready for Bcc. Download the report and attach it to your draft before sending.</p>
      <div className="board-report-actions">
        {mailto.length <= 1800 && <a className="button secondary" href={mailto}>Open email draft</a>}
        <button className="button secondary" type="button" onClick={copyRecipients}>{copied ? 'Bcc copied' : 'Copy Bcc addresses'}</button>
      </div>
      <label className="board-report-bcc">Bcc addresses<textarea readOnly value={recipients.join(', ')} rows={2} /></label>
    </>}
  </section>;
}
