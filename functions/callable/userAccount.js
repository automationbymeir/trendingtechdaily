// functions/callable/userAccount.js
// Self-service GDPR Art. 15/17/20 & Israel Protection of Privacy Law (Amendment 13)
// account data export and account erasure callable endpoints.

"use strict";

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { db, admin, logger } = require("../config");

function serializeFirestoreValue(value) {
  if (value === null || value === undefined) return value;
  if (typeof value.toDate === "function") {
    try {
      return value.toDate().toISOString();
    } catch (_err) {
      return null;
    }
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(serializeFirestoreValue);
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return value;
}

function sanitizeSubscriberExport(docId, rawData) {
  const serialized = serializeFirestoreValue(rawData || {});
  // Strip unconfirmed secret verification token while preserving full consent & status audit trail
  delete serialized.confirmToken;
  return { id: docId, ...serialized };
}

async function deleteCollectionInBatches(collectionRef, batchSize = 400) {
  let snap = await collectionRef.limit(batchSize).get();
  while (!snap.empty) {
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    if (snap.size < batchSize) break;
    snap = await collectionRef.limit(batchSize).get();
  }
}

async function collectMatchingSubscriberDocs(uid, emails) {
  const byPath = new Map();

  try {
    const uidSnap = await db.collection("subscribers").where("uid", "==", uid).get();
    uidSnap.forEach((doc) => byPath.set(doc.ref.path, doc));
  } catch (err) {
    logger.warn("userAccount subscriber uid lookup warning:", err.message);
  }

  for (const emailAddr of emails) {
    if (!emailAddr) continue;
    try {
      const emailSnap = await db.collection("subscribers").where("email", "==", emailAddr).get();
      emailSnap.forEach((doc) => byPath.set(doc.ref.path, doc));
    } catch (err) {
      logger.warn("userAccount subscriber email lookup warning:", err.message);
    }

    const normalized = emailAddr.trim().toLowerCase();
    const anonId = "anon_" + normalized.replace(/[^a-z0-9]/g, "");
    if (anonId.length > 5) {
      try {
        const anonDoc = await db.collection("subscribers").doc(anonId).get();
        if (anonDoc.exists) {
          byPath.set(anonDoc.ref.path, anonDoc);
        }
      } catch (err) {
        logger.warn("userAccount subscriber anonId lookup warning:", err.message);
      }
    }
  }

  return Array.from(byPath.values());
}

const exportMyAccountData = onCall(
  {
    region: "us-central1",
    timeoutSeconds: 60,
    memory: "256MiB",
  },
  async (request) => {
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError("unauthenticated", "You must be signed in to export your account data.");
    }

    const uid = request.auth.uid;
    const tokenEmail =
      request.auth.token && typeof request.auth.token.email === "string"
        ? request.auth.token.email.trim()
        : "";

    try {
      const userRef = db.collection("users").doc(uid);
      const [userDoc, savedSnap, historySnap] = await Promise.all([
        userRef.get(),
        userRef.collection("savedArticles").get(),
        userRef.collection("readHistory").get(),
      ]);

      const rawProfile = userDoc.exists ? userDoc.data() || {} : null;
      const profile = rawProfile ? serializeFirestoreValue(rawProfile) : null;

      const candidateEmails = new Set();
      if (tokenEmail) {
        candidateEmails.add(tokenEmail);
        candidateEmails.add(tokenEmail.toLowerCase());
      }
      if (rawProfile && typeof rawProfile.email === "string" && rawProfile.email.trim()) {
        candidateEmails.add(rawProfile.email.trim());
        candidateEmails.add(rawProfile.email.trim().toLowerCase());
      }

      const savedArticles = savedSnap.docs.map((doc) => ({
        id: doc.id,
        ...serializeFirestoreValue(doc.data() || {}),
      }));

      const readHistory = historySnap.docs.map((doc) => ({
        id: doc.id,
        ...serializeFirestoreValue(doc.data() || {}),
      }));

      const subscriberDocs = await collectMatchingSubscriberDocs(uid, candidateEmails);
      const subscribers = subscriberDocs.map((doc) => sanitizeSubscriberExport(doc.id, doc.data()));

      const reviewMap = new Map();
      try {
        const reviewsByUid = await db.collection("ai_tool_reviews").where("uid", "==", uid).get();
        reviewsByUid.forEach((doc) =>
          reviewMap.set(doc.id, { id: doc.id, ...serializeFirestoreValue(doc.data() || {}) })
        );
      } catch (err) {
        logger.warn("exportMyAccountData ai_tool_reviews(uid) lookup warning:", err.message);
      }
      try {
        const reviewsByUserId = await db
          .collection("ai_tool_reviews")
          .where("userId", "==", uid)
          .get();
        reviewsByUserId.forEach((doc) =>
          reviewMap.set(doc.id, { id: doc.id, ...serializeFirestoreValue(doc.data() || {}) })
        );
      } catch (_err) {
        // Ignore if userId field is unused
      }

      logger.info("User account data exported via self-service endpoint", { uid });

      return {
        ok: true,
        exportedAt: new Date().toISOString(),
        legalBasis: "GDPR Art. 15 & Art. 20 / Israel Protection of Privacy Law (Amendment 13)",
        account: {
          uid,
          email: tokenEmail ? tokenEmail.toLowerCase() : (rawProfile && rawProfile.email) || null,
          emailVerified: Boolean(request.auth.token && request.auth.token.email_verified),
        },
        user: profile,
        savedArticles,
        readHistory,
        subscribers,
        aiToolReviews: Array.from(reviewMap.values()),
      };
    } catch (error) {
      logger.error("exportMyAccountData failed:", { uid, error: error.message });
      if (error instanceof HttpsError) throw error;
      throw new HttpsError("internal", "Failed to export account data.");
    }
  }
);

