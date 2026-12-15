import { eventName, formatEventName, useEventParticipants, useWorksheetParticipants } from './lib/eventParticipantLabels';
import { propertyCategory, propertyTypes } from './lib/propertyTypes';
import ManagedEventRoster from './components/ManagedEventRoster';
import PropertyContact from './components/PropertyContact';
import PropertyPdfImport from './components/PropertyPdfImport';
import BoardReportActions from './components/BoardReportActions';
import EventPropertyRoster from './components/EventPropertyRoster';
import PropertyEventRegistration from './components/PropertyEventRegistration';
import AddUserDialog from './components/AddUserDialog';
import React, { Fragment, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeftRight,
  BadgeDollarSign,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  FileText,
  Handshake,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  PackageOpen,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  TicketCheck,
  Unlock,
  UserRound,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { emptyCashPaperDraft, isCashPaperDraftComplete } from './lib/cashPaper';
import { emptyHaveWantDraft, isHaveWantDraftComplete } from './lib/haveWant';
import { boardEventsForRole } from './lib/boardEvents';
import { manageableEvents, readManagedEventId, resolveManagedEvent, writeManagedEventId } from './lib/managedEvent';
import { calendarDateKey, calendarMonthDays, eventDate, eventsByCalendarDate, monthLabel } from './lib/eventCalendar';
import { expandEventOccurrences, recurrenceDays, recurrenceWeeks } from './lib/recurrence';
import { getRegisteredUpcomingEvents } from './lib/registration';
import { emptyPersonalPropertyServiceDraft, isPersonalPropertyServiceDraftComplete } from './lib/personalPropertyServices';
import { findCycles } from './lib/matching';
import { calculateOfferComparison, canManageOffer, eventOfferGroupsForSide, getOfferableProperties } from './lib/offer';
import { motivationLabel, motivationOptions } from './lib/motivation';
import { northAmerican1031Events } from './lib/northAmerican1031Events';
import { EMPTY_PROPERTY_FILTERS, filterProperties, getPropertyState } from './lib/propertyFilters';
import { isProfileComplete, toEditableProfile } from './lib/profile';
import { applyPropertyToZanderEntry, calculateZanderBoots, isZanderPropertyAvailable, refreshZanderPropertyDetails, removeZanderSelfReference, removeZanderTable, updateZanderRelationship, zanderTableEquity } from './lib/zander';
import { acceptExchangeOffer, cancelRegistration, createCashPaperEntry, createEvent, createEventAssetOffer, createExchangeProposal, createHaveWantEntry, createPersonalPropertyServiceEntry, createProperty, createRegistration, deleteCashPaperEntry, deleteHaveWantEntry, deletePersonalPropertyServiceEntry, deleteUser, loadCashPaperEntries, loadEventAssetOffers, loadEventBoardProperties, loadEventOfferProperties, loadEventPropertyIds, loadHaveWantEntries, loadMemberProperties, loadOfferMembers, loadPersonalPropertyServiceEntries, loadPropertyExchangeOffers, loadUsers, loadWorkspace, loadZanderBoards, saveZanderBoard, toEvent, toPropertyExchangeOffer, updateCashPaperEntry, updateExchangeOffer, updateHaveWantEntry, updateOwnProfile, updatePersonalPropertyServiceEntry, updateProperty, updateUserProfile } from './lib/data';
import { isSupabaseConfigured, supabase } from './lib/supabase';

const navItems = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'events', label: 'Meetings & events', icon: CalendarDays },
  { id: 'properties', label: 'Properties', icon: Building2 },
  { id: 'offers', label: 'Exchange offers', icon: Handshake },
  { id: 'cash-paper', label: 'Cash and Paper', icon: WalletCards },
  { id: 'have-want', label: 'Have / Want', icon: ArrowLeftRight },
  { id: 'personal-property-services', label: 'Personal Property and Services', icon: PackageOpen },
  { id: 'zander', label: 'Zander board', icon: ClipboardCheck },
  { id: 'admin', label: 'Administration', icon: ShieldCheck, admin: true },
];

const initialProperties = [
  { id: 'p1', title: 'Riverside Office Center', type: 'Commercial', address: '145 Riverfront Ave, Greenville, SC', value: 1850000, debt: 620000, noi: 142000, size: '18,400 sq ft', zoning: 'C-2', status: 'Available' },
  { id: 'p2', title: 'Oak Hill Apartments', type: 'Apartments', address: '88 Oak Hill Road, Anderson, SC', value: 1240000, debt: 410000, noi: 96800, size: '12 doors', zoning: 'R-M', status: 'Available' },
  { id: 'p3', title: 'Highway 29 Development Land', type: 'Land · Commercial', address: '2200 Highway 29 N, Anderson, SC', value: 780000, debt: 0, noi: 0, size: '14.2 acres', zoning: 'C-3', status: 'Draft' },
];

const initialEvents = [
  ...northAmerican1031Events,
  { id: 'e1', kind: 'Meeting', title: 'Upstate Exchange Meeting', date: 'August 14, 2026', time: '9:00 AM–1:00 PM', location: '100 South Main St, Anderson, SC', price: 45, capacity: 48, registered: 31, status: 'Open', contact: 'Marion Cole', phone: '(864) 555-0146', isRegistered: true, registrationStatus: 'registered', participantNumber: 1, selectedPropertyIds: ['p1', 'p2'] },
  { id: 'e2', kind: 'Event', title: 'Fall Property Exchange Forum', date: 'September 22, 2026', time: '8:30 AM–4:00 PM', location: 'Greenville Convention Center', price: 125, capacity: 120, registered: 86, status: 'Open', contact: 'Helen Boyd', phone: '(864) 555-0189' },
  { id: 'e3', kind: 'Meeting', title: 'July Exchange Roundtable', date: 'July 9, 2026', time: '10:00 AM–12:00 PM', location: 'Council Conference Room', price: 0, capacity: 30, registered: 28, status: 'Completed', contact: 'Marion Cole', phone: '(864) 555-0146' },
];

const createZanderEntry = (number) => ({
  id: String(number),
  propertyId: '',
  value: '',
  debt: '',
  boot: '',
  in: ['', '', '', ''],
  out: [number === 1 ? '' : '1', '', '', ''],
});

const startingBoard = [createZanderEntry(1)];

const startingOffers = [
  { id: 'o1', from: 'Jordan Ellis', to: 'Terry Lawson', offered: 'Riverside Office Center', requested: 'Lake Hartwell Townhomes', boot: 50000, status: 'Awaiting response', visible: '2 parties + admin' },
  { id: 'o2', from: 'Priya Shah', to: 'Michael Foster', offered: 'Clemson Retail Plaza', requested: 'West End Apartments', boot: 75000, status: 'Countered', visible: '2 parties + admin' },
];

const registrations = [
  { number: 1, name: 'Jordan Ellis', email: 'jordan@example.com', properties: '1A', payment: 'Paid', attendance: true },
  { number: 2, name: 'Terry Lawson', email: 'terry@example.com', properties: '2A, 2B', payment: 'Paid', attendance: true },
  { number: 3, name: 'Priya Shah', email: 'priya@example.com', properties: '3A', payment: 'Paid', attendance: false },
  { number: 4, name: 'Michael Foster', email: 'michael@example.com', properties: '4A', payment: 'Comp', attendance: false },
];
const demoParticipants = new Map([['e1', new Map([
  ...registrations.map((item) => ['demo-' + item.number, { name: item.name, number: item.number, worksheetEligible: true }]),
  ['demo', { name: registrations[0].name, number: registrations[0].number }],
])]]);


const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
const controlTypeOptions = [
  { value: 'owner', label: 'Owner' },
  { value: 'listed', label: 'listed' },
  { value: 'option', label: 'Option' },
  { value: 'proposed_exchange', label: 'Proposed exchange' },
  { value: 'no_control', label: 'No Control' },
];
const controlTypeLabel = (value) => controlTypeOptions.find((option) => option.value === value)?.label || '—';
const parseFormattedNumber = (value) => Number(String(value || '').replace(/[^0-9.]/g, '')) || 0;
const normalizeWebsiteUrl = (value) => {
  const website = String(value || '').trim();
  if (!website) return null;
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
};

function FormattedNumberInput({ currency = false, decimals = 0, defaultValue = '', ...props }) {
  const formatNumber = (value) => currency
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
    : new Intl.NumberFormat('en-US', { maximumFractionDigits: decimals }).format(value);
  const [displayValue, setDisplayValue] = useState(() => defaultValue === '' || defaultValue === null || defaultValue === undefined ? '' : formatNumber(defaultValue));

  const updateValue = (event) => {
    const cleaned = event.target.value.replace(/[^0-9.]/g, '');
    const [whole = '', ...fractionParts] = cleaned.split('.');
    const fraction = fractionParts.join('').slice(0, decimals);
    setDisplayValue(decimals > 0 && cleaned.includes('.') ? `${whole}.${fraction}` : whole);
  };

  const formatValue = () => {
    if (!displayValue) return;
    const value = parseFormattedNumber(displayValue);
    setDisplayValue(formatNumber(value));
  };

  return <input {...props} type="text" inputMode={decimals ? 'decimal' : 'numeric'} value={displayValue} onChange={updateValue} onFocus={() => displayValue && setDisplayValue(String(parseFormattedNumber(displayValue)))} onBlur={formatValue} />;
}

function App() {
  const [active, setActive] = useState('dashboard');
  const [role, setRole] = useState(isSupabaseConfigured ? 'member' : 'admin');
  const [mobileNav, setMobileNav] = useState(false);
  const [properties, setProperties] = useState(isSupabaseConfigured ? [] : initialProperties);
  const [events, setEvents] = useState(isSupabaseConfigured ? [] : initialEvents);
  const [offers, setOffers] = useState(isSupabaseConfigured ? [] : startingOffers);
  const demoZanderBoards = useRef(new Map());
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const [session, setSession] = useState(isSupabaseConfigured ? undefined : { user: { id: 'demo', email: 'jordan@example.com' } });
  const [profileName, setProfileName] = useState(isSupabaseConfigured ? '' : 'Jordan Ellis');
  const [profile, setProfile] = useState(isSupabaseConfigured ? null : toEditableProfile({ id: 'demo', full_name: 'Jordan Ellis', city: 'Anderson', state: 'SC' }, { id: 'demo', email: 'jordan@example.com' }));
  const [dataError, setDataError] = useState('');
  const [managedSelection, setManagedSelection] = useState(null);
  const accountId = session?.user?.id;

  useEffect(() => {
    setManagedSelection(accountId ? { accountId, eventId: readManagedEventId(window.localStorage, accountId) } : null);
  }, [accountId]);

  const managedEvent = resolveManagedEvent(events, role,
    managedSelection?.accountId === accountId ? managedSelection?.eventId : '');
  const managedEvents = managedEvent ? [managedEvent] : events;
  const managementKey = managedEvent?.id || 'all-events';

  function changeManagedEvent(eventId) {
    if (role !== 'admin' || !accountId) return;
    const next = resolveManagedEvent(events, role, eventId);
    setManagedSelection({ accountId, eventId: next?.id || '' });
    writeManagedEventId(window.localStorage, accountId, next?.id || '');
  }

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !session?.user) return;
    setDataError('');
    loadWorkspace(session.user.id)
      .then((workspace) => {
        const currentProfile = toEditableProfile(workspace.profile || {}, session.user);
        setProfile(currentProfile);
        setProfileName(currentProfile.fullName);
        setRole(workspace.role);
        setProperties(workspace.properties);
        setEvents(workspace.events);
      })
      .catch((error) => setDataError(error.message || 'Unable to load the council workspace.'));
  }, [session]);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  };

  const selectPage = (id) => {
    setActive(id);
    setMobileNav(false);
  };

  const openWorksheetOffer = (kind, entry) => {
    setModal({ type: 'offer', worksheetOffer: { kind, entry } });
  };

  const content = {
    dashboard: <Dashboard managedEvent={managedEvent} events={events} properties={properties} offers={offers} onNavigate={selectPage} onOpenEvent={(event) => setModal({ type: 'event-details', event })} profileName={profileName} />,
    events: <Events key={managementKey} events={managedEvents} managedEvent={managedEvent} role={role} setModal={setModal} />,
    properties: <Properties properties={properties} events={events} managedEvent={managedEvent} setModal={setModal} live={isSupabaseConfigured} role={role} currentUserId={session?.user?.id || 'demo'} currentUserName={profileName} />,
    offers: <Offers key={accountId + ':' + managementKey} offers={offers} setOffers={setOffers} setModal={setModal} notify={notify} eventId={managedEvent?.id} events={events} accountId={accountId} role={role} live={isSupabaseConfigured} />,
    'cash-paper': <CashAndPaper key={managementKey} onInitiateOffer={openWorksheetOffer} live={isSupabaseConfigured} notify={notify} adminUserId={session?.user?.id || 'demo'} events={managedEvents} managedEvent={managedEvent} role={role} />,
    'have-want': <HaveWant key={managementKey} onInitiateOffer={openWorksheetOffer} live={isSupabaseConfigured} notify={notify} adminUserId={session?.user?.id || 'demo'} events={managedEvents} managedEvent={managedEvent} role={role} />,
    'personal-property-services': <PersonalPropertyServices key={managementKey} onInitiateOffer={openWorksheetOffer} live={isSupabaseConfigured} notify={notify} adminUserId={session?.user?.id || 'demo'} events={managedEvents} managedEvent={managedEvent} role={role} />,
    zander: <ZanderBoard key={managementKey} demoBoards={demoZanderBoards} properties={properties} events={managedEvents} managedEvent={managedEvent} role={role} live={isSupabaseConfigured} adminUserId={session?.user?.id || 'demo'} notify={notify} />,
    admin: role === 'admin' ? <Admin events={events} managedEvent={managedEvent} onOpenEvent={(event) => setModal({ type: 'event-details', event })} setEvents={setEvents} live={isSupabaseConfigured} notify={notify} currentUserId={session?.user?.id} /> : null,
  }[active];

  if (session === undefined) return <LoadingScreen />;
  if (!session) return <AuthScreen />;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">W</div>
          <div><strong>World Exchange</strong><span>Council</span></div>
        </div>
        <nav aria-label="Primary navigation">
          {navItems.filter((item) => !item.admin || role === 'admin').map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={active === item.id ? 'active' : ''} onClick={() => selectPage(item.id)}><Icon size={19} /><span>{item.label}</span></button>;
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="security-note"><ShieldCheck size={17} /><span>Private council workspace</span></div>
          <button className="profile-card" aria-label="Open my profile" aria-haspopup="dialog" onClick={() => setModal({ type: 'profile' })}>
            <span className="avatar">{profileName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
            <span><strong>{profileName}</strong><small>{role === 'admin' ? 'Administrator' : 'Council member'}</small></span>
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNav(!mobileNav)}><Menu /></button>
          <div className="topbar-title"><span>WEC member portal</span><strong>{navItems.find((item) => item.id === active)?.label}</strong></div>
          <div className="topbar-actions">
            {isSupabaseConfigured ? <span className="live-badge"><span /> Live database</span> : <label className="role-switch"><span>View as</span><select value={role} onChange={(e) => { setRole(e.target.value); if (e.target.value === 'member' && active === 'admin') setActive('dashboard'); }}><option value="admin">Administrator</option><option value="member">Member</option></select></label>}
            <button className="icon-button" aria-label="Search"><Search size={19} /></button>
            <button className="icon-button" aria-label="Sign out" onClick={() => isSupabaseConfigured && supabase.auth.signOut()}><LogOut size={19} /></button>
          </div>
        </header>
        <div className="page-content">{dataError && <div className="error-banner"><strong>Database connection needs attention.</strong><span>{dataError}</span></div>}{role === 'admin' && active === 'dashboard' && <section className="event-management-control">
          <div><h2>Managing event</h2><p>Choose a council meeting or event to filter the calendar, properties and event boards. Private offers and user maintenance are council-wide.</p></div>
          <label>Meeting or event<select value={managedEvent?.id || ''} onChange={(event) => changeManagedEvent(event.target.value)}>
            <option value="">All meetings and events</option>
            {manageableEvents(events).map((event) => <option key={event.id} value={event.id}>{event.title} · {event.date}</option>)}
          </select></label>
        </section>}
        {managedEvent && active !== 'dashboard' && <div className="event-management-status" role="status">
          <span>Managing <strong>{managedEvent.title}</strong> · {managedEvent.date}</span>
          <button type="button" className="button secondary" onClick={() => changeManagedEvent('')}>Clear event</button>
        </div>}
        {content}</div>
      </main>

      {mobileNav && <button className="scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      {modal && (modal === 'property-import'
        ? role === 'admin' && <PropertyPdfImport events={managedEvents} defaultEventId={managedEvent?.id} live={isSupabaseConfigured} notify={notify} onClose={() => setModal(null)}
            demoMembers={registrations.map((member, index) => ({ id: index === 0 ? 'demo' : 'demo-' + member.number, fullName: member.name, email: member.email }))}
            onImported={(property, eventId) => {
              setProperties((current) => [property, ...current.filter((item) => item.id !== property.id)]);
              if (eventId) setEvents((current) => current.map((event) => {
                if (event.id !== eventId) return event;
                const next = { ...event };
                if (property.ownerId === session.user.id && ['registered', 'attended'].includes(event.registrationStatus)) {
                  next.selectedPropertyIds = [...new Set([...(event.selectedPropertyIds || []), property.id])];
                }
                if (!isSupabaseConfigured) next.demoRegisteredPropertyIds = [...new Set([...(event.demoRegisteredPropertyIds || []), property.id])];
                return next;
              }));
            }} />
        : typeof modal === 'object' && modal.type === 'profile'
        ? <ProfileModal profile={profile || toEditableProfile({}, session.user)} role={role} live={isSupabaseConfigured} userId={session.user.id} onClose={() => setModal(null)} onSave={(savedProfile) => { setProfile(savedProfile); setProfileName(savedProfile.fullName); }} notify={notify} />
        : <Modal key={typeof modal === 'string' ? modal : modal.type} onInitiatePropertyOffer={(property, event) => setModal({ type: 'offer', property, event })} worksheetOffer={typeof modal === 'object' ? modal.worksheetOffer : undefined} editingOffer={typeof modal === 'object' ? modal.offer : undefined} type={typeof modal === 'string' ? modal : modal.type} selectedEvent={typeof modal === 'object' && modal.event ? events.find((event) => event.id === modal.event.id) || modal.event : null} selectedProperty={typeof modal === 'object' && modal.property ? properties.find((property) => property.id === modal.property.id) || modal.property : null} onClose={() => setModal(null)} properties={properties} setProperties={setProperties} events={events} setEvents={setEvents} setOffers={setOffers} notify={notify} live={isSupabaseConfigured} userId={session.user.id} role={role} managedEvent={managedEvent} profileName={profileName} ownerEventNumber={typeof modal === "object" ? modal.ownerEventNumber : undefined} />)}
      {toast && <div className="toast"><Check size={18} />{toast}</div>}
    </div>
  );
}

function LoadingScreen() {
  return <div className="auth-page"><div className="auth-brand"><div className="brand-mark">W</div><div><strong>World Exchange</strong><span>Council</span></div></div><div className="auth-loading"><RefreshCw className="spin" /><p>Opening your council workspace…</p></div></div>;
}

