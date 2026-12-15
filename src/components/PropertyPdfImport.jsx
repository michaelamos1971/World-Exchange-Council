import React, { useEffect, useRef, useState } from 'react';
import { importPdfProperty, loadUsers } from '../lib/data';
import { validateNewUser } from '../lib/newUser';
import { motivationOptions } from '../lib/motivation';
import { parsePropertyPdf } from '../lib/propertyPdfImport';
import { propertyTypes } from '../lib/propertyTypes';

const propertyFields = [
  ['title', 'Property title', { required: true, maxLength: 200 }, 'full'],
  ['address', 'Street address', { required: true, maxLength: 300 }, 'full'],
  ['city', 'City', { required: true, maxLength: 100 }],
  ['state', 'State or province code', { required: true, maxLength: 2 }],
  ['postalCode', 'ZIP or postal code', { maxLength: 12 }],
  ['value', 'Market value', { type: 'number', required: true, min: 0, step: '.01' }],
  ['debt', 'Debt (leave blank if unknown)', { type: 'number', min: 0, step: '.01' }],
  ['noi', 'Net operating income', { type: 'number', step: '.01' }],
  ['acreage', 'Acreage', { type: 'number', min: 0, step: '.0001' }],
  ['squareFeet', 'Square feet', { type: 'number', min: 0, step: '.01' }],
  ['zoning', 'Zoning', { maxLength: 200 }],
  ['websiteUrl', 'Property website', { maxLength: 2048 }, 'full'],
  ['listingName', 'Listing agent name', { maxLength: 200 }, 'full'],
  ['listingEmail', 'Listing agent email', { maxLength: 254, type: 'email' }],
  ['listingPhone', 'Listing agent phone', { maxLength: 40 }],
];

function requiredPropertyFields(draft) {
  const { title, subtype, address, city, state, value } = draft;
  if (!title?.trim() || !address?.trim() || !city?.trim() ||
      !/^[a-z]{2}$/i.test(state?.trim()) || !propertyTypes.includes(subtype) ||
      value === '' || value == null || !Number.isFinite(Number(value)) || Number(value) < 0) {
    throw new Error('Review the title, type, street address, city, two-letter state, and market value.');
  }
  for (const field of ['debt', 'noi', 'acreage', 'squareFeet']) {
    if (draft[field] && (!Number.isFinite(Number(draft[field])) || (field !== 'noi' && Number(draft[field]) < 0))) {
      throw new Error('Review the financial and size fields. Use nonnegative values for debt, acreage and area.');
    }
  }
  const website = draft.websiteUrl?.trim();
  let websiteUrl = '';
  if (website) {
    try {
      const url = new URL(website.startsWith('www.') ? 'https://' + website : website);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
      websiteUrl = url.href;
    } catch {
      throw new Error('Use an http or https address for the website.');
    }
  }
  const fields = propertyFields.map(([name]) => name)
    .concat(['subtype', 'description', 'controlType', 'motivation']);
  return { ...Object.fromEntries(fields.map((name) => [name, draft[name] || ''])), websiteUrl };
}