const deleteMyAccount = onCall(
  {
    region: "us-central1",
    timeoutSeconds: 120,
    memory: "256MiB",
  },
  async (request) => {
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError("unauthenticated", "You must be signed in to delete your account.");
    }

    const uid = request.auth.uid;
    const tokenEmail =
      request.auth.token && typeof request.auth.token.email === "string"
        ? request.auth.token.email.trim()
        : "";

    try {
      const userRef = db.collection("users").doc(uid);
      const userDoc = await userRef.get();
      const rawProfile = userDoc.exists ? userDoc.data() || {} : null;

      const candidateEmails = new Set();
      if (tokenEmail) {
        candidateEmails.add(tokenEmail);
        candidateEmails.add(tokenEmail.toLowerCase());
      }
      if (rawProfile && typeof rawProfile.email === "string" && rawProfile.email.trim()) {
        candidateEmails.add(rawProfile.email.trim());
        candidateEmails.add(rawProfile.email.trim().toLowerCase());
      }

      // 1. Delete subcollections under /users/{uid}
      await deleteCollectionInBatches(userRef.collection("savedArticles"));
      await deleteCollectionInBatches(userRef.collection("readHistory"));

      if (typeof userRef.listCollections === "function") {
        const extraSubcols = await userRef.listCollections().catch(() => []);
        for (const subcol of extraSubcols) {
          if (subcol.id !== "savedArticles" && subcol.id !== "readHistory") {
            await deleteCollectionInBatches(subcol);
          }
        }
      }

      // 2. Delete /users/{uid} profile document
      await userRef.delete();

      // 3. Unsubscribe & delete matching subscribers documents
      const subscriberDocs = await collectMatchingSubscriberDocs(uid, candidateEmails);
      if (subscriberDocs.length > 0) {
        const batch = db.batch();
        subscriberDocs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }

      // 4. Best-effort deletion of profile_pics/${uid}/ files in Cloud Storage
      try {
        const bucket = admin.storage().bucket();
        await bucket.deleteFiles({ prefix: `profile_pics/${uid}/` }).catch(() => {});
        await bucket.file(`profile_pics/${uid}`).delete().catch(() => {});
      } catch (_storageErr) {
        // Best-effort Storage cleanup
      }

      // 5. Delete Firebase Authentication user record
      try {
        await admin.auth().deleteUser(uid);
      } catch (authErr) {
        if (authErr && authErr.code !== "auth/user-not-found") {
          throw authErr;
        }
      }

      logger.info("User account permanently deleted via self-service GDPR Art. 17 endpoint", {
        uid,
      });

      return {
        ok: true,
        success: true,
        deletedUid: uid,
        deletedAt: new Date().toISOString(),
      };
    } catch (error) {
      logger.error("deleteMyAccount failed:", { uid, error: error.message });
      if (error instanceof HttpsError) throw error;
      throw new HttpsError("internal", "Failed to complete account deletion.");
    }
  }
);

module.exports = {
  exportMyAccountData,
  deleteMyAccount,
};