function AuthScreen() {
  const [mode, setMode] = useState('signin');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const values = new FormData(event.currentTarget);
    const email = values.get('email');
    const password = values.get('password');
    const result = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: values.get('fullName') } } });
    if (result.error) setMessage(result.error.message);
    else if (mode === 'signup' && !result.data.session) setMessage('Account created. Check your email to confirm your address, then sign in.');
    setBusy(false);
  };

  return <div className="auth-page">
    <div className="auth-brand"><div className="brand-mark">W</div><div><strong>World Exchange</strong><span>Council</span></div></div>
    <section className="auth-card"><p className="eyebrow">Private member portal</p><h1>{mode === 'signin' ? 'Welcome back.' : 'Join the council portal.'}</h1><p>{mode === 'signin' ? 'Sign in to manage properties, events, and exchange activity.' : 'Create your secure account. The first account becomes the initial administrator.'}</p>
      <form onSubmit={submit}>{mode === 'signup' && <label>Full name<input name="fullName" required autoComplete="name" /></label>}<label>Email address<input name="email" type="email" required autoComplete="email" /></label><label>Password<input name="password" type="password" minLength="8" required autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} /></label>{message && <div className={message.startsWith('Account created') ? 'auth-message success' : 'auth-message'}>{message}</div>}<button className="button primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in securely' : 'Create account'}</button></form>
      <button className="auth-switch" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(''); }}>{mode === 'signin' ? 'New member? Create an account' : 'Already registered? Sign in'}</button>
    </section>
    <p className="auth-foot"><ShieldCheck size={15} /> Protected by Supabase authentication and database access policies</p>
  </div>;
}

function PageHeading({ eyebrow, title, copy, action }) {
  return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{copy}</p></div>{action}</div>;
}

function EventBoardSelector({ events, role, selectedEventId, onChange, managedEvent, loading = false }) {
  const availableEvents = boardEventsForRole(events, role);
  return <section className="event-board-selector">
    <div><p className="eyebrow">Meeting record</p><h2>{role === 'admin' ? 'Choose the meeting or event' : 'Your registered meetings and events'}</h2><p>{role === 'admin' ? 'All information entered below will be saved with this meeting or event.' : 'Choose a registration to revisit the information recorded for that meeting or event.'}</p></div>
    <label>Meeting or event<select value={selectedEventId} onChange={(event) => onChange(event.target.value)} disabled={Boolean(managedEvent) || loading || !availableEvents.length}><option value="">{availableEvents.length ? 'Select a meeting or event' : role === 'admin' ? 'No meetings or events available' : 'No registered meetings or events'}</option>{availableEvents.map((event) => <option key={event.id} value={event.id}>{event.title} — {event.date}</option>)}</select></label>
  </section>;
}

function Dashboard({ events, properties, offers, onNavigate, onOpenEvent, profileName, managedEvent }) {
  if (managedEvent) return <section className="panel managed-event-overview">
    <h2>{managedEvent.title}</h2>
    <p>{[managedEvent.date, managedEvent.time, managedEvent.location].filter(Boolean).join(' · ')}</p>
    {managedEvent.participantNumber && <p>Participant · {formatEventName(profileName, managedEvent.participantNumber)}</p>}
    <div className="hero-actions">
      <button type="button" className="button primary" onClick={() => onOpenEvent(managedEvent)}>Open event details</button>
      <button type="button" className="button secondary" onClick={() => onNavigate('admin')}>View registration roster</button>
      <button type="button" className="button secondary" onClick={() => onNavigate('properties')}>View registered properties</button>
    </div>
  </section>;
  const registeredEvents = getRegisteredUpcomingEvents(events);
  const event = registeredEvents[0] || { date: 'No date scheduled', title: 'No upcoming registrations', location: 'Open the calendar to register' };
  const selectedPropertyCount = event.selectedPropertyIds?.length || 0;
  return <>
    <section className="welcome-panel">
      <div><p className="eyebrow light">Council workspace</p><h1>Welcome, {profileName?.split(' ')[0] || 'member'}.</h1><p>{registeredEvents.length ? 'Your registered meetings, selected properties, and exchange activity are ready to review.' : 'You have no upcoming registrations. Open the calendar to choose a meeting or event.'}</p><div className="hero-actions"><button className="button light" onClick={() => onNavigate('events')}>Review events <ArrowRight size={17} /></button><button className="button ghost-light" onClick={() => onNavigate('properties')}>Manage properties</button></div></div>
      <div className="meeting-ticket"><span className="ticket-label">NEXT REGISTERED EVENT</span><strong>{event.date.split(',')[0]}</strong><h2>{event.title}</h2><p><MapPin size={15} /> {event.location}</p><div><span>Participant</span><b>{event.participantNumber ? formatEventName(profileName, event.participantNumber) : '—'}</b><span>Properties</span><b>{selectedPropertyCount ? `${selectedPropertyCount} selected` : 'None selected'}</b></div></div>
    </section>

    <section className="metric-grid">
      <Metric icon={Building2} label="My properties" value={properties.length} note={`${properties.filter((property) => property.status === 'Available').length} available for exchange`} tone="teal" />
      <Metric icon={CalendarDays} label="Upcoming events" value={registeredEvents.length} note="Your registered meetings and events" tone="gold" />
      <Metric icon={Handshake} label="Active offers" value={offers.length} note="Private party-only records" tone="blue" />
      <Metric icon={CircleDollarSign} label="Listed equity" value={money(properties.reduce((sum, p) => sum + p.value - p.debt, 0))} note="Across active holdings" tone="green" />
    </section>

    <section className="dashboard-grid">
      <div className="panel span-2">
        <div className="panel-heading"><div><p className="eyebrow">Upcoming</p><h2>Meetings & events</h2></div><button className="text-button" onClick={() => onNavigate('events')}>View calendar <ArrowRight size={15} /></button></div>
        <div className="event-list">{registeredEvents.slice(0, 2).map((item) => <div className="event-row" key={item.id}><div className="date-tile"><b>{item.date.split(' ')[1].replace(',', '')}</b><span>{item.date.split(' ')[0].slice(0, 3)}</span></div><div className="event-main"><span className="tag">{item.kind}</span><h3>{item.title}</h3><p>{item.time} · {item.location}</p></div><div className="event-capacity"><small>{item.selectedPropertyIds?.length || 0} {item.selectedPropertyIds?.length === 1 ? 'property' : 'properties'} selected</small></div><button className="icon-button small" aria-label={`Open ${item.title}`} onClick={() => onOpenEvent(item)}><ArrowRight size={17} /></button></div>)}{!registeredEvents.length && <div className="dashboard-event-empty"><CalendarDays size={25} /><div><strong>No upcoming registrations</strong><p>Open the calendar to register for a meeting or event.</p></div></div>}</div>
      </div>
      <div className="panel quick-panel">
        <div className="panel-heading"><div><p className="eyebrow">At a glance</p><h2>Exchange readiness</h2></div></div>
        <div className="readiness"><div className="ring"><span>82%</span></div><div><strong>Nearly ready</strong><p>Complete one remaining item before the next meeting.</p></div></div>
        <ul className="checklist"><li className="done"><Check /> Profile verified</li><li className="done"><Check /> Properties selected</li><li><span>3</span> Review incoming offer</li></ul>
      </div>
    </section>
  </>;
}

function Metric({ icon: Icon, label, value, note, tone }) {
  return <div className="metric-card"><span className={`metric-icon ${tone}`}><Icon size={21} /></span><div><small>{label}</small><strong>{value}</strong><p>{note}</p></div></div>;
}