function PropertyDraft({ row, members, events, onChange, onRemove, onCopy, initiallyOpen, busy }) {
  const field = (key) => row[key] ?? '';
  const change = (key, value) => onChange({ [key]: value, reviewed: false });
  return <details className="pdf-import-card" open={initiallyOpen || undefined}>
    <summary>
      <strong>{row.title || row.fileName}</strong>
      <span>{row.saved ? 'Imported' : row.error ? 'Needs attention' : row.reviewed ? 'Ready to import' : 'Review required'}</span>
    </summary>
    <p className="pdf-import-source">{row.fileName}</p>
    {row.saved ? <p role="status">Saved to {row.saved.ownerName || 'the selected member'}’s property portfolio{row.eventId ? ' and registered for the selected event' : ''}.</p> : <>
      {row.readWarning && <p className="pdf-import-warning">{row.readWarning} You can fill in the fields below.</p>}
      {row.reviewParcels && <p className="pdf-import-warning">This PDF may cover multiple parcels or quote a price per lot. Confirm which parcel and price this record represents. Copy the draft if you need another property from the same PDF.</p>}
      {(row.ownerHint || row.contactName || row.contactEmail) && <div className="pdf-import-source-info">
        {row.ownerHint && <p><strong>Owner named in PDF</strong> {row.ownerHint}</p>}
        {(row.contactName || row.contactEmail || row.contactPhone) && <p><strong>Listed contact</strong> {[row.contactName, row.contactEmail, row.contactPhone].filter(Boolean).join(' · ')}</p>}
      </div>}
      <fieldset disabled={busy}>
        <legend>Property details</legend>
        <div className="form-grid">
          {propertyFields.map(([key, label, attrs, className]) => <label className={className} key={key}>{label}<input {...attrs} value={field(key)} onChange={(event) => change(key, event.target.value)} /></label>)}
          <label>Property type<select required value={field('subtype')} onChange={(event) => change('subtype', event.target.value)}><option value="">Select property type</option>{propertyTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
          <label>Type of control<select value={field('controlType')} onChange={(event) => change('controlType', event.target.value)}><option value="">Not specified</option><option value="owner">Owner</option><option value="listed">Listed</option><option value="option">Option</option><option value="proposed_exchange">Proposed exchange</option><option value="no_control">No control</option></select></label>
          <label className="full">Motivation<select value={field('motivation')} onChange={(event) => change('motivation', event.target.value)}><option value="">Not rated</option>{motivationOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label className="full">Description and notes<textarea maxLength={11500} value={field('description')} onChange={(event) => change('description', event.target.value)} /></label>
        </div>
        <p className="field-note">Unknown debt is flagged in the property notes. The existing property screen uses $0 as a placeholder, so the calculated equity needs verification.</p>
      </fieldset>
      <fieldset disabled={busy}>
        <legend>Member portfolio and event</legend>
        <div className="form-grid">
          <label className="full">Portfolio owner<select value={field('ownerChoice')} onChange={(event) => change('ownerChoice', event.target.value)}>
            <option value="">Confirm which member should receive this property</option>
            <option value="new">Create a new member</option>
            {members.map((member) => <option key={member.id} value={member.id}>{member.fullName} · {member.email}</option>)}
          </select></label>
          {row.ownerChoice === 'new' && <>
            {row.contactEmail && <div className="full"><button className="button secondary" type="button" onClick={() => onChange({
              ownerName: row.contactName || row.ownerName, ownerEmail: row.contactEmail, ownerPhone: row.contactPhone, reviewed: false,
            })}>Use listed contact as portfolio member</button><p className="field-note">Use this only if the contact should receive this property.</p></div>}
            <label>Member name<input value={field('ownerName')} maxLength={200} onChange={(event) => change('ownerName', event.target.value)} /></label>
            <label>Member email<input type="email" value={field('ownerEmail')} maxLength={254} onChange={(event) => change('ownerEmail', event.target.value)} /></label>
            <label>Phone<input type="tel" value={field('ownerPhone')} maxLength={40} onChange={(event) => change('ownerPhone', event.target.value)} /></label>
            <label>Initial password<input type="password" autoComplete="new-password" value={field('password')} onChange={(event) => change('password', event.target.value)} /></label>
            <p className="field-note full">For a new account, use at least 12 characters and share the password privately. No email is sent. If another draft in this batch creates the same member first, this property can use that account.</p>
          </>}
          <label className="full">Register property for an event or meeting<select value={field('eventId')} onChange={(event) => change('eventId', event.target.value)}><option value="">No event for now</option>{events.map((event) => <option key={event.id} value={event.id}>{event.title} · {event.date}</option>)}</select></label>
        </div>
      </fieldset>
      {row.error && <p role="alert" className="modal-global-error">{row.error}</p>}
      <div className="pdf-import-row-actions">
        <label><input type="checkbox" checked={Boolean(row.reviewed)} disabled={busy} onChange={(event) => onChange({ reviewed: event.target.checked, error: '' })} /> Reviewed and ready to import</label>
        {row.reviewParcels && <button className="button secondary" type="button" disabled={busy} onClick={onCopy}>Copy draft</button>}
        <button className="button secondary" type="button" disabled={busy} onClick={onRemove}>Remove draft</button>
      </div>
    </>}
  </details>;
}

export default function PropertyPdfImport({ events, defaultEventId, live, demoMembers, onImported, notify, onClose }) {
  const dialog = useRef(null);
  const [rows, setRows] = useState([]);
  const [members, setMembers] = useState(live ? [] : demoMembers);
  const [loadingMembers, setLoadingMembers] = useState(live);
  const [directoryError, setDirectoryError] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const chosenEvents = events.filter((event) => !event.isExternal);

  useEffect(() => {
    const modal = dialog.current;
    const previousFocus = document.activeElement;
    modal.showModal();
    return () => {
      modal.close();
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    if (!live) return;
    let current = true;
    loadUsers()
      .then((users) => { if (current) setMembers(users.filter((user) => user.isActive)); })
      .catch((error) => { if (current) setDirectoryError(error.message || 'Unable to load the member directory.'); })
      .finally(() => { if (current) setLoadingMembers(false); });
    return () => { current = false; };
  }, [live]);

  const close = () => { if (!busy) onClose(); };
  function update(id, changes) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...changes } : row));
  }

  async function pickFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (busy || !files.length) return;
    if (files.length > 20 || rows.length + files.length > 20) {
      setMessage('Add up to 20 PDF drafts at a time.');
      return;
    }
    setBusy('reading');
    setMessage('');
    try {
      const { readPropertyPdf } = await import('../lib/readPropertyPdf');
      const drafts = [];
      for (const file of files) {
        const draft = { id: crypto.randomUUID(), fileName: file.name, ownerChoice: '', eventId: defaultEventId || '', reviewed: false };
        if (!/\.pdf$/i.test(file.name) || file.size > 10 * 1024 * 1024) {
          drafts.push({ ...draft, readWarning: 'Choose a PDF no larger than 10 MB to read extracted details.' });
          continue;
        }
        try {
          const values = parsePropertyPdf(await readPropertyPdf(file));
          const ownerEmail = values.ownerEmail.toLowerCase();
          const match = ownerEmail && members.find((member) => member.email?.toLowerCase() === ownerEmail);
          const sameContact = (ownerEmail && ownerEmail === values.contactEmail.toLowerCase()) ||
            (values.ownerName && values.ownerName.toLowerCase() === values.contactName.toLowerCase());
          drafts.push({
            ...draft, ...values, ownerChoice: match?.id || '',
            listingName: sameContact ? '' : values.contactName.slice(0, 200),
            listingEmail: sameContact ? '' : values.contactEmail.slice(0, 254),
            listingPhone: sameContact ? '' : values.contactPhone.slice(0, 40),
          });
        } catch (error) {
          drafts.push({ ...draft, readWarning: error.message || 'Unable to extract this PDF.' });
        }
      }
      setRows((current) => [...current, ...drafts]);
    } catch {
      setMessage('The PDF reader could not start. Refresh the page and try again.');
    } finally {
      setBusy('');
    }
  }

  async function importReviewed() {
    if (busy) return;
    const queue = rows.filter((row) => row.reviewed && !row.saved);
    if (!queue.length) return;
    const byEmail = new Map(members.map((member) => [member.email?.toLowerCase(), member]));
    const justCreated = new Set();
    setBusy('saving');
    setMessage('');
    let imported = 0;

    for (const row of queue) {
      update(row.id, { error: '' });
      try {
        const property = requiredPropertyFields(row);
        let ownerId = row.ownerChoice;
        let newMember;
        let owner = members.find((member) => member.id === ownerId);
        if (ownerId === 'new') {
          const email = row.ownerEmail?.trim().toLowerCase();
          owner = byEmail.get(email);
          if (owner && !justCreated.has(email)) throw new Error('This email already belongs to an active member. Select them from the owner list.');
          ownerId = owner?.id;
          if (!ownerId) newMember = validateNewUser({
            fullName: row.ownerName, email: row.ownerEmail, mobilePhone: row.ownerPhone, password: row.password,
          });
        } else if (!ownerId) {
          throw new Error('Confirm which member should receive this property.');
        }

        if (row.eventId && !chosenEvents.some((event) => event.id === row.eventId)) {
          throw new Error('Choose an available council event.');
        }
        const saved = live ? await importPdfProperty({ id: row.id, property, ownerId, newMember, eventId: row.eventId }) : {
          ...property, id: row.id, ownerId: ownerId || crypto.randomUUID(), ownerName: owner?.fullName || newMember.fullName,
          type: property.subtype, status: 'Draft', addressLine1: property.address,
          demoListingContact: { listingName: property.listingName, listingEmail: property.listingEmail, listingPhone: property.listingPhone },
          address: [property.address, property.city, property.state].join(', '),
          value: Number(property.value), debt: Number(property.debt), noi: Number(property.noi),
        };
        if (newMember) {
          const email = newMember.email;
          const member = { id: saved.ownerId, fullName: saved.ownerName || newMember.fullName, email, isActive: true };
          justCreated.add(email);
          byEmail.set(email, member);
          setMembers((current) => current.some((item) => item.id === member.id) ? current : [...current, member]);
        }
        update(row.id, { saved, password: '', error: '' });
        onImported(saved, row.eventId);
        imported += 1;
      } catch (error) {
        update(row.id, { error: error.message || 'Could not import this property.' });
      }
    }

    if (imported) notify(imported + (imported === 1 ? ' property imported' : ' properties imported'));
    setMessage(imported + ' of ' + queue.length + ' reviewed drafts imported.' + (imported < queue.length ? ' Correct the flagged drafts to retry.' : ''));
    setBusy('');
  }

  const readyCount = rows.filter((row) => row.reviewed && !row.saved).length;
  return <dialog ref={dialog} className="modal pdf-import-dialog" aria-labelledby="pdf-import-title" onCancel={(event) => { event.preventDefault(); close(); }}>
    <h2 id="pdf-import-title">Import property PDFs</h2>
    <p>Choose one or more PDFs, then review the property details and confirm the portfolio owner before saving. Each PDF starts as one draft.</p>
    <label className="pdf-import-picker">Property PDFs <input type="file" accept=".pdf,application/pdf" multiple disabled={Boolean(busy) || loadingMembers} onChange={pickFiles} /></label>
    <p className="field-note">Up to 20 drafts, 10 MB and 30 pages per PDF. Scanned PDFs without selectable text can be entered manually.</p>
    {loadingMembers && <p role="status">Loading the member directory…</p>}
    {directoryError && <p role="alert" className="modal-global-error">{directoryError} Close this window and try again.</p>}
    {busy === 'reading' && <p role="status">Reading PDF files…</p>}
    {message && <p role="status">{message}</p>}
    {rows.map((row, index) => <PropertyDraft key={row.id} row={row} initiallyOpen={index === 0} busy={Boolean(busy)}
      members={members} events={chosenEvents} onChange={(changes) => update(row.id, changes)}
      onRemove={() => setRows((current) => current.filter((draft) => draft.id !== row.id))}
      onCopy={() => {
        if (rows.length >= 20) { setMessage('Add up to 20 PDF drafts at a time.'); return; }
        setRows((current) => [...current, { ...row, id: crypto.randomUUID(), reviewed: false, password: '', error: '' }]);
      }} />)}
    <div className="modal-actions">
      <button className="button secondary" type="button" disabled={Boolean(busy)} onClick={close}>Close</button>
      <button className="button primary" type="button" disabled={!readyCount || Boolean(busy) || loadingMembers || Boolean(directoryError)}
        onClick={importReviewed}>{busy === 'saving' ? 'Importing…' : 'Import reviewed (' + readyCount + ')'}</button>
    </div>
  </dialog>;
}
