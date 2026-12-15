import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const empty = new Map();

export function formatEventName(name, number) {
  return name && number != null ? number + ' · ' + name : name || '';
}

export function eventName(participants, userId, fallback) {
  const participant = participants.get(userId);
  return formatEventName(participant?.name || fallback, participant?.number);
}

async function loadParticipants(eventId, worksheetAdmin) {
  // Administrators can read the same event registrations used by Event operations.
  // Members use the narrower function, which only exposes names already on a worksheet.
  const participants = new Map();
  for (let offset = 0; ; offset += 500) {
    const query = worksheetAdmin
      ? supabase.from('event_registrations')
        .select('user_id, participant_number, profile:profiles!event_registrations_user_id_fkey(full_name)')
        .eq('event_id', eventId)
      : supabase.rpc('get_event_participant_labels', { p_event_id: eventId });
    const { data, error } = await query.order('user_id').range(offset, offset + 499);
    if (error) throw error;
    const rows = data || [];
    for (const row of rows) {
      participants.set(row.user_id, { name: row.profile?.full_name || row.full_name, number: row.participant_number });
    }
    if (rows.length < 500) return participants;
  }
}

function useParticipantLookup(eventId, live, demoParticipants, worksheetAdmin) {
  const [loaded, setLoaded] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!eventId || !live) return;
    let current = true;
    loadParticipants(eventId, worksheetAdmin)
      .then((participants) => {
        if (current) setLoaded({ eventId, attempt, worksheetAdmin, participants });
      })
      .catch((failure) => {
        if (!current) return;
        const error = failure.code === 'PGRST202'
          ? 'Apply the event participant labels migration (0032) in Supabase to show event numbers to attendees.'
          : 'Could not load participant numbers for this event.';
        setLoaded({ eventId, attempt, worksheetAdmin, participants: empty, error });
      });
    return () => { current = false; };
  }, [eventId, live, worksheetAdmin, attempt]);

  const refresh = () => setAttempt((value) => value + 1);
  if (!eventId) return { participants: empty, loading: false, refresh };
  if (!live) return { participants: demoParticipants?.get(eventId) || empty, loading: false, refresh };
  if (loaded?.eventId !== eventId || loaded.attempt !== attempt || loaded.worksheetAdmin !== worksheetAdmin) {
    return { participants: empty, loading: true, refresh };
  }
  return { ...loaded, loading: false, refresh };
}

export function useEventParticipants(eventId, live, demoParticipants) {
  return useParticipantLookup(eventId, live, demoParticipants, false).participants;
}

export function useWorksheetParticipants(eventId, live, role, demoParticipants) {
  return useParticipantLookup(eventId, live, demoParticipants, role === 'admin');
}
