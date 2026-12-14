/** Modèle de données de l'espace Tournois. Les dates sont des chaînes AAAA-MM-JJ, les heures HH:MM (heure de Paris), sans fuseau. */
export type EventType = 'hommes' | 'femmes' | 'mixte' | 'jeunes';
export type RegistrationStatus = 'open' | 'full' | 'waitlist' | 'upcoming' | 'unknown';

export type Club = {
  id: string; name: string; address: string | null; city: string | null; postal_code: string | null; department: string | null;
  latitude: number | null; longitude: number | null; website: string | null;
};

/** Tournoi tel qu'affiché au public (le club est référencé par club_id ; `clubs` est livré à côté). */
export type PublicTournament = {
  id: string; external_id: string | null; source: string; source_url: string | null;
  name: string; category: string; event_type: EventType; age_category: string | null; club_id: string | null;
  start_date: string; end_date: string; start_time: string | null; registration_deadline: string | null;
  registration_url: string | null; registration_status: RegistrationStatus; entry_fee: number | null; number_of_pairs: number | null;
  description: string | null; last_synced_at: string | null; updated_at: string | null; is_cancelled: boolean; is_demo?: boolean;
};

/** Ligne complète stockée (administration). */
export type StoredTournament = PublicTournament & { is_published: boolean; manual_fields: string[]; created_at?: string };

export type ExplorerData = { clubs: Club[]; tournaments: PublicTournament[]; demo: boolean; today: string };

export type Place = { lat: number; lon: number; label: string };
export type Filters = {
  place: Place | null; radius: number; france: boolean;
  categories: string[]; eventTypes: EventType[]; ageCategories: string[]; statuses: RegistrationStatus[];
  from: string; to: string; preset: '' | 'today' | 'week' | 'weekend' | '30d';
  weekdays: number[]; slots: ('morning' | 'afternoon' | 'evening')[];
  clubIds: string[]; departments: string[]; maxFee: number | null; sort: 'date' | 'distance';
};
export type Result = PublicTournament & { distance: number | null };
