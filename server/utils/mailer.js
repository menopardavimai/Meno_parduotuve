import nodemailer from "nodemailer";

const getTransporter = () => {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  const port = Number(process.env.SMTP_PORT) || 465;
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
};

const sendEmail = async ({ to, subject, html, text }) => {
  if (!to) return;

  const transporter = getTransporter();
  if (!transporter) {
    console.log(`[EL. LAIŠKAS] Kam: ${to} | Tema: ${subject}\n${text}`);
    return;
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    console.error("Nepavyko išsiųsti el. laiško:", error);
  }
};

export const sendPasswordResetEmail = async (to, resetUrl) => {
  await sendEmail({
    to,
    subject: "Slaptažodžio atkūrimas – Meno Galerija",
    text: `Norėdami nustatyti naują slaptažodį, atidarykite šią nuorodą (galioja 1 val.): ${resetUrl}`,
    html: `<p>Norėdami nustatyti naują slaptažodį, spauskite <a href="${resetUrl}">šią nuorodą</a> (galioja 1 val.).</p>`,
  });
};

export const sendNewOrderArtistEmail = async (
  to,
  { artistName, artworkTitle, orderId, payoutAmount, buyerName, courier },
) => {
  await sendEmail({
    to,
    subject: `Naujas užsakymas #${orderId}: „${artworkTitle}“`,
    text: `Sveiki, ${artistName}! Jūsų kūrinys „${artworkTitle}“ buvo nupirktas (${payoutAmount} €). Pirkėjas: ${buyerName}, pristatymas: ${courier}.`,
    html: `<p>Sveiki, <strong>${artistName}</strong>! Jūsų kūrinys <strong>„${artworkTitle}“</strong> (#${orderId}) nupirktas (${payoutAmount} €). Pirkėjas: ${buyerName}, pristatymas: ${courier}.</p>`,
  });
};

export const sendOrderShippedBuyerEmail = async (
  to,
  { buyerName, artworkTitle, trackingCode, courier },
) => {
  await sendEmail({
    to,
    subject: `Jūsų užsakymas „${artworkTitle}“ išsiųstas!`,
    text: `Sveiki, ${buyerName}! Jūsų kūrinys „${artworkTitle}“ išsiųstas (${courier}). Sekimo kodas: ${trackingCode || "nenurodytas"}.`,
    html: `<p>Sveiki, <strong>${buyerName}</strong>! Jūsų kūrinys <strong>„${artworkTitle}“</strong> jau išsiųstas (${courier}). Sekimo kodas: <strong>${trackingCode || "nenurodytas"}</strong>.</p>`,
  });
};

export const sendDisputeOpenedEmail = async (
  to,
  { artworkTitle, orderId, reason },
) => {
  await sendEmail({
    to,
    subject: `Atidarytas ginčas dėl užsakymo #${orderId} („${artworkTitle}“)`,
    text: `Dėl užsakymo #${orderId} („${artworkTitle}“) pirkėjas atidarė ginčą. Priežastis: ${reason}.`,
    html: `<p>Dėl užsakymo <strong>#${orderId} („${artworkTitle}“)</strong> pirkėjas atidarė ginčą: <em>${reason}</em>. Lėšų pervedimas sustabdytas.</p>`,
  });
};
