import React, { useEffect, useState } from 'react';
import { loadPropertyEventIds, registerPropertyForEvent } from '../lib/data';

export default function PropertyEventRegistration({ property, events, role, userId, live, onRegistered, notify }) {
  const isAdmin = role === 'admin';
  const isOwner = property.ownerId === userId || (!live && !property.ownerId);
  const canRegister = isAdmin || isOwner;
  const [registeredIds, setRegisteredIds] = useState([]);
  const [eventId, setEventId] = useState('');
  const [loading, setLoading] = useState(live && canRegister);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!live || !canRegister) return;
    let cancelled = false;
    loadPropertyEventIds(property.id)
      .then((ids) => { if (!cancelled) setRegisteredIds(ids); })
      .catch((failure) => { if (!cancelled) setLoadError(failure.message || 'Unable to load property registrations.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [live, canRegister, property.id]);

  if (!canRegister) return null;

  const eligibleEvents = events.filter((event) => !event.isExternal && (isAdmin ||
    (['registered', 'attended'].includes(event.registrationStatus) &&
      event.status !== 'Cancelled' && event.raw?.status !== 'draft')));
  const isRegistered = (event) => registeredIds.includes(event.id) ||
    (!live && (event.demoRegisteredPropertyIds?.includes(property.id) ||
      (isOwner && event.selectedPropertyIds?.includes(property.id))));
  const selectedEvent = eligibleEvents.find((event) => event.id === eventId && !isRegistered(event));

  async function register(event) {
    event.preventDefault();
    if (!selectedEvent || saving) return;
    setError('');
    setSaving(true);
    try {
      if (live) await registerPropertyForEvent(property.id, selectedEvent.id);
      setRegisteredIds((current) => [...current, selectedEvent.id]);
      onRegistered(selectedEvent.id, property.id, isOwner);
      setEventId('');
      notify('Property registered for ' + selectedEvent.title);
    } catch (failure) {
      setError(failure.message || 'Unable to register this property.');
    } finally {
      setSaving(false);
    }
  }

  return <form className="property-event-registration" onSubmit={register}>
    <h3>Register property for a meeting or event</h3>
    <p>{isAdmin ? 'Choose a council meeting or event. This adds the property without changing anyone’s attendance.' : 'Choose a meeting or event where your attendance is confirmed.'}</p>
    {loadError ? <p className="modal-global-error" role="alert">{loadError}</p> : loading ? <p>Loading property registrations…</p> : eligibleEvents.length ? <>
      <div className="form-grid">
        <label className="full">Meeting or event
          <select value={eventId} onChange={(event) => { setEventId(event.target.value); setError(''); }} disabled={saving}>
            <option value="">Select a meeting or event</option>
            {eligibleEvents.map((event) => <option key={event.id} value={event.id} disabled={isRegistered(event)}>
              {event.title} · {event.date}{isRegistered(event) ? ' (already registered)' : ''}
            </option>)}
          </select>
        </label>
      </div>
      <button type="submit" className="button primary" disabled={saving || !selectedEvent}>{saving ? 'Registering…' : 'Register property'}</button>
      {error && <p className="modal-global-error" role="alert">{error}</p>}
    </> : <p>{isAdmin ? 'There are no council meetings or events to select.' : 'Register to attend through the calendar first. Pending payments do not qualify.'}</p>}
  </form>;
}
