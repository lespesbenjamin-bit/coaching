import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import CoachingCta from '@/components/tournois/CoachingCta';
import DetailActions from '@/components/tournois/DetailActions';
import { longRange, priceLabel, timeLabel } from '@/components/tournois/format';
import MiniMap from '@/components/tournois/MiniMap';
import '@/components/tournois/tournois.css';
import { categoryOf, eventTypeLabel, statusLabel } from '@/lib/tournaments/categories';
import { longDate, parisToday } from '@/lib/tournaments/dates';
import { eventJsonLd, googleCalendarUrl, idFromSlug, jsonLdScript, placeLine, SITE, subtitle, tournamentSlug, whatsappUrl } from '@/lib/tournaments/share';
import { loadTournament } from '@/lib/tournaments/server';
import { sourceById } from '@/lib/tournaments/sources';

export const dynamic = 'force-dynamic';
const load = async (slug: string) => { const id = idFromSlug(slug); return id ? loadTournament(id) : null; };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params; const r = await load(slug); if (!r) return { title: 'Tournoi introuvable', robots: { index: false } };
  const { tournament: t, club } = r; const canonical = `/tournois-padel/${tournamentSlug(t, club)}`;
  const title = `${t.name} — ${subtitle(t)}${club?.city ? ` à ${club.city}` : ''} le ${longDate(t.start_date)}`;
  const description = `${subtitle(t)}${club ? ` au ${club.name}${club.city ? ` (${club.city})` : ''}` : ''}, ${longRange(t)}. ${statusLabel(t.registration_status)}${t.entry_fee !== null ? ` · ${priceLabel(t.entry_fee)}` : ''}.`;
  return { title, description, alternates: { canonical }, robots: t.is_demo || t.is_cancelled ? { index: false, follow: false } : undefined, openGraph: { title, description, url: canonical, type: 'website', siteName: 'Coach Padel Toulouse', locale: 'fr_FR', images: [{ url: '/og-tournois.jpg', width: 1200, height: 630 }] } };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const r = await load(slug); if (!r) notFound();
  const { tournament: t, club } = r; const canonical = tournamentSlug(t, club);
  if (slug !== canonical) permanentRedirect(`/tournois-padel/${canonical}`);
  const url = `${SITE}/tournois-padel/${canonical}`; const cat = categoryOf(t.category); const ld = eventJsonLd(t, club, url); const past = t.end_date < parisToday();
  const src = sourceById(t.source)?.label ?? (t.source === 'demo' ? 'Données de démonstration' : t.source); const upd = t.last_synced_at ?? t.updated_at;
  const regLabel = t.registration_status === 'full' ? 'Voir l’inscription' : 'S’inscrire';
  return (
    <main className="tn">
      <nav className="tn-crumb" aria-label="Fil d’Ariane"><Link href="/tournois-padel">← Tous les tournois</Link></nav>
      <div className="tn-det">
        <article>
          <div className="tn-ct" style={{ ['--c' as string]: cat?.color }}>
            <span className="tn-cat" style={{ background: cat?.color, color: '#0b0d0c' }}>{t.category}</span><span className="tn-tag">{eventTypeLabel(t.event_type)}{t.age_category ? ` ${t.age_category}` : ''}</span>
            <span className={`tn-st ${t.registration_status}`}>{statusLabel(t.registration_status)}</span>{t.is_demo && <span className="tn-demo-tag">Démo · fictif</span>}
          </div>
          <h1>{t.name}</h1>
          {t.is_demo && <div className="tn-demo" role="note"><b>Tournoi fictif</b> — cette fiche fait partie du jeu de démonstration et n’existe pas.</div>}
          {t.is_cancelled && <div className="tn-demo" role="alert" style={{ borderColor: 'var(--bad)' }}><b style={{ color: 'var(--bad)' }}>Tournoi annulé</b></div>}
          {past && !t.is_cancelled && <p className="tn-note" style={{ marginTop: 16 }}>Ce tournoi est terminé.</p>}
          <dl className="tn-dl">
            <dt>Date</dt><dd>{longRange(t)}{timeLabel(t.start_time) ? ` · début à ${timeLabel(t.start_time)}` : ''}</dd>
            {club && <><dt>Club organisateur</dt><dd>{club.website ? <a href={club.website} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--y)' }}>{club.name}</a> : club.name}</dd>
              <dt>Adresse</dt><dd>{[club.address, [club.postal_code, club.city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'Non communiquée'}</dd></>}
            <dt>Prix d’inscription</dt><dd>{priceLabel(t.entry_fee) ?? 'Non communiqué'}</dd>
            <dt>Paires inscrites</dt><dd>{t.number_of_pairs !== null ? t.number_of_pairs : 'Non communiqué'}</dd>
            <dt>Date limite d’inscription</dt><dd>{t.registration_deadline ? longDate(t.registration_deadline) : 'Non communiquée'}</dd>
            <dt>Statut des inscriptions</dt><dd>{statusLabel(t.registration_status)}</dd>
          </dl>
          <h2 style={{ fontFamily: 'var(--display)', fontStyle: 'italic', fontStretch: '125%', textTransform: 'uppercase', fontSize: 18, margin: '24px 0 8px' }}>Conditions de participation</h2>
          <p style={{ color: 'var(--mut)', maxWidth: 680 }}>{t.description ?? 'Aucune condition particulière n’a été communiquée.'} La participation dépend de la catégorie et du classement des joueurs (règlement FFT) : vérifie-la auprès de l’organisateur avant de t’inscrire.</p>
          <p className="tn-src" style={{ marginTop: 22 }}>Source : {t.source_url && !t.is_demo ? <a href={t.source_url} target="_blank" rel="noopener noreferrer nofollow" style={{ color: 'var(--y)' }}>{src}</a> : src}{upd ? ` · dernière actualisation le ${new Date(upd).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' })}` : ' · date d’actualisation inconnue'}.</p>
          <CoachingCta category={t.category} />
        </article>
        <aside style={{ display: 'grid', gap: 16 }}>
          <DetailActions id={t.id} name={t.name} url={url} whatsapp={whatsappUrl(t, url)} google={googleCalendarUrl(t, club, url)} ics={`/tournois-padel/${canonical}/ics`} registrationUrl={t.registration_url} regLabel={regLabel} demo={!!t.is_demo} />
          {club && club.latitude !== null && club.longitude !== null
            ? <div className="tn-box"><h2>Localisation</h2><MiniMap lat={club.latitude} lon={club.longitude} label={placeLine(club)} /><p className="tn-src">{placeLine(club)}</p></div>
            : club && <div className="tn-box"><h2>Localisation</h2><p className="tn-src">{placeLine(club)} — position GPS non renseignée.</p></div>}
        </aside>
      </div>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />}
    </main>
  );
}
