import nodemailer from "nodemailer";

const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
};

export const sendEmail = async ({ to, subject, text, html }) => {
  if (!to) return;

  const transporter = createTransporter();
  if (!transporter) {
    console.warn(
      `El. laiškas neišsiųstas (${to} – "${subject}"), nes nenustatyti SMTP_HOST / SMTP_USER / SMTP_PASS.`,
    );
    return;
  }

  const fromAddress =
    process.env.SMTP_FROM || `"Meno Erdvė" <${process.env.SMTP_USER}>`;

  try {
    await transporter.sendMail({
      from: fromAddress,
      to,
      subject,
      text,
      html,
    });
  } catch (error) {
    console.error(
      `Klaida siunčiant el. laišką adresatui ${to}:`,
      error.message,
    );
  }
};

export const sendPasswordResetEmail = async (to, resetUrl) => {
  await sendEmail({
    to,
    subject: "Slaptažodžio atkūrimas – Meno Erdvė",
    text: `Norėdami atkurti savo slaptažodį, atidarykite šią nuorodą (galioja 1 val.): ${resetUrl}`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
        <h2>Slaptažodžio atkūrimas</h2>
        <p>Gavome prašymą atkurti jūsų paskyros slaptažodį.</p>
        <p>Paspauskite žemiau esantį mygtuką (nuoroda galioja 1 valandą):</p>
        <p>
          <a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#111827;color:#fff;text-decoration:none;border-radius:6px;">
            Atkurti slaptažodį
          </a>
        </p>
        <p style="font-size:12px;color:#6b7280;">Jei šio prašymo nesiuntėte, tiesiog ignoruokite šį laišką.</p>
      </div>
    `,
  });
};

export const sendNewOrderArtistEmail = async (
  to,
  { artistName, artworkTitle, orderId, payoutAmount, buyerName, courier },
) => {
  await sendEmail({
    to,
    subject: `Naujas užsakymas #${orderId}: „${artworkTitle}“ parduotas!`,
    text: `Sveiki, ${artistName}! Jūsų kūrinys „${artworkTitle}“ (#${orderId}) buvo nupirktas. Pirkėjas: ${buyerName}. Pristatymas: ${courier}. Jūsų išmoka: ${payoutAmount} €. Prisijunkite prie profilio ir sugeneruokite siuntos lipduką.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
        <h2>Sveikiname! Jūsų kūrinys parduotas</h2>
        <p>Sveiki, <strong>${artistName}</strong>,</p>
        <p>Jūsų kūrinys <strong>„${artworkTitle}“</strong> (užsakymas #${orderId}) buvo sėkmingai apmokėtas.</p>
        <ul>
          <li><strong>Pirkėjas:</strong> ${buyerName}</li>
          <li><strong>Pristatymo būdas:</strong> ${courier}</li>
          <li><strong>Jūsų išmoka po pristatymo:</strong> ${payoutAmount} €</li>
        </ul>
        <p>Prisijunkite prie savo profilio, sugeneruokite siuntos lipduką ir išsiųskite kūrinį.</p>
      </div>
    `,
  });
};

export const sendOrderShippedBuyerEmail = async (
  to,
  { buyerName, artworkTitle, trackingCode, courier },
) => {
  await sendEmail({
    to,
    subject: `Jūsų užsakytas kūrinys „${artworkTitle}“ išsiųstas!`,
    text: `Sveiki, ${buyerName || "Pirkėjau"}! Menininkas išsiuntė jūsų kūrinį „${artworkTitle}“. Kurjeris: ${courier || "-"}. Sekimo kodas: ${trackingCode || "nenurodytas"}.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
        <h2>Jūsų kūrinys jau pakeliui!</h2>
        <p>Sveiki, <strong>${buyerName || "Pirkėjau"}</strong>,</p>
        <p>Menininkas išsiuntė jūsų įsigytą kūrinį <strong>„${artworkTitle}“</strong>.</p>
        <ul>
          <li><strong>Kurjeris:</strong> ${courier || "-"}</li>
          <li><strong>Siuntos sekimo kodas:</strong> ${trackingCode || "nenurodytas"}</li>
        </ul>
        <p>Gavę kūrinį, prisijunkite prie savo paskyros ir patvirtinkite gavimą, kad lėšos būtų pervestos menininkui.</p>
      </div>
    `,
  });
};

export const sendDisputeOpenedEmail = async (
  to,
  {
    artistName,
    recipientName,
    artworkTitle = "",
    orderId = "",
    reason,
    priezastis,
    buyerName,
  } = {},
) => {
  const name = artistName || recipientName || "Menininke";
  const disputeReason = reason || priezastis || "Nenurodyta";

  await sendEmail({
    to,
    subject: `Atidarytas ginčas dėl užsakymo #${orderId} („${artworkTitle}“)`,
    text: `Sveiki, ${name}! Pirkėjas${buyerName ? ` (${buyerName})` : ""} užregistravo pretenziją dėl užsakymo #${orderId} („${artworkTitle}“). Priežastis: ${disputeReason}. Lėšų išmokėjimas laikinai sustabdytas, kol situaciją peržiūrės administracija.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
        <h2>Užregistruotas ginčas dėl užsakymo #${orderId}</h2>
        <p>Sveiki, <strong>${name}</strong>,</p>
        <p>Pirkėjas${buyerName ? ` (<strong>${buyerName}</strong>)` : ""} pranešė apie problemą dėl kūrinio <strong>„${artworkTitle}“</strong> (užsakymas #${orderId}).</p>
        <blockquote style="background:#fef2f2;border-left:4px solid #b91c1c;padding:10px 14px;color:#7f1d1d;">
          <strong>Nurodyta priežastis:</strong> ${disputeReason}
        </blockquote>
        <p>Lėšų išmokėjimas yra laikinai sustabdytas. Susisiekite su pirkėju užsakymo pokalbių lange arba palaukite, kol ginčą išnagrinės platformos administracija.</p>
      </div>
    `,
  });
};

export const sendDisputeResolvedEmail = async (
  to,
  { recipientName, artworkTitle, orderId, outcomeText, adminComment },
) => {
  await sendEmail({
    to,
    subject: `Ginčas dėl užsakymo #${orderId} („${artworkTitle}“) išspręstas`,
    text: `Sveiki, ${recipientName}! Administracija išnagrinėjo ginčą dėl užsakymo #${orderId} („${artworkTitle}“). Sprendimas: ${outcomeText}. Komentaras: ${adminComment}`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
        <h2>Ginčas dėl užsakymo #${orderId} išspręstas</h2>
        <p>Sveiki, <strong>${recipientName}</strong>,</p>
        <p>Platformos administracija išnagrinėjo pretenziją dėl kūrinio <strong>„${artworkTitle}“</strong>.</p>
        <p><strong>Priimtas sprendimas:</strong> ${outcomeText}</p>
        ${
          adminComment
            ? `<blockquote style="background:#f3f4f6;border-left:4px solid #111827;padding:10px 14px;">${adminComment}</blockquote>`
            : ""
        }
      </div>
    `,
  });
};
