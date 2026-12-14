'use client';
import { AGE_CATEGORIES, DEPARTMENT_NAMES, EVENT_TYPES, REGISTRATION_STATUSES, type Category } from '@/lib/tournaments/categories';
import type { Club, EventType, Filters, RegistrationStatus } from '@/lib/tournaments/types';
import LocationField from './LocationField';
import { WEEKDAYS } from './format';

const toggle = <T,>(a: T[], v: T) => (a.includes(v) ? a.filter(x => x !== v) : [...a, v]);
const PRESETS: { code: Filters['preset']; label: string }[] = [{ code: 'today', label: 'Aujourd’hui' }, { code: 'week', label: 'Cette semaine' }, { code: 'weekend', label: 'Ce week-end' }, { code: '30d', label: '30 prochains jours' }];
const SLOTS: { code: Filters['slots'][number]; label: string }[] = [{ code: 'morning', label: 'Matin' }, { code: 'afternoon', label: 'Après-midi' }, { code: 'evening', label: 'Soirée' }];

export default function FiltersPanel({ f, set, reset, categories, clubs, departments, ages, open }: {
  f: Filters; set: (p: Partial<Filters>) => void; reset: () => void; categories: Category[]; clubs: Club[]; departments: string[]; ages: string[]; open: boolean;
}) {
  return (
    <aside className={`tn-filters${open ? ' is-open' : ''}`} id="tn-filters" aria-label="Filtres de recherche">
      <LocationField f={f} set={set} />
      <div className="tn-fg"><h3>Catégorie FFT</h3>
        <div className="tn-chips">{categories.map(c => <button key={c.code} type="button" className="tn-chip" style={{ ['--c' as string]: c.color }} aria-pressed={f.categories.includes(c.code)} onClick={() => set({ categories: toggle(f.categories, c.code) })}><i />{c.label}</button>)}</div></div>
      <div className="tn-fg"><h3>Type d’épreuve</h3>
        <div className="tn-chips">{EVENT_TYPES.map(e => <button key={e.code} type="button" className="tn-chip plain" aria-pressed={f.eventTypes.includes(e.code)} onClick={() => set({ eventTypes: toggle<EventType>(f.eventTypes, e.code) })}>{e.label}</button>)}</div>
        {ages.length > 0 && <><h3 style={{ marginTop: 14 }}>Catégorie d’âge</h3><div className="tn-chips">{AGE_CATEGORIES.filter(a => ages.includes(a)).map(a => <button key={a} type="button" className="tn-chip plain" aria-pressed={f.ageCategories.includes(a)} onClick={() => set({ ageCategories: toggle(f.ageCategories, a) })}>{a}</button>)}</div></>}</div>
      <div className="tn-fg"><h3>Quand ?</h3>
        <div className="tn-chips">{PRESETS.map(p => <button key={p.code} type="button" className="tn-chip plain" aria-pressed={f.preset === p.code} onClick={() => set({ preset: f.preset === p.code ? '' : p.code, from: '', to: '' })}>{p.label}</button>)}</div>
        <div className="tn-row" style={{ marginTop: 10 }}>
          <label className="tn-lbl">Du<input className="tn-in" type="date" value={f.from} onChange={e => set({ from: e.target.value, preset: '' })} /></label>
          <label className="tn-lbl">Au<input className="tn-in" type="date" value={f.to} min={f.from || undefined} onChange={e => set({ to: e.target.value, preset: '' })} /></label>
        </div>
        <h3 style={{ margin: '14px 0 8px' }}>Jours</h3>
        <div className="tn-chips">{WEEKDAYS.map((d, i) => <button key={d} type="button" className="tn-chip plain" aria-pressed={f.weekdays.includes(i + 1)} aria-label={['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'][i]} onClick={() => set({ weekdays: toggle(f.weekdays, i + 1) })}>{d}</button>)}</div>
        <h3 style={{ margin: '14px 0 8px' }}>Moment de la journée</h3>
        <div className="tn-chips">{SLOTS.map(s => <button key={s.code} type="button" className="tn-chip plain" aria-pressed={f.slots.includes(s.code)} onClick={() => set({ slots: toggle(f.slots, s.code) })}>{s.label}</button>)}</div></div>
      <div className="tn-fg"><h3>Inscriptions</h3>
        <div className="tn-chips">{REGISTRATION_STATUSES.map(s => <button key={s.code} type="button" className="tn-chip plain" aria-pressed={f.statuses.includes(s.code)} onClick={() => set({ statuses: toggle<RegistrationStatus>(f.statuses, s.code) })}>{s.label}</button>)}</div></div>
      <div className="tn-fg"><h3>Club, département, prix</h3>
        <label className="tn-lbl">Club organisateur<select className="tn-sel" value={f.clubIds[0] ?? ''} onChange={e => set({ clubIds: e.target.value ? [e.target.value] : [] })}><option value="">Tous les clubs</option>{clubs.map(c => <option key={c.id} value={c.id}>{c.name}{c.city ? ` — ${c.city}` : ''}</option>)}</select></label>
        <label className="tn-lbl" style={{ marginTop: 10 }}>Département<select className="tn-sel" value={f.departments[0] ?? ''} onChange={e => set({ departments: e.target.value ? [e.target.value] : [] })}><option value="">Tous</option>{departments.map(d => <option key={d} value={d}>{d}{DEPARTMENT_NAMES[d] ? ` — ${DEPARTMENT_NAMES[d]}` : ''}</option>)}</select></label>
        <label className="tn-lbl" style={{ marginTop: 10 }}>Prix maximum par joueur (€)<input className="tn-in" type="number" min={0} max={500} step={5} inputMode="numeric" placeholder="Sans limite" value={f.maxFee ?? ''} onChange={e => set({ maxFee: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} /></label>
        {f.maxFee !== null && <p className="tn-msg">Les tournois dont le prix n’est pas communiqué sont masqués.</p>}</div>
      <button type="button" className="tn-reset" onClick={reset}>Réinitialiser les filtres</button>
    </aside>
  );
}
