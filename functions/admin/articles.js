// functions/admin/articles.js

const { db, admin } = require("../config");

function getSafe(fn, defaultValue = "") {
  try {
    const value = fn();
    return (value !== null && value !== undefined) ? value : defaultValue;
  } catch (_e) {
    return defaultValue;
  }
}

function sanitizePublicArticle(id, data) {
  const createdAt = data.createdAt && data.createdAt.toDate
    ? data.createdAt.toDate().toISOString()
    : (data.createdAt || null);
  const updatedAt = data.updatedAt && data.updatedAt.toDate
    ? data.updatedAt.toDate().toISOString()
    : (data.updatedAt || createdAt);
  return {
    id,
    title: data.title || "",
    slug: data.slug || id,
    excerpt: data.excerpt || "",
    content: data.content || "",
    category: data.category || "ai",
    tags: Array.isArray(data.tags) ? data.tags : [],
    author: data.author || "TrendingTech Editorial Desk",
    featuredImage: data.featuredImage || "",
    imageAltText: data.imageAltText || "",
    imageProvider: data.imageProvider || "",
    imageCreditName: data.imageCreditName || "",
    imageCreditUrl: data.imageCreditUrl || "",
    sources: Array.isArray(data.sources) ? data.sources : [],
    sourceUrl: data.sourceUrl || "",
    analystTakeaway: data.analystTakeaway || null,
    aiAssisted: data.aiAssisted !== undefined ? Boolean(data.aiAssisted) : true,
    readingTimeMinutes: data.readingTimeMinutes || 3,
    language: data.language || "en",
    createdAt,
    updatedAt,
  };
}

/**
 * Retrieves published articles with safe pagination for public API callers.
 */
exports.getPublishedArticles = async ({ limit = 25, category = "", query = "" } = {}) => {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 25, 1), 100);
  const fetchCap = query ? Math.max(safeLimit * 3, 60) : safeLimit;

  let ref = db.collection("articles").where("published", "==", true);
  if (category) {
    ref = ref.where("category", "==", String(category).trim().toLowerCase());
  }
  const snap = await ref.orderBy("createdAt", "desc").limit(fetchCap).get();
  let items = snap.docs.map((doc) => sanitizePublicArticle(doc.id, doc.data()));

  if (query) {
    const q = String(query).trim().toLowerCase();
    items = items.filter((a) =>
      a.title.toLowerCase().includes(q) ||
      a.excerpt.toLowerCase().includes(q) ||
      a.tags.some((t) => String(t).toLowerCase().includes(q))
    ).slice(0, safeLimit);
  }
  return items;
};

/**
 * Retrieves all articles (admin internal helper).
 */
exports.getAllArticles = async () => {
  const articlesSnapshot = await db.collection("articles").orderBy("createdAt", "desc").limit(200).get();
  return articlesSnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
};

/**
 * Retrieves a single article by its document ID or slug.
 */
exports.getArticleById = async (articleId, { includeUnpublished = false } = {}) => {
  let articleDoc = await db.collection("articles").doc(articleId).get();
  if (!articleDoc.exists) {
    const bySlug = await db.collection("articles").where("slug", "==", articleId).limit(1).get();
    if (!bySlug.empty) {
      articleDoc = bySlug.docs[0];
    }
  }
  if (!articleDoc.exists) {
    const notFoundError = new Error("Article not found");
    notFoundError.status = 404;
    throw notFoundError;
  }
  const data = articleDoc.data();
  if (!includeUnpublished && !data.published) {
    const notFoundError = new Error("Article not found");
    notFoundError.status = 404;
    throw notFoundError;
  }
  return includeUnpublished
    ? { id: articleDoc.id, ...data }
    : sanitizePublicArticle(articleDoc.id, data);
};

exports.sanitizeArticle = sanitizePublicArticle;
exports.sanitizePublicArticle = sanitizePublicArticle;

