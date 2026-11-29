/* ============================================================
   CAMPAGNE DE NOËL — tout ce qui se modifie est ici.
   Textes, couleurs, photo : changez les valeurs puis rechargez.
   ============================================================ */
window.CAMPAGNE = {
  photo: "../public/img/podium-noel-2026.webp",   // photo originale du site (non retouchée)
  couleurs: {
    noir: "#0b0d0c", volt: "#d9ff3f", champagne: "#d6bb82", champagneClair: "#f0e2bb",
    papier: "#f0ede6", encre: "#101210", gris: "#555752"
  },
  textes: {
    surtitre: "GRAND JEU CONCOURS DE NOËL",
    accroche1: "1 SÉANCE ACHETÉE,",
    accroche2: "10 SÉANCES À GAGNER.",
    nombre: "10", unite: "H",
    lot: "DE COACHING INDIVIDUEL",
    valeur: "D’une valeur de 450 €",
    chances: [
      { offre: "1 séance",  chance: "1 chance",  n: 1, prix: "45 €" },
      { offre: "3 séances", chance: "3 chances", n: 3, prix: "135 €" },
      { offre: "5 séances", chance: "5 chances", n: 5, prix: "200 €", ancien: "225 €", tag: "Offre de Noël" }
    ],
    // Concept C
    titreC1: "Offrez un bon cadeau,", titreC2: "tentez de gagner 10 séances.",
    tirage: "Tirage au sort parmi les acheteurs",
    colonne: "Choisissez votre bon cadeau",
    ctaBouton: "Offrez votre bon cadeau",
    regle: "Chaque bon cadeau acheté vous inscrit automatiquement au tirage au sort : un seul gagnant remporte les 10 séances.",
    emotion: "Offrez du padel à vos proches. Et si le prochain cadeau était pour vous ?",
    cta: "Offrez votre bon cadeau sur",
    url: "coachpadeltoulouse.fr",
    mentions: "Participation automatique pour tout achat d’un bon cadeau pendant l’opération. Un seul gagnant désigné par tirage au sort. Conditions disponibles sur le site.",
    signature: "COACH PADEL TOULOUSE",
    lieu: "Ace Padel Club"
  }
};
