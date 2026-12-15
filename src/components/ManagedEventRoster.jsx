import React, { useEffect, useState } from 'react';
import { adminRegisterEventMember, loadEventOperationsRoster, loadUsers } from '../lib/data';

export default function ManagedEventRoster({ event, live, demoRoster, demoMembers, onOpenEvent, onRegistered, notify }) {
  const [roster, setRoster] = useState(live ? [] : demoRoster);
  const [members, setMembers] = useState(demoMembers);
  const [memberId, setMemberId] = useState('');
  const [loading, setLoading] = useState(live);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const open = !event.isExternal && (event.raw?.status ? event.raw.status === 'published' : event.status === 'Open');

  useEffect(() => {
    if (!live) return;
    let current = true;
    Promise.all([loadEventOperationsRoster(event.id), open ? loadUsers() : Promise.resolve([])])
      .then(([rows, users]) => {
        if (!current) return;
        setRoster(rows);
        setMembers(users.filter((user) => user.isActive));
      })
      .catch((failure) => { if (current) setLoadError(failure.message || 'Unable to load the registration roster or member list.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [event.id, live, open]);

  const registeredMemberIds = new Set(roster.filter((row) => row.statusKey !== 'cancelled').map((row) => row.userId));
  const availableMembers = members.filter((member) => !registeredMemberIds.has(member.id));
  const selectedMember = availableMembers.find((member) => member.id === memberId);

  async function register(eventSubmit) {
    eventSubmit.preventDefault();
    if (!open || loading || loadError || saving || !selectedMember) return;
    setError('');
    setSaving(true);
    try {
      let result;
      if (live) {
        result = await adminRegisterEventMember(event.id, selectedMember.id);
      } else {
        if (event.registered >= event.capacity) throw new Error('This meeting or event has reached capacity.');
        const statusKey = event.price > 0 ? 'pending_payment' : 'registered';
        result = {
          registeredCount: event.registered + 1,
          registration: {
            id: crypto.randomUUID(), userId: selectedMember.id, name: selectedMember.fullName,
            number: Math.max(0, ...roster.map((row) => Number(row.number) || 0)) + 1,
            statusKey, status: statusKey === 'registered' ? 'Registered' : 'Pending payment', payment: '$0.00',
          },
        };
      }
      const { registration } = result;
      const updated = [...roster.filter((row) => row.userId !== registration.userId), registration]
        .sort((first, second) => (first.number || 0) - (second.number || 0));
      setRoster(updated);
      setMemberId('');
      onRegistered(event.id, result, updated);
      notify(result.alreadyRegistered ? 'A registration already exists for this member.'
        : registration.statusKey === 'pending_payment' ? 'Member registered. Payment is pending.' : 'Member registration confirmed.');
    } catch (failure) {
      setError(failure.message || 'Unable to register this member.');
    } finally {
      setSaving(false);
    }
  }

  return <section className="panel admin-table-panel" aria-busy={loading || saving}>
    <div className="panel-heading">
      <div><p className="eyebrow">Registration roster</p><h2>{event.title}</h2><p>{event.date} · Capacity {event.capacity}</p></div>
      <button type="button" className="button secondary" onClick={() => onOpenEvent(event)}>Open event details</button>
    </div>
    {loadError ? <div className="empty-table" role="alert">{loadError}</div> : loading ? <div className="empty-table" role="status">Loading registrations…</div> : <>
      {open ? <form className="admin-event-register" onSubmit={register}>
        <label>Member to register<select value={memberId} onChange={(change) => { setMemberId(change.target.value); setError(''); }}
          disabled={saving || !availableMembers.length}>
          <option value="">{availableMembers.length ? 'Select a member' : 'No additional active members'}</option>
          {availableMembers.map((member) => <option key={member.id} value={member.id}>{member.fullName} · {member.email}</option>)}
        </select></label>
        <button type="submit" className="button primary" disabled={saving || !selectedMember}>{saving ? 'Registering…' : 'Register member'}</button>
        {event.price > 0 && <p>Registration does not charge the member. Payment remains pending unless already covered.</p>}
        {error && <p className="modal-global-error" role="alert">{error}</p>}
      </form> : <div className="empty-table">This meeting or event is closed to new registrations.</div>}
      {roster.length ? <div className="table-wrap"><table>
        <thead><tr><th>#</th><th>Participant</th><th>Registration</th><th>Amount paid</th></tr></thead>
        <tbody>{roster.map((item) => <tr key={item.id || item.number}>
          <td>{item.number || '—'}</td><td>{item.name}</td><td>{item.status}</td><td>{item.payment}</td>
        </tr>)}</tbody>
      </table></div> : <div className="empty-table">No registrations for this meeting or event.</div>}
    </>}
  </section>;
}