exports.createArticle = async (articleData) => {
  if (!articleData.title || !articleData.slug) {
    throw new Error("Title and slug are required fields.");
  }

  const article = {
    title: articleData.title,
    slug: articleData.slug,
    author: getSafe(() => articleData.author, "TrendingTech Staff"),
    excerpt: getSafe(() => articleData.excerpt, ""),
    category: getSafe(() => articleData.category, ""),
    tags: Array.isArray(articleData.tags) ? articleData.tags : [],
    sources: Array.isArray(articleData.sources) ? articleData.sources : [],
    socialMentions: Array.isArray(articleData.socialMentions) ? articleData.socialMentions : [],
    analystTakeaway: getSafe(() => articleData.analystTakeaway, null),
    featuredImage: getSafe(() => articleData.featuredImage, ""),
    imageAltText: getSafe(() => articleData.imageAltText, ""),
    imageProvider: getSafe(() => articleData.imageProvider, ""),
    imageCreditName: getSafe(() => articleData.imageCreditName, ""),
    imageCreditUrl: getSafe(() => articleData.imageCreditUrl, ""),
    content: getSafe(() => articleData.content, ""),
    published: getSafe(() => articleData.published, true),
    readingTimeMinutes: (typeof articleData.readingTimeMinutes === "number" && articleData.readingTimeMinutes >= 0)
      ? articleData.readingTimeMinutes
      : 0,
    sourceUrl: getSafe(() => articleData.sourceUrl, ""),
    aiAssisted: articleData.aiAssisted !== undefined ? Boolean(articleData.aiAssisted) : true,
    isAntigravityFeature: articleData.isAntigravityFeature === true ? true : false,
    tweetUrls: Array.isArray(articleData.tweetUrls) ? articleData.tweetUrls : [],
    youtubeVideos: Array.isArray(articleData.youtubeVideos) ? articleData.youtubeVideos : [],
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  const docRef = await db.collection("articles").add(article);
  const newDoc = await docRef.get();
  return {
    id: newDoc.id,
    ...newDoc.data(),
  };
};

exports.updateArticle = async (articleId, articleData) => {
  const articleRef = db.collection("articles").doc(articleId);
  const doc = await articleRef.get();
  if (!doc.exists) {
    const notFoundError = new Error("Article to update was not found.");
    notFoundError.status = 404;
    throw notFoundError;
  }

  const updatePayload = {
    title: getSafe(() => articleData.title, undefined),
    slug: getSafe(() => articleData.slug, undefined),
    author: getSafe(() => articleData.author, undefined),
    excerpt: getSafe(() => articleData.excerpt, undefined),
    category: getSafe(() => articleData.category, undefined),
    tags: getSafe(() => articleData.tags, undefined),
    sources: getSafe(() => articleData.sources, undefined),
    socialMentions: getSafe(() => articleData.socialMentions, undefined),
    analystTakeaway: getSafe(() => articleData.analystTakeaway, undefined),
    featuredImage: getSafe(() => articleData.featuredImage, undefined),
    imageAltText: getSafe(() => articleData.imageAltText, undefined),
    imageProvider: getSafe(() => articleData.imageProvider, undefined),
    imageCreditName: getSafe(() => articleData.imageCreditName, undefined),
    imageCreditUrl: getSafe(() => articleData.imageCreditUrl, undefined),
    content: getSafe(() => articleData.content, undefined),
    published: typeof articleData.published === "boolean" ? articleData.published : undefined,
    readingTimeMinutes: typeof articleData.readingTimeMinutes === "number" ? articleData.readingTimeMinutes : undefined,
    sourceUrl: getSafe(() => articleData.sourceUrl, undefined),
    aiAssisted: typeof articleData.aiAssisted === "boolean" ? articleData.aiAssisted : undefined,
    tweetUrls: Array.isArray(articleData.tweetUrls) ? articleData.tweetUrls : undefined,
    youtubeVideos: Array.isArray(articleData.youtubeVideos) ? articleData.youtubeVideos : undefined,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };

  Object.keys(updatePayload).forEach((key) => updatePayload[key] === undefined && delete updatePayload[key]);
  await articleRef.update(updatePayload);
  const updatedDoc = await articleRef.get();
  return {
    id: updatedDoc.id,
    ...updatedDoc.data(),
  };
};

exports.deleteArticle = async (articleId) => {
  const articleRef = db.collection("articles").doc(articleId);
  const doc = await articleRef.get();
  if (!doc.exists) {
    const notFoundError = new Error("Article to delete was not found.");
    notFoundError.status = 404;
    throw notFoundError;
  }
  await articleRef.delete();
};
