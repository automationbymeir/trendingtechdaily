// functions/newsletters.js
"use strict";

const crypto = require("crypto");
const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const nodemailer = require("nodemailer");
const { logger, admin, db } = require("./config");

const SITE_ORIGIN = "https://www.trendingtechdaily.com";
const EMAIL_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes per-email cooldown
const CONFIRM_TOKEN_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours
const IP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const IP_MAX_REQUESTS = 15;

const emailCooldownCache = new Map();
const ipRateLimitCache = new Map();

const PUBLISHER_FOOTER_EN =
  "TrendingTech Daily · Operated by Automation by Meir · Jerusalem, Israel · info@trendingtechdaily.com";
const PUBLISHER_FOOTER_HE =
  "TrendingTech Daily · מופעל על ידי Automation by Meir · ירושלים, ישראל · info@trendingtechdaily.com";
const ISRAEL_30A_REFUSAL_NOTICE_HE =
  "הנך רשאי/ת להודיע בכל עת על סירוב לקבל הודעות אלו, ללא תשלום, באמצעות לחיצה על קישור ההסרה או בהודעת סירוב במייל חוזר לכתובת info@trendingtechdaily.com (בהתאם לסעיף 30א לחוק התקשורת (בזק ושידורים), התשמ\"ב-1982).";

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getTransporter() {
  const emailPassword = process.env.EMAIL_PASSWORD || process.env.SMTP_PASS;
  if (!emailPassword) {
    throw new Error("EMAIL_PASSWORD environment variable is not configured.");
  }
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: "info@trendingtechdaily.com",
      pass: emailPassword,
    },
  });
}

/**
 * Formats outgoing newsletter subject lines.
 * Per Israel Communications Law §30A(ה), promotional/sponsored Hebrew messages
 * must start with "[פרסומת] ".
 */
function formatNewsletterSubject(subject, { language = "en", isPromotional = false } = {}) {
  const cleanSubject = String(subject || "").trim();
  if (isPromotional && language === "he") {
    return cleanSubject.startsWith("[פרסומת]") ? cleanSubject : `[פרסומת] ${cleanSubject}`;
  }
  return cleanSubject;
}

/**
 * Builds RFC 8058 One-Click List-Unsubscribe headers for outgoing newsletters.
 */
