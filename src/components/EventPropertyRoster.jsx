import { eventName, useEventParticipants } from '../lib/eventParticipantLabels';
import React, { useEffect, useState } from 'react';
import { loadEventPropertyRoster, registerPropertyForEvent, removeEventProperties } from '../lib/data';

export default function EventPropertyRoster({ event, properties, live, onChange, notify, demoParticipants }) {
  const participants = useEventParticipants(event.id, live, demoParticipants);
  const [registeredIds, setRegisteredIds] = useState(live ? [] : () => [
    ...new Set([...(event.selectedPropertyIds || []), ...(event.demoRegisteredPropertyIds || [])]),
  ]);
  const [codes, setCodes] = useState({});
  const [propertyId, setPropertyId] = useState('');
  const [loading, setLoading] = useState(live);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    loadEventPropertyRoster(event.id)
      .then((rows) => {
        if (cancelled) return;
        setRegisteredIds(rows.map((row) => row.property_id));
        setCodes(Object.fromEntries(rows.map((row) => [row.property_id, row.display_code])));
        setLoadError('');
      })
      .catch((failure) => { if (!cancelled) setLoadError(failure.message || 'Unable to load registered properties.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [event, live]);

  const registered = new Set(registeredIds);
  const byId = new Map(properties.map((property) => [property.id, property]));
  const available = properties.filter((property) => !registered.has(property.id))
    .sort((first, second) => first.title.localeCompare(second.title));
  const locked = loading || busy || Boolean(loadError);

  async function add(eventSubmit) {
    eventSubmit.preventDefault();
    const property = byId.get(propertyId);
    if (locked || !property || registered.has(propertyId)) return;
    setBusy(true);
    setError('');
    try {
      if (live) await registerPropertyForEvent(propertyId, event.id);
      setRegisteredIds((current) => [...new Set([...current, propertyId])]);
      onChange({ added: property });
      setPropertyId('');
      notify('Property registered for ' + event.title);
    } catch (failure) {
      setError(failure.message || 'Unable to register this property.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (locked) return;
    const property = byId.get(id);
    const message = id
      ? 'Remove ' + (property?.title || 'this property') + ' from ' + event.title + '?'
      : 'Remove all properties from ' + event.title + '? Attendance registrations will stay in place.';
    if (!window.confirm(message)) return;
    setBusy(true);
    setError('');
    try {
      const removed = live ? await removeEventProperties(event.id, id) : id ? [id] : registeredIds;
      setRegisteredIds((current) => id ? current.filter((registeredId) => registeredId !== id) : []);
      onChange({ removed: id ? [id] : [...new Set([...removed, ...registeredIds])] });
      notify(id ? 'Property removed from this event' : 'All properties removed from this event');
    } catch (failure) {
      setError(failure.message || 'Unable to remove the properties.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="event-property-roster" aria-label="Event properties" aria-busy={busy || loading}>
    <div className="event-property-roster-heading">
      <h3>Event properties</h3>
      {registeredIds.length > 0 && <button type="button" className="button secondary event-property-remove" disabled={locked} onClick={() => remove()}>Remove all properties</button>}
    </div>
    <p>Manage which properties are presented at this event. Owner attendance and payments stay the same.</p>
    {loadError ? <p className="modal-global-error" role="alert">{loadError}</p> : loading ? <p>Loading registered properties…</p> : <>
      <form onSubmit={add} className="event-property-add form-grid">
        <label className="full">Property to register
          <select value={propertyId} disabled={locked || !available.length} onChange={(eventChange) => setPropertyId(eventChange.target.value)}>
            <option value="">{available.length ? 'Select a property' : 'No additional properties available'}</option>
            {available.map((property) => <option key={property.id} value={property.id}>{[property.title, eventName(participants, property.ownerId, property.ownerName), property.address].filter(Boolean).join(' · ')}</option>)}
          </select>
        </label>
        <button className="button primary" type="submit" disabled={locked || !propertyId}>Register property</button>
      </form>
      <h4>Registered properties ({registeredIds.length})</h4>
      {registeredIds.length ? <ul className="event-property-list">
        {registeredIds.map((id) => {
          const property = byId.get(id);
          return <li key={id}>
            <div><strong>{codes[id] ? codes[id] + ' · ' : ''}{property?.title || 'Property record'}</strong>{property?.ownerName && <small>{eventName(participants, property.ownerId, property.ownerName)}</small>}</div>
            <button type="button" className="button secondary event-property-remove" disabled={locked} onClick={() => remove(id)} aria-label={'Remove ' + (property?.title || 'property')}>Remove</button>
          </li>;
        })}
      </ul> : <p>No properties are registered for this event.</p>}
      {error && <p className="modal-global-error" role="alert">{error}</p>}
    </>}
  </section>;
}
