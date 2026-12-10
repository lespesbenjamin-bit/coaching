/** E-mail d'accompagnement de la carte cadeau (HTML en tableaux, compatible Gmail/Outlook, + version texte). Fonctions pures, testées. */
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const day = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
export const formatVoucherCode = (c: string) => `${c.slice(0, 5)}-${c.slice(5)}`;
type V = { code: string; label: string; buyer_name: string; recipient_name: string | null; expires_at: string | null };

export const voucherEmailSubject = (v: Pick<V, 'recipient_name'>) => v.recipient_name ? `🎁 La carte cadeau pour ${v.recipient_name} est prête !` : '🎁 Votre carte cadeau Coach Padel Toulouse est prête !';

export function voucherEmailHtml(v: V, origin: string, contestBlock = ''): string {
  const until = v.expires_at ? day(v.expires_at) : null;
  const use = `${origin}/bon-cadeau/utiliser`;
  const step = (n: number, t: string) => `<tr><td style="width:34px;vertical-align:top;padding:0 0 12px"><span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;background:#d9ff3f;color:#101210;font:800 14px Arial,sans-serif">${n}</span></td><td style="vertical-align:top;padding:2px 0 12px;font:15px/1.45 Arial,sans-serif;color:#101210">${t}</td></tr>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Votre carte cadeau</title></head>
<body style="margin:0;padding:0;background:#f0ede6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Votre carte cadeau est en pièce jointe : ${esc(v.label)}. Il ne reste plus qu’à l’offrir 🎾</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0ede6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff">
<tr><td style="background:#101210;border-bottom:5px solid #d9ff3f"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="50%" valign="top" style="padding:26px 22px 22px 28px"><div style="font:800 14px Arial,sans-serif;letter-spacing:.04em;color:#ffffff">BENJAMIN LESPES</div><div style="font:700 10px Arial,sans-serif;letter-spacing:.12em;color:#d9ff3f;margin:3px 0 40px">COACH PADEL TOULOUSE</div>
<div style="font:800 40px/1.02 Arial,sans-serif;color:#ffffff">Carte cadeau.</div><div style="font:800 22px/1.2 Arial,sans-serif;color:#d9ff3f;margin-top:10px">Elle est prête&nbsp;!</div></td>
<td width="50%" valign="top" style="font-size:0;line-height:0"><img src="${esc(origin)}/img/email-bon-cadeau.jpg" width="300" alt="Benjamin Lespes, coach de padel" style="display:block;width:100%;height:auto;border:0"></td></tr></table></td></tr>
<tr><td style="padding:30px 28px 8px">
<h1 style="margin:0 0 12px;font:800 24px/1.2 Arial,sans-serif;color:#101210">Bravo, vous allez faire un·e heureux·se&nbsp;!</h1>
<p style="margin:0 0 14px;font:16px/1.55 Arial,sans-serif;color:#101210">Bonjour ${esc(v.buyer_name)}, merci pour votre confiance&nbsp;! Votre carte cadeau <b>${esc(v.label)}</b>${v.recipient_name ? ` pour <b>${esc(v.recipient_name)}</b>` : ''} est <b>en pièce jointe</b> de cet e-mail, prête à glisser sous le sapin.</p>
</td></tr>
<tr><td style="padding:6px 28px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6f2;border:2px solid #101210"><tr><td style="padding:16px 18px;text-align:center">
<div style="font:700 11px Arial,sans-serif;letter-spacing:.14em;color:#555752">CODE DU BON</div>
<div style="font:800 28px Arial,sans-serif;letter-spacing:.06em;color:#101210;margin:4px 0">${esc(formatVoucherCode(v.code))}</div>
${until ? `<div style="font:14px Arial,sans-serif;color:#101210">Valable jusqu’au <b>${esc(until)}</b></div>` : ''}</td></tr></table></td></tr>
<tr><td style="padding:4px 28px 8px"><div style="font:800 18px Arial,sans-serif;color:#101210;margin-bottom:12px">Comment ça marche&nbsp;?</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%">
${step(1, '<b>Offrez-le</b> : imprimez le PDF ou transférez-la tel quel à la personne que vous gâtez.')}
${step(2, '<b>Réservez</b> : elle choisit son créneau avec le code de la carte, en ligne ou directement auprès de Benjamin.')}
${step(3, '<b>Rendez-vous sur le court</b> à l’Ace Padel Club de Colomiers&nbsp;! 🎾')}
</table></td></tr>
<tr><td align="center" style="padding:6px 28px 26px"><a href="${esc(use)}" style="display:inline-block;background:#d9ff3f;color:#101210;font:800 16px Arial,sans-serif;text-decoration:none;padding:15px 26px">Utiliser la carte →</a></td></tr>
${contestBlock ? `<tr><td style="padding:0 28px 26px">${contestBlock}</td></tr>` : ''}
<tr><td style="padding:20px 28px;background:#101210;color:#c9c8c2;font:13px/1.5 Arial,sans-serif">Une question&nbsp;? Répondez simplement à cet e-mail, Benjamin vous répond en personne.<br><span style="color:#ffffff"><b>Benjamin Lespes</b> — Coach Padel Toulouse · Ace Padel Club, Colomiers</span></td></tr>
</table></td></tr></table></body></html>`;
}

export function voucherEmailText(v: V, origin: string, contestText = ''): string {
  return [`Bravo, vous allez faire un·e heureux·se ! 🎁`, '', `Bonjour ${v.buyer_name}, merci pour votre confiance ! Votre carte cadeau « ${v.label} »${v.recipient_name ? ` pour ${v.recipient_name}` : ''} est en pièce jointe.`, '',
    `Code de la carte : ${formatVoucherCode(v.code)}${v.expires_at ? ` — valable jusqu’au ${day(v.expires_at)}` : ''}`, '',
    'Comment ça marche ?', '1. Offrez-la : imprimez le PDF ou transférez-la.', '2. Réservez : avec le code de la carte, en ligne ou auprès de Benjamin.', '3. Rendez-vous sur le court à l’Ace Padel Club de Colomiers !', '',
    `Utiliser la carte : ${origin}/bon-cadeau/utiliser`, ...(contestText ? ['', contestText] : []), '', 'Une question ? Répondez à cet e-mail.', 'Benjamin Lespes — Coach Padel Toulouse'].join('\n');
}