function buildListUnsubscribeHeaders(unsubToken) {
  const oneClickUrl = `${SITE_ORIGIN}/unsubscribeNewsletter?token=${encodeURIComponent(unsubToken)}`;
  return {
    "List-Unsubscribe": `<${oneClickUrl}>, <mailto:info@trendingtechdaily.com?subject=unsubscribe>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

function checkIpRateLimit(rawIp) {
  if (!rawIp) return true;
  const ip = String(rawIp).split(",")[0].trim();
  if (!ip) return true;
  const now = Date.now();
  if (ipRateLimitCache.size > 1000) {
    ipRateLimitCache.clear();
  }
  const record = ipRateLimitCache.get(ip);
  if (!record || now - record.windowStart > IP_WINDOW_MS) {
    ipRateLimitCache.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  record.count += 1;
  return record.count <= IP_MAX_REQUESTS;
}

function toTimestampMillis(val) {
  if (!val) return 0;
  if (typeof val === "number") return val;
  if (typeof val.toMillis === "function") return val.toMillis();
  if (val instanceof Date) return val.getTime();
  if (typeof val === "string") {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function getServerTimestamp() {
  return admin.firestore && admin.firestore.FieldValue
    ? admin.firestore.FieldValue.serverTimestamp()
    : new Date().toISOString();
}

async function verifyNewsletterAdmin(req) {
  const configuredSecret = process.env.ADMIN_SECRET ? String(process.env.ADMIN_SECRET).trim() : "";
  const headerSecret = req.headers["x-admin-secret"] ? String(req.headers["x-admin-secret"]).trim() : "";
  if (configuredSecret.length > 0 && headerSecret.length > 0) {
    const a = Buffer.from(configuredSecret, "utf8");
    const b = Buffer.from(headerSecret, "utf8");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return { authorized: true, method: "x-admin-secret" };
    }
  }

  const authHeader = String(req.headers.authorization || "");
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (match && match[1]) {
    try {
      const decoded = await admin.auth().verifyIdToken(match[1].trim());
      if (decoded && (decoded.admin === true || decoded.email === "meirho01@gmail.com")) {
        return {
          authorized: true,
          method: "firebase-auth",
          uid: decoded.uid,
          email: decoded.email || null,
        };
      }
    } catch (err) {
      logger.warn("Newsletter admin Bearer token verification failed:", err.message);
    }
  }

  return { authorized: false };
}

const getTopArticles = async (collectionName, limit = 5) => {
  const snapshot = await db
    .collection(collectionName)
    .where("published", "==", true)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();

  return snapshot.docs.map((doc) => {
    const data = doc.data();
    return {
      id: doc.id,
      title: data.title || "Trending Tech Article",
      excerpt: data.excerpt || data.summary || "Read more about this trending topic.",
      imageUrl: data.featuredImage || data.imageUrl || `${SITE_ORIGIN}/img/og-image.jpg`,
      slug: data.slug || doc.id,
      categorySlug: data.categorySlug || "technology",
      isPromotional: Boolean(data.isPromotional || data.sponsored),
    };
  });
};

const buildEmailTemplate = (articles, language, customTitle = null, subscriberEmail = "", unsubToken = "") => {
  const isHebrew = language === "he";
  const direction = isHebrew ? "rtl" : "ltr";
  const title = customTitle || (isHebrew ? "החדשות החמות של השבוע בטכנולוגיה" : "This Week's Top Tech News");
  const readMoreText = isHebrew ? "קרא עוד" : "Read More";
  const unsubscribeLink = unsubToken
    ? `${SITE_ORIGIN}/unsubscribeNewsletter?token=${encodeURIComponent(unsubToken)}`
    : `${SITE_ORIGIN}/unsubscribe.html?email=${encodeURIComponent(subscriberEmail)}`;
  const unsubscribeText = isHebrew ? "להסרה מהרשימה לחצ/י כאן" : "Click here to unsubscribe";

  const footerHtml = isHebrew
    ? `<p style="margin: 0 0 8px;">קיבלת מייל זה כי אישרת הרשמה לניוזלטר של TrendingTech Daily.</p>
       <p style="margin: 0 0 8px;">${escapeHtml(ISRAEL_30A_REFUSAL_NOTICE_HE)}</p>
       <p style="margin: 0 0 10px;"><a href="${unsubscribeLink}" style="color: #E63946; text-decoration: underline;">${unsubscribeText}</a> · <a href="mailto:info@trendingtechdaily.com?subject=unsubscribe" style="color: #666666; text-decoration: underline;">בקשת הסרה במייל</a></p>
       <p style="margin: 0; font-size: 11px; color: #666666;">${escapeHtml(PUBLISHER_FOOTER_HE)}</p>`
    : `<p style="margin: 0 0 8px;">You received this email because you confirmed your subscription to the TrendingTech Daily newsletter.</p>
       <p style="margin: 0 0 10px;"><a href="${unsubscribeLink}" style="color: #E63946; text-decoration: underline;">${unsubscribeText}</a> · <a href="mailto:info@trendingtechdaily.com?subject=unsubscribe" style="color: #666666; text-decoration: underline;">Unsubscribe by email</a></p>
       <p style="margin: 0; font-size: 11px; color: #666666;">${escapeHtml(PUBLISHER_FOOTER_EN)}</p>`;

  const articlesHtml = articles
    .map(
      (article) => `
        <div style="margin-bottom: 30px; border-bottom: 1px solid #eeeeee; padding-bottom: 20px;">
            ${article.imageUrl ? `<img src="${escapeHtml(article.imageUrl)}" alt="${escapeHtml(article.title)}" style="max-width: 100%; border-radius: 8px; margin-bottom: 15px;">` : ""}
            <h2 style="font-size: 20px; font-weight: bold; margin-bottom: 10px; color: #333333;">
                <a href="${SITE_ORIGIN}${isHebrew ? "/he" : ""}/${encodeURIComponent(article.categorySlug)}/${encodeURIComponent(article.slug)}" style="color: #000000; text-decoration: none;">${escapeHtml(article.title)}</a>
            </h2>
            <p style="font-size: 15px; color: #666666; line-height: 1.5; margin-bottom: 15px;">${escapeHtml(article.excerpt)}</p>
            <a href="${SITE_ORIGIN}${isHebrew ? "/he" : ""}/${encodeURIComponent(article.categorySlug)}/${encodeURIComponent(article.slug)}" style="display: inline-block; padding: 10px 20px; background-color: #000000; color: #ffffff; text-decoration: none; border-radius: 4px; font-weight: bold;">${readMoreText}</a>
        </div>
    `
    )
    .join("");

  return `<!DOCTYPE html>
<html dir="${direction}" lang="${isHebrew ? "he" : "en"}">
<head>
    <meta charset="UTF-8">
    <title>${escapeHtml(title)}</title>
</head>
<body style="font-family: Arial, sans-serif; background-color: #f9f9f9; padding: 0; margin: 0; direction: ${direction}; text-align: ${isHebrew ? "right" : "left"};">
    <div style="max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
        <div style="background-color: #111111; padding: 40px 20px; text-align: center; border-bottom: 4px solid #2196F3;">
            <img src="${SITE_ORIGIN}/img/newsletter-logo.jpg" alt="TrendingTech Daily" style="width: 100px; height: 100px; border-radius: 50%; border: 3px solid #ffffff; background-color: #ffffff; display: block; margin: 0 auto;">
        </div>
        <div style="padding: 30px 20px;">
            <h1 style="font-size: 24px; font-weight: bold; margin-bottom: 30px; color: #333333; text-align: center;">${escapeHtml(title)}</h1>
            ${articlesHtml}
        </div>
        <div style="background-color: #f1f1f1; padding: 20px; text-align: center; font-size: 12px; color: #666666; line-height: 1.6;">
            ${footerHtml}
            <p style="margin: 10px 0 0; font-size: 11px; color: #888888;">&copy; ${new Date().getFullYear()} TrendingTech Daily. All rights reserved.</p>
        </div>
    </div>
</body>
</html>`;
};

/**
 * Strictly transactional (non-promotional) Double Opt-In verification email.
 * Contains zero promotional links, teasers, or articles (compliant with Israel §30A & GDPR).
 */
function buildDoubleOptInConfirmationEmail({ confirmToken, language = "en" }) {
  const isHebrew = language === "he";
  const direction = isHebrew ? "rtl" : "ltr";
  const pageConfirmUrl = `${SITE_ORIGIN}/confirm-newsletter.html?token=${encodeURIComponent(confirmToken)}&lang=${isHebrew ? "he" : "en"}`;
  const directConfirmUrl = `${SITE_ORIGIN}/confirmNewsletter?token=${encodeURIComponent(confirmToken)}&lang=${isHebrew ? "he" : "en"}`;

  const subject = isHebrew
    ? "אישור הרשמה לניוזלטר של TrendingTech Daily (נדרשת פעולה)"
    : "Confirm your TrendingTech Daily newsletter subscription";

  const bodyHtml = isHebrew
    ? `<h1 style="font-size: 20px; color: #111827; margin: 0 0 16px;">אישור כתובת אימייל להרשמה לניוזלטר</h1>
       <p style="font-size: 15px; color: #374151; line-height: 1.6; margin: 0 0 20px;">
         התקבלה בקשה לצרף כתובת אימייל זו לניוזלטר השבועי של TrendingTech Daily. כדי להשלים את ההרשמה ולאשר את הסכמתך לקבלת הדיוור, יש ללחוץ על הכפתור הבא (הקישור תקף ל-48 שעות):
       </p>
       <p style="margin: 0 0 24px;">
         <a href="${pageConfirmUrl}" style="display: inline-block; padding: 12px 24px; background-color: #111827; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 15px;">אישור הרשמה לניוזלטר</a>
       </p>
       <p style="font-size: 13px; color: #6b7280; line-height: 1.5; margin: 0 0 16px;">
         אם הכפתור אינו נפתח, ניתן לאשר ישירות בקישור:<br>
         <a href="${directConfirmUrl}" style="color: #2563eb; word-break: break-all;">${directConfirmUrl}</a>
       </p>
       <p style="font-size: 13px; color: #6b7280; line-height: 1.5; margin: 0;">
         אם לא ביקשת להירשם, אין צורך לעשות דבר — כתובתך לא תצורף לרשימת התפוצה ולא יישלחו אליך הודעות נוספות.
       </p>`
    : `<h1 style="font-size: 20px; color: #111827; margin: 0 0 16px;">Confirm your email subscription</h1>
       <p style="font-size: 15px; color: #374151; line-height: 1.6; margin: 0 0 20px;">
         We received a request to subscribe this email address to the TrendingTech Daily weekly newsletter. Please click the button below to verify your email address and confirm your subscription (valid for 48 hours):
       </p>
       <p style="margin: 0 0 24px;">
         <a href="${pageConfirmUrl}" style="display: inline-block; padding: 12px 24px; background-color: #111827; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 15px;">Confirm Subscription</a>
       </p>
       <p style="font-size: 13px; color: #6b7280; line-height: 1.5; margin: 0 0 16px;">
         If the button above does not open, use this direct verification link:<br>
         <a href="${directConfirmUrl}" style="color: #2563eb; word-break: break-all;">${directConfirmUrl}</a>
       </p>
       <p style="font-size: 13px; color: #6b7280; line-height: 1.5; margin: 0;">
         If you did not request this subscription, simply ignore this email. You will not be subscribed and will receive no further emails.
       </p>`;

  const footerLine = isHebrew ? PUBLISHER_FOOTER_HE : PUBLISHER_FOOTER_EN;

  const html = `<!DOCTYPE html>
<html dir="${direction}" lang="${isHebrew ? "he" : "en"}">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; background-color: #f3f4f6; margin: 0; padding: 24px 12px; direction: ${direction}; text-align: ${isHebrew ? "right" : "left"};">
  <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 28px 24px;">
    ${bodyHtml}
    <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 24px 0 16px;">
    <p style="font-size: 11px; color: #6b7280; margin: 0; line-height: 1.5;">
      ${escapeHtml(footerLine)}
    </p>
  </div>
</body>
</html>`;

  return { subject, html };
}

function renderStatusHtmlPage({ title, message, isHebrew = false, isError = false }) {
  const dir = isHebrew ? "rtl" : "ltr";
  const homeUrl = isHebrew ? `${SITE_ORIGIN}/he` : SITE_ORIGIN;
  const homeLabel = isHebrew ? "חזרה ל-TrendingTech Daily" : "Return to TrendingTech Daily";
  const accentColor = isError ? "#dc2626" : "#16a34a";

  return `<!DOCTYPE html>
<html lang="${isHebrew ? "he" : "en"}" dir="${dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} — TrendingTech Daily</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; background: #0b1120; color: #f8fafc; margin: 0; padding: 48px 16px; direction: ${dir}; text-align: center;">
  <main style="max-width: 480px; margin: 0 auto; background: #111827; border: 1px solid #1e293b; border-radius: 12px; padding: 32px 24px;">
    <div style="width: 12px; height: 12px; border-radius: 50%; background: ${accentColor}; margin: 0 auto 16px;"></div>
    <h1 style="font-size: 22px; margin: 0 0 12px;">${escapeHtml(title)}</h1>
    <p style="font-size: 15px; color: #cbd5e1; line-height: 1.6; margin: 0 0 24px;">${escapeHtml(message)}</p>
    <a href="${homeUrl}" style="display: inline-block; padding: 10px 20px; background: #e63946; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px;">${escapeHtml(homeLabel)}</a>
  </main>
</body>
</html>`;
}

/**
 * Reusable Double Opt-In helper shared across Web HTTP function, REST API v1, and MCP tools.
 */
async function requestNewsletterDoubleOptIn({
  email,
  lang = "en",
  topics,
  source = "web",
  ip = "",
  dryRun = false,
} = {}) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
    const err = new Error("Valid email address is required.");
    err.code = "INVALID_EMAIL";
    err.status = 400;
    throw err;
  }

  if (!checkIpRateLimit(ip)) {
    const err = new Error("Too many subscription requests from this IP. Please try again later.");
    err.code = "RATE_LIMITED";
    err.status = 429;
    throw err;
  }

  const normalizedLang = lang === "he" ? "he" : "en";

  if (dryRun) {
    return {
      ok: true,
      status: "pending_confirmation",
      message: "Confirmation email sent (double opt-in required).",
      email: normalizedEmail,
      language: normalizedLang,
      sandboxDryRun: true,
    };
  }

  const defaultDocId = "anon_" + normalizedEmail.replace(/[^a-z0-9]/g, "");
  let docRef = db.collection("subscribers").doc(defaultDocId);
  let existing = null;

  try {
    const existingSnap = await db
      .collection("subscribers")
      .where("email", "==", normalizedEmail)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      docRef = existingSnap.docs[0].ref;
      existing = existingSnap.docs[0].data() || null;
    } else {
      const directDoc = await docRef.get();
      if (directDoc.exists) {
        existing = directDoc.data() || null;
      }
    }
  } catch (dbLookupErr) {
    logger.warn("Double opt-in subscriber lookup warning:", dbLookupErr.message);
  }

  const alreadyConfirmedForLang =
    existing &&
    existing.status !== "unsubscribed" &&
    existing.status !== "pending_confirmation" &&
    (normalizedLang === "he" ? existing.subscribedHe === true : existing.subscribedEn === true);

  if (alreadyConfirmedForLang) {
    const unsubscribeToken = existing.unsubscribeToken || crypto.randomBytes(24).toString("hex");
    const patch = { updatedAt: getServerTimestamp(), unsubscribeToken };
    if (Array.isArray(topics)) {
      patch.topics = topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 20);
    }
    try {
      await docRef.set(patch, { merge: true });
    } catch (err) {
      logger.warn("Double opt-in active subscriber touch warning:", err.message);
    }
    return {
      ok: true,
      status: "active",
      alreadyConfirmed: true,
      message: "Already subscribed and confirmed.",
      email: normalizedEmail,
      language: normalizedLang,
      unsubscribeToken,
    };
  }

  const now = Date.now();
  const lastRequestedMs = Math.max(
    toTimestampMillis(existing && existing.consentRequestedAt),
    emailCooldownCache.get(normalizedEmail) || 0
  );
  if (lastRequestedMs > 0 && now - lastRequestedMs < EMAIL_COOLDOWN_MS) {
    return {
      ok: true,
      status: "pending_confirmation",
      cooldownActive: true,
      message: "Confirmation email sent (double opt-in required).",
      email: normalizedEmail,
      language: normalizedLang,
      unsubscribeToken: (existing && existing.unsubscribeToken) || null,
    };
  }

  const confirmToken = crypto.randomBytes(24).toString("hex");
  const unsubscribeToken =
    existing && existing.unsubscribeToken
      ? existing.unsubscribeToken
      : crypto.randomBytes(24).toString("hex");
  const expiresDate = new Date(now + CONFIRM_TOKEN_TTL_MS);
  const confirmTokenExpiresAt =
    admin.firestore && admin.firestore.Timestamp
      ? admin.firestore.Timestamp.fromDate(expiresDate)
      : expiresDate.toISOString();

  const subscriberData = {
    email: normalizedEmail,
    status: "pending_confirmation",
    pendingLang: normalizedLang,
    confirmToken,
    confirmTokenExpiresAt,
    unsubscribeToken,
    consentRequestedAt: getServerTimestamp(),
    consentSource: String(source || "web").slice(0, 64),
    updatedAt: getServerTimestamp(),
  };

  if (!existing) {
    subscriberData.subscribedEn = false;
    subscriberData.subscribedHe = false;
  }
  if (Array.isArray(topics)) {
    subscriberData.topics = topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 20);
  }

  try {
    await docRef.set(subscriberData, { merge: true });
  } catch (dbWriteErr) {
    logger.warn("Double opt-in Firestore write warning:", dbWriteErr.message);
  }

  if (emailCooldownCache.size > 2000) {
    emailCooldownCache.clear();
  }
  emailCooldownCache.set(normalizedEmail, now);

  try {
    const transporter = getTransporter();
    const { subject, html } = buildDoubleOptInConfirmationEmail({
      confirmToken,
      language: normalizedLang,
    });
    await transporter.sendMail({
      from: "TrendingTech Daily <info@trendingtechdaily.com>",
      to: normalizedEmail,
      subject,
      html,
    });
    logger.info(`Double opt-in confirmation email sent to ${normalizedEmail}`);
  } catch (mailErr) {
    logger.error(`Failed to dispatch double opt-in email to ${normalizedEmail}:`, mailErr.message);
  }

  return {
    ok: true,
    status: "pending_confirmation",
    message: "Confirmation email sent (double opt-in required).",
    email: normalizedEmail,
    language: normalizedLang,
    unsubscribeToken,
  };
}

const sendNewsletterTask = async (isTest = false, testEmail = null, options = {}) => {
  logger.info("Starting newsletter generation and sending task");
  try {
    const transporter = getTransporter();

    const enArticles = await getTopArticles("articles");
    const heArticles = await getTopArticles("he_articles");

    if (enArticles.length === 0 && heArticles.length === 0) {
      logger.info("No published articles found. Skipping newsletter.");
      return { success: true, message: "No articles to send." };
    }

    const isEnPromotional =
      Boolean(options.isPromotional) || enArticles.some((a) => a.isPromotional === true);
    const isHePromotional =
      Boolean(options.isPromotional) || heArticles.some((a) => a.isPromotional === true);

    const targetSubscribers = [];

    if (isTest && testEmail) {
      const normalizedTestEmail = String(testEmail).trim().toLowerCase();
      let unsubToken = crypto.randomBytes(24).toString("hex");
      const existingSnap = await db
        .collection("subscribers")
        .where("email", "==", normalizedTestEmail)
        .limit(1)
        .get();
      if (!existingSnap.empty) {
        const doc = existingSnap.docs[0];
        const data = doc.data() || {};
        unsubToken = data.unsubscribeToken || unsubToken;
        if (!data.unsubscribeToken) {
          await doc.ref.set({ unsubscribeToken: unsubToken }, { merge: true });
        }
      }
      targetSubscribers.push({
        email: normalizedTestEmail,
        subscribedEn: true,
        subscribedHe: true,
        status: "active",
        unsubscribeToken: unsubToken,
      });
    } else {
      const subSnapshot = await db.collection("subscribers").get();
      for (const doc of subSnapshot.docs) {
        const data = doc.data() || {};
        if (!data.email) continue;
        if (data.status === "unsubscribed" || data.status === "pending_confirmation") {
          continue;
        }
        if (!data.subscribedEn && !data.subscribedHe) {
          continue;
        }
        let unsubToken = data.unsubscribeToken;
        if (!unsubToken) {
          unsubToken = crypto.randomBytes(24).toString("hex");
          await doc.ref.set({ unsubscribeToken: unsubToken }, { merge: true });
        }
        targetSubscribers.push({ ...data, unsubscribeToken: unsubToken });
      }
    }

    let sentCount = 0;

    for (const sub of targetSubscribers) {
      if (!sub.email) continue;
      const unsubHeaders = buildListUnsubscribeHeaders(sub.unsubscribeToken);

      try {
        if (sub.subscribedEn && enArticles.length > 0) {
          const enHtml = buildEmailTemplate(enArticles, "en", null, sub.email, sub.unsubscribeToken);
          const enSubject = formatNewsletterSubject("This Week's Top Tech News", {
            language: "en",
            isPromotional: isEnPromotional,
          });
          await transporter.sendMail({
            from: "TrendingTech Daily <info@trendingtechdaily.com>",
            to: sub.email,
            subject: enSubject,
            html: enHtml,
            headers: unsubHeaders,
          });
          sentCount++;
        }

        if (sub.subscribedHe && heArticles.length > 0) {
          const heHtml = buildEmailTemplate(heArticles, "he", null, sub.email, sub.unsubscribeToken);
          const heSubject = formatNewsletterSubject("החדשות החמות של השבוע בטכנולוגיה", {
            language: "he",
            isPromotional: isHePromotional,
          });
          await transporter.sendMail({
            from: "TrendingTech Daily <info@trendingtechdaily.com>",
            to: sub.email,
            subject: heSubject,
            html: heHtml,
            headers: unsubHeaders,
          });
          sentCount++;
        }
      } catch (err) {
        logger.error(`Failed to send newsletter to ${sub.email}:`, err);
      }
    }

    logger.info(`Successfully sent ${sentCount} newsletter emails.`);
    return { success: true, sentCount };
  } catch (error) {
    logger.error("Error in newsletter task:", error);
    return { success: false, error: error.message };
  }
};

exports.weeklyNewsletterSender = onSchedule(
  {
    schedule: "every friday 16:00",
    timezone: "Asia/Jerusalem",
    timeoutSeconds: 540,
    memory: "512MiB",
  },
  async () => {
    await sendNewsletterTask();
  }
);

exports.testSendNewsletter = onRequest(
  {
    timeoutSeconds: 300,
    memory: "512MiB",
    cors: true,
  },
  async (req, res) => {
    const authResult = await verifyNewsletterAdmin(req);
    if (!authResult.authorized) {
      return res.status(403).json({
        ok: false,
        success: false,
        error: "Forbidden: valid Firebase Admin Bearer token or X-Admin-Secret required.",
      });
    }
    const email =
      (req.body && typeof req.body.email === "string" && req.body.email.trim()) ||
      (req.query && typeof req.query.email === "string" && req.query.email.trim()) ||
      "info@trendingtechdaily.com";
    const isPromotional = Boolean(
      (req.body && req.body.isPromotional) || (req.query && req.query.isPromotional === "true")
    );
    const result = await sendNewsletterTask(true, email, { isPromotional });
    return res.json(result);
  }
);

exports.subscribeNewsletter = onRequest(
  {
    cors: true,
  },
  async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const email = body.email || req.query.email;
      const lang = body.lang || body.language || req.query.lang || req.query.language || "en";
      const topics = Array.isArray(body.topics) ? body.topics : undefined;
      const source = body.source || req.query.source || "web";
      const ip = req.headers["x-forwarded-for"] || req.ip || "";

      const result = await requestNewsletterDoubleOptIn({
        email,
        lang,
        topics,
        source,
        ip,
      });

      return res.status(200).json({
        ok: true,
        success: true,
        status: result.status,
        message: result.message,
      });
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 500;
      if (status >= 500) {
        logger.error("Subscribe error:", error);
      }
      return res.status(status).json({
        ok: false,
        success: false,
        error: error.message || "Failed to process subscription request.",
      });
    }
  }
);

exports.confirmNewsletter = onRequest(
  {
    cors: true,
  },
  async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const token = String(body.token || req.query.token || "").trim();
    const requestedLang = (body.lang || req.query.lang) === "he" ? "he" : "en";
    const accept = String(req.headers.accept || "").toLowerCase();
    const wantsJson =
      req.query.format === "json" ||
      req.method === "POST" ||
      (accept.includes("application/json") && !accept.includes("text/html"));

    if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
      if (wantsJson) {
        return res.status(400).json({
          ok: false,
          success: false,
          error: "Invalid or missing confirmation token.",
        });
      }
      return res
        .status(400)
        .set("Content-Type", "text/html; charset=utf-8")
        .send(
          renderStatusHtmlPage({
            title: requestedLang === "he" ? "קישור אישור לא תקין" : "Invalid Confirmation Link",
            message:
              requestedLang === "he"
                ? "קישור האישור חסר או אינו תקין. נא להירשם מחדש באתר."
                : "The confirmation token is missing or invalid. Please submit your email again on the website.",
            isHebrew: requestedLang === "he",
            isError: true,
          })
        );
    }

    try {
      const snapshot = await db
        .collection("subscribers")
        .where("confirmToken", "==", token)
        .limit(1)
        .get();

      if (snapshot.empty) {
        if (wantsJson) {
          return res.status(400).json({
            ok: false,
            success: false,
            error: "Confirmation token is invalid or has already been used.",
          });
        }
        return res
          .status(400)
          .set("Content-Type", "text/html; charset=utf-8")
          .send(
            renderStatusHtmlPage({
              title: requestedLang === "he" ? "הקישור כבר נוצל או שאינו תקף" : "Link Invalid or Already Used",
              message:
                requestedLang === "he"
                  ? "קישור האישור כבר מומש או שאינו תקף עוד."
                  : "This confirmation link has already been used or is no longer valid.",
              isHebrew: requestedLang === "he",
              isError: true,
            })
          );
      }

      const doc = snapshot.docs[0];
      const subData = doc.data() || {};
      const lang = subData.pendingLang === "he" || req.query.lang === "he" ? "he" : "en";
      const expiresMs = toTimestampMillis(subData.confirmTokenExpiresAt);

      if (expiresMs > 0 && Date.now() > expiresMs) {
        if (wantsJson) {
          return res.status(410).json({
            ok: false,
            success: false,
            error: "Confirmation token has expired. Please subscribe again.",
          });
        }
        return res
          .status(410)
          .set("Content-Type", "text/html; charset=utf-8")
          .send(
            renderStatusHtmlPage({
              title: lang === "he" ? "תוקף הקישור פג" : "Confirmation Link Expired",
              message:
                lang === "he"
                  ? "חלפו מעל 48 שעות משליחת הקישור. נא להזין את כתובת האימייל מחדש באתר."
                  : "This confirmation link expired after 48 hours. Please enter your email again on the website.",
              isHebrew: lang === "he",
              isError: true,
            })
          );
      }

      const deleteField =
        admin.firestore && admin.firestore.FieldValue
          ? admin.firestore.FieldValue.delete()
          : null;
      const unsubscribeToken = subData.unsubscribeToken || crypto.randomBytes(24).toString("hex");

      const updates = {
        status: "active",
        confirmedAt: getServerTimestamp(),
        updatedAt: getServerTimestamp(),
        confirmToken: deleteField,
        confirmTokenExpiresAt: deleteField,
        pendingLang: deleteField,
        unsubscribeToken,
      };
      if (lang === "he") {
        updates.subscribedHe = true;
      } else {
        updates.subscribedEn = true;
      }

      await doc.ref.update(updates);

      const successMsg =
        lang === "he"
          ? "הרשמתך לניוזלטר של TrendingTech Daily אושרה בהצלחה!"
          : "Your TrendingTech Daily newsletter subscription is now confirmed!";

      if (wantsJson) {
        return res.status(200).json({
          ok: true,
          success: true,
          status: "active",
          language: lang,
          message: successMsg,
        });
      }

      return res
        .status(200)
        .set("Content-Type", "text/html; charset=utf-8")
        .send(
          renderStatusHtmlPage({
            title: lang === "he" ? "ההרשמה אושרה!" : "Subscription Confirmed!",
            message: successMsg,
            isHebrew: lang === "he",
            isError: false,
          })
        );
    } catch (error) {
      logger.error("Confirm newsletter error:", error);
      if (wantsJson) {
        return res.status(500).json({
          ok: false,
          success: false,
          error: "Failed to confirm newsletter subscription.",
        });
      }
      return res
        .status(500)
        .set("Content-Type", "text/html; charset=utf-8")
        .send(
          renderStatusHtmlPage({
            title: requestedLang === "he" ? "שגיאה באישור ההרשמה" : "Confirmation Error",
            message:
              requestedLang === "he"
                ? "אירעה שגיאה זמנית באישור ההרשמה. נא לנסות שוב מאוחר יותר."
                : "A temporary error occurred while confirming your subscription. Please try again shortly.",
            isHebrew: requestedLang === "he",
            isError: true,
          })
        );
    }
  }
);

exports.unsubscribeNewsletter = onRequest(
  {
    cors: true,
  },
  async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const token = String(req.query.token || body.token || "").trim();
      const rawEmail = String(req.query.email || body.email || "").trim();
      const normalizedEmail = rawEmail.toLowerCase();

      const accept = String(req.headers.accept || "").toLowerCase();
      const wantsHtml =
        req.method === "GET" &&
        req.query.format !== "json" &&
        accept.includes("text/html");

      if (!token && !normalizedEmail) {
        if (wantsHtml) {
          return res
            .status(400)
            .set("Content-Type", "text/html; charset=utf-8")
            .send(
              renderStatusHtmlPage({
                title: "Missing Unsubscribe Identifier",
                message: "Please provide a valid unsubscribe token or email address.",
                isError: true,
              })
            );
        }
        return res.status(400).json({
          ok: false,
          success: false,
          error: "Valid unsubscribe token or email is required.",
        });
      }

      const subscriberRefs = new Map();
      const emailsToUnsubscribe = new Set();
      if (normalizedEmail) {
        emailsToUnsubscribe.add(normalizedEmail);
      }

      if (token) {
        const tokenSnap = await db
          .collection("subscribers")
          .where("unsubscribeToken", "==", token)
          .get();
        tokenSnap.forEach((doc) => {
          subscriberRefs.set(doc.ref.path, doc.ref);
          const data = doc.data() || {};
          if (data.email) {
            emailsToUnsubscribe.add(String(data.email).trim().toLowerCase());
          }
        });
      }

      for (const emailAddr of emailsToUnsubscribe) {
        const emailSnap = await db
          .collection("subscribers")
          .where("email", "==", emailAddr)
          .get();
        emailSnap.forEach((doc) => {
          subscriberRefs.set(doc.ref.path, doc.ref);
        });

        if (rawEmail && rawEmail !== emailAddr) {
          const rawCaseSnap = await db
            .collection("subscribers")
            .where("email", "==", rawEmail)
            .get();
          rawCaseSnap.forEach((doc) => {
            subscriberRefs.set(doc.ref.path, doc.ref);
          });
        }

        const anonId = "anon_" + emailAddr.replace(/[^a-z0-9]/g, "");
        const anonDoc = await db.collection("subscribers").doc(anonId).get();
        if (anonDoc.exists) {
          subscriberRefs.set(anonDoc.ref.path, anonDoc.ref);
        }
      }

      const subUpdatePayload = {
        subscribedEn: false,
        subscribedHe: false,
        status: "unsubscribed",
        unsubscribedAt: getServerTimestamp(),
        updatedAt: getServerTimestamp(),
      };

      const updatePromises = [];
      for (const ref of subscriberRefs.values()) {
        updatePromises.push(ref.update(subUpdatePayload));
      }

      const userRefs = new Map();
      for (const emailAddr of emailsToUnsubscribe) {
        const usersSnap = await db
          .collection("users")
          .where("email", "==", emailAddr)
          .get();
        usersSnap.forEach((doc) => {
          userRefs.set(doc.ref.path, doc.ref);
        });
        if (rawEmail && rawEmail !== emailAddr) {
          const rawUsersSnap = await db
            .collection("users")
            .where("email", "==", rawEmail)
            .get();
          rawUsersSnap.forEach((doc) => {
            userRefs.set(doc.ref.path, doc.ref);
          });
        }
      }

      const userUpdatePayload = {
        newsletter: false,
        newsletterEn: false,
        newsletterHe: false,
        updatedAt: getServerTimestamp(),
      };
      for (const uRef of userRefs.values()) {
        updatePromises.push(uRef.update(userUpdatePayload));
      }

      await Promise.all(updatePromises);

      if (wantsHtml) {
        const isHebrew = req.query.lang === "he";
        return res
          .status(200)
          .set("Content-Type", "text/html; charset=utf-8")
          .send(
            renderStatusHtmlPage({
              title: isHebrew ? "הוסרת מרשימת התפוצה" : "Unsubscribed Successfully",
              message: isHebrew
                ? "כתובת האימייל שלך הוסרה מרשימת התפוצה של TrendingTech Daily ולא יישלחו אליך ניוזלטרים נוספים."
                : "Your email address has been unsubscribed from TrendingTech Daily newsletters.",
              isHebrew,
              isError: false,
            })
          );
      }

      return res.status(200).json({
        ok: true,
        success: true,
        status: "unsubscribed",
        message: "Unsubscribed successfully",
      });
    } catch (error) {
      logger.error("Unsubscribe error:", error);
      return res.status(500).json({
        ok: false,
        success: false,
        error: "Failed to process unsubscribe request.",
      });
    }
  }
);

exports.requestNewsletterDoubleOptIn = requestNewsletterDoubleOptIn;
exports.formatNewsletterSubject = formatNewsletterSubject;
exports.buildListUnsubscribeHeaders = buildListUnsubscribeHeaders;
