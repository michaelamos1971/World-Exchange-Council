# World Exchange Council

A dedicated web application for council members, properties, meetings and events, private exchange offers, and administrator-managed Zander boards.

## Included in this MVP

- Member and administrator views
- Member portfolio with calculated equity
- Meeting/event registration and property selection flow
- Capacity, payment-status, confirmation, cancellation, and attendance interfaces
- Private exchange offers with boot
- Editable administrator Zander board
- Unique two-, three-, and four-way cycle detection
- Supabase PostgreSQL schema and Row Level Security policies
- Responsive desktop, tablet, and mobile interface
- Live Supabase email/password authentication
- Live property, event, and registration records

The initial interface uses realistic demonstration data so the complete workflow can be evaluated before connecting production records.

## Run locally

1. Copy `.env.example` to `.env`.
2. Add the Project URL and publishable key for the dedicated World Exchange Council Supabase project.
3. Apply the SQL files in `supabase/migrations` in numeric order through the Supabase SQL editor or CLI.
4. Install dependencies and run `npm run dev`.

## Architecture notes

- The browser uses the Supabase anonymous key only. Never place a service-role key in browser environment variables.
- Authorization is enforced with database Row Level Security, not only hidden interface controls.
- Payment records store provider references and statuses, never card details.
- Email delivery should be handled by a server-side function consuming `email_outbox`.
- Participant numbers should be assigned transactionally after free registration or successful payment and should never be reused within an event.
- The first account created after migration `0002` becomes the initial administrator; later accounts are members.
- Event property snapshots preserve what attendees saw during a meeting, even if an owner later edits the underlying property.
- Exchange offers are restricted to their parties and administrators.
- A closed Zander board should be versioned before it is reopened.

## Separate repository

This directory has its own Git repository and is intentionally independent of `gather-play-react-app`. Add a new GitHub remote named `origin` for the `world-exchange-council` repository when it has been created.
