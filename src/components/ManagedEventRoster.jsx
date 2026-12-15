import React, { useEffect, useState } from 'react';
import { loadEventOperationsRoster } from '../lib/data';

export default function ManagedEventRoster({ event, live, demoRoster, onOpenEvent }) {
  const [roster, setRoster] = useState(live ? [] : demoRoster);
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!live) return;
    let current = true;
    loadEventOperationsRoster(event.id)
      .then((rows) => { if (current) setRoster(rows); })
      .catch((failure) => { if (current) setError(failure.message || 'Unable to load the registration roster.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [event.id, live]);

  return <section className="panel admin-table-panel" aria-busy={loading}>
    <div className="panel-heading">
      <div><p className="eyebrow">Registration roster</p><h2>{event.title}</h2><p>{event.date} · Capacity {event.capacity}</p></div>
      <button type="button" className="button secondary" onClick={() => onOpenEvent(event)}>Open event details</button>
    </div>
    {error ? <div className="empty-table" role="alert">{error}</div> : loading ? <div className="empty-table" role="status">Loading registrations…</div>
      : roster.length ? <div className="table-wrap"><table>
        <thead><tr><th>#</th><th>Participant</th><th>Registration</th><th>Payment</th></tr></thead>
        <tbody>{roster.map((item) => <tr key={item.id || item.number}>
          <td>{item.number || '—'}</td><td>{item.name}</td><td>{item.status}</td><td>{item.payment}</td>
        </tr>)}</tbody>
      </table></div> : <div className="empty-table">No registrations for this meeting or event.</div>}
  </section>;
}
