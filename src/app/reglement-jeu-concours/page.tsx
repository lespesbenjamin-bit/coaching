import type { Metadata } from 'next';
import './reglement.css';

/** Page volontairement discrète : aucun lien de menu, hors plan du site ; accessible depuis le bandeau « Jeu concours » et par son adresse. */
export const metadata: Metadata = {
  title: 'Règlement du jeu concours de Noël — Coach Padel Toulouse',
  robots: { index: false, follow: true },
  alternates: { canonical: '/reglement-jeu-concours' },
};

const MAIL = 'lespes.benjamin@gmail.com';
const mail = <a href={`mailto:${MAIL}`}>{MAIL}</a>;

export default function Page() {
  return (
    <main className="rg">
      <div className="rg-w">
        <h1>Règlement du jeu concours « Grand jeu concours de Noël »</h1>
        <p className="rg-v">Coach Padel Toulouse · Version du 29 novembre 2026</p>

        <h2>Article 1 — Organisateur</h2>
        <p>Le jeu est organisé par Benjamin Lespes, entrepreneur individuel exerçant sous l’enseigne « Coach Padel Toulouse » (SIRET 827 798 794 00018), domicilié 9 rue Léon Jaussely, 31100 Toulouse, ci-après « l’Organisateur ». Il coache à l’Ace Padel Club, à Colomiers.</p>

        <h2>Article 2 — Durée</h2>
        <p>Le jeu se déroule du 29 novembre 2026 à 17 h au 24 décembre 2026 à 23 h 59 (heure de Paris), sur le site coachpadeltoulouse.fr. Le tirage au sort a lieu le 26 décembre 2026.</p>
        <p>L’Organisateur peut prolonger, écourter ou annuler le jeu en cas de force majeure ou de circonstance indépendante de sa volonté. Les participants en sont informés sur le site.</p>

        <h2>Article 3 — Conditions de participation</h2>
        <p>Le jeu est ouvert à toute personne physique majeure résidant en France métropolitaine. Il est exclu pour l’Organisateur, ses proches et toute personne ayant participé à son organisation.</p>
        <p>Une même personne ne peut gagner qu’une seule fois. Toute participation frauduleuse, notamment par création de fausses identités, entraîne son exclusion.</p>

        <h2>Article 4 — Modalités de participation</h2>
        <p><b>4.1 Participation à l’occasion de l’achat d’une carte cadeau.</b> Tout achat d’une carte cadeau sur coachpadeltoulouse.fr pendant la durée du jeu, payé et validé, inscrit automatiquement l’acheteur au tirage au sort, sans autre démarche. L’achat porte uniquement sur la carte cadeau, au prix affiché : participer au jeu n’est pas payant en lui-même et ne coûte rien de plus.</p>
        <p>Le nombre de chances dépend de la carte achetée :</p>
        <table>
          <thead><tr><th>Carte cadeau</th><th>Chances de gagner</th></tr></thead>
          <tbody>
            <tr><td>1 séance</td><td>1 chance</td></tr>
            <tr><td>3 séances</td><td>3 chances</td></tr>
            <tr><td>5 séances</td><td>5 chances</td></tr>
          </tbody>
        </table>
        <p>Les chances de plusieurs commandes s’additionnent. Une commande annulée, remboursée ou pour laquelle le droit de rétractation est exercé avant le tirage n’ouvre plus aucune chance.</p>
        <p><b>4.2 Participation gratuite, sans achat.</b> Toute personne remplissant les conditions de l’article 3 peut participer sans rien acheter, en envoyant avant le 24 décembre 2026 à 23 h 59 un e-mail à {mail} intitulé « Jeu concours Noël », avec ses nom, prénom et adresse e-mail. Cette participation donne droit à 1 chance. Elle est limitée à une par personne et par adresse e-mail, et elle a la même valeur que les autres chances lors du tirage.</p>
        <p>Les frais de connexion et, le cas échéant, d’affranchissement d’une demande de règlement sont remboursés sur simple demande, au tarif lent en vigueur pour le courrier, sur la base d’un forfait de 0,01 € par minute de connexion, dans la limite de 5 minutes. Un seul remboursement par foyer.</p>

        <h2>Article 5 — Dotation</h2>
        <p>Un seul lot est mis en jeu : 10 séances de coaching individuel de padel d’une heure avec Benjamin Lespes, d’une valeur commerciale de 450 € TTC. Le lot est remis en une seule fois à un seul gagnant.</p>
        <p>Les séances se réservent auprès de l’Organisateur, selon ses disponibilités, à l’Ace Padel Club (Colomiers), et doivent être utilisées dans les 12 mois suivant la remise du lot. Le lot est personnel. Il ne peut être ni échangé ni converti en espèces, ni remboursé. Le gagnant peut toutefois en faire bénéficier une personne de son choix, après en avoir prévenu l’Organisateur.</p>
        <p>Le lot est offert par l’Organisateur. La réservation du court est incluse : le gagnant n’a rien à régler pour suivre les 10 séances.</p>

        <h2>Article 6 — Tirage au sort</h2>
        <p>Le tirage au sort a lieu le 26 décembre 2026, sous la responsabilité de l’Organisateur. Chaque chance (article 4) reçoit un numéro, et un numéro est tiré au hasard par tirage informatique aléatoire. Il désigne 1 gagnant et 2 remplaçants, dans l’ordre du tirage.</p>
        <p>Un participant qui cumule plusieurs chances ne peut gagner qu’une fois. Les chances restées sans effet sont retirées du tirage avant celui-ci (article 4.1, dernier alinéa).</p>

        <h2>Article 7 — Information du gagnant et remise du lot</h2>
        <p>Le gagnant est prévenu par e-mail à l’adresse communiquée, dans les 7 jours suivant le tirage. Sans réponse de sa part sous 15 jours, il perd son lot, qui revient au premier remplaçant, selon la même procédure.</p>
        <p>L’Organisateur convient avec le gagnant des modalités de remise du lot et du calendrier des séances. Les coordonnées erronées ou incomplètes dégagent l’Organisateur de toute obligation de remise.</p>

        <h2>Article 8 — Données personnelles</h2>
        <p>Les données des participants (identité, adresse e-mail, commande) sont traitées par l’Organisateur, responsable du traitement, pour gérer le jeu : enregistrer les participations, effectuer le tirage, joindre le gagnant et lui remettre son lot. La base légale est l’exécution du présent règlement.</p>
        <p>Elles sont conservées jusqu’à 12 mois après la fin du jeu, sauf obligation légale de conservation plus longue pour les commandes. Elles sont accessibles à l’Organisateur et à ses prestataires techniques (paiement, hébergement, envoi d’e-mails). Elles ne sont pas utilisées pour de la prospection sans accord préalable du participant.</p>
        <p>Chaque participant peut demander l’accès à ses données, leur rectification, leur effacement ou s’opposer à leur traitement, en écrivant à {mail}. Il peut aussi saisir la CNIL (cnil.fr). Refuser le traitement nécessaire au jeu empêche de participer.</p>

        <h2>Article 9 — Nom et image du gagnant</h2>
        <p>Le nom et la photo du gagnant ne sont publiés (site, réseaux sociaux) qu’avec son accord écrit préalable. Sans accord, seul son prénom suivi de l’initiale de son nom peut être annoncé.</p>

        <h2>Article 10 — Responsabilité</h2>
        <p>L’Organisateur ne peut être tenu responsable des dysfonctionnements du réseau, des services de paiement ou de messagerie, ni d’un retard ou d’une perte de courrier électronique qui empêcheraient une participation ou la remise du lot. Il peut écarter toute participation contraire au règlement.</p>

        <h2>Article 11 — Réseaux sociaux</h2>
        <p>Le jeu n’est ni géré, ni parrainé, ni soutenu par Facebook, Instagram ou Meta, qui n’ont aucune responsabilité à son égard. Les informations fournies par les participants sont destinées à l’Organisateur et non à ces plateformes.</p>

        <h2>Article 12 — Consultation et litiges</h2>
        <p>Le présent règlement est consultable gratuitement sur coachpadeltoulouse.fr/reglement-jeu-concours, et envoyé gratuitement par e-mail sur demande à {mail}. Les frais d’affranchissement d’une demande écrite de règlement sont remboursés au tarif lent en vigueur.</p>
        <p>L’Organisateur peut modifier le règlement par avenant publié sur le site ; il ne peut le faire au détriment des participants déjà inscrits. La participation vaut acceptation du règlement.</p>
        <p>Le règlement est soumis au droit français. Toute réclamation doit être adressée à l’Organisateur avant le 25 janvier 2027. À défaut d’accord amiable, les tribunaux compétents sont ceux de Toulouse, sous réserve des règles impératives de compétence.</p>

        <a className="rg-back" href="/bon-cadeau">← Retour aux cartes cadeaux</a>
      </div>
    </main>
  );
}