function Events({ events, role, setModal, managedEvent }) {
  const today = new Date();
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const date = eventDate(managedEvent) || today;
    return new Date(date.getFullYear(), date.getMonth(), 1, 12);
  });
  const monthDays = calendarMonthDays(visibleMonth);
  const groupedEvents = eventsByCalendarDate(events);
  const monthEvents = events.filter((event) => {
    const date = eventDate(event);
    return date && date.getFullYear() === visibleMonth.getFullYear() && date.getMonth() === visibleMonth.getMonth();
  });
  const todayKey = calendarDateKey(today);
  const moveMonth = (amount) => {
    setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + amount, 1, 12));
  };
  const showToday = () => {
    setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1, 12));
  };

  return <>
    <PageHeading eyebrow="Council calendar" title="Meetings & events" copy="Review exchange meetings by date, open organizer details, and manage council registrations." action={role === 'admin' ? <button className="button primary" onClick={() => setModal('event')}><Plus size={17} /> New event</button> : null} />
    <section className="calendar-panel" aria-label="Meetings and events calendar">
      <div className="calendar-toolbar">
        <div><p className="eyebrow">Monthly calendar</p><h2>{monthLabel(visibleMonth)}</h2></div>
        {!managedEvent && <div className="calendar-controls">
          <button className="button secondary" type="button" onClick={showToday}>Today</button>
          <button className="icon-button" type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={19} /></button>
          <button className="icon-button" type="button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={19} /></button>
        </div>}
      </div>
      <div className="calendar-scroll">
        <div className="calendar-shell">
          <div className="calendar-weekdays">{['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => <div key={day}>{day}</div>)}</div>
          <div className="calendar-grid">{monthDays.map((day) => {
            const dayEvents = groupedEvents[day.key] || [];
            return <div className={`calendar-day ${day.inCurrentMonth ? '' : 'other-month'} ${day.key === todayKey ? 'today' : ''}`} key={day.key}>
              <div className="calendar-day-number"><span>{day.date.getDate()}</span>{day.key === todayKey && <small>Today</small>}</div>
              <div className="calendar-day-events">{dayEvents.map((event) => <button className={`calendar-event ${event.kind === 'Event' ? 'event' : ''}`} type="button" key={event.id} onClick={() => setModal({ type: 'event-details', event })} title={`${event.title} — ${event.time}`}><small>{event.time}</small><strong>{event.title}</strong></button>)}</div>
            </div>;
          })}</div>
        </div>
      </div>
    </section>
    {!monthEvents.length && <div className="calendar-empty"><CalendarDays size={28} /><h2>No events this month</h2><p>Use the arrows to review another month or create a new event.</p></div>}
  </>;
}

function Properties({ properties, events, setModal, live, role, currentUserId, currentUserName, managedEvent }) {
  const [query, setQuery] = useState('');
  const [eventId, setEventId] = useState('');
  const [eventResults, setEventResults] = useState(null);
  const [pdfSelection, setPdfSelection] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const councilEvents = events.filter((event) => !event.isExternal);
  const selectedEvent = managedEvent || councilEvents.find((event) => event.id === eventId);
  const selectedEventId = selectedEvent?.id;
  const participants = useEventParticipants(selectedEventId, live, demoParticipants);

  useEffect(() => {
    if (!live || !selectedEventId) return;
    let current = true;
    setEventResults(null);
    loadEventPropertyIds(selectedEventId)
      .then((ids) => { if (current) setEventResults({ eventId: selectedEventId, ids: new Set(ids) }); })
      .catch((error) => { if (current) setEventResults({ eventId: selectedEventId, error: error.message || 'Unable to load properties for this event.' }); });
    return () => { current = false; };
  }, [live, selectedEventId, events]);

  const eventLoading = live && selectedEvent && eventResults?.eventId !== selectedEventId;
  const eventError = live && selectedEvent && eventResults?.eventId === selectedEventId ? eventResults.error : '';
  const registeredIds = selectedEvent
    ? live
      ? (eventResults?.eventId === selectedEventId ? eventResults.ids : undefined)
      : new Set([...(selectedEvent.selectedPropertyIds || []), ...(selectedEvent.demoRegisteredPropertyIds || [])])
    : null;
  const eventProperties = selectedEvent ? properties.filter((property) => registeredIds?.has(property.id)) : properties;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState(EMPTY_PROPERTY_FILTERS);
  const filterableProperties = eventProperties.map((property) => ({ ...property, ownerId: property.ownerId || currentUserId, ownerName: property.ownerName || currentUserName }));
  const propertyOwners = [...new Map(filterableProperties.map((property) => [property.ownerId, property.ownerName]).filter(([, ownerName]) => ownerName)).entries()].map(([id, name]) => ({ id, name: eventName(participants, id, name) })).sort((a, b) => a.name.localeCompare(b.name));
  const filterTypes = [...new Set([...propertyTypes, ...filterableProperties.map((property) => property.type).filter(Boolean)])].sort();
  const propertyStates = [...new Set(filterableProperties.map(getPropertyState).filter(Boolean))].sort();
  const activeFilterCount = Object.values(filters).filter((value) => value !== '').length;
  const shown = filterProperties(filterableProperties, query, filters);
  const selectedIds = pdfSelection?.eventId === (selectedEventId || '') ? pdfSelection.ids : new Set();
  const selectedProperties = filterableProperties.filter((property) => selectedIds.has(property.id));

  function selectForPdf(ids, checked) {
    setPdfError('');
    setPdfSelection((current) => {
      const scope = selectedEventId || '';
      const next = new Set(current?.eventId === scope ? current.ids : []);
      ids.forEach((id) => { if (checked) next.add(id); else next.delete(id); });
      return { eventId: scope, ids: next };
    });
  }

  async function downloadSelectedProperties() {
    if (pdfBusy || !selectedProperties.length) return;
    setPdfError('');
    setPdfBusy(true);
    try {
      const { createPropertiesPdf } = await import('./lib/propertiesPdf');
      const records = selectedProperties.map((property) => ({
        ...property,
        ownerName: selectedEventId ? eventName(participants, property.ownerId, property.ownerName) : property.ownerName,
      }));
      const { pdf, filename } = createPropertiesPdf(records, selectedEvent);
      pdf.save(filename);
    } catch (failure) {
      setPdfError(failure.message || 'Unable to create the property PDF.');
    } finally {
      setPdfBusy(false);
    }
  }

  const updateFilter = (name, value) => setFilters((current) => ({ ...current, [name]: value }));
  const resetFilters = () => setFilters({ ...EMPTY_PROPERTY_FILTERS });
  return <>
    <PageHeading eyebrow="Portfolio" title="My properties" copy="Maintain your holdings and choose which properties to present at each council event." action={<div className="property-page-actions">
      {role === 'admin' && <button className="button secondary" type="button" onClick={() => setModal('property-import')}>Import property PDFs</button>}
      <button className="button primary" type="button" onClick={() => setModal('property')}><Plus size={17} /> Add property</button>
    </div>} />
    <div className="toolbar property-toolbar"><label className="search-field wide"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search properties" placeholder="Search by name, location, or type" /></label>
      <select className="property-event-filter" aria-label="Filter properties by meeting or event" disabled={Boolean(managedEvent)} value={selectedEventId || ''} onChange={(event) => { setEventResults(null); setEventId(event.target.value); }}>
        <option value="">All meetings and events</option>
        {councilEvents.map((event) => <option key={event.id} value={event.id}>{event.title} · {event.date}</option>)}
      </select>
      <button className={`button secondary ${filtersOpen ? 'active' : ''}`} aria-expanded={filtersOpen} aria-controls="property-filters" onClick={() => setFiltersOpen((open) => !open)}><Settings size={16} /> Filters{activeFilterCount ? <span className="filter-count">{activeFilterCount}</span> : null}</button></div>
    {filtersOpen && <section className="property-filters" id="property-filters" aria-label="Property filters">
      <div className="filter-heading"><div><p className="eyebrow">Refine portfolio</p><h2>Filter properties</h2></div><button className="text-button" type="button" onClick={resetFilters} disabled={!activeFilterCount}>Clear all</button></div>
      <div className="filter-grid">
        <label>User Name<select value={filters.ownerId} onChange={(event) => updateFilter('ownerId', event.target.value)}><option value="">All users</option>{propertyOwners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}</select></label>
        <label>Property Type<select value={filters.type} onChange={(event) => updateFilter('type', event.target.value)}><option value="">All property types</option>{filterTypes.map((propertyType) => <option key={propertyType} value={propertyType}>{propertyType}</option>)}</select></label>
        <label>State<select value={filters.state} onChange={(event) => updateFilter('state', event.target.value)}><option value="">All states</option>{propertyStates.map((state) => <option key={state} value={state}>{state}</option>)}</select></label>
        <label>Motivation<select value={filters.motivation} onChange={(event) => updateFilter('motivation', event.target.value)}><option value="">Any motivation</option>{motivationOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <FilterRange label="Value" minName="valueMin" maxName="valueMax" filters={filters} updateFilter={updateFilter} />
        <FilterRange label="Debt" minName="debtMin" maxName="debtMax" filters={filters} updateFilter={updateFilter} />
        <FilterRange label="Equity" minName="equityMin" maxName="equityMax" filters={filters} updateFilter={updateFilter} />
      </div>
      <div className="filter-results">Showing <strong>{shown.length}</strong> of <strong>{eventProperties.length}</strong> properties</div>
    </section>}
    {eventLoading && <div className="property-empty" role="status">Loading properties for {selectedEvent.title}…</div>}
    {eventError && <div className="error-banner" role="alert"><strong>Could not load event properties.</strong><span>{eventError}</span></div>}
    {!eventLoading && !eventError && filterableProperties.length > 0 && <div className="property-pdf-actions">
      <span role="status">{selectedProperties.length} selected for PDF</span>
      <button className="button secondary" type="button" disabled={pdfBusy || !shown.some((property) => !selectedIds.has(property.id))}
        onClick={() => selectForPdf(shown.map((property) => property.id), true)}>Select all shown</button>
      <button className="button secondary" type="button" disabled={pdfBusy || !selectedProperties.length}
        onClick={() => { setPdfSelection(null); setPdfError(''); }}>Clear selection</button>
      <button className="button primary" type="button" disabled={pdfBusy || !selectedProperties.length}
        onClick={downloadSelectedProperties}><FileText size={16} /> {pdfBusy ? 'Creating PDF…' : 'Download selected PDF'}</button>
    </div>}
    {pdfError && <div className="error-banner" role="alert"><strong>Could not create the PDF.</strong><span>{pdfError}</span></div>}
    <div className="property-grid">{shown.map((property) => <article className="property-card" key={property.id}>
      <div className="property-banner"><div className="building-shape"><Building2 /></div><span className={`status ${property.status === 'Available' ? 'success' : ''}`}>{property.status}</span></div>
      <div className="property-body"><p className="eyebrow">{property.type}</p><h2>{property.title}</h2><p className="location"><MapPin size={15} />{property.address}</p>{selectedEventId && property.ownerName && <p className="property-event-owner">Owner · {eventName(participants, property.ownerId, property.ownerName)}</p>}{property.websiteUrl && <a className="property-website" href={property.websiteUrl} target="_blank" rel="noreferrer">Visit property website <ArrowRight size={14} /></a>}<div className="finance-grid"><div><small>Market value</small><strong>{money(property.value)}</strong></div><div><small>Debt</small><strong>{money(property.debt)}</strong></div><div className="equity"><small>Calculated equity</small><strong>{money(property.value - property.debt)}</strong></div></div><div className="property-meta">{property.squareFeet ? <span>{Number(property.squareFeet).toLocaleString('en-US', { maximumFractionDigits: 0 })} sq ft</span> : null}{property.acreage ? <span>{Number(property.acreage).toLocaleString('en-US', { maximumFractionDigits: 2 })} acres</span> : null}{!property.squareFeet && !property.acreage ? <span>{property.size}</span> : null}{property.rent ? <span>{money(property.rent)} / {property.rentPeriod === 'annual' ? 'year' : 'month'}</span> : null}{property.bedrooms ? <span>{property.bedrooms} bedrooms</span> : null}{property.bathrooms ? <span>{property.bathrooms} bathrooms</span> : null}{property.loadingBayDoors ? <span>{property.loadingBayDoors} loading docks</span> : null}{property.rollUpDoors ? <span>{property.rollUpDoors} roll-up doors</span> : null}{property.tenantCount ? <span>{property.tenantCount} tenants</span> : null}<span>NOI {money(property.noi)}</span><span>Zoning {property.zoning}</span></div><label className="property-pdf-select"><input type="checkbox" aria-label={'Include ' + property.title + ' in PDF'} checked={selectedIds.has(property.id)} disabled={pdfBusy} onChange={(event) => selectForPdf([property.id], event.target.checked)} /> Include in PDF</label><div className="card-actions"><button className="button secondary" onClick={() => setModal({ type: 'property', property, ownerEventNumber: participants.get(property.ownerId)?.number })}>Edit Details</button><button className="text-button" onClick={() => setModal({ type: 'property-view', property, event: selectedEvent, ownerEventNumber: participants.get(property.ownerId)?.number })}>View Property <ArrowRight size={15} /></button></div></div>
    </article>)}</div>
    {!eventLoading && !eventError && !shown.length && <div className="property-empty"><Search size={28} /><h2>No properties found</h2><p>{selectedEvent && !eventProperties.length ? 'No properties visible to you are registered for this event.' : 'Try changing your search or clearing one or more filters.'}</p><button className="button secondary" onClick={() => { setQuery(''); setEventId(''); setEventResults(null); resetFilters(); }}>Clear search and filters</button></div>}
  </>;
}

function FilterRange({ label, minName, maxName, filters, updateFilter }) {
  return <fieldset className="filter-range"><legend>{label}</legend><label><span>Minimum</span><div><b>$</b><input type="number" min="0" step="1000" inputMode="numeric" value={filters[minName]} onChange={(event) => updateFilter(minName, event.target.value)} placeholder="No minimum" /></div></label><label><span>Maximum</span><div><b>$</b><input type="number" min="0" step="1000" inputMode="numeric" value={filters[maxName]} onChange={(event) => updateFilter(maxName, event.target.value)} placeholder="No maximum" /></div></label></fieldset>;
}

function Offers({ offers, setOffers, setModal, notify, eventId, events, accountId, role, live }) {
  const [savedOffers, setSavedOffers] = useState([]);
  const [error, setError] = useState('');
  const [acceptingId, setAcceptingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    if (!live || !accountId) return;
    let current = true;
    const requests = [loadEventAssetOffers(eventId)];
    if (!eventId) requests.push(loadPropertyExchangeOffers());
    Promise.allSettled(requests).then((results) => {
      if (!current) return;
      setSavedOffers(results.flatMap((result) => result.status === 'fulfilled' ? result.value : []));
      const failure = results.find((result) => result.status === 'rejected')?.reason;
      if (failure) setError(['42P01', '42703', 'PGRST205', 'PGRST202'].includes(failure.code)
        ? 'Apply the exchange offer SQL migrations in Supabase to load all offer history.'
        : failure.message || 'Could not load all saved offers.');
    });
    return () => { current = false; };
  }, [live, accountId, eventId, offers]);

  const localOffers = offers.filter((offer) => (!eventId || offer.eventId === eventId) && (!offer.viewerId || offer.viewerId === accountId));
  const visibleOffers = [...new Map([...localOffers, ...savedOffers]
    .map((offer) => [offer.id, offer])).values()];

  async function acceptOffer(offer) {
    setError('');
    setAcceptingId(offer.id);
    try {
      await acceptExchangeOffer(offer);
      setSavedOffers((current) => current.map((item) => item.id === offer.id ? { ...item, status: 'Accepted' } : item));
      setOffers((current) => current.map((item) => item.id === offer.id ? { ...item, status: 'Accepted' } : item));
      notify('Offer accepted');
    } catch (failure) {
      setError(failure.message || 'Could not accept the offer.');
    } finally {
      setAcceptingId(null);
    }
  }

  async function downloadOffer(offer) {
    setError('');
    setDownloadingId(offer.id);
    try {
      const { createExchangeOfferPdf } = await import('./lib/exchangeOfferPdf');
      const { pdf, filename } = createExchangeOfferPdf(offer, events.find((event) => event.id === offer.eventId));
      pdf.save(filename);
    } catch (failure) {
      setError(failure.message || 'Could not create the offer PDF.');
    } finally {
      setDownloadingId(null);
    }
  }

  return <>
    <PageHeading eyebrow="Private negotiations" title="Exchange offers" copy="Offers are visible only to the exchange parties and council administrators." action={<button className="button primary" onClick={() => setModal('offer')}><Plus size={17} /> Initiate offer</button>} />
    <div className="privacy-banner"><Lock size={20} /><div><strong>Party-only visibility</strong><p>Financial terms and boot details are protected from other council members.</p></div></div>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <div className="offer-list">{visibleOffers.map((offer) => <article className="offer-card" key={offer.id}>
      <div className="offer-route"><div><span className="avatar small-avatar">{offer.from.split(' ').map((s) => s[0]).join('')}</span><small>OFFERED BY</small><strong>{offer.from}</strong></div><div className="route-line"><ArrowRight /></div><div><span className="avatar small-avatar pale">{offer.to.split(' ').map((s) => s[0]).join('')}</span><small>REQUESTED FROM</small><strong>{offer.to}</strong></div></div>
      <div className="offer-assets"><div><small>Asset offered</small><strong>{offer.offered}</strong></div><ArrowRight size={18} /><div><small>Asset requested</small><strong>{offer.requested}</strong></div><div className="boot"><small>Proposed boot</small><strong>{offer.boot == null ? '—' : reportAmount(offer.boot)}</strong></div></div>
      <div className="offer-footer"><span className={`status ${offer.status === 'Countered' ? 'warning' : ''}`}>{offer.status}</span><span><Lock size={13} /> {offer.visible}</span><div>
        {canManageOffer(offer, accountId, role) && <>
          <button className="button secondary" onClick={() => setModal({ type: 'offer', offer })}>Edit offer</button>
          <button className="button secondary" disabled={downloadingId !== null} onClick={() => downloadOffer(offer)}>{downloadingId === offer.id ? 'Creating PDF…' : 'Download PDF'}</button>
        </>}
        {offer.status === 'Awaiting response' && (live
          ? offer.recipientId === accountId && <button className="button primary" disabled={acceptingId !== null} onClick={() => acceptOffer(offer)}>Accept</button>
          : <><button className="button secondary" onClick={() => notify('Counteroffer started')}>Counter</button><button className="button primary" onClick={() => { setOffers(offers.map((o) => o.id === offer.id ? { ...o, status: 'Accepted' } : o)); notify('Offer accepted'); }}>Accept</button></>)}
      </div></div>
    </article>)}</div>
  </>;
}

function useBoardEntryRemoval({ canRemove, live, eventId, deleteEntry, setEntries, setError, notify }) {
  const [removingId, setRemovingId] = useState(null);

  async function removeEntry(entry) {
    if (!canRemove || removingId !== null || !eventId || entry.eventId !== eventId) return;
    if (!window.confirm(`Permanently remove entry #${entry.id} for ${entry.name} from this event?`)) return;

    setRemovingId(entry.id);
    setError('');
    try {
      if (live) await deleteEntry(eventId, entry.id);
      setEntries((current) => current.filter((item) => item.id !== entry.id || item.eventId !== eventId));
      notify('Entry removed');
    } catch (error) {
      setError(error.message || 'Unable to remove this entry.');
    } finally {
      setRemovingId(null);
    }
  }

  return { removingId, removeEntry };
}

function BoardEntryActions({ entry, isAdmin, disabled, removingId, onEdit, onRemove, onOffer }) {
  return <div className="cash-paper-actions">
    <button type="button" className="button secondary" disabled={disabled}
      aria-label={`Initiate offer for entry #${entry.id} for ${entry.name}`} onClick={onOffer}>Initiate offer</button>
    {isAdmin && <>
      <button type="button" className="button secondary" disabled={disabled} onClick={() => onEdit(entry)}>Edit</button>
      <button type="button" className="button secondary board-entry-remove" disabled={disabled}
        aria-label={`Remove entry #${entry.id} for ${entry.name}`} onClick={() => onRemove(entry)}>
        {removingId === entry.id ? 'Removing…' : 'Remove'}
      </button>
    </>}
  </div>;
}

const reportMoney = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const reportAmount = (value) => value == null || value === '' ? '' : reportMoney.format(Number(value) || 0);

function WorksheetParticipantStatus({ lookup }) {
  if (lookup.loading) return <p role="status" className="field-note">Loading event numbers…</p>;
  if (!lookup.error) return null;
  return <div className="error-banner" role="alert">
    <div><strong>Event numbers are unavailable.</strong><span>{lookup.error}</span></div>
    <button className="button secondary" type="button" onClick={lookup.refresh}>Retry</button>
  </div>;
}

function WorksheetParticipantName({ lookup, entry }) {
  const number = lookup.participants.get(entry.userId)?.number;
  return <>
    <strong>{eventName(lookup.participants, entry.userId, entry.name)}</strong>
    {!lookup.loading && !lookup.error && number == null && <small>No event number</small>}
  </>;
}

function CashAndPaper({ live, notify, adminUserId, events, role, managedEvent, onInitiateOffer }) {
  const availableEvents = boardEventsForRole(events, role);
  const [selectedEventId, setSelectedEventId] = useState(availableEvents[0]?.id || '');
  const participantLookup = useWorksheetParticipants(selectedEventId, live, role, demoParticipants);
  const { participants, users } = participantLookup;
  const [entries, setEntries] = useState([]);
  const [draft, setDraft] = useState(emptyCashPaperDraft);
  const [loadedEventId, setLoadedEventId] = useState(null);
  const [loading, setLoading] = useState(live);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(emptyCashPaperDraft);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const isAdmin = role === 'admin';
  const { removingId, removeEntry } = useBoardEntryRemoval({
    canRemove: isAdmin, live, eventId: selectedEventId, deleteEntry: deleteCashPaperEntry, setEntries, setError, notify,
  });

  useEffect(() => {
    if (!availableEvents.some((event) => event.id === selectedEventId)) setSelectedEventId(availableEvents[0]?.id || '');
  }, [availableEvents, selectedEventId]);

  useEffect(() => {
    setEditingId(null);
    setDraft(emptyCashPaperDraft());
    if (!selectedEventId) {
      setEntries([]);
      setLoading(false);
      return;
    }
    if (!live) {
      setEntries([]);
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    setLoadedEventId(null);
    setError('');
    loadCashPaperEntries(selectedEventId)
      .then((items) => {
        if (!current) return;
        setEntries(items);
        setLoadedEventId(selectedEventId);
      })
      .catch((loadError) => { if (current) setError(loadError.message || 'Unable to load cash and paper entries for this event.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [live, selectedEventId]);

  const saveDraft = async (nextDraft) => {
    if (!isAdmin || !selectedEventId || !isCashPaperDraftComplete(nextDraft) || saving) return;
    const selectedUser = users.find((user) => user.id === nextDraft.userId);
    if (!selectedUser) {
      setError('Choose a participant registered for this meeting or event.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const values = { ...nextDraft, name: selectedUser.fullName };
      const entry = live
        ? await createCashPaperEntry(adminUserId, selectedEventId, values)
        : { id: String(Number(entries[entries.length - 1]?.id || 0) + 1), eventId: selectedEventId, userId: nextDraft.userId, name: values.name, amount: Number(nextDraft.amount), instrument: nextDraft.instrument, notes: nextDraft.notes.trim() };
      setEntries((current) => [...current, entry]);
      setDraft(emptyCashPaperDraft());
      notify(`${entry.name}'s ${entry.instrument} entry was added`);
    } catch (saveError) {
      setError(saveError.message || 'Unable to save this cash or paper entry.');
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (field, value, trySave = false) => {
    const nextDraft = { ...draft, [field]: value };
    setDraft(nextDraft);
    if (trySave) saveDraft(nextDraft);
  };

  const startEditing = (entry) => {
    setError('');
    setEditingId(entry.id);
    setEditDraft({ userId: entry.userId, amount: String(entry.amount), instrument: entry.instrument, notes: entry.notes || '' });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditDraft(emptyCashPaperDraft());
  };

  const saveEdit = async () => {
    if (!isCashPaperDraftComplete(editDraft) || updating) {
      if (!isCashPaperDraftComplete(editDraft)) setError('Choose a registered participant, enter an amount greater than zero, and select Cash or Paper.');
      return;
    }
    const selectedUser = users.find((user) => user.id === editDraft.userId);
    if (!selectedUser) {
      setError('Choose a participant registered for this meeting or event.');
      return;
    }
    setUpdating(true);
    setError('');
    try {
      const values = { ...editDraft, name: selectedUser.fullName };
      const updatedEntry = live
        ? await updateCashPaperEntry(editingId, values)
        : { id: editingId, eventId: selectedEventId, userId: editDraft.userId, name: values.name, amount: Number(editDraft.amount), instrument: editDraft.instrument, notes: editDraft.notes.trim() };
      setEntries((current) => current.map((entry) => entry.id === editingId ? updatedEntry : entry));
      cancelEditing();
      notify('Cash and Paper entry updated');
    } catch (updateError) {
      setError(updateError.message || 'Unable to update this cash or paper entry.');
    } finally {
      setUpdating(false);
    }
  };

  return <>
    <PageHeading eyebrow="Exchange resources" title="Cash and Paper" copy={isAdmin ? 'Record the cash or paper available for a specific meeting or event.' : 'Revisit the cash and paper information recorded for meetings and events you attended.'} />
    <EventBoardSelector events={events} managedEvent={managedEvent} role={role} selectedEventId={selectedEventId} onChange={setSelectedEventId} loading={loading || removingId !== null} />
    <WorksheetParticipantStatus lookup={participantLookup} />
    {isAdmin && selectedEventId && <BoardReportActions key={selectedEventId} title="Cash and Paper"
      event={availableEvents.find((event) => event.id === selectedEventId)} live={live}
      disabled={loading || participantLookup.loading || Boolean(participantLookup.error) || saving || updating || removingId !== null || (live && loadedEventId !== selectedEventId)}
      makeTables={() => [{ columns: [['ID', .07], ['Member', .23], ['Amount', .14], ['Type', .12], ['Notes', .44]],
        rows: entries.filter((entry) => entry.eventId === selectedEventId).map((entry) => [entry.id, eventName(participants, entry.userId, entry.name), reportAmount(entry.amount), entry.instrument === 'cash' ? 'Cash' : 'Paper', entry.notes]) }]} />}
    {error && <div className="error-banner" role="alert"><strong>Cash and Paper needs attention.</strong><span>{error}</span></div>}
    <div className="panel admin-table-panel cash-paper-panel">
      <div className="panel-heading"><div><p className="eyebrow">{isAdmin ? 'Administrator worksheet' : 'Meeting record'}</p><h2>Available funds and paper</h2></div><span className="status success">{entries.length} saved</span></div>
      <div className="table-wrap"><table className="cash-paper-table">
        <thead><tr><th>Entry ID</th><th>Participant</th><th>Amount</th><th>Cash or Paper</th><th>Notes</th><th>Actions</th></tr></thead>
        <tbody>
          {entries.map((entry) => isAdmin && editingId === entry.id ? <tr className="cash-paper-entry-row cash-paper-edit-row" key={entry.id}>
            <td><span className="number-chip">{entry.id}</span></td>
            <td><select aria-label={`User name for entry ${entry.id}`} value={users.some((user) => user.id === editDraft.userId) ? editDraft.userId : ""} disabled={updating || participantLookup.loading || !users.length} onChange={(event) => setEditDraft((current) => ({ ...current, userId: event.target.value }))}><option value="" disabled>Select a registered participant</option>{users.map((user) => <option key={user.id} value={user.id}>{eventName(participants, user.id, user.fullName)}</option>)}</select></td>
            <td><label className="cash-paper-amount"><span>$</span><input aria-label={`Amount for entry ${entry.id}`} type="number" min="0.01" step="0.01" inputMode="decimal" value={editDraft.amount} disabled={updating} onChange={(event) => setEditDraft((current) => ({ ...current, amount: event.target.value }))} /></label></td>
            <td><select aria-label={`Cash or Paper for entry ${entry.id}`} value={editDraft.instrument} disabled={updating} onChange={(event) => setEditDraft((current) => ({ ...current, instrument: event.target.value }))}><option value="cash">Cash</option><option value="paper">Paper</option></select></td>
            <td><input aria-label={`Notes for entry ${entry.id}`} type="text" value={editDraft.notes} disabled={updating} placeholder="Add notes (optional)" onChange={(event) => setEditDraft((current) => ({ ...current, notes: event.target.value }))} /></td>
            <td><div className="cash-paper-actions"><button type="button" className="button primary" disabled={updating} onClick={saveEdit}>{updating ? 'Saving…' : 'Save'}</button><button type="button" className="button secondary" disabled={updating} onClick={cancelEditing}>Cancel</button></div></td>
          </tr> : <tr key={entry.id}>
            <td><span className="number-chip">{entry.id}</span></td><td><WorksheetParticipantName lookup={participantLookup} entry={entry} /></td><td><strong>{money(entry.amount)}</strong></td><td><span className={`status ${entry.instrument === 'cash' ? 'success' : 'warning'}`}>{entry.instrument === 'cash' ? 'Cash' : 'Paper'}</span></td><td className="cash-paper-notes">{entry.notes || '—'}</td><td><BoardEntryActions entry={entry} isAdmin={isAdmin}
              disabled={loading || saving || updating || editingId !== null || removingId !== null || entry.eventId !== selectedEventId}
              removingId={removingId} onEdit={startEditing} onRemove={removeEntry}
              onOffer={() => onInitiateOffer('cash_paper', entry)} /></td>
          </tr>)}
          {isAdmin && selectedEventId && <tr className="cash-paper-entry-row">
            <td><span className="new-row-id">{saving ? 'Saving…' : 'New'}</span></td>
            <td><select aria-label="User name" value={users.some((user) => user.id === draft.userId) ? draft.userId : ""} disabled={saving || editingId !== null || loading || participantLookup.loading || !users.length} onChange={(event) => updateDraft('userId', event.target.value)}><option value="" disabled>{participantLookup.loading ? 'Loading participants…' : users.length ? 'Select a registered participant' : 'No registered participants'}</option>{users.map((user) => <option key={user.id} value={user.id}>{eventName(participants, user.id, user.fullName)}</option>)}</select></td>
            <td><label className="cash-paper-amount"><span>$</span><input aria-label="Amount" type="number" min="0.01" step="0.01" inputMode="decimal" value={draft.amount} disabled={saving || editingId !== null} placeholder="0.00" onChange={(event) => updateDraft('amount', event.target.value)} /></label></td>
            <td><select aria-label="Cash or Paper" value={draft.instrument} disabled={saving || editingId !== null} onChange={(event) => updateDraft('instrument', event.target.value)}><option value="" disabled>Select one</option><option value="cash">Cash</option><option value="paper">Paper</option></select></td>
            <td><input aria-label="Notes" type="text" value={draft.notes} disabled={saving || editingId !== null} placeholder="Add notes (optional)" onChange={(event) => updateDraft('notes', event.target.value)} onBlur={() => saveDraft(draft)} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></td>
            <td><span className="new-row-id">Auto-save</span></td>
          </tr>}
        </tbody>
      </table></div>
      {!loading && selectedEventId && !entries.length && !isAdmin && <div className="empty-table">No Cash and Paper entries have been recorded for this meeting or event.</div>}
      {isAdmin && <p className="cash-paper-note">Complete the row, then leave the Notes box or press Enter to save it. Another blank row will appear automatically.</p>}
    </div>
  </>;
}

function HaveWant({ live, notify, adminUserId, events, role, managedEvent, onInitiateOffer }) {
  const availableEvents = boardEventsForRole(events, role);
  const [selectedEventId, setSelectedEventId] = useState(availableEvents[0]?.id || '');
  const participantLookup = useWorksheetParticipants(selectedEventId, live, role, demoParticipants);
  const { participants, users } = participantLookup;
  const [entries, setEntries] = useState([]);
  const [draft, setDraft] = useState(emptyHaveWantDraft);
  const [loadedEventId, setLoadedEventId] = useState(null);
  const [loading, setLoading] = useState(live);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(emptyHaveWantDraft);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const isAdmin = role === 'admin';
  const { removingId, removeEntry } = useBoardEntryRemoval({
    canRemove: isAdmin, live, eventId: selectedEventId, deleteEntry: deleteHaveWantEntry, setEntries, setError, notify,
  });

  useEffect(() => {
    if (!availableEvents.some((event) => event.id === selectedEventId)) setSelectedEventId(availableEvents[0]?.id || '');
  }, [availableEvents, selectedEventId]);

  useEffect(() => {
    setEditingId(null);
    setDraft(emptyHaveWantDraft());
    if (!selectedEventId) {
      setEntries([]);
      setLoading(false);
      return;
    }
    if (!live) {
      setEntries([]);
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    setLoadedEventId(null);
    setError('');
    loadHaveWantEntries(selectedEventId)
      .then((items) => {
        if (!current) return;
        setEntries(items);
        setLoadedEventId(selectedEventId);
      })
      .catch((loadError) => { if (current) setError(loadError.message || 'Unable to load Have / Want entries for this event.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [live, selectedEventId]);

  const saveDraft = async (nextDraft) => {
    if (!isAdmin || !selectedEventId || !isHaveWantDraftComplete(nextDraft) || saving) return;
    const selectedUser = users.find((user) => user.id === nextDraft.userId);
    if (!selectedUser) {
      setError('Choose a participant registered for this meeting or event.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const values = { ...nextDraft, name: selectedUser.fullName };
      const entry = live
        ? await createHaveWantEntry(adminUserId, selectedEventId, values)
        : { id: String(Number(entries[entries.length - 1]?.id || 0) + 1), eventId: selectedEventId, userId: nextDraft.userId, name: values.name, description: nextDraft.description.trim(), entryType: nextDraft.entryType, notes: nextDraft.notes.trim() };
      setEntries((current) => [...current, entry]);
      setDraft(emptyHaveWantDraft());
      notify(`${entry.name}'s ${entry.entryType === 'have' ? 'Have' : 'Want'} entry was added`);
    } catch (saveError) {
      setError(saveError.message || 'Unable to save this Have / Want entry.');
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const startEditing = (entry) => {
    setError('');
    setEditingId(entry.id);
    setEditDraft({ userId: entry.userId, description: entry.description, entryType: entry.entryType, notes: entry.notes || '' });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditDraft(emptyHaveWantDraft());
  };

  const saveEdit = async () => {
    if (!isHaveWantDraftComplete(editDraft) || updating) {
      if (!isHaveWantDraftComplete(editDraft)) setError('Choose a registered participant, enter a description, and select Have or Want.');
      return;
    }
    const selectedUser = users.find((user) => user.id === editDraft.userId);
    if (!selectedUser) {
      setError('Choose a participant registered for this meeting or event.');
      return;
    }
    setUpdating(true);
    setError('');
    try {
      const values = { ...editDraft, name: selectedUser.fullName };
      const updatedEntry = live
        ? await updateHaveWantEntry(editingId, values)
        : { id: editingId, eventId: selectedEventId, userId: editDraft.userId, name: values.name, description: editDraft.description.trim(), entryType: editDraft.entryType, notes: editDraft.notes.trim() };
      setEntries((current) => current.map((entry) => entry.id === editingId ? updatedEntry : entry));
      cancelEditing();
      notify('Have / Want entry updated');
    } catch (updateError) {
      setError(updateError.message || 'Unable to update this Have / Want entry.');
    } finally {
      setUpdating(false);
    }
  };

  return <>
    <PageHeading eyebrow="Exchange interests" title="Have / Want" copy={isAdmin ? 'Record what each council member has available and what they want for a specific meeting or event.' : 'Revisit the Have / Want information recorded for meetings and events you attended.'} />
    <EventBoardSelector events={events} managedEvent={managedEvent} role={role} selectedEventId={selectedEventId} onChange={setSelectedEventId} loading={loading || removingId !== null} />
    <WorksheetParticipantStatus lookup={participantLookup} />
    {isAdmin && selectedEventId && <BoardReportActions key={selectedEventId} title="Have / Want"
      event={availableEvents.find((event) => event.id === selectedEventId)} live={live}
      disabled={loading || participantLookup.loading || Boolean(participantLookup.error) || saving || updating || removingId !== null || (live && loadedEventId !== selectedEventId)}
      makeTables={() => [{ columns: [['ID', .07], ['Member', .20], ['Type', .11], ['Description', .31], ['Notes', .31]],
        rows: entries.filter((entry) => entry.eventId === selectedEventId).map((entry) => [entry.id, eventName(participants, entry.userId, entry.name), entry.entryType === 'have' ? 'Have' : 'Want', entry.description, entry.notes]) }]} />}
    {error && <div className="error-banner" role="alert"><strong>Have / Want needs attention.</strong><span>{error}</span></div>}
    <div className="panel admin-table-panel cash-paper-panel">
      <div className="panel-heading"><div><p className="eyebrow">{isAdmin ? 'Administrator worksheet' : 'Meeting record'}</p><h2>Participant exchange interests</h2></div><span className="status success">{entries.length} saved</span></div>
      <div className="table-wrap"><table className="cash-paper-table">
        <thead><tr><th>Entry ID</th><th>Participant</th><th>Description</th><th>Have or Want</th><th>Notes</th><th>Actions</th></tr></thead>
        <tbody>
          {entries.map((entry) => isAdmin && editingId === entry.id ? <tr className="cash-paper-entry-row cash-paper-edit-row" key={entry.id}>
            <td><span className="number-chip">{entry.id}</span></td>
            <td><select aria-label={`User name for entry ${entry.id}`} value={users.some((user) => user.id === editDraft.userId) ? editDraft.userId : ""} disabled={updating || participantLookup.loading || !users.length} onChange={(event) => setEditDraft((current) => ({ ...current, userId: event.target.value }))}><option value="" disabled>Select a registered participant</option>{users.map((user) => <option key={user.id} value={user.id}>{eventName(participants, user.id, user.fullName)}</option>)}</select></td>
            <td><input aria-label={`Description for entry ${entry.id}`} type="text" value={editDraft.description} disabled={updating} placeholder="What is available or wanted?" onChange={(event) => setEditDraft((current) => ({ ...current, description: event.target.value }))} /></td>
            <td><select aria-label={`Have or Want for entry ${entry.id}`} value={editDraft.entryType} disabled={updating} onChange={(event) => setEditDraft((current) => ({ ...current, entryType: event.target.value }))}><option value="have">Have</option><option value="want">Want</option></select></td>
            <td><input aria-label={`Notes for entry ${entry.id}`} type="text" value={editDraft.notes} disabled={updating} placeholder="Add notes (optional)" onChange={(event) => setEditDraft((current) => ({ ...current, notes: event.target.value }))} /></td>
            <td><div className="cash-paper-actions"><button type="button" className="button primary" disabled={updating} onClick={saveEdit}>{updating ? 'Saving…' : 'Save'}</button><button type="button" className="button secondary" disabled={updating} onClick={cancelEditing}>Cancel</button></div></td>
          </tr> : <tr key={entry.id}>
            <td><span className="number-chip">{entry.id}</span></td><td><WorksheetParticipantName lookup={participantLookup} entry={entry} /></td><td><strong>{entry.description}</strong></td><td><span className={`status ${entry.entryType === 'have' ? 'success' : 'warning'}`}>{entry.entryType === 'have' ? 'Have' : 'Want'}</span></td><td className="cash-paper-notes">{entry.notes || '—'}</td><td><BoardEntryActions entry={entry} isAdmin={isAdmin}
              disabled={loading || saving || updating || editingId !== null || removingId !== null || entry.eventId !== selectedEventId}
              removingId={removingId} onEdit={startEditing} onRemove={removeEntry}
              onOffer={() => onInitiateOffer('have_want', entry)} /></td>
          </tr>)}
          {isAdmin && selectedEventId && <tr className="cash-paper-entry-row">
            <td><span className="new-row-id">{saving ? 'Saving…' : 'New'}</span></td>
            <td><select aria-label="User name" value={users.some((user) => user.id === draft.userId) ? draft.userId : ""} disabled={saving || editingId !== null || loading || participantLookup.loading || !users.length} onChange={(event) => updateDraft('userId', event.target.value)}><option value="" disabled>{participantLookup.loading ? 'Loading participants…' : users.length ? 'Select a registered participant' : 'No registered participants'}</option>{users.map((user) => <option key={user.id} value={user.id}>{eventName(participants, user.id, user.fullName)}</option>)}</select></td>
            <td><input aria-label="Description" type="text" value={draft.description} disabled={saving || editingId !== null} placeholder="What is available or wanted?" onChange={(event) => updateDraft('description', event.target.value)} /></td>
            <td><select aria-label="Have or Want" value={draft.entryType} disabled={saving || editingId !== null} onChange={(event) => updateDraft('entryType', event.target.value)}><option value="" disabled>Select one</option><option value="have">Have</option><option value="want">Want</option></select></td>
            <td><input aria-label="Notes" type="text" value={draft.notes} disabled={saving || editingId !== null} placeholder="Add notes (optional)" onChange={(event) => updateDraft('notes', event.target.value)} onBlur={() => saveDraft(draft)} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></td>
            <td><span className="new-row-id">Auto-save</span></td>
          </tr>}
        </tbody>
      </table></div>
      {!loading && selectedEventId && !entries.length && !isAdmin && <div className="empty-table">No Have / Want entries have been recorded for this meeting or event.</div>}
      {isAdmin && <p className="cash-paper-note">Complete the row, then leave the Notes box or press Enter to save it. Another blank row will appear automatically.</p>}
    </div>
  </>;
}

function PersonalPropertyServices({ live, notify, adminUserId, events, role, managedEvent, onInitiateOffer }) {
  const availableEvents = boardEventsForRole(events, role);
  const [selectedEventId, setSelectedEventId] = useState(availableEvents[0]?.id || '');
  const participantLookup = useWorksheetParticipants(selectedEventId, live, role, demoParticipants);
  const { participants, users } = participantLookup;
  const [entries, setEntries] = useState([]);
  const [draft, setDraft] = useState(emptyPersonalPropertyServiceDraft);
  const [loadedEventId, setLoadedEventId] = useState(null);
  const [loading, setLoading] = useState(live);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(emptyPersonalPropertyServiceDraft);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const isAdmin = role === 'admin';
  const { removingId, removeEntry } = useBoardEntryRemoval({
    canRemove: isAdmin, live, eventId: selectedEventId, deleteEntry: deletePersonalPropertyServiceEntry, setEntries, setError, notify,
  });

  useEffect(() => {
    if (!availableEvents.some((event) => event.id === selectedEventId)) setSelectedEventId(availableEvents[0]?.id || '');
  }, [availableEvents, selectedEventId]);

  useEffect(() => {
    setEditingId(null);
    setDraft(emptyPersonalPropertyServiceDraft());
    if (!selectedEventId) {
      setEntries([]);
      setLoading(false);
      return;
    }
    if (!live) {
      setEntries([]);
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    setLoadedEventId(null);
    setError('');
    loadPersonalPropertyServiceEntries(selectedEventId)
      .then((items) => {
        if (!current) return;
        setEntries(items);
        setLoadedEventId(selectedEventId);
      })
      .catch((loadError) => { if (current) setError(loadError.message || 'Unable to load Personal Property and Services entries for this event.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [live, selectedEventId]);

  const saveDraft = async (nextDraft) => {
    if (!isAdmin || !selectedEventId || !isPersonalPropertyServiceDraftComplete(nextDraft) || saving) return;
    const selectedUser = users.find((user) => user.id === nextDraft.userId);
    if (!selectedUser) {
      setError('Choose a participant registered for this meeting or event.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const values = { ...nextDraft, name: selectedUser.fullName };
      const entry = live
        ? await createPersonalPropertyServiceEntry(adminUserId, selectedEventId, values)
        : { id: String(Number(entries[entries.length - 1]?.id || 0) + 1), eventId: selectedEventId, userId: nextDraft.userId, name: values.name, value: Number(nextDraft.value), resourceType: nextDraft.resourceType, notes: nextDraft.notes.trim() };
      setEntries((current) => [...current, entry]);
      setDraft(emptyPersonalPropertyServiceDraft());
      notify(`${entry.name}'s ${entry.resourceType === 'service' ? 'service' : 'personal property'} entry was added`);
    } catch (saveError) {
      setError(saveError.message || 'Unable to save this personal property or service entry.');
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const startEditing = (entry) => {
    setError('');
    setEditingId(entry.id);
    setEditDraft({ userId: entry.userId, value: String(entry.value), resourceType: entry.resourceType, notes: entry.notes || '' });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditDraft(emptyPersonalPropertyServiceDraft());
  };

  const saveEdit = async () => {
    if (!isPersonalPropertyServiceDraftComplete(editDraft) || updating) {
      if (!isPersonalPropertyServiceDraftComplete(editDraft)) setError('Choose a registered participant, enter a value greater than zero, and select Personal Property or Service.');
      return;
    }
    const selectedUser = users.find((user) => user.id === editDraft.userId);
    if (!selectedUser) {
      setError('Choose a participant registered for this meeting or event.');
      return;
    }
    setUpdating(true);
    setError('');
    try {
      const values = { ...editDraft, name: selectedUser.fullName };
      const updatedEntry = live
        ? await updatePersonalPropertyServiceEntry(editingId, values)
        : { id: editingId, eventId: selectedEventId, userId: editDraft.userId, name: values.name, value: Number(editDraft.value), resourceType: editDraft.resourceType, notes: editDraft.notes.trim() };
      setEntries((current) => current.map((entry) => entry.id === editingId ? updatedEntry : entry));
      cancelEditing();
      notify('Personal Property and Services entry updated');
    } catch (updateError) {
      setError(updateError.message || 'Unable to update this personal property or service entry.');
    } finally {
      setUpdating(false);
    }
  };

  return <>
    <PageHeading eyebrow="Exchange resources" title="Personal Property and Services" copy={isAdmin ? 'Record personal property and services for a specific meeting or event.' : 'Revisit the personal property and services recorded for meetings and events you attended.'} />
    <EventBoardSelector events={events} managedEvent={managedEvent} role={role} selectedEventId={selectedEventId} onChange={setSelectedEventId} loading={loading || removingId !== null} />
    <WorksheetParticipantStatus lookup={participantLookup} />
    {isAdmin && selectedEventId && <BoardReportActions key={selectedEventId} title="Personal Property and Services"
      event={availableEvents.find((event) => event.id === selectedEventId)} live={live}
      disabled={loading || participantLookup.loading || Boolean(participantLookup.error) || saving || updating || removingId !== null || (live && loadedEventId !== selectedEventId)}
      makeTables={() => [{ columns: [['ID', .07], ['Member', .21], ['Value', .13], ['Type', .17], ['Notes', .42]],
        rows: entries.filter((entry) => entry.eventId === selectedEventId).map((entry) => [entry.id, eventName(participants, entry.userId, entry.name), reportAmount(entry.value), entry.resourceType === 'personal_property' ? 'Personal Property' : 'Service', entry.notes]) }]} />}
    {error && <div className="error-banner" role="alert"><strong>Personal Property and Services needs attention.</strong><span>{error}</span></div>}
    <div className="panel admin-table-panel cash-paper-panel">
      <div className="panel-heading"><div><p className="eyebrow">{isAdmin ? 'Administrator worksheet' : 'Meeting record'}</p><h2>Available personal property and services</h2></div><span className="status success">{entries.length} saved</span></div>
      <div className="table-wrap"><table className="cash-paper-table">
        <thead><tr><th>Entry ID</th><th>Participant</th><th>Value</th><th>Personal Property or Service</th><th>Notes</th><th>Actions</th></tr></thead>
        <tbody>
          {entries.map((entry) => isAdmin && editingId === entry.id ? <tr className="cash-paper-entry-row cash-paper-edit-row" key={entry.id}>
            <td><span className="number-chip">{entry.id}</span></td>
            <td><select aria-label={`User name for entry ${entry.id}`} value={users.some((user) => user.id === editDraft.userId) ? editDraft.userId : ""} disabled={updating || participantLookup.loading || !users.length} onChange={(event) => setEditDraft((current) => ({ ...current, userId: event.target.value }))}><option value="" disabled>Select a registered participant</option>{users.map((user) => <option key={user.id} value={user.id}>{eventName(participants, user.id, user.fullName)}</option>)}</select></td>
            <td><label className="cash-paper-amount"><span>$</span><input aria-label={`Value for entry ${entry.id}`} type="number" min="0.01" step="0.01" inputMode="decimal" value={editDraft.value} disabled={updating} onChange={(event) => setEditDraft((current) => ({ ...current, value: event.target.value }))} /></label></td>
            <td><select aria-label={`Personal Property or Service for entry ${entry.id}`} value={editDraft.resourceType} disabled={updating} onChange={(event) => setEditDraft((current) => ({ ...current, resourceType: event.target.value }))}><option value="personal_property">Personal Property</option><option value="service">Service</option></select></td>
            <td><input aria-label={`Notes for entry ${entry.id}`} type="text" value={editDraft.notes} disabled={updating} placeholder="Describe the property or service" onChange={(event) => setEditDraft((current) => ({ ...current, notes: event.target.value }))} /></td>
            <td><div className="cash-paper-actions"><button type="button" className="button primary" disabled={updating} onClick={saveEdit}>{updating ? 'Saving…' : 'Save'}</button><button type="button" className="button secondary" disabled={updating} onClick={cancelEditing}>Cancel</button></div></td>
          </tr> : <tr key={entry.id}>
            <td><span className="number-chip">{entry.id}</span></td><td><WorksheetParticipantName lookup={participantLookup} entry={entry} /></td><td><strong>{money(entry.value)}</strong></td><td><span className={`status ${entry.resourceType === 'personal_property' ? 'success' : 'warning'}`}>{entry.resourceType === 'personal_property' ? 'Personal Property' : 'Service'}</span></td><td className="cash-paper-notes">{entry.notes || '—'}</td><td><BoardEntryActions entry={entry} isAdmin={isAdmin}
              disabled={loading || saving || updating || editingId !== null || removingId !== null || entry.eventId !== selectedEventId}
              removingId={removingId} onEdit={startEditing} onRemove={removeEntry}
              onOffer={() => onInitiateOffer('personal_service', entry)} /></td>
          </tr>)}
          {isAdmin && selectedEventId && <tr className="cash-paper-entry-row">
            <td><span className="new-row-id">{saving ? 'Saving…' : 'New'}</span></td>
            <td><select aria-label="User name" value={users.some((user) => user.id === draft.userId) ? draft.userId : ""} disabled={saving || editingId !== null || loading || participantLookup.loading || !users.length} onChange={(event) => updateDraft('userId', event.target.value)}><option value="" disabled>{participantLookup.loading ? 'Loading participants…' : users.length ? 'Select a registered participant' : 'No registered participants'}</option>{users.map((user) => <option key={user.id} value={user.id}>{eventName(participants, user.id, user.fullName)}</option>)}</select></td>
            <td><label className="cash-paper-amount"><span>$</span><input aria-label="Value" type="number" min="0.01" step="0.01" inputMode="decimal" value={draft.value} disabled={saving || editingId !== null} placeholder="0.00" onChange={(event) => updateDraft('value', event.target.value)} /></label></td>
            <td><select aria-label="Personal Property or Service" value={draft.resourceType} disabled={saving || editingId !== null} onChange={(event) => updateDraft('resourceType', event.target.value)}><option value="" disabled>Select one</option><option value="personal_property">Personal Property</option><option value="service">Service</option></select></td>
            <td><input aria-label="Notes" type="text" value={draft.notes} disabled={saving || editingId !== null} placeholder="Describe the property or service" onChange={(event) => updateDraft('notes', event.target.value)} onBlur={() => saveDraft(draft)} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></td>
            <td><span className="new-row-id">Auto-save</span></td>
          </tr>}
        </tbody>
      </table></div>
      {!loading && selectedEventId && !entries.length && !isAdmin && <div className="empty-table">No Personal Property and Services entries have been recorded for this meeting or event.</div>}
      {isAdmin && <p className="cash-paper-note">Complete the row, then leave the Notes box or press Enter to save it. Another blank row will appear automatically.</p>}
    </div>
  </>;
}

function nextZanderBoardName(boards) {
  const taken = new Set(boards.map((item) => item.name.toLowerCase()));
  let number = 1;
  while (taken.has('zander board ' + number)) number += 1;
  return 'Zander board ' + number;
}

function ZanderBoard({ demoBoards, properties, events, role, live, adminUserId, notify, managedEvent }) {
  const availableEvents = boardEventsForRole(events, role);
  const [selectedEventId, setSelectedEventId] = useState(availableEvents[0]?.id || '');
  const [boardProperties, setBoardProperties] = useState([]);
  const [savedBoards, setSavedBoards] = useState([]);
  const [boardId, setBoardId] = useState('');
  const [boardName, setBoardName] = useState('');
  const [boardEntries, setBoard] = useState(startingBoard);
  const [phase, setPhase] = useState('adding');
  const [matches, setMatches] = useState([]);
  const [loadedEventId, setLoadedEventId] = useState(null);
  const [loading, setLoading] = useState(live);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isAdmin = role === 'admin';
  const boardReady = Boolean(selectedEventId && loadedEventId === selectedEventId);
  const savedBoard = savedBoards.find((item) => item.id === boardId);
  const baseline = savedBoard?.board.length ? savedBoard.board : startingBoard;
  const dirty = (boardName !== (savedBoard?.name || nextZanderBoardName(savedBoards))) ||
    phase !== (savedBoard?.phase || 'adding') || JSON.stringify(boardEntries) !== JSON.stringify(baseline);
  const canEdit = boardReady && isAdmin && !saving && phase !== 'locked';
  const canAdd = canEdit && phase === 'adding';
  const selectableProperties = live ? boardProperties : properties;
  const board = refreshZanderPropertyDetails(boardEntries, selectableProperties);
  const selectedEventRef = useRef(selectedEventId);

  useEffect(() => { selectedEventRef.current = selectedEventId; }, [selectedEventId]);

  async function verifyEventProperties() {
    if (!live) return properties;
    const current = await loadEventBoardProperties(selectedEventId);
    if (selectedEventRef.current === selectedEventId) setBoardProperties(current);
    return current;
  }

  async function refreshEventProperties() {
    setError('');
    try {
      await verifyEventProperties();
    } catch (failure) {
      setError(failure.message || 'Unable to verify current property details.');
    }
  }
  const bootByTable = calculateZanderBoots(board);
  const bootNote = (boot) => boot.amount === 0 ? 'Equal equity'
    : 'Table ' + boot.payerTableId + ' adds to table ' + boot.receiverTableId;

  function openBoard(record, boards) {
    setBoardId(record?.id || '');
    setBoardName(record?.name || nextZanderBoardName(boards));
    setBoard(record?.board.length ? record.board : startingBoard);
    setPhase(record?.phase || 'adding');
    setMatches(record?.matches || []);
  }

  useEffect(() => {
    if (!availableEvents.some((event) => event.id === selectedEventId)) setSelectedEventId(availableEvents[0]?.id || '');
  }, [availableEvents, selectedEventId]);

  useEffect(() => {
    setError('');
    if (!selectedEventId) {
      setLoadedEventId(null);
      setLoading(false);
      return;
    }
    if (!live) {
      const boards = demoBoards.current.get(selectedEventId) || [];
      setSavedBoards(boards);
      openBoard(boards[0], boards);
      setLoadedEventId(selectedEventId);
      setLoading(false);
      return;
    }

    let current = true;
    setLoading(true);
    setLoadedEventId(null);
    Promise.all([loadZanderBoards(selectedEventId), loadEventBoardProperties(selectedEventId)])
      .then(([boards, eventProperties]) => {
        if (!current) return;
        setSavedBoards(boards);
        setBoardProperties(eventProperties);
        openBoard(boards[0], boards);
        setLoadedEventId(selectedEventId);
      })
      .catch((failure) => { if (current) setError(failure.message || 'Unable to load the Zander boards for this event.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [demoBoards, live, selectedEventId]);

  const confirmDiscard = () => !boardReady || !dirty || window.confirm('Discard unsaved changes to this Zander board?');

  function switchEvent(eventId) {
    if (!saving && confirmDiscard()) setSelectedEventId(eventId);
  }

  function switchBoard(nextId) {
    if (saving || nextId === boardId || !confirmDiscard()) return;
    const next = savedBoards.find((item) => item.id === nextId);
    if (next) {
      setError('');
      openBoard(next, savedBoards);
      if (live) refreshEventProperties();
    }
  }

  function startNewBoard() {
    if (!isAdmin || !savedBoard || dirty || saving) return;
    setError('');
    openBoard(null, savedBoards);
  }

  const persistBoard = async (nextBoard = board, nextPhase = phase, nextMatches = matches) => {
    if (!isAdmin || !selectedEventId || saving || !boardReady) return false;
    const name = boardName.trim();
    if (!name || name.length > 80) {
      setError('Enter a board name of 1 to 80 characters.');
      return false;
    }
    if (savedBoards.some((item) => item.id !== boardId && item.name.trim().toLowerCase() === name.toLowerCase())) {
      setError('A board with that name already exists for this event.');
      return false;
    }

    setSaving(true);
    setError('');
    try {
      const verifiedBoard = refreshZanderPropertyDetails(nextBoard, await verifyEventProperties());
      const nextBoots = calculateZanderBoots(verifiedBoard);
      const snapshot = verifiedBoard.map((entry) => {
        const boot = nextBoots.get(entry.id);
        return { ...entry, boot: boot ? String(boot.amount) : '' };
      });
      const payload = { id: boardId || null, version: savedBoard?.version, name, board: snapshot, phase: nextPhase, matches: nextMatches };
      const saved = live ? await saveZanderBoard(adminUserId, selectedEventId, payload) : {
        ...payload, id: boardId || crypto.randomUUID(), version: (savedBoard?.version || 0) + 1,
      };
      const boards = savedBoard ? savedBoards.map((item) => item.id === saved.id ? saved : item) : [...savedBoards, saved];
      if (!live) demoBoards.current.set(selectedEventId, boards);
      setSavedBoards(boards);
      openBoard(saved, boards);
      return true;
    } catch (failure) {
      setError(failure.message || 'Unable to save this Zander board.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  function removeTable(entry) {
    if (!canEdit || !window.confirm('Remove table ' + entry.id + ' and its relationships from this board?')) return;
    setBoard((current) => {
      const remaining = removeZanderTable(current, entry.id);
      return remaining.length ? remaining : startingBoard;
    });
    setMatches([]);
  }

  function clearBoard() {
    if (!isAdmin || saving || !boardReady ||
        !window.confirm('Clear this board and start over? The saved version stays available until you save the cleared board.')) return;
    setBoard(startingBoard);
    setMatches([]);
    setPhase('adding');
    setError('');
  }

  const updateFinance = (entryId, field, value) => {
    const cleaned = value.replace(/[^0-9.]/g, '');
    if (!/^\d*(?:\.\d{0,2})?$/.test(cleaned)) return;
    setBoard((current) => current.map((entry) => entry.id === entryId ? { ...entry, [field]: cleaned } : entry));
  };

  const selectProperty = (entryId, propertyId) => {
    setBoard((current) => {
      if (propertyId && !isZanderPropertyAvailable(current, entryId, propertyId)) return current;
      return current.map((entry) => {
        if (entry.id !== entryId) return entry;
        const property = selectableProperties.find((item) => item.id === propertyId);
        return { ...applyPropertyToZanderEntry(entry, propertyId, selectableProperties),
          propertyTitle: property?.title || '', propertyCode: property?.eventDisplayCode || '' };
      });
    });
  };

  const updateRelationship = (entryId, direction, index, value) => {
    setBoard((current) => updateZanderRelationship(current, entryId, direction, index, value));
  };

  const validateRelationship = (entryId, direction, index, value) => {
    if (String(value).trim() !== entryId) return;
    setBoard((current) => removeZanderSelfReference(current, entryId, direction, index));
    notify(`Table ${entryId} cannot be In or Out to itself`);
  };

  const addProperty = () => {
    if (!canAdd) return;
    setBoard((current) => {
      const nextNumber = Math.max(...current.map((entry) => Number(entry.id)), 0) + 1;
      const nextId = String(nextNumber);
      const updated = current.map((entry) => {
        if (entry.id !== '1') return entry;
        const incoming = [...entry.in];
        const availableIndex = incoming.findIndex((value) => !String(value).trim());
        if (availableIndex === -1) incoming.push(nextId);
        else incoming[availableIndex] = nextId;
        return { ...entry, in: incoming };
      });
      const newEntry = createZanderEntry(nextNumber);
      const incomingSources = updated.filter((entry) => entry.out.includes(nextId)).map((entry) => entry.id);
      incomingSources.forEach((sourceId, index) => {
        if (index >= newEntry.in.length) newEntry.in.push(sourceId);
        else newEntry.in[index] = sourceId;
      });
      return [...updated, newEntry];
    });
  };

  const handleBoardAction = async () => {
    if (phase === 'adding') {
      if (!await persistBoard(board, 'review', [])) return;
      setPhase('review');
      notify('Property entry closed. Review the board, then close the Zander.');
      return;
    }
    if (phase === 'review') {
      const cycles = findCycles(board, 4);
      if (!await persistBoard(board, 'locked', cycles)) return;
      setMatches(cycles);
      setPhase('locked');
      notify(`Zander closed · ${cycles.length} unique matches found`);
      return;
    }
    if (!await persistBoard(board, 'review', [])) return;
    setMatches([]);
    setPhase('review');
    notify('Zander reopened for administrator editing');
  };

  const saveCurrentBoard = async () => {
    if (await persistBoard()) notify('Zander board saved with this meeting or event');
  };

  const cardPosition = (entry) => {
    if (board.length < 4) return undefined;
    const number = Number(entry.id);
    const positions = {
      1: [2, 2], 2: [1, 1], 3: [1, 2], 4: [1, 3], 5: [2, 1],
      6: [2, 3], 7: [3, 1], 8: [3, 2], 9: [3, 3],
    };
    const position = positions[number] || [4 + Math.floor((number - 10) / 3), ((number - 10) % 3) + 1];
    return { gridRow: position[0], gridColumn: position[1] };
  };

  const actionLabel = phase === 'adding' ? 'Close Property' : phase === 'review' ? 'Close Zander' : 'Edit Zander';
  const ActionIcon = phase === 'locked' ? Unlock : Lock;
  const groupedMatches = [2, 3, 4].map((length) => ({ length, matches: matches.filter((match) => match.length === length) }));

  const makeZanderReport = async () => {
    const current = await verifyEventProperties();
    const byId = new Map(current.map((property) => [property.id, property]));
    const verifiedBoard = refreshZanderPropertyDetails(boardEntries, current);
    const verifiedBoots = calculateZanderBoots(verifiedBoard);
    const tables = [{
      heading: phase === 'locked' ? 'Closed property board' : 'Draft property board',
      columns: [['Table', .07], ['Property', .23], ['Value', .11], ['Debt', .11], ['Equity', .11], ['Boot', .17], ['In', .10], ['Out', .10]],
      rows: verifiedBoard.filter((entry) => entry.propertyId || entry.value || entry.debt).map((entry) => {
        const property = byId.get(entry.propertyId);
        const propertyLabel = entry.propertyId
          ? [entry.propertyCode || property?.eventDisplayCode, entry.propertyTitle || property?.title || 'Property record', live && !property ? 'Saved details (not currently registered)' : ''].filter(Boolean).join(' · ')
          : '';
        const boot = verifiedBoots.get(entry.id);
        const bootLabel = boot ? reportAmount(boot.amount) + '\n' + bootNote(boot) : '';
        return [entry.id, [propertyLabel, property?.ownerName].filter(Boolean).join('\n'), reportAmount(entry.value), reportAmount(entry.debt),
          reportAmount(zanderTableEquity(entry)), bootLabel,
          entry.in.filter(Boolean).join(', '), entry.out.filter(Boolean).join(', ')];
      }),
    }];
    if (phase === 'locked') tables.push({
      heading: 'Exchange matches',
      columns: [['Type', .22], ['Sequence by table number', .78]],
      rows: matches.map((match) => [match.length + '-way exchange', [...match, match[0]].join(' > ')]),
    });
    return tables;
  };

  return <>
    <PageHeading
      eyebrow="Exchange meeting worksheet"
      title="Zander board"
      copy={isAdmin ? "Save separate property boards and reports for each meeting or event." : "Revisit saved Zander boards for meetings and events you attended."}
      action={role === 'admin' ? <div className="zander-actions"><button className="button secondary" disabled={!boardReady || !selectedEventId || saving} onClick={saveCurrentBoard}>{saving ? 'Saving…' : 'Save Board'}</button><button className="button primary" disabled={!boardReady || !selectedEventId || saving} onClick={handleBoardAction}><ActionIcon size={17} /> {actionLabel}</button></div> : null}
    />
    <EventBoardSelector events={events} managedEvent={managedEvent} role={role} selectedEventId={selectedEventId} onChange={switchEvent} loading={loading || saving} />
    {boardReady && <section className="zander-board-manager" aria-label="Saved Zander boards">
      <label>Saved board<select value={boardId} onChange={(event) => switchBoard(event.target.value)} disabled={saving || !savedBoards.length}>
        {!boardId && <option value="">{isAdmin ? 'New unsaved board' : 'No saved boards'}</option>}
        {savedBoards.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      {isAdmin && <>
        <label>Board name<input value={boardName} maxLength={80} disabled={saving} onChange={(event) => setBoardName(event.target.value)} /></label>
        <button className="button secondary" type="button" disabled={!savedBoard || dirty || saving} onClick={startNewBoard}>New board</button>
        <button className="button secondary zander-remove" type="button" disabled={saving} onClick={clearBoard}>Clear board</button>
        {live && <button className="button secondary" type="button" disabled={saving} onClick={refreshEventProperties}>Refresh property details</button>}
        {(!savedBoard || dirty) && <small>Save this board before starting another or preparing a report.</small>}
      </>}
    </section>}
    {isAdmin && boardReady && <BoardReportActions key={savedBoard?.id || selectedEventId} title={savedBoard?.name || boardName || "Zander board"}
      event={availableEvents.find((event) => event.id === selectedEventId)} live={live}
      disabled={!savedBoard || dirty || saving} makeTables={makeZanderReport}
      trailingAction={<button type="button" className="button secondary" disabled={!canAdd || !selectedEventId || saving} onClick={addProperty}><Plus size={17} /> Next Property</button>} />}
    {error && <div className="error-banner"><strong>Zander board needs attention.</strong><span>{error}</span></div>}
    {boardReady && (isAdmin || savedBoard) ? <>
    <div className={`board-status ${phase === 'locked' ? 'locked' : ''}`}>
      <span><span className="pulse" />{phase === 'adding' ? 'Adding property tables' : phase === 'review' ? 'Property entry closed · administrator review' : 'Zander closed and protected'}</span>
      <div><b>{board.length}</b> {board.length === 1 ? 'property' : 'properties'} <i /> <b>Maximum 4</b> properties per match</div>
    </div>
    <section className="zander-workspace" aria-label="Zander property tables">
      <div className={`zander-matrix ${board.length < 4 ? 'compact' : ''}`}>
        {board.map((entry) => {
          const rowCount = Math.max(4, entry.in.length, entry.out.length);
          const equity = zanderTableEquity(entry);
          const boot = bootByTable.get(entry.id);
          return <article className="zander-table-card" style={cardPosition(entry)} key={entry.id}>
            <div className="zander-table-header">
              <strong>IN</strong>
              <div className="zander-table-property">
                <span className="zander-table-number" aria-label={`Table number ${entry.id}`}>{entry.id}</span>
                <select aria-label={`Registered property for table ${entry.id}`} value={entry.propertyId || ''} disabled={!canEdit || !selectableProperties.length} onChange={(event) => selectProperty(entry.id, event.target.value)}>
                  <option value="">{selectableProperties.length ? 'Select event property' : 'No properties registered for this event'}</option>
                  {entry.propertyId && !selectableProperties.some((property) => property.id === entry.propertyId) &&
                    <option value={entry.propertyId}>{[entry.propertyCode, entry.propertyTitle || 'Saved property', 'Not currently registered'].filter(Boolean).join(' · ')}</option>}
                  {selectableProperties.map((property) => {
                    const available = isZanderPropertyAvailable(board, entry.id, property.id);
                    return <option key={property.id} value={property.id} disabled={!available}>{property.eventDisplayCode ? property.eventDisplayCode + ' · ' : ''}{property.title}{property.ownerName ? ` — ${property.ownerName}` : ''}{!available ? ' (Already selected)' : ''}</option>;
                  })}
                </select>
              </div>
              <strong>OUT</strong>
            </div>
            {canEdit && (board.length > 1 || entry.propertyId || entry.value || entry.debt) &&
              <div className="zander-table-actions"><button className="button secondary zander-remove" type="button"
                aria-label={'Remove property table ' + entry.id} onClick={() => removeTable(entry)}>Remove property</button></div>}
            <div className="zander-table-body">
              {Array.from({ length: rowCount }, (_, index) => {
                const financeFields = [
                  { key: 'value', label: 'Value', editable: true },
                  { key: 'debt', label: 'Debt', editable: true },
                  { key: 'equity', label: 'Equity', editable: false },
                  { key: 'boot', label: 'Boot', editable: false },
                ];
                const field = financeFields[index];
                const requiredIncoming = entry.id === '1' && Boolean(entry.in[index]) && board.some((item) => item.id !== '1' && item.id === entry.in[index]);
                const requiredOutToFirst = entry.id !== '1' && index === 0;
                return <div className="zander-table-row" key={`${entry.id}-${index}`}>
                  <input aria-label={`Table ${entry.id} In row ${index + 1}`} title={requiredIncoming ? `Required because table ${entry.in[index]} is Out to table 1` : undefined} className={`relationship-input ${requiredIncoming ? 'required-relationship' : ''}`} inputMode="numeric" value={entry.in[index] || ''} disabled={!canEdit || requiredIncoming} aria-invalid={entry.in[index] === entry.id} onChange={(event) => updateRelationship(entry.id, 'in', index, event.target.value)} onBlur={(event) => validateRelationship(entry.id, 'in', index, event.target.value)} />
                  <div className={`zander-financial-cell ${!field ? 'empty' : ''}`}>
                    {field && <><label htmlFor={`zander-${entry.id}-${field.key}`}>{field.label}</label><span>$</span>{field.editable ? <input id={`zander-${entry.id}-${field.key}`} aria-label={`Table ${entry.id} ${field.label}`} inputMode="decimal" value={entry[field.key]} disabled={!canEdit || Boolean(entry.propertyId)} placeholder="—" onChange={(event) => updateFinance(entry.id, field.key, event.target.value)} /> : <output id={`zander-${entry.id}-${field.key}`}
                      aria-describedby={field.key === 'boot' && boot ? 'zander-boot-note-' + entry.id : undefined}>
                      {(field.key === 'boot' ? boot?.amount : equity)?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? '—'}
                    </output>}</>}
                  </div>
                  <input aria-label={`Table ${entry.id} Out row ${index + 1}`} title={requiredOutToFirst ? 'Required: every table after table 1 is Out to table 1' : undefined} className={`relationship-input ${requiredOutToFirst ? 'required-relationship' : ''}`} inputMode="numeric" value={entry.out[index] || ''} disabled={!canEdit || requiredOutToFirst} aria-invalid={entry.out[index] === entry.id} onChange={(event) => updateRelationship(entry.id, 'out', index, event.target.value)} onBlur={(event) => validateRelationship(entry.id, 'out', index, event.target.value)} />
                </div>;
              })}
            </div>
            {boot && <p className="zander-boot-note" id={'zander-boot-note-' + entry.id}>{bootNote(boot)} · Out to table {boot.targetTableId}</p>}
          </article>;
        })}
      </div>
      <div className="zander-help"><FileText size={17} /><p><strong>How matching works</strong>Every table after table 1 is required to be Out to table 1. For any additional relationship to count, table A's Out number must appear in the matching table's In column. Boot compares equity against the first matched table in Out. The lower-equity property adds the difference. Boot does not change which tables match. To update a linked property’s title, value, or debt, edit its record in Properties.</p></div>
    </section>
    <section className={`zander-report ${phase === 'locked' ? 'ready' : ''}`}>
      <div className="zander-report-heading"><span><Sparkles size={19} /></span><div><p className="eyebrow">Match report</p><h2>{phase === 'locked' ? `${matches.length} unique ${matches.length === 1 ? 'match' : 'matches'}` : 'Report generated when the Zander closes'}</h2></div></div>
      {phase !== 'locked' ? <div className="zander-report-empty"><RefreshCw /><p>Finish entering property tables, close property entry, and then close the Zander to lock editing and calculate exchanges.</p></div> : <div className="zander-report-groups">
        {groupedMatches.map((group) => <section className="zander-match-group" key={group.length}>
          <div className="zander-match-group-title"><h3>{group.length === 2 ? 'Two-way matches' : group.length === 3 ? 'Three-way exchanges' : 'Four-way exchanges'}</h3><span>{group.matches.length}</span></div>
          {group.matches.length ? <div className="zander-match-list">{group.matches.map((match, index) => <article className="zander-match" key={match.join('-')}><small>Match {index + 1}</small><div className="cycle">{match.map((id) => <span key={id}><b>{id}</b><ArrowRight size={15} /></span>)}<span><b>{match[0]}</b></span></div><p>Equivalent starting points and reverse order are reported only once.</p></article>)}</div> : <p className="no-match-message">No {group.length}-way exchanges found.</p>}
        </section>)}
      </div>}
    </section>
    </> : loading ? <p role="status">Loading Zander boards…</p> : boardReady && !isAdmin ? <p>No Zander boards have been saved for this event.</p> : null}
  </>;
}

function Admin({ events, setEvents, live, notify, currentUserId, managedEvent, onOpenEvent }) {
  const [section, setSection] = useState('events');
  const [eventId, setEventId] = useState('');
  const [demoRosters, setDemoRosters] = useState(() => ({
    e1: registrations.map((item, index) => ({
      ...item, userId: index === 0 ? 'demo' : 'demo-' + item.number,
      statusKey: item.attendance ? 'attended' : 'registered',
      status: item.attendance ? 'Attended' : 'Registered', payment: '$45.00', propertyCodes: item.properties.split(', '),
    })),
  }));
  const councilEvents = manageableEvents(events);
  const event = managedEvent || councilEvents.find((item) => item.id === eventId) ||
    councilEvents.find((item) => item.status === 'Open') || councilEvents[0];
  const demoMembers = live ? [] : registrations.map((item, index) => ({
    id: index === 0 ? 'demo' : 'demo-' + item.number, fullName: item.name, email: item.email,
  }));

  function onRegistered(id, result, roster) {
    if (!live) setDemoRosters((current) => ({ ...current, [id]: roster }));
    setEvents((current) => current.map((item) => {
      if (item.id !== id) return item;
      const next = { ...item, registered: result.registeredCount };
      if (result.registration.userId === currentUserId) {
        next.registrationStatus = result.registration.statusKey;
        next.participantNumber = result.registration.number;
        next.isRegistered = ['pending_payment', 'registered', 'attended'].includes(result.registration.statusKey);
      }
      return next;
    }));
  }

  function onNumberSaved(id, row, roster) {
    if (!live) setDemoRosters((current) => ({ ...current, [id]: roster }));
    if (row.userId === currentUserId) {
      setEvents((current) => current.map((event) => event.id === id ? { ...event, participantNumber: row.number } : event));
    }
  }

  return <>
    <PageHeading eyebrow="Council operations" title="Administration" copy="Manage event registrations and council user accounts." />
    <div className="admin-tabs"><button className={section === 'events' ? 'active' : ''} onClick={() => setSection('events')}><CalendarDays size={16} /> Event operations</button><button className={section === 'users' ? 'active' : ''} onClick={() => setSection('users')}><Users size={16} /> User maintenance</button></div>
    {section === 'events' ? <>
      {!managedEvent && <EventBoardSelector events={councilEvents} role="admin" selectedEventId={event?.id || ''} onChange={setEventId} />}
      {event ? <ManagedEventRoster key={event.id} event={event} live={live} onOpenEvent={onOpenEvent}
        demoRoster={demoRosters[event.id] || []} demoMembers={demoMembers} onRegistered={onRegistered} onNumberSaved={onNumberSaved} notify={notify} />
        : <p>No council meetings or events are available.</p>}
    </> : <UserMaintenance live={live} notify={notify} currentUserId={live ? currentUserId : 'demo-0'} />}
  </>;
}

function ProfileModal({ profile, role, live, userId, onClose, onSave, notify }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const saveProfile = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const values = {
      ...profile,
      fullName: String(data.get('fullName') || '').trim(),
      addressLine1: String(data.get('addressLine1') || '').trim(),
      addressLine2: String(data.get('addressLine2') || '').trim(),
      city: String(data.get('city') || '').trim(),
      state: String(data.get('state') || '').trim().toUpperCase(),
      postalCode: String(data.get('postalCode') || '').trim(),
      officePhone: String(data.get('officePhone') || '').trim(),
      mobilePhone: String(data.get('mobilePhone') || '').trim(),
      website: normalizeWebsiteUrl(data.get('website')) || '',
    };
    if (!isProfileComplete(values)) {
      setError('Enter your full name before saving.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = live ? await updateOwnProfile(userId, values) : values;
      onSave(saved);
      notify('Your profile was updated');
      onClose();
    } catch (saveError) {
      setError(saveError.message || 'Unable to update your profile.');
    } finally {
      setSaving(false);
    }
  };

  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title" onMouseDown={(event) => event.stopPropagation()}>
      <button className="modal-close" type="button" aria-label="Close profile" onClick={onClose}><X /></button>
      <form className="user-form" onSubmit={saveProfile}>
        <p className="eyebrow">My account</p>
        <h2 id="profile-modal-title">My Profile</h2>
        <p>Keep your contact and directory information current.</p>
        <div className="profile-summary">
          <span className="avatar">{profile.fullName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
          <div><strong>{profile.fullName}</strong><small>{role === 'admin' ? 'Administrator' : 'Council member'}</small></div>
        </div>
        <div className="form-grid">
          <label className="full">Login email<input value={profile.email || ''} disabled /></label>
          <p className="field-note full">Your login email is shown as the account identifier and cannot be changed here.</p>
          <label className="full">Full name<input name="fullName" required autoComplete="name" defaultValue={profile.fullName} /></label>
          <label className="full">Address line 1<input name="addressLine1" autoComplete="address-line1" defaultValue={profile.addressLine1} /></label>
          <label className="full">Address line 2<input name="addressLine2" autoComplete="address-line2" defaultValue={profile.addressLine2} /></label>
          <label>City<input name="city" autoComplete="address-level2" defaultValue={profile.city} /></label>
          <label>State<input name="state" maxLength="2" autoComplete="address-level1" defaultValue={profile.state} /></label>
          <label>Postal code<input name="postalCode" autoComplete="postal-code" defaultValue={profile.postalCode} /></label>
          <label>Office phone<input name="officePhone" type="tel" autoComplete="tel" defaultValue={profile.officePhone} /></label>
          <label>Mobile phone<input name="mobilePhone" type="tel" autoComplete="tel" defaultValue={profile.mobilePhone} /></label>
          <label className="full">Website<input name="website" inputMode="url" autoComplete="url" defaultValue={profile.website} placeholder="https://example.com" /></label>
        </div>
        {error && <div className="modal-global-error">{error}</div>}
        <div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={onClose}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button></div>
      </form>
    </div>
  </div>;
}

function UserMaintenance({ live, notify, currentUserId }) {
  const demoUsers = registrations.map((item, index) => ({ id: `demo-${index}`, email: item.email, fullName: item.name, addressLine1: '', addressLine2: '', city: 'Anderson', state: 'SC', postalCode: '', officePhone: '', mobilePhone: '', website: '', isActive: true, role: index === 0 ? 'admin' : 'member' }));
  const [users, setUsers] = useState(live ? [] : demoUsers);
  const [selectedUser, setSelectedUser] = useState(null);
  const [addingUser, setAddingUser] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!live) return;
    loadUsers().then(setUsers).catch((loadError) => setError(loadError.message || 'Unable to load users.')).finally(() => setLoading(false));
  }, [live]);

  const saveUser = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const nextRole = data.get('role');
    if (selectedUser.role === 'admin' && nextRole !== 'admin' && users.filter((user) => user.role === 'admin').length === 1) {
      setError('At least one administrator must remain.');
      return;
    }
    const values = { ...selectedUser, fullName: data.get('fullName'), role: nextRole, isActive: data.get('isActive') === 'true', addressLine1: data.get('addressLine1'), addressLine2: data.get('addressLine2'), city: data.get('city'), state: data.get('state'), postalCode: data.get('postalCode'), officePhone: data.get('officePhone'), mobilePhone: data.get('mobilePhone'), website: normalizeWebsiteUrl(data.get('website')) || '' };
    setSaving(true);
    setError('');
    try {
      const saved = live ? await updateUserProfile(selectedUser.id, values) : values;
      setUsers(users.map((user) => user.id === selectedUser.id ? saved : user));
      setSelectedUser(null);
      notify('User information updated');
    } catch (saveError) {
      setError(saveError.message || 'Unable to update this user.');
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async (user) => {
    if (deletingUserId || user.id === currentUserId) return;
    const action = live ? 'Permanently delete' : 'Remove demo user';
    if (!window.confirm(`${action} ${user.fullName} (${user.email})?`)) return;

    setError('');
    setDeletingUserId(user.id);
    try {
      if (live) await deleteUser(user.id);
      setUsers((current) => current.filter((item) => item.id !== user.id));
      notify(live ? 'User deleted' : 'Demo user removed');
    } catch (deleteError) {
      setError(deleteError.message || 'Unable to delete this user.');
    } finally {
      setDeletingUserId(null);
    }
  };

  const shown = users.filter((user) => `${user.fullName} ${user.email} ${user.role}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    {error && !selectedUser && <div className="error-banner" role="alert"><strong>User maintenance needs attention.</strong><span>{error}</span></div>}
    <div className="panel admin-table-panel"><div className="panel-heading"><div><p className="eyebrow">Member directory</p><h2>User maintenance</h2></div><div className="user-maintenance-actions"><button type="button" className="button primary" disabled={loading || Boolean(deletingUserId)} onClick={() => setAddingUser(true)}><Plus size={16} /> Add user</button><label className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find user" /></label></div></div><div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Location</th><th>Phone</th><th /></tr></thead><tbody>{shown.map((user) => <tr key={user.id}><td><strong>{user.fullName}</strong><small>{user.email}</small></td><td><span className={`status ${user.role === 'admin' ? 'warning' : ''}`}>{user.role === 'admin' ? 'Administrator' : 'Member'}</span></td><td><span className={`status ${user.isActive ? 'success' : ''}`}>{user.isActive ? 'Active' : 'Inactive'}</span></td><td>{[user.city, user.state].filter(Boolean).join(', ') || '—'}</td><td>{user.mobilePhone || user.officePhone || '—'}</td><td><div className="user-maintenance-row-actions">
      <button className="button secondary" disabled={Boolean(deletingUserId)} onClick={() => { setError(''); setSelectedUser(user); }}>Edit user</button>
      {user.id !== currentUserId && <button type="button" className="button secondary delete-user-button" disabled={Boolean(deletingUserId)} onClick={() => removeUser(user)}>{deletingUserId === user.id ? 'Deleting…' : 'Delete user'}</button>}
    </div></td></tr>)}</tbody></table>{loading && <div className="empty-table">Loading council users…</div>}{!loading && !shown.length && <div className="empty-table">No users match this search.</div>}</div></div>
    {addingUser && <AddUserDialog live={live} users={users} onClose={() => setAddingUser(false)} onCreated={(user) => {
      setUsers((current) => [...current, user].sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setQuery('');
      setAddingUser(false);
      notify(live ? 'User added. Share their login details directly.' : 'Demo user added for this preview');
    }} />}
    {selectedUser && <div className="modal-backdrop" role="presentation" onMouseDown={() => setSelectedUser(null)}><div className="modal" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}><button className="modal-close" aria-label="Close" onClick={() => setSelectedUser(null)}><X /></button><form className="user-form" onSubmit={saveUser}><p className="eyebrow">User maintenance</p><h2>Edit {selectedUser.fullName}</h2><p>Update the member’s directory information, access role, and account status.</p><div className="form-grid"><label className="full">Login email<input value={selectedUser.email || ''} disabled /></label><p className="field-note full">Login email is managed by Supabase Authentication and is shown here as the account identifier.</p><label className="full">Full name<input name="fullName" required defaultValue={selectedUser.fullName} /></label><label>Role<select name="role" defaultValue={selectedUser.role}><option value="member">Member</option><option value="admin">Administrator</option></select></label><label>Status<select name="isActive" defaultValue={String(selectedUser.isActive)}><option value="true">Active</option><option value="false">Inactive</option></select></label><label className="full">Address line 1<input name="addressLine1" defaultValue={selectedUser.addressLine1} /></label><label className="full">Address line 2<input name="addressLine2" defaultValue={selectedUser.addressLine2} /></label><label>City<input name="city" defaultValue={selectedUser.city} /></label><label>State<input name="state" maxLength="2" defaultValue={selectedUser.state} /></label><label>Postal code<input name="postalCode" defaultValue={selectedUser.postalCode} /></label><label>Office phone<input name="officePhone" type="tel" defaultValue={selectedUser.officePhone} /></label><label>Mobile phone<input name="mobilePhone" type="tel" defaultValue={selectedUser.mobilePhone} /></label><label className="full">Website<input name="website" inputMode="url" defaultValue={selectedUser.website} placeholder="https://example.com" /></label></div>{error && <div className="modal-global-error">{error}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={() => setSelectedUser(null)}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Saving…' : 'Save user'}</button></div></form></div></div>}
  </>;
}

const offerEventSections = [
  { key: 'properties', kind: 'property', title: 'Registered properties', load: loadEventOfferProperties },
  {
    key: 'cashPaper', kind: 'cash_paper', title: 'Cash and Paper', load: loadCashPaperEntries,
    describe: (entry) => (entry.instrument === 'cash' ? 'Cash' : 'Paper') + ' · ' + reportAmount(entry.amount),
    value: (entry) => entry.amount,
  },
  {
    key: 'haveWant', kind: 'have_want', title: 'Have / Want', load: loadHaveWantEntries,
    describe: (entry) => (entry.entryType === 'have' ? 'Have' : 'Want') + ' · ' + entry.description,
  },
  {
    key: 'personal', kind: 'personal_service', title: 'Personal Property and Services', load: loadPersonalPropertyServiceEntries,
    describe: (entry) => (entry.resourceType === 'personal_property' ? 'Personal Property' : 'Service') + ' · ' + reportAmount(entry.value),
    value: (entry) => entry.value,
  },
];

const offerPropertyLabel = (property) => [property.eventDisplayCode, property.title].filter(Boolean).join(' · ');

function eventOfferAssetGroups(sections, participants) {
  return offerEventSections.map(({ key, kind, title, describe, value }) => ({
    title,
    assets: (sections?.[key]?.value || []).map((entry) => {
      const ownerId = entry.userId || entry.ownerId;
      const ownerName = eventName(participants, ownerId, entry.name || entry.ownerName);
      const label = describe ? describe(entry) : offerPropertyLabel(entry);
      return {
        id: entry.id,
        key: kind + ':' + entry.id,
        kind,
        ownerId,
        ownerName,
        title: label,
        option: [ownerName, label, describe && '#' + entry.id, describe && entry.notes].filter(Boolean).join(' · '),
        value: describe ? value?.(entry) ?? null : entry.value,
        debt: describe ? (value ? 0 : null) : entry.debt,
      };
    }),
  }));
}

function EventOfferAssetPicker({ label, groups, assetKey, onChange, loading, disabled, emptyLabel = 'No event assets available' }) {
  const availableGroups = groups.filter(({ assets }) => assets.length);
  const selectedKey = availableGroups.some(({ assets }) => assets.some((asset) => asset.key === assetKey)) ? assetKey : '';
  return <label>{label}<select value={selectedKey} onChange={(event) => onChange(event.target.value)}
    required disabled={disabled || !availableGroups.length}>
    <option value="" disabled>{loading ? 'Loading event assets…' : availableGroups.length ? 'Select an asset' : emptyLabel}</option>
    {availableGroups.map(({ title, assets }) => <optgroup key={title} label={title}>
      {assets.map((asset) => <option key={asset.key} value={asset.key}>{asset.option}</option>)}
    </optgroup>)}
  </select></label>;
}

function Modal({ type, editingOffer, worksheetOffer, selectedEvent, selectedProperty, onInitiatePropertyOffer, onClose, properties, setProperties, events, setEvents, setOffers, notify, live, userId, role, managedEvent, profileName, ownerEventNumber }) {
  const sourceProperty = type === 'offer' ? selectedProperty : null;
  const offerEventId = type === 'offer'
    ? (editingOffer ? editingOffer.eventId : worksheetOffer?.entry.eventId || selectedEvent?.id || managedEvent?.id)
    : undefined;
  const offerEvent = events.find((event) => event.id === offerEventId);
  const canChangeEventAssets = role === 'admin' || !editingOffer
    || (offerEvent?.isRegistered && editingOffer.offeredAsset?.ownerId === userId);
  const offerParticipants = useEventParticipants(canChangeEventAssets ? offerEventId : undefined, live, demoParticipants);
  const [offerInventory, setOfferInventory] = useState(null);
  const demoOfferSections = offerEvent && !live ? {
    properties: { status: 'fulfilled', value: properties
      .filter((property) => [...(offerEvent.selectedPropertyIds || []), ...(offerEvent.demoRegisteredPropertyIds || [])].includes(property.id))
      .map((property) => ({ ...property, ownerId: property.ownerId || userId, ownerName: property.ownerName || profileName })) },
    cashPaper: { status: 'fulfilled', value: [] },
    haveWant: { status: 'fulfilled', value: [] },
    personal: { status: 'fulfilled', value: [] },
  } : null;
  if (demoOfferSections && worksheetOffer) {
    const section = offerEventSections.find(({ kind }) => kind === worksheetOffer.kind);
    demoOfferSections[section.key].value = [worksheetOffer.entry];
  }
  const offerSections = live
    ? (offerInventory?.eventId === offerEventId ? offerInventory?.sections : null)
    : demoOfferSections;
  const eventAssetGroups = offerEventId ? eventOfferAssetGroups(offerSections, offerParticipants) : [];
  const savedAssets = [editingOffer?.offeredAsset, editingOffer?.requestedAsset].filter(Boolean);
  const unavailableAssets = offerEventId ? savedAssets.filter((asset) =>
    !eventAssetGroups.some(({ assets }) => assets.some((choice) => choice.key === asset.key))) : [];
  if (unavailableAssets.length) eventAssetGroups.push({ title: 'Current offer assets', assets: unavailableAssets });
  const offeredGroups = canChangeEventAssets ? eventOfferGroupsForSide(eventAssetGroups, userId, role, true) : eventAssetGroups;
  const requestedGroups = canChangeEventAssets ? eventOfferGroupsForSide(eventAssetGroups, userId, role, false) : eventAssetGroups;
  const offerableProperties = [...getOfferableProperties(properties, editingOffer?.creatorId || userId, live)];
  if (editingOffer?.offeredAsset && !offerEventId && !offerableProperties.some((property) => property.id === editingOffer.offeredAsset.id)) {
    offerableProperties.push(editingOffer.offeredAsset);
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [propertyType, setPropertyType] = useState(selectedProperty?.type || 'Commercial');
  const [councilOfferMembers, setOfferMembers] = useState(live ? [] : registrations.slice(1).map((registration) => ({ id: `demo-${registration.number}`, name: registration.name })));
  const sourcePropertyOwner = sourceProperty?.ownerId || (!live ? userId : undefined);
  const requestedSourceProperty = sourceProperty && sourcePropertyOwner && sourcePropertyOwner !== userId;
  const [offeredPropertyId, setOfferedPropertyId] = useState(
    editingOffer?.offeredAsset?.id || (sourcePropertyOwner === userId ? sourceProperty?.id : null) || offerableProperties[0]?.id || '',
  );
  const [recipientId, setRecipientId] = useState(editingOffer?.recipientId || (requestedSourceProperty ? sourcePropertyOwner : ''));
  const [councilRecipientProperties, setRecipientProperties] = useState([]);
  const [requestedPropertyId, setRequestedPropertyId] = useState(editingOffer?.requestedAsset?.id || (requestedSourceProperty ? sourceProperty.id : ''));
  const sourceAssetKey = worksheetOffer ? worksheetOffer.kind + ':' + worksheetOffer.entry.id : sourceProperty ? 'property:' + sourceProperty.id : '';
  const sourceAssetOwner = worksheetOffer?.entry.userId || sourcePropertyOwner;
  const [offeredAssetKey, setOfferedAssetKey] = useState(editingOffer?.offeredAsset?.key || (sourceAssetOwner === userId ? sourceAssetKey : ''));
  const [requestedAssetKey, setRequestedAssetKey] = useState(editingOffer?.requestedAsset?.key || (sourceAssetOwner !== userId ? sourceAssetKey : ''));
  const [recurrenceFrequency, setRecurrenceFrequency] = useState('none');
  const [recurrenceDayOfWeek, setRecurrenceDayOfWeek] = useState('1');
  const [recurrenceWeekOfMonth, setRecurrenceWeekOfMonth] = useState('1');
  const [eventStartsAt, setEventStartsAt] = useState('');
  const [eventRegistrationOpen, setEventRegistrationOpen] = useState(type === 'register');
  const [selectedRegistrationPropertyIds, setSelectedRegistrationPropertyIds] = useState(selectedEvent?.selectedPropertyIds || []);
  const isResidential = propertyType === 'Mobile Home' || propertyType === 'Residential' || propertyType === 'Residential Duplex' || propertyType.startsWith('Residential ·');
  const isCommercial = propertyType === 'Commercial';
  const legacyRecipients = councilOfferMembers.filter((member) => member.id !== editingOffer?.creatorId);
  if (editingOffer?.recipientId && !legacyRecipients.some((member) => member.id === editingOffer.recipientId)) {
    legacyRecipients.push({ id: editingOffer.recipientId, name: editingOffer.to });
  }
  if (live && editingOffer && !offerEventId && editingOffer.creatorId !== userId && editingOffer.recipientId !== userId) {
    legacyRecipients.push({ id: userId, name: profileName });
  }
  const originalRequested = editingOffer?.recipientId === recipientId ? editingOffer?.requestedAsset : undefined;
  const recipientProperties = originalRequested && !councilRecipientProperties.some((property) => property.id === originalRequested.id)
    ? [originalRequested, ...councilRecipientProperties] : councilRecipientProperties;
  const originalOffered = editingOffer?.offeredAsset;
  const offeredAsset = offerEventId
    ? offeredGroups.flatMap(({ assets }) => assets).find((asset) => asset.key === offeredAssetKey)
    : (originalOffered?.id === offeredPropertyId ? originalOffered : offerableProperties.find((property) => property.id === offeredPropertyId));
  const requestedAsset = offerEventId
    ? requestedGroups.flatMap(({ assets }) => assets).find((asset) => asset.key === requestedAssetKey)
    : (originalRequested?.id === requestedPropertyId ? originalRequested : recipientProperties.find((property) => property.id === requestedPropertyId));
  const sameOwner = offerEventId && offeredAsset && requestedAsset && offeredAsset.ownerId === requestedAsset.ownerId;
  const demoNotesOnly = !live && editingOffer && !editingOffer.offeredAsset;
  const offerReady = demoNotesOnly || (offeredAsset && requestedAsset && (offerEventId ? !sameOwner : Boolean(recipientId)));
  const registrationProperties = properties.filter((property) => !live || property.ownerId === userId);
  const offeredTerms = offeredAsset?.key && offeredAsset.key === originalOffered?.key ? originalOffered : offeredAsset;
  const requestedTerms = requestedAsset?.key && requestedAsset.key === editingOffer?.requestedAsset?.key ? editingOffer.requestedAsset : requestedAsset;
  const { oursEquity, theirsEquity, boot: bootDifference, oursBoot, theirsBoot } = calculateOfferComparison(offeredTerms, requestedTerms);

  const toggleRegistrationProperty = (propertyId) => setSelectedRegistrationPropertyIds((selected) => selected.includes(propertyId) ? selected.filter((id) => id !== propertyId) : [...selected, propertyId]);

  useEffect(() => {
    if (!offerEventId || !live || !canChangeEventAssets) return;
    let current = true;
    Promise.allSettled(offerEventSections.map(({ load }) => load(offerEventId, role, userId))).then((results) => {
      if (current) setOfferInventory({
        eventId: offerEventId,
        sections: Object.fromEntries(offerEventSections.map(({ key }, index) => [key, results[index]])),
      });
    });
    return () => { current = false; };
  }, [offerEventId, live, canChangeEventAssets, role, userId]);

  useEffect(() => {
    if (type !== 'offer' || offerEventId || !live) return;
    loadOfferMembers().then(setOfferMembers).catch((loadError) => setError(loadError.message || 'Unable to load council members.'));
  }, [type, live, offerEventId]);

  useEffect(() => {
    if (type !== 'offer' || offerEventId || !recipientId) {
      setRecipientProperties([]);
      setRequestedPropertyId('');
      return;
    }
    if (live) {
      let current = true;
      loadMemberProperties(recipientId).then((items) => {
        if (current) { setRecipientProperties(items); setRequestedPropertyId((previous) => previous || items[0]?.id || ''); }
      }).catch((loadError) => {
        if (current) setError(loadError.message || 'Unable to load this member’s properties.');
      });
      return () => { current = false; };
    } else {
      const member = councilOfferMembers.find((item) => item.id === recipientId);
      const items = initialProperties.map((property, index) => ({ ...property, id: `${recipientId}-${index}`, title: `${member?.name || 'Member'} · ${property.title}` }));
      setRecipientProperties(items);
      setRequestedPropertyId((previous) => previous || items[0]?.id || '');
    }
  }, [type, live, recipientId, offerEventId, councilOfferMembers]);

  const applyRecurrenceDefaults = (startValue) => {
    if (!startValue) return;
    const start = new Date(startValue);
    if (Number.isNaN(start.getTime())) return;
    setRecurrenceDayOfWeek(String(start.getDay()));
    const nextWeek = new Date(start);
    nextWeek.setDate(start.getDate() + 7);
    setRecurrenceWeekOfMonth(nextWeek.getMonth() !== start.getMonth() ? '-1' : String(Math.min(4, Math.ceil(start.getDate() / 7))));
  };

  const cancelSelectedRegistration = async () => {
    setBusy(true);
    setError('');
    try {
      if (live) await cancelRegistration(userId, selectedEvent.id);
      setEvents(events.map((event) => event.id === selectedEvent.id ? { ...event, registered: Math.max(0, event.registered - 1), registrationStatus: 'cancelled', isRegistered: false } : event));
      notify('Registration cancelled. Your participant number will not be reused.');
      onClose();
    } catch (cancellationError) {
      setError(cancellationError.message || 'Unable to cancel this registration.');
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const eventValues = type === 'event' ? {
      kind: data.get('kind'),
      title: data.get('title'),
      description: data.get('description'),
      startsAt: data.get('startsAt'),
      endsAt: data.get('endsAt'),
      address: data.get('address'),
      city: data.get('city'),
      state: data.get('state'),
      postalCode: data.get('postalCode'),
      cost: Number(data.get('cost')) || 0,
      capacity: Number(data.get('capacity')),
      contactName: data.get('contactName'),
      contactPhone: data.get('contactPhone'),
      contactEmail: data.get('contactEmail'),
      recurrenceFrequency: data.get('recurrenceFrequency') || 'none',
      recurrenceDayOfWeek: data.get('recurrenceDayOfWeek'),
      recurrenceWeekOfMonth: data.get('recurrenceWeekOfMonth'),
      recurrenceEndsOn: data.get('recurrenceEndsOn'),
    } : null;
    if (live) {
      setBusy(true);
      setError('');
      try {
        if (type === 'property') {
          const typeName = data.get('type');
          const category = propertyCategory(typeName);
          const propertyValues = { title: data.get('title'), description: data.get('description'), motivation: Number(data.get('motivation')), controlType: data.get('controlType'), category, subtype: typeName, address: data.get('address'), websiteUrl: normalizeWebsiteUrl(data.get('websiteUrl')), city: data.get('city')?.trim() || 'Pending', state: data.get('state')?.trim().toUpperCase() || 'SC', postalCode: data.get('postalCode')?.trim() || '00000', value: parseFormattedNumber(data.get('value')), debt: parseFormattedNumber(data.get('debt')), noi: parseFormattedNumber(data.get('noi')), zoning: data.get('zoning'), rent: parseFormattedNumber(data.get('rent')) || null, rentPeriod: data.get('rentPeriod'), acreage: parseFormattedNumber(data.get('acreage')) || null, squareFeet: parseFormattedNumber(data.get('squareFeet')) || null, bedrooms: isResidential ? Number(data.get('bedrooms')) || null : null, bathrooms: isResidential ? Number(data.get('bathrooms')) || null : null, loadingBayDoors: isCommercial ? Number(data.get('loadingBayDoors')) || null : null, rollUpDoors: isCommercial ? Number(data.get('rollUpDoors')) || null : null, tenantCount: isCommercial ? Number(data.get('tenantCount')) || null : null };
          const property = selectedProperty
            ? await updateProperty(selectedProperty.id, propertyValues)
            : await createProperty(userId, propertyValues);
          setProperties(selectedProperty ? properties.map((item) => item.id === property.id ? property : item) : [property, ...properties]);
          notify(selectedProperty ? 'Property changes saved' : 'Property saved to Supabase');
        } else if (type === 'event') {
          const councilEvents = await createEvent(userId, eventValues);
          setEvents([...events, ...councilEvents].sort((first, second) => (eventDate(first)?.getTime() || 0) - (eventDate(second)?.getTime() || 0)));
          notify(councilEvents.length > 1 ? `${councilEvents.length} recurring events published` : 'Council event published');
        } else if (type === 'register' || (type === 'event-details' && eventRegistrationOpen)) {
          const registration = await createRegistration(userId, selectedEvent, selectedRegistrationPropertyIds);
          setEvents(events.map((item) => item.id === selectedEvent.id ? { ...item, registered: item.registered + (registration.alreadyRegistered ? 0 : 1), registrationStatus: registration.status, participantNumber: registration.participant_number, isRegistered: true, selectedPropertyIds: selectedRegistrationPropertyIds } : item));
          notify(registration.alreadyRegistered ? 'Property selections updated.' : registration.restored ? 'Registration restored and properties saved.' : selectedEvent.price ? 'Registration and properties saved. Payment is pending.' : 'Registration and properties confirmed.');
        } else if (type === 'offer') {
          if (!offerReady) throw new Error('Select assets from two different parties before sending the offer.');
          if (editingOffer) {
            await updateExchangeOffer(editingOffer, offeredAsset, requestedAsset, recipientId, data);
            setOffers((current) => current.filter((offer) => offer.id !== editingOffer.id));
          } else if (offerEventId) {
            const saved = await createEventAssetOffer(offerEventId, offeredAsset, requestedAsset, data);
            setOffers((current) => [...current, { ...saved, viewerId: userId }]);
          } else {
            const saved = await createExchangeProposal(userId, { recipientId, offeredPropertyId: offeredAsset.id, requestedPropertyId: requestedAsset.id, oursNotes: data.get('oursNotes'), theirsNotes: data.get('theirsNotes') });
            const recipient = councilOfferMembers.find((member) => member.id === recipientId);
            setOffers((current) => [...current, { ...toPropertyExchangeOffer({
              ...saved, from_name: profileName, to_name: recipient?.name || 'Other party',
              offered_title: offeredAsset.title, requested_title: requestedAsset.title,
            }), viewerId: userId }]);
          }
          notify(editingOffer ? 'Offer updated and awaiting response' : 'Private exchange offer sent');
        }
        onClose();
        return;
      } catch (submissionError) {
        setError(submissionError.message || 'Unable to save this record.');
        setBusy(false);
        return;
      }
    }
    if (type === 'property') {
      const value = parseFormattedNumber(data.get('value'));
      const debt = parseFormattedNumber(data.get('debt'));
      const property = { ...(selectedProperty || {}), id: selectedProperty?.id || crypto.randomUUID(), title: data.get('title') || 'New property', description: data.get('description') || '', motivation: Number(data.get('motivation')), controlType: data.get('controlType'), type: data.get('type'), address: data.get('address') || 'Address pending', addressLine1: data.get('address') || 'Address pending', websiteUrl: normalizeWebsiteUrl(data.get('websiteUrl')), value, debt, noi: parseFormattedNumber(data.get('noi')), squareFeet: parseFormattedNumber(data.get('squareFeet')) || null, acreage: parseFormattedNumber(data.get('acreage')) || null, rent: parseFormattedNumber(data.get('rent')) || null, rentPeriod: data.get('rentPeriod'), bedrooms: isResidential ? Number(data.get('bedrooms')) || null : null, bathrooms: isResidential ? Number(data.get('bathrooms')) || null : null, loadingBayDoors: isCommercial ? Number(data.get('loadingBayDoors')) || null : null, rollUpDoors: isCommercial ? Number(data.get('rollUpDoors')) || null : null, tenantCount: isCommercial ? Number(data.get('tenantCount')) || null : null, size: '—', zoning: data.get('zoning') || '—', status: selectedProperty?.status || 'Draft' };
      setProperties(selectedProperty ? properties.map((item) => item.id === property.id ? property : item) : [...properties, property]);
      notify(selectedProperty ? 'Property changes saved' : 'Property added to your portfolio');
    } else if (type === 'event') {
      try {
        const occurrences = expandEventOccurrences(eventValues);
        const frequency = eventValues.recurrenceFrequency === 'none' ? null : eventValues.recurrenceFrequency;
        const seriesId = frequency ? crypto.randomUUID() : null;
        const councilEvents = occurrences.map((occurrence, index) => toEvent({
          id: crypto.randomUUID(),
          kind: eventValues.kind,
          title: eventValues.title,
          description: eventValues.description,
          starts_at: occurrence.startsAt,
          ends_at: occurrence.endsAt,
          address_line_1: eventValues.address,
          city: eventValues.city,
          state: eventValues.state,
          postal_code: eventValues.postalCode,
          cost: eventValues.cost,
          capacity: eventValues.capacity,
          contact_name: eventValues.contactName,
          contact_phone: eventValues.contactPhone,
          contact_email: eventValues.contactEmail,
          status: 'published',
          recurrence_series_id: seriesId,
          recurrence_frequency: frequency,
          recurrence_day_of_week: frequency ? Number(eventValues.recurrenceDayOfWeek) : null,
          recurrence_week_of_month: frequency === 'monthly' ? Number(eventValues.recurrenceWeekOfMonth) : null,
          recurrence_ends_on: frequency ? eventValues.recurrenceEndsOn : null,
          recurrence_sequence: frequency ? index + 1 : null,
        }));
        setEvents([...events, ...councilEvents].sort((first, second) => (eventDate(first)?.getTime() || 0) - (eventDate(second)?.getTime() || 0)));
        notify(councilEvents.length > 1 ? `${councilEvents.length} recurring events published` : 'Council event published');
      } catch (recurrenceError) {
        setError(recurrenceError.message || 'Unable to create this recurring schedule.');
        return;
      }
    } else if (type === 'register' || (type === 'event-details' && eventRegistrationOpen)) {
      setEvents(events.map((item) => item.id === selectedEvent.id ? { ...item, registered: item.registered + (item.isRegistered ? 0 : 1), registrationStatus: selectedEvent.price ? 'pending_payment' : 'registered', participantNumber: item.participantNumber || 1, isRegistered: true, selectedPropertyIds: selectedRegistrationPropertyIds } : item));
      notify(selectedEvent.isRegistered ? 'Property selections updated.' : 'Registration and properties confirmed.');
    } else if (type === 'offer') {
      if (!offerReady) {
        setError('Select assets from two different parties before sending the offer.');
        return;
      }
      const recipient = councilOfferMembers.find((member) => member.id === recipientId);
      const saved = {
        ...(demoNotesOnly ? editingOffer : {
          id: editingOffer?.id || crypto.randomUUID(), eventId: offerEventId, recipientId,
          creatorId: editingOffer?.creatorId || userId, createdAt: editingOffer?.createdAt || new Date().toISOString(),
          from: offeredAsset.ownerName || profileName, to: requestedAsset.ownerName || recipient?.name || editingOffer?.to || 'Other party',
          offered: offeredAsset.title, requested: requestedAsset.title, boot: bootDifference, offeredAsset, requestedAsset,
        }),
        oursNotes: data.get('oursNotes'), theirsNotes: data.get('theirsNotes'), status: 'Awaiting response', visible: '2 parties + admin',
      };
      setOffers((current) => editingOffer ? current.map((offer) => offer.id === saved.id ? saved : offer) : [...current, saved]);
      notify(editingOffer ? 'Offer updated and awaiting response' : 'Private exchange offer sent');
    } else notify('Registration confirmed and email queued');
    onClose();
  };
  const propertyEventRegistration = selectedProperty && <PropertyEventRegistration key={selectedProperty.id} property={selectedProperty}
        events={managedEvent ? [managedEvent] : events} role={role} userId={userId} live={live} notify={notify}
        onUnregistered={(eventId, propertyId) => setEvents((current) => current.map((event) =>
          event.id === eventId ? {
            ...event,
            selectedPropertyIds: (event.selectedPropertyIds || []).filter((id) => id !== propertyId),
            demoRegisteredPropertyIds: (event.demoRegisteredPropertyIds || []).filter((id) => id !== propertyId),
          } : event
        ))}
        onRegistered={(eventId, propertyId, isOwner) => setEvents((current) => current.map((event) => {
          if (event.id !== eventId) return event;
          if (isOwner && ['registered', 'attended'].includes(event.registrationStatus)) {
            return { ...event, selectedPropertyIds: [...new Set([...(event.selectedPropertyIds || []), propertyId])] };
          }
          return live ? event : { ...event, demoRegisteredPropertyIds: [...(event.demoRegisteredPropertyIds || []), propertyId] };
        }))} />;

  return <div className="modal-backdrop" role="presentation" onMouseDown={onClose}><div className="modal" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}><button className="modal-close" aria-label="Close" onClick={onClose}><X /></button>{error && <div className="modal-global-error">{error}</div>}
    {type === 'event' && <form onSubmit={submit}><p className="eyebrow">Council calendar</p><h2>Create an event</h2><p>Meetings and events use the same registration workflow. Recurring schedules create a separate registrable event for every occurrence.</p><div className="form-grid"><label>Type<select name="kind"><option value="meeting">Meeting</option><option value="event">Event</option></select></label><label>Capacity<input name="capacity" type="number" min="1" required /></label><label className="full">Title<input name="title" required /></label><label>Starts<input name="startsAt" type="datetime-local" value={eventStartsAt} onChange={(event) => { setEventStartsAt(event.target.value); applyRecurrenceDefaults(event.target.value); }} required /></label><label>Ends<input name="endsAt" type="datetime-local" required /></label><label className="full">Repeats<select name="recurrenceFrequency" value={recurrenceFrequency} onChange={(event) => { setRecurrenceFrequency(event.target.value); if (event.target.value !== 'none') applyRecurrenceDefaults(eventStartsAt); }}><option value="none">Does not repeat</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>{recurrenceFrequency !== 'none' && <><label>Day of week<select name="recurrenceDayOfWeek" value={recurrenceDayOfWeek} onChange={(event) => setRecurrenceDayOfWeek(event.target.value)}>{recurrenceDays.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}</select></label>{recurrenceFrequency === 'monthly' && <label>Week of month<select name="recurrenceWeekOfMonth" value={recurrenceWeekOfMonth} onChange={(event) => setRecurrenceWeekOfMonth(event.target.value)}>{recurrenceWeeks.map((week) => <option key={week.value} value={week.value}>{week.label}</option>)}</select></label>}<label className={recurrenceFrequency === 'weekly' ? '' : 'full'}>Repeat until<input name="recurrenceEndsOn" type="date" min={eventStartsAt.slice(0, 10)} required /></label><p className="field-note full">The first occurrence is the first matching schedule on or after Starts. Monthly schedules use both fields, such as the second Tuesday of each month.</p></>}<label className="full">Street address<input name="address" required /></label><label>City<input name="city" required /></label><label>State<input name="state" maxLength="2" defaultValue="SC" required /></label><label>Postal code<input name="postalCode" required /></label><label>Registration cost<input name="cost" type="number" min="0" step="0.01" defaultValue="0" /></label><label>Contact name<input name="contactName" required /></label><label>Contact phone<input name="contactPhone" required /></label><label>Contact email<input name="contactEmail" type="email" required /></label><label className="full">Description<input name="description" /></label></div>{error && <div className="auth-message">{error}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Publishing…' : recurrenceFrequency === 'none' ? 'Publish event' : 'Publish recurring events'}</button></div></form>}
    {type === 'event-details' && !eventRegistrationOpen && selectedEvent && <section className="event-popup">
      <div className="event-popup-tags"><span className={`tag ${selectedEvent.kind === 'Meeting' ? 'green' : ''}`}>{selectedEvent.kind}</span><span className="tag gold">{selectedEvent.status}</span></div>
      <h2>{selectedEvent.title}</h2>
      {selectedEvent.description && <p className="event-popup-description">{selectedEvent.description}</p>}
      <div className="event-popup-grid">
        <div><span><CalendarDays size={16} /> Date and time</span><strong>{selectedEvent.date}</strong><small>{selectedEvent.time}</small></div>
        <div><span><MapPin size={16} /> Location</span><strong>{selectedEvent.location}</strong></div>
        <div><span><UserRound size={16} /> Contact</span><strong>{selectedEvent.contact || 'Organizer'}</strong>{selectedEvent.phone && <small>{selectedEvent.phone}</small>}{selectedEvent.contactEmail && <small>{selectedEvent.contactEmail}</small>}</div>
        <div><span><TicketCheck size={16} /> Registration</span><strong>{selectedEvent.isExternal ? 'Through organizer' : selectedEvent.isRegistered ? 'You are registered' : selectedEvent.price ? money(selectedEvent.price) : 'Free'}</strong><small>{selectedEvent.isExternal ? 'Confirm availability with the organizer.' : selectedEvent.isRegistered ? (selectedEvent.participantNumber ? formatEventName(profileName, selectedEvent.participantNumber) : 'Your registration is active for this event.') : `${Math.max(0, selectedEvent.capacity - selectedEvent.registered)} seats remain`}</small></div>
      </div>
      {selectedEvent.recurrenceLabel && <p className="event-popup-recurrence"><RefreshCw size={16} /> {selectedEvent.recurrenceLabel}</p>}
      {role === 'admin' && !selectedEvent.isExternal && <EventPropertyRoster
        key={selectedEvent.id} event={selectedEvent} properties={properties} live={live} notify={notify} demoParticipants={demoParticipants}
        onChange={({ added, removed = [] }) => setEvents((current) => current.map((event) => {
          if (event.id !== selectedEvent.id) return event;
          const next = { ...event, selectedPropertyIds: (event.selectedPropertyIds || []).filter((id) => !removed.includes(id)) };
          if (added && (added.ownerId === userId || (!live && !added.ownerId)) &&
              ['registered', 'attended'].includes(event.registrationStatus)) {
            next.selectedPropertyIds = [...new Set([...next.selectedPropertyIds, added.id])];
          }
          if (!live) {
            next.demoRegisteredPropertyIds = (event.demoRegisteredPropertyIds || []).filter((id) => !removed.includes(id));
            if (added) next.demoRegisteredPropertyIds.push(added.id);
          }
          return next;
        }))} />}
      <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Close</button>{selectedEvent.isExternal ? selectedEvent.sourceUrl && <a className="button primary" href={selectedEvent.sourceUrl} target="_blank" rel="noreferrer">View organizer registration</a> : selectedEvent.status !== 'Completed' && (selectedEvent.isRegistered ? <><button type="button" className="button secondary" disabled={busy} onClick={cancelSelectedRegistration}>{busy ? 'Cancelling…' : 'Cancel registration'}</button><button type="button" className="button primary" onClick={() => { setSelectedRegistrationPropertyIds(selectedEvent.selectedPropertyIds || []); setEventRegistrationOpen(true); }}>Update property selections</button></> : <button type="button" className="button primary" onClick={() => setEventRegistrationOpen(true)}>Register & select properties</button>)}</div>
    </section>}
    {type === 'property' && <form className="property-form" onSubmit={submit}>
      <p className="eyebrow">Portfolio record</p><h2>{selectedProperty ? 'Edit property' : 'Add a property'}</h2><p>Equity is calculated automatically from value minus debt.</p>
      <div className="form-grid">
        <label className="full">Property name<input name="title" required defaultValue={selectedProperty?.title || ''} placeholder="e.g. Main Street Retail Center" /></label>
        <label className="full">Description<textarea name="description" rows="4" defaultValue={selectedProperty?.description || ''} placeholder="Describe the property and its notable features" /></label>
        <label>Motivation<select name="motivation" required defaultValue={String(selectedProperty?.motivation || 1)}>{motivationOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>Type of Control<select name="controlType" required defaultValue={selectedProperty?.controlType || 'owner'}>{controlTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
        <label>Property Type<select name="type" value={propertyType} onChange={(event) => setPropertyType(event.target.value)}>{!propertyTypes.includes(propertyType) && <option>{propertyType}</option>}{propertyTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
        <label>Zoning<input name="zoning" defaultValue={selectedProperty?.zoning === '—' ? '' : selectedProperty?.zoning || ''} placeholder="C-2" /></label>
        <label className="full">Address<input name="address" required defaultValue={selectedProperty?.addressLine1 || selectedProperty?.address || ''} /></label>
        <label>City<input name="city" defaultValue={selectedProperty?.city || ''} /></label>
        <label>State or province<input name="state" maxLength={2} defaultValue={selectedProperty?.state || ''} /></label>
        <label>ZIP or postal code<input name="postalCode" maxLength={12} defaultValue={selectedProperty?.postalCode || ''} /></label>
        <label>Market value<FormattedNumberInput name="value" currency decimals={2} required defaultValue={selectedProperty?.value} placeholder="$0.00" /></label>
        <label>Debt<FormattedNumberInput name="debt" currency decimals={2} required defaultValue={selectedProperty?.debt} placeholder="$0.00" /></label>
        <label>NOI<FormattedNumberInput name="noi" currency decimals={2} defaultValue={selectedProperty?.noi} placeholder="$0.00" /></label>
        <label>Rent<FormattedNumberInput name="rent" currency decimals={2} defaultValue={selectedProperty?.rent} placeholder="$0.00" /></label>
        <label>Rent period<select name="rentPeriod" defaultValue={selectedProperty?.rentPeriod || 'monthly'}><option value="monthly">Monthly</option><option value="annual">Annual</option></select></label>
        <label>Acreage<FormattedNumberInput name="acreage" decimals={2} defaultValue={selectedProperty?.acreage} placeholder="0.00" /></label>
        <label>Square footage<FormattedNumberInput name="squareFeet" defaultValue={selectedProperty?.squareFeet} placeholder="0" /></label>
        {isResidential && <><label>Bedrooms<input name="bedrooms" type="number" min="0" step="0.1" defaultValue={selectedProperty?.bedrooms || ''} placeholder="0.0" /></label><label>Bathrooms<input name="bathrooms" type="number" min="0" step="0.1" defaultValue={selectedProperty?.bathrooms || ''} placeholder="0.0" /></label></>}
        {isCommercial && <><label>Loading docks<input name="loadingBayDoors" type="number" min="0" step="1" defaultValue={selectedProperty?.loadingBayDoors || ''} placeholder="0" /></label><label>Roll-up doors<input name="rollUpDoors" type="number" min="0" step="1" defaultValue={selectedProperty?.rollUpDoors || ''} placeholder="0" /></label><label>Number of Tenants<input name="tenantCount" type="number" min="0" step="1" defaultValue={selectedProperty?.tenantCount || ''} placeholder="0" /></label></>}
        <label className="full">Website address<input name="websiteUrl" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" defaultValue={selectedProperty?.websiteUrl || ''} placeholder="https://example.com" /></label>
      </div>
      <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : selectedProperty ? 'Save changes' : 'Save property'}</button></div>
    </form>}
    {type === 'property' && selectedProperty && <PropertyContact key={selectedProperty.id}
      property={selectedProperty} live={live} edit notify={notify} ownerEventNumber={ownerEventNumber}
      onSaved={(contact) => setProperties((current) => current.map((property) => property.id === selectedProperty.id
        ? { ...property, demoListingContact: contact } : property))} />}
    {type === 'property' && selectedProperty && propertyEventRegistration}
    {type === 'property-view' && selectedProperty && <section className="property-view">
      <p className="eyebrow">Property record</p><h2>{selectedProperty.title}</h2>
      <p className="property-view-address"><MapPin size={16} />{selectedProperty.address}</p>
      <button type="button" className="button primary property-view-offer" onClick={() => onInitiatePropertyOffer(selectedProperty, selectedEvent)}>
        <Plus size={17} /> Initiate offer
      </button>
      {selectedProperty.description && <p className="property-view-description">{selectedProperty.description}</p>}
      <div className="property-view-grid"><div><span>Property Type</span><strong>{selectedProperty.type}</strong></div><div><span>Type of Control</span><strong>{controlTypeLabel(selectedProperty.controlType)}</strong></div><div><span>Motivation</span><strong>{motivationLabel(selectedProperty.motivation)}</strong></div><div><span>Zoning</span><strong>{selectedProperty.zoning}</strong></div><div><span>Market value</span><strong>{money(selectedProperty.value)}</strong></div><div><span>Debt</span><strong>{money(selectedProperty.debt)}</strong></div><div><span>Calculated equity</span><strong>{money(selectedProperty.value - selectedProperty.debt)}</strong></div><div><span>NOI</span><strong>{money(selectedProperty.noi)}</strong></div><div><span>Rent</span><strong>{selectedProperty.rent ? `${money(selectedProperty.rent)} / ${selectedProperty.rentPeriod === 'annual' ? 'year' : 'month'}` : '—'}</strong></div><div><span>Acreage</span><strong>{selectedProperty.acreage ? Number(selectedProperty.acreage).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—'}</strong></div><div><span>Square footage</span><strong>{selectedProperty.squareFeet ? Number(selectedProperty.squareFeet).toLocaleString('en-US') : '—'}</strong></div>{selectedProperty.bedrooms ? <div><span>Bedrooms</span><strong>{selectedProperty.bedrooms}</strong></div> : null}{selectedProperty.bathrooms ? <div><span>Bathrooms</span><strong>{selectedProperty.bathrooms}</strong></div> : null}{selectedProperty.loadingBayDoors ? <div><span>Loading docks</span><strong>{selectedProperty.loadingBayDoors}</strong></div> : null}{selectedProperty.rollUpDoors ? <div><span>Roll-up doors</span><strong>{selectedProperty.rollUpDoors}</strong></div> : null}{selectedProperty.tenantCount ? <div><span>Number of Tenants</span><strong>{selectedProperty.tenantCount}</strong></div> : null}</div>
      {selectedProperty.websiteUrl && <a className="property-view-link" href={selectedProperty.websiteUrl} target="_blank" rel="noreferrer">Visit property website <ArrowRight size={15} /></a>}
      <PropertyContact key={selectedProperty.id} property={selectedProperty} live={live} notify={notify} ownerEventNumber={ownerEventNumber} />
      {propertyEventRegistration}
      <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Close</button></div>
    </section>}
    {(type === 'register' || (type === 'event-details' && eventRegistrationOpen)) && <form onSubmit={submit}><p className="eyebrow">{selectedEvent?.title || 'Council event'}</p><h2>{selectedEvent?.isRegistered ? 'Update property selections' : 'Register & select properties'}</h2><p>Select any of your properties you want presented at this meeting. You can return to this event later to add or remove properties.</p><div className="selection-toolbar"><strong>{selectedRegistrationPropertyIds.length} selected</strong><div><button type="button" onClick={() => setSelectedRegistrationPropertyIds(registrationProperties.map((property) => property.id))}>Select all</button><button type="button" onClick={() => setSelectedRegistrationPropertyIds([])}>Clear</button></div></div><div className="selection-list">{registrationProperties.map((property) => <label className={selectedRegistrationPropertyIds.includes(property.id) ? 'selected' : ''} key={property.id}><input type="checkbox" checked={selectedRegistrationPropertyIds.includes(property.id)} onChange={() => toggleRegistrationProperty(property.id)} /><span><strong>{property.title}</strong><small>{property.type} · {money(property.value - property.debt)} equity · {property.status}</small></span></label>)}</div>{!registrationProperties.length && <div className="selection-empty">You do not have any properties registered to your account. You may still register for the meeting.</div>}<div className="payment-summary"><span>Registration</span><strong>{selectedEvent?.price ? money(selectedEvent.price) : 'Free'}</strong><small>{selectedEvent?.price ? 'Payment integration is the next production step.' : 'Registration will be confirmed immediately.'}</small></div><div className="modal-actions"><button type="button" className="button secondary" onClick={() => type === 'event-details' ? setEventRegistrationOpen(false) : onClose()}>{type === 'event-details' ? 'Back to event' : 'Cancel'}</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : selectedEvent?.isRegistered ? 'Save property selections' : selectedEvent?.price ? 'Save pending registration' : 'Confirm registration'}</button></div></form>}
    {type === 'offer' && <form className="offer-builder" onSubmit={submit}>
      <p className="eyebrow">{offerEvent?.title || 'Private negotiation'}</p><h2>{editingOffer ? 'Edit exchange offer' : 'Initiate exchange offer'}</h2>
      <p>{editingOffer?.status === 'Accepted' ? 'The recipient will need to review and accept the updated offer.' : 'Only the parties to this exchange and administrators can view these terms.'}</p>
      {!demoNotesOnly && <div className="form-grid">{offerEventId ? <>
        <EventOfferAssetPicker label="Your property or asset" groups={offeredGroups} assetKey={offeredAssetKey}
          onChange={setOfferedAssetKey} loading={canChangeEventAssets && !offerSections} disabled={busy || !canChangeEventAssets}
          emptyLabel={role === 'admin' ? undefined : 'You have no assets listed for this event'} />
        <EventOfferAssetPicker label="Other party" groups={requestedGroups} assetKey={requestedAssetKey}
          onChange={setRequestedAssetKey} loading={canChangeEventAssets && !offerSections} disabled={busy || !canChangeEventAssets} />
        {offerEventSections.filter(({ key }) => offerSections?.[key]?.status === 'rejected').map(({ key, title }) =>
          <p className="field-note full" key={key} role="alert">Unable to load {title.toLowerCase()}. {offerSections[key].reason?.message}</p>)}
        {sameOwner && <p className="field-note full" role="status">Choose assets from two different participants.</p>}
      </> : <>
        <label>Your property<select value={offeredAsset?.id || ''} onChange={(event) => setOfferedPropertyId(event.target.value)} required disabled={!offerableProperties.length}><option value="" disabled>{offerableProperties.length ? 'Select your property' : 'No properties registered to your account'}</option>{offerableProperties.map((property) => <option key={property.id} value={property.id}>{property.title}</option>)}</select></label>
        <label>Other party<select value={recipientId} onChange={(event) => {
          setRecipientId(event.target.value);
          setRequestedPropertyId('');
          setRecipientProperties([]);
        }} required><option value="" disabled>Select a council member</option>{legacyRecipients.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
        {recipientId && <label className="full">Other party property<select value={requestedAsset?.id || ''} onChange={(event) => setRequestedPropertyId(event.target.value)} required><option value="" disabled>{recipientProperties.length ? 'Select their property' : 'No properties available'}</option>{recipientProperties.map((property) => <option key={property.id} value={property.id}>{property.title}</option>)}</select></label>}
      </>}</div>}
      <div className="offer-comparison">
        <div className="offer-grid-heading" /><div className="offer-grid-heading">Offered</div><div className="offer-grid-heading">Requested</div>
        {[
          ['Value', offeredTerms?.value, requestedTerms?.value],
          ['Debt', offeredTerms?.debt, requestedTerms?.debt],
          ['Equity', oursEquity, theirsEquity],
          ['Boot', oursBoot, theirsBoot],
        ].map(([label, ours, theirs]) => <Fragment key={label}>
          <span>{label}</span><strong>{ours == null ? '—' : reportAmount(ours)}</strong><strong>{theirs == null ? '—' : reportAmount(theirs)}</strong>
        </Fragment>)}
        <span>Notes</span><label><textarea name="oursNotes" defaultValue={editingOffer?.oursNotes} aria-label="Notes about the offered asset" placeholder="Add notes about the offered asset" /></label><label><textarea name="theirsNotes" defaultValue={editingOffer?.theirsNotes} aria-label="Notes about the requested asset" placeholder="Add notes about the requested asset" /></label>
      </div>
      {error && <div className="modal-global-error">{error}</div>}
      <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy || !offerReady}>{editingOffer ? (busy ? 'Saving…' : 'Save changes') : (busy ? 'Sending…' : 'Send private offer')}</button></div>
    </form>}
  </div></div>;
}

export default App;
