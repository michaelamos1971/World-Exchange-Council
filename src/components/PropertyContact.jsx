import { formatEventName } from '../lib/eventParticipantLabels';
import React, { useEffect, useState } from 'react';
import { loadPropertyContact, savePropertyListingContact } from '../lib/data';

const emptyContact = { listingName: '', listingEmail: '', listingPhone: '' };
const allowEmail = /^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/;

export default function PropertyContact({ property, live, edit = false, onSaved, notify, ownerEventNumber }) {
  const [contact, setContact] = useState(live ? null : {
    ownerName: property.ownerName,
    ...emptyContact,
    ...property.demoListingContact,
  });
  const [draft, setDraft] = useState(property.demoListingContact || emptyContact);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(live);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!live) return;
    let current = true;
    loadPropertyContact(property.id)
      .then((details) => {
        if (!current) return;
        setContact(details);
        if (details) setDraft({
          listingName: details.listingName || '',
          listingEmail: details.listingEmail || '',
          listingPhone: details.listingPhone || '',
        });
      })
      .catch((failure) => { if (current) setError(failure.message || 'Unable to load this property’s contact.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [live, property.id]);

  const hasListing = Boolean(contact?.listingName || contact?.listingEmail || contact?.listingPhone);
  const name = hasListing ? contact.listingName : contact?.ownerName || property.ownerName;
  const email = hasListing ? contact.listingEmail : contact?.ownerEmail;
  const phone = hasListing ? contact.listingPhone : contact?.ownerPhone;
  const phoneLink = phone?.replace(/[^\d+]/g, '');
  const fields = {
    listingName: draft.listingName.trim(),
    listingEmail: draft.listingEmail.trim(),
    listingPhone: draft.listingPhone.trim(),
  };
  const changed = Object.keys(fields).some((key) => fields[key] !== (contact?.[key] || ''));

  async function submit(event) {
    event.preventDefault();
    if (!contact || saving || !changed) return;
    setError('');
    if (fields.listingEmail && !allowEmail.test(fields.listingEmail)) {
      setError('Enter a valid listing agent email.');
      return;
    }
    setSaving(true);
    try {
      if (live) await savePropertyListingContact(property.id, fields);
      else onSaved?.(fields);
      setContact((current) => ({ ...current, ...fields }));
      notify('Property contact saved');
    } catch (failure) {
      setError(failure.message || 'Unable to save the listing agent.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="property-contact" aria-label="Property contact">
    <h3>Property contact</h3>
    {loading && <p role="status">Loading contact details…</p>}
    {error && <p className="modal-global-error" role="alert">{error}</p>}
    {!loading && <>
      <p><strong>{hasListing ? 'Listing agent' : 'Owner'}</strong>{name ? ' · ' + (hasListing ? name : formatEventName(name, ownerEventNumber)) : ''}</p>
      {(email || phone) ? <div className="property-contact-links">
        {email && (allowEmail.test(email) ? <a href={'mailto:' + encodeURIComponent(email).replace('%40', '@')}>{email}</a> : <span>{email}</span>)}
        {phone && (phoneLink ? <a href={'tel:' + phoneLink}>{phone}</a> : <span>{phone}</span>)}
      </div> : !error && <p>No email or phone on file.</p>}
    </>}
    {edit && contact && <form onSubmit={submit}>
      <p>Leave the listing agent fields blank to show the owner’s profile contact.</p>
      <div className="form-grid">
        <label className="full">Listing agent name<input maxLength={200} value={draft.listingName} disabled={saving} onChange={(event) => setDraft({ ...draft, listingName: event.target.value })} /></label>
        <label>Listing agent email<input type="email" maxLength={254} value={draft.listingEmail} disabled={saving} onChange={(event) => setDraft({ ...draft, listingEmail: event.target.value })} /></label>
        <label>Listing agent phone<input type="tel" maxLength={40} value={draft.listingPhone} disabled={saving} onChange={(event) => setDraft({ ...draft, listingPhone: event.target.value })} /></label>
      </div>
      <button type="submit" className="button secondary" disabled={saving || !changed}>{saving ? 'Saving…' : 'Save listing agent'}</button>
    </form>}
  </section>;
}
