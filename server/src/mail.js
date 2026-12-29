import nodemailer from 'nodemailer';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
const page = (paras, link) => `<!DOCTYPE html><html lang="fr"><body style="font:16px/1.5 Verdana,sans-serif;color:#17163a;max-width:560px">${paras.map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}${link ? `<p><a href="${esc(link.url)}" style="background:#4543c9;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;display:inline-block">${esc(link.label)}</a></p>` : ''}</body></html>`;

export function createMailer({ from, transport }) {
  const t = nodemailer.createTransport(transport);
  const send = (to, subject, paras, { link, ...rest } = {}) => t.sendMail({
    from, to, subject, text: paras.join('\n\n') + (link ? `\n\n${link.label} : ${link.url}` : ''), html: page(paras, link),
    disableFileAccess: true, disableUrlAccess: true, ...rest,
  });
  return {
    verify: (to, url) => send(to, 'Confirmez votre adresse e-mail', ['Bienvenue sur Constance.', 'Confirmez votre adresse pour activer votre compte. Le lien est valable 24 heures.', 'Si vous n’avez pas créé de compte, ignorez ce message.'], { link: { label: 'Confirmer mon adresse', url } }),
    exists: (to, url) => send(to, 'Vous avez déjà un compte Constance', ['Quelqu’un, sans doute vous, a voulu créer un compte avec cette adresse, qui en possède déjà un.', 'Connectez-vous, ou choisissez un nouveau mot de passe depuis l’écran de connexion.'], { link: { label: 'Ouvrir Constance', url } }),
    reset: (to, url) => send(to, 'Nouveau mot de passe Constance', ['Vous avez demandé à changer de mot de passe. Le lien est valable 1 heure.', 'Si cette demande ne vient pas de vous, ignorez ce message.'], { link: { label: 'Choisir un mot de passe', url } }),
    invite: (to, url, admin) => send(to, 'Votre compte Constance', [`Un compte ${admin ? 'administrateur ' : ''}Constance vient d’être créé pour vous.`, 'Choisissez votre mot de passe pour l’activer. Le lien est valable 7 jours.', 'Si vous n’attendiez pas ce message, ignorez-le.'], { link: { label: 'Choisir mon mot de passe', url } }),
    mfaReset: (to) => send(to, 'Double authentification réinitialisée', ['La double authentification de votre compte Constance vient d’être retirée par un administrateur.', 'Réactivez-la depuis « Mon compte ». Si vous n’avez rien demandé, changez votre mot de passe et contactez l’administrateur.']),
    // L'objet ne contient ni nom ni valeur de santé : il s'affiche dans les notifications.
    share: ({ to, replyTo, cc, name, message, pdf, filename }) => send(to, 'Relevé transmis par un patient via Constance', [
      'Bonjour,', `Vous trouverez en pièce jointe un relevé de constantes concernant ${name}, transmis à sa demande ou à celle de son représentant légal.`,
      ...(message ? [`Message joint :\n${message}`] : []),
      `Pour répondre au patient, répondez à ce message (${replyTo}).`, 'Si ce message ne vous est pas destiné, merci de le supprimer ainsi que sa pièce jointe.',
    ], { replyTo, cc, attachments: [{ filename, content: pdf, contentType: 'application/pdf' }] }),
  };
}
