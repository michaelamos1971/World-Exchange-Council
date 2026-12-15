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

export function useEventParticipants(eventId, live, demoParticipants) {
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!eventId || !live) return;
    let current = true;
    supabase.rpc('get_event_participant_labels', { p_event_id: eventId })
      .then(({ data, error }) => {
        if (!current) return;
        const rows = error ? [] : data || [];
        setLoaded({ eventId, participants: new Map(rows.map((row) =>
          [row.user_id, { name: row.full_name, number: row.participant_number }])) });
      });
    return () => { current = false; };
  }, [eventId, live]);

  if (!eventId) return empty;
  if (!live) return demoParticipants?.get(eventId) || empty;
  return loaded?.eventId === eventId ? loaded.participants : empty;
}
