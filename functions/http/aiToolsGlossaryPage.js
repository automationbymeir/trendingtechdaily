// functions/http/aiToolsGlossaryPage.js
// Modern 2026 Bilingual SSR + Markdown Twin AI Engineering Glossary for:
//   • EN: /ai-tools/glossary (and /ai-tools/glossary.md)
//   • HE: /he/ai-tools/glossary (and /he/ai-tools/glossary.md)
// Rebuilt on the unified dark editorial tools-hub design system (no legacy
// vertical explainer video), SSR-rendering all 35 terms immediately in HTML
// (merging Firestore ai_glossary enrichments with built-in EN/HE fallback data
// so the page is NEVER empty and 100% SEO/GEO crawlable).

'use strict';

const { GLOSSARY_TERMS, CATEGORY_ORDER } = require('../aiGlossary');
const { wantsMarkdown, setAgentDiscoveryHeaders, buildFrontmatter } = require('./agentNegotiation');
const { BASE_URL, ASSET_VER, esc, renderToolPageShell } = require('./toolPageChrome');

const GLOSSARY_UPDATED = '2026-12-26';

// Built-in natural Hebrew translations for all 35 terms (used as guaranteed
// fallback when Firestore ai_glossary is empty or missing Hebrew fields).
const HE_TRANSLATIONS = {
  ai: {
    term_he: 'בינה מלאכותית (AI)',
    definition_he: 'תוכנה המבצעת משימות שבדרך כלל דורשות חשיבה אנושית — כמו הבנת שפה, זיהוי תמונות או קבלת החלטות. בינה מלאכותית מודרנית מבוססת בעיקר על מערכות שאומנו על כמויות עתק של נתונים כדי לזהות דפוסים ולייצר תשובות.',
  },
  agi: {
    term_he: 'בינה מלאכותית כללית (AGI)',
    definition_he: 'הרעיון התיאורטי של מערכת AI המסוגלת לבצע כל משימה אינטלקטואלית שאדם יכול לבצע, ולא רק משימה צרה אחת. כיום עדיין אין מערכת שהגיעה ל-AGI — הכלים הקיימים מצטיינים בתחומים מוגדרים כמו כתיבה, קוד וסיכום.',
  },
  'machine-learning': {
    term_he: 'למידת מכונה (Machine Learning)',
    definition_he: 'שיטה שבה מחשבים לומדים מדוגמאות במקום לפעול לפי חוקים שמתכנת כתב ידנית. מזינים למערכת נתונים רבים, והיא מזהה בעצמה את הדפוסים. זהו המנוע שמאחורי כמעט כל מוצר AI מודרני.',
  },
  'deep-learning': {
    term_he: 'למידה עמוקה (Deep Learning)',
    definition_he: 'תת-תחום של למידת מכונה המשתמש ברשתות נוירונים מרובות שכבות. ריבוי השכבות מאפשר למודל ללמוד דפוסים מורכבים במיוחד — וזה מה שמניע זיהוי תמונה, עוזרים קוליים ומודלי שפה גדולים.',
  },
  'neural-network': {
    term_he: 'רשת נוירונים (Neural Network)',
    definition_he: 'מבנה מתמטי בהשראת המוח האנושי, המורכב משכבות של יחידות פשוטות (נוירונים) המעבירות ביניהן מספרים. במהלך האימון המערכת מכווננת את משקלי החיבורים עד שהיא לומדת להפוך קלט (כמו טקסט) לפלט שימושי.',
  },
  inference: {
    term_he: 'הסקה / הרצה (Inference)',
    definition_he: 'השלב שבו מפעילים מודל שכבר אומן כדי לקבל תשובה. האימון הוא השלב הארוך והיקר; ההסקה היא השלב המהיר והזול שמתרחש בכל פעם שאתם שולחים הודעה ל-ChatGPT, Claude או Gemini ומקבלים מענה.',
  },
  training: {
    term_he: 'אימון מודל (Training)',
    definition_he: 'התהליך שבו מלמדים מודל על ידי חשיפתו לכמויות עצומות של דאטה והתאמת הפרמטרים הפנימיים שלו כדי לשפר את החיזוי. במודלי ענק מדובר בשבועות של חישוב ובעלויות של מיליוני דולרים.',
  },
  prompt: {
    term_he: 'פרומפט (Prompt)',
    definition_he: 'כל קלט שאתם שולחים למודל ה-AI — שאלה, הנחיה, דוגמה או הקשר. פרומפט ברור ומובנה עם הקשר מדויק מפיק כמעט תמיד תוצאה איכותית ואמינה הרבה יותר.',
  },
  'context-window': {
    term_he: 'חלון הקשר (Context Window)',
    definition_he: 'כמות הטקסט המקסימלית שהמודל יכול "לראות" בבת אחת — כולל הפרומפט שלכם, היסטוריית השיחה ומסמכים מצורפים. נמדד בטוקנים; ברגע שעוברים את המגבלה, המודל מתחיל לשכוח את תחילת השיחה.',
  },
  token: {
    term_he: 'טוקן (Token)',
    definition_he: 'יחידות הטקסט הקטנות שמודלי שפה קוראים וכותבים בפועל — מילה שלמה, חלק ממילה או תווים בודדים. באנגלית מילה שווה כ-1.3 טוקנים, ובעברית לרוב כ-2 עד 2.6 טוקנים. התמחור וחלון ההקשר נמדדים בטוקנים.',
  },
  embedding: {
    term_he: 'שיכון וקטורי (Embedding)',
    definition_he: 'רשימת מספרים (וקטור) המייצגת את המשמעות הסמנטית של טקסט, תמונה או שמע. מושגים בעלי משמעות דומה מקבלים וקטורים קרובים — וכך מערכות AI מבצעות חיפוש סמנטי, המלצות והתאמות.',
  },
  'vector-database': {
    term_he: 'מסד נתונים וקטורי (Vector Database)',
    definition_he: 'מסד נתונים השומר Embeddings ומאפשר לחפש מידע לפי משמעות ולא רק לפי התאמת מילים מדויקת. זו התשתית שמאחורי רוב מערכות החיפוש וה-RAG המודרניות.',
  },
  hallucination: {
    term_he: 'הזיה (Hallucination)',
    definition_he: 'מצב שבו מודל AI מצהיר בביטחון מלא על מידע שגוי או מומצא — כמו ציטוט לא קיים, קישור שבור או פונקציה שלא קיימת בספרייה. זה קורה כי מודלים חוזים טקסט סביר ולא מאמתים עובדות.',
  },
  temperature: {
    term_he: 'טמפרטורה (Temperature)',
    definition_he: 'פרמטר השולט במידת היצירתיות לעומת הדטרמיניסטיות של המודל. טמפרטורה נמוכה (קרוב ל-0) נותנת תשובות עקביות ומדויקות לקוד ועובדות; טמפרטורה גבוהה מגדילה גיוון ויצירתיות.',
  },
  'top-p': {
    term_he: 'Top-p (דגימת גרעין)',
    definition_he: 'פרמטר יצירתיות נוסף המגביל את המודל לבחור את המילה הבאה רק מתוך קבוצת המילים הסבירות ביותר שסכום ההסתברויות שלהן מגיע ל-p. ערך נמוך נותן תשובות בטוחות יותר, וגבוה מגדיל גיוון.',
  },
  llm: {
    term_he: 'מודל שפה גדול (LLM)',
    definition_he: 'מודל AI גדול שאומן על כמויות אדירות של טקסט וקוד כדי לחזות את הטוקן הבא. מתוך המשימה הזו הוא רוכש שליטה בשפה, היסק, סיכום ותכנות. Claude, Gemini ו-GPT הם כולם מודלי LLM.',
  },
  'foundation-model': {
    term_he: 'מודל תשתית (Foundation Model)',
    definition_he: 'מודל ענק שאומן על דאטה רחב ומגוון כך שניתן להתאים אותו למגוון משימות — צ׳אט, קוד, סיווג וסיכום — במקום לאמן מודל נפרד מאפס לכל שימוש.',
  },
  'multimodal-model': {
    term_he: 'מודל מולטי-מודאלי (Multimodal)',
    definition_he: 'מודל שמבין ומייצר יותר מטקסט בלבד — כולל תמונות, אודיו ווידאו. אפשר להדביק לו צילום מסך, לשאול מה שבור בממשק ולקבל תיקון קוד מיידי.',
  },
  'open-weights': {
    term_he: 'מודל בעל משקלים פתוחים (Open-Weights)',
    definition_he: 'מודל שניתן להוריד את קבצי המשקלים שלו ולהריץ באופן מקומי על חומרה פרטית (כמו Ollama או vLLM). דוגמאות בולטות הן Llama, Qwen, Gemma ו-DeepSeek. שימו לב שמשקלים פתוחים לא תמיד כוללים את דאטה האימון.',
  },
  'closed-source-model': {
    term_he: 'מודל קוד סגור (Closed-Source)',
    definition_he: 'מודל הזמין רק דרך API או אפליקציה מנוהלת בענן, בלי אפשרות להוריד את המשקלים למחשב המקומי. לרוב מציע ביצועי שיא ואפס תחזוקת שרתים, תמורת תשלום לפי שימוש ותלות בספק.',
  },
  'fine-tuning': {
    term_he: 'אימון עדין (Fine-Tuning)',
    definition_he: 'לקיחת מודל כללי והמשך אימון ממוקד שלו על הדאטה הייחודי שלכם כדי להתאים סגנון, תחום מקצועי או פורמט פלט קבוע. זול בהרבה מאימון מאפס, אך דורש דאטה נקי יותר מפרומפטינג רגיל.',
  },
  lora: {
    term_he: 'LoRA (התאמה בדרגה נמוכה)',
    definition_he: 'טכניקה מהירה וחסכונית ל-Fine-Tuning: במקום לשנות את כל משקלי המודל, מאמנים שכבות "מתאם" זעירות (מגה-בייטים בודדים) שמכוונות את התנהגות המודל וקלות להחלפה.',
  },
  distillation: {
    term_he: 'זיקוק מודל (Distillation)',
    definition_he: 'אימון מודל "תלמיד" קטן ומהיר לחקות את התוצאות של מודל "מורה" גדול ויקר יותר. כך מקבלים מודלים זולים ומהירים במיוחד ששומרים על רוב האיכות של מודל הדגל.',
  },
  rlhf: {
    term_he: 'RLHF (למידת חיזוק ממשוב אנושי)',
    definition_he: 'שיטת יישור שבה בני אדם מדרגים תשובות של המודל, והמודל לומד להעדיף תשובות מועילות, מדויקות ובטוחות יותר. זה אחד השלבים המרכזיים שהופכים מודל גולמי לעוזר שימושי.',
  },
  'ai-agent': {
    term_he: 'סוכן בינה מלאכותית (AI Agent)',
    definition_he: 'מערכת AI שלא רק עונה על שאלות אלא גם פועלת: מתכננת שלבים, מפעילה כלים, קוראת קבצים, מריצה בדיקות ומאמתת את העבודה שלה כדי להשלים יעד. במילים פשוטות — LLM עם ידיים.',
  },
  'agentic-ai': {
    term_he: 'בינה מלאכותית סוכנית (Agentic AI)',
    definition_he: 'שם כולל למערכות AI שמבצעות תהליכים רב-שלביים באופן עצמאי ומחליטות מה הצעד הבא בלי שתצטרכו להנחות כל פעולה. סוכני קוד, עוזרי מחקר ואוטומציות עסקיות הם דוגמאות בולטות.',
  },
  'tool-use': {
    term_he: 'שימוש בכלים (Tool Use)',
    definition_he: 'היכולת של מודל AI לקרוא לשירותים חיצוניים כדי לבצע משימות — מחשבון, שאילתת מסד נתונים, חיפוש ברשת או API. המודל בוחר את הכלי, ממלא פרמטרים ומשתמש בתוצאה להמשך הפעולה.',
  },
  'function-calling': {
    term_he: 'קריאה לפונקציות (Function Calling)',
    definition_he: 'המנגנון המובנה שבו מודל מבקש להריץ כלי: במקום טקסט חופשי, הוא מחזיר אובייקט JSON תקני עם שם הפונקציה והפרמטרים שלה, והקוד שלכם מריץ אותה ומחזיר את הפלט למודל.',
  },
  mcp: {
    term_he: 'MCP (פרוטוקול הקשר למודלים)',
    definition_he: 'תקן פתוח לחיבור עוזרי וסוכני AI לכלים ומקורות מידע חיצוניים — כמו חיבור USB-C לעולם ה-AI. מאפשר לכתוב מחבר אחד ל-GitHub, מסדי נתונים או Figma שיעבוד בכל סוכן תומך MCP.',
  },
  react: {
    term_he: 'ReAct (חשיבה + פעולה)',
    definition_he: 'תבנית ארכיטקטורה נפוצה לסוכנים שבה המודל עובר לסירוגין בין שלב חשיבה ("עליי לחפש את X") לשלב פעולה (קריאה לכלי חיפוש). ההפרדה הופכת את הסוכן לאמין וקל יותר לדיבוג.',
  },
  'chain-of-thought': {
    term_he: 'שרשרת מחשבה (Chain of Thought)',
    definition_he: 'טכניקה שבה המודל מפרק את החשיבה שלו שלב אחר שלב לפני מתן התשובה הסופית. במשימות מתמטיקה, לוגיקה והנדסת תוכנה הדבר משפר דרמטית את הדיוק.',
  },
  memory: {
    term_he: 'זיכרון סוכן (Agent Memory)',
    definition_he: 'המנגנון שמאפשר ל-AI לזכור העדפות, החלטות ארכיטקטורה ופרויקטים בין שיחות. זיכרון קצר-טווח יושב בחלון ההקשר, בעוד זיכרון ארוך-טווח נשמר במסד נתונים ונשלף בעת הצורך.',
  },
  rag: {
    term_he: 'RAG (שליפה משולבת יצירה)',
    definition_he: 'ארכיטקטורה שבה המערכת שולפת קודם מידע רלוונטי ממסמכים, מסד נתונים או הרשת, ומזינה אותו למודל כדי לנסח תשובה מבוססת. מצמצם הזיות ומאפשר לעבוד על מידע ארגוני פרטי.',
  },
  'vector-search': {
    term_he: 'חיפוש וקטורי / סמנטי (Vector Search)',
    definition_he: 'חיפוש מידע לפי משמעות ולא לפי התאמת מילות מפתח מדויקת: משווים את ה-Embedding של השאילתה ל-Embeddings של המסמכים ושולפים את התוצאות הקרובות ביותר.',
  },
  'system-prompt': {
    term_he: 'פרומפט מערכת (System Prompt)',
    definition_he: 'ההנחיה הנסתרת בתחילת השיחה שמגדירה למודל את התפקיד שלו, הטון, כללי הבטיחות ופורמט הפלט. המשתמש לא רואה אותה, אך היא מעצבת כל תשובה.',
  },
  chunking: {
    term_he: 'פיצול למקטעים (Chunking)',
    definition_he: 'חלוקת מסמכים ארוכים לקטעים קטנים יותר לפני אינדוקס במערכת RAG. מקטעים קטנים מדי מאבדים הקשר וגדולים מדי מכניסים רעש — בחירת הגודל והחפיפה הנכונים היא מפתח לדיוק.',
  },
  'prompt-engineering': {
    term_he: 'הנדסת פרומפטים (Prompt Engineering)',
    definition_he: 'המיומנות של ניסוח קלט, דוגמאות, אילוצים ומבנה פלט כדי להוציא מהמודל תוצאות עקביות ומדויקות בפרודקשן. שילוב של כתיבה מדויקת, בדיקות ואיטרציה.',
  },
};

function mergeGlossaryItems(firestoreItems) {
  const bySlug = new Map();
  for (const base of GLOSSARY_TERMS) {
    const he = HE_TRANSLATIONS[base.slug] || {};
    bySlug.set(base.slug, {
      ...base,
      term_he: he.term_he || base.term_en,
      definition_he: he.definition_he || base.definition_en,
      relatedTools: base.relatedTools || [],
    });
  }
  for (const doc of (firestoreItems || [])) {
    if (!doc || !doc.slug) continue;
    const prev = bySlug.get(doc.slug) || {};
    bySlug.set(doc.slug, {
      ...prev,
      ...doc,
      term_en: doc.term_en || prev.term_en || doc.slug,
      definition_en: doc.definition_en || prev.definition_en || '',
      term_he: doc.term_he || prev.term_he || doc.term_en || prev.term_en || doc.slug,
      definition_he: doc.definition_he || prev.definition_he || doc.definition_en || prev.definition_en || '',
      category: doc.category || prev.category || 'core',
      order: doc.order != null ? doc.order : (prev.order || 99),
      aliases: Array.isArray(doc.aliases) && doc.aliases.length ? doc.aliases : (prev.aliases || []),
      relatedTools: Array.isArray(doc.relatedTools) ? doc.relatedTools : (prev.relatedTools || []),
    });
  }
  const items = Array.from(bySlug.values());
  items.sort((a, b) => {
    const ca = CATEGORY_ORDER[a.category] ?? 99;
    const cb = CATEGORY_ORDER[b.category] ?? 99;
    if (ca !== cb) return ca - cb;
    return (a.order || 0) - (b.order || 0);
  });
  return items;
}

function getCategoryMeta(isHe) {
  return [
    {
      id: 'core',
      icon: 'bi-cpu-fill',
      label: isHe ? 'מושגי יסוד' : 'Core Concepts',
      desc: isHe
        ? 'טוקנים, חלון הקשר, Embeddings, הזיות ופרמטרי דגימה — אבני הבניין של כל מערכת AI.'
        : 'Tokens, context windows, embeddings, hallucinations, and sampling controls.',
    },
    {
      id: 'models',
      icon: 'bi-layers-fill',
      label: isHe ? 'מודלים ותהליכי אימון' : 'Models & Weights',
      desc: isHe
        ? 'LLM, משקלים פתוחים מול ענן סגור, Fine-Tuning, LoRA, זיקוק מודלים ו-RLHF.'
        : 'LLMs, open-weights vs. proprietary APIs, fine-tuning, LoRA, distillation, and RLHF.',
    },
    {
      id: 'agents',
      icon: 'bi-robot',
      label: isHe ? 'סוכנים ושימוש בכלים' : 'Agents & Tool Use',
      desc: isHe
        ? 'סוכנים אוטונומיים, MCP, Function Calling, ReAct, שרשרת מחשבה וזיכרון ארוך-טווח.'
        : 'Autonomous agents, MCP, function calling, ReAct loops, Chain of Thought, and memory.',
    },
    {
      id: 'developer',
      icon: 'bi-code-square',
      label: isHe ? 'תשתיות פיתוח ו-RAG' : 'Developer Patterns',
      desc: isHe
        ? 'RAG, חיפוש וקטורי, Chunking, System Prompts והנדסת פרומפטים לפרודקשן.'
        : 'RAG pipelines, vector search, chunking strategies, system prompts, and prompt engineering.',
    },
  ];
}

function renderGlossaryMarkdown(items, isHe, canonicalPath) {
  const title = isHe
    ? 'מילון מונחי AI והנדסת תוכנה (35 מושגי יסוד) | TrendingTech Daily'
    : 'AI & Engineering Glossary — 35 Plain-English Definitions | TrendingTech Daily';
  const description = isHe
    ? '35 הגדרות ברורות ומדויקות למושגי AI, LLM, RAG, MCP, סוכנים אוטונומיים ותשתיות פיתוח.'
    : '35 clear, plain-English definitions of essential AI, LLM, RAG, MCP, and agentic engineering terms.';

  let md = buildFrontmatter({
    title,
    description,
    canonical: `${BASE_URL}${canonicalPath}`,
    lastUpdated: GLOSSARY_UPDATED,
  });

  md += `# ${title}\n\n> ${description}\n\n`;
  for (const cat of getCategoryMeta(isHe)) {
    const group = items.filter((it) => it.category === cat.id);
    if (!group.length) continue;
    md += `## ${cat.label} (${group.length})\n\n`;
    for (const it of group) {
      const term = isHe ? it.term_he : it.term_en;
      const def = isHe ? it.definition_he : it.definition_en;
      md += `### ${term}\n${def}\n\n`;
    }
  }
  return md;
}

async function serveAiToolsGlossaryPage(req, res, isHe, loadFirestoreGlossary) {
  const enPath = '/ai-tools/glossary';
  const hePath = '/he/ai-tools/glossary';
  const canonicalPath = isHe ? hePath : enPath;
  const p = isHe ? '/he' : '';

  let firestoreItems = [];
  try {
    if (typeof loadFirestoreGlossary === 'function') {
      firestoreItems = await loadFirestoreGlossary();
    }
  } catch (_) {
    firestoreItems = [];
  }
  const items = mergeGlossaryItems(firestoreItems);

  setAgentDiscoveryHeaders(res, {
    canonicalPath,
    markdownPath: `${canonicalPath}.md`,
  });

  if (wantsMarkdown(req)) {
    res.set('Cache-Control', 'public, max-age=600, s-maxage=3600');
    res.type('text/markdown; charset=utf-8').status(200).send(renderGlossaryMarkdown(items, isHe, canonicalPath));
    return;
  }

  const title = isHe
    ? 'מילון מונחי AI והנדסת תוכנה (35 מושגי יסוד) | TrendingTech Daily'
    : 'AI & Engineering Glossary — 35 Plain-English Definitions | TrendingTech Daily';
  const description = isHe
    ? '35 הגדרות ברורות ומעשיות למונחי בינה מלאכותית, מודלי שפה (LLM), RAG, MCP, סוכנים אוטונומיים ותשתיות פיתוח — בעברית פשוטה ומדויקת.'
    : '35 plain-English definitions of the AI, LLM, RAG, MCP, and agentic engineering terms developers and founders actually encounter every day.';

  const cats = getCategoryMeta(isHe);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    name: isHe ? 'מילון מונחי AI של TrendingTech Daily' : 'TrendingTech Daily AI & Engineering Glossary',
    description,
    url: `${BASE_URL}${canonicalPath}`,
    inLanguage: isHe ? 'he-IL' : 'en-US',
    hasDefinedTerm: items.map((it) => ({
      '@type': 'DefinedTerm',
      name: isHe ? it.term_he : it.term_en,
      description: isHe ? it.definition_he : it.definition_en,
      url: `${BASE_URL}${canonicalPath}#${esc(it.slug)}`,
    })),
  };

  const inlineStyles = `
    <style>
      .ttd-gloss-controls {
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
        margin-bottom: 2rem;
        background: #0f172a;
        border: 1px solid rgba(148, 163, 184, 0.16);
        border-radius: 16px;
        padding: 1.15rem 1.25rem;
      }
      .ttd-gloss-search-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }
      .ttd-gloss-search-wrap i {
        position: absolute;
        ${isHe ? 'right: 1rem;' : 'left: 1rem;'}
        color: #94a3b8;
        font-size: 1rem;
        pointer-events: none;
      }
      .ttd-gloss-search {
        width: 100%;
        background: #090d16;
        border: 1px solid rgba(148, 163, 184, 0.24);
        border-radius: 12px;
        color: #f8fafc;
        font-size: 0.98rem;
        padding: 0.78rem 1rem;
        ${isHe ? 'padding-right: 2.65rem;' : 'padding-left: 2.65rem;'}
        outline: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .ttd-gloss-search:focus {
        border-color: #ef4444;
        box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.16);
      }
      .ttd-gloss-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        align-items: center;
      }
      .ttd-gloss-chip {
        background: rgba(30, 41, 59, 0.85);
        border: 1px solid rgba(148, 163, 184, 0.22);
        color: #cbd5e1;
        border-radius: 999px;
        padding: 0.42rem 0.92rem;
        font-size: 0.85rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .ttd-gloss-chip:hover {
        border-color: rgba(239, 68, 68, 0.6);
        color: #ffffff;
      }
      .ttd-gloss-chip.active {
        background: #e63946;
        border-color: #e63946;
        color: #ffffff;
      }
      .ttd-gloss-section {
        margin-bottom: 2.5rem;
        scroll-margin-top: 96px;
      }
      .ttd-gloss-sec-head {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: baseline;
        gap: 0.5rem;
        padding-bottom: 0.65rem;
        margin-bottom: 1.1rem;
        border-bottom: 1px solid rgba(148, 163, 184, 0.18);
      }
      .ttd-gloss-sec-title {
        font-size: 1.32rem;
        font-weight: 800;
        color: #f8fafc;
        margin: 0;
        display: flex;
        align-items: center;
        gap: 0.55rem;
      }
      .ttd-gloss-sec-title i {
        color: #e63946;
        font-size: 1.1rem;
      }
      .ttd-gloss-sec-count {
        font-size: 0.8rem;
        font-weight: 700;
        color: #94a3b8;
        background: rgba(148, 163, 184, 0.12);
        padding: 0.18rem 0.58rem;
        border-radius: 999px;
      }
      .ttd-gloss-sec-desc {
        width: 100%;
        margin: 0.25rem 0 0 0;
        color: #94a3b8;
        font-size: 0.9rem;
      }
      .ttd-gloss-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
        gap: 1rem;
      }
      .ttd-gloss-card {
        background: #0f172a;
        border: 1px solid rgba(148, 163, 184, 0.16);
        border-radius: 14px;
        padding: 1.15rem 1.2rem;
        display: flex;
        flex-direction: column;
        gap: 0.55rem;
        scroll-margin-top: 104px;
        transition: border-color 0.16s ease, transform 0.16s ease;
      }
      .ttd-gloss-card:hover {
        border-color: rgba(230, 57, 70, 0.5);
        transform: translateY(-2px);
      }
      .ttd-gloss-card.is-target {
        border-color: #e63946;
        box-shadow: 0 0 0 2px rgba(230, 57, 70, 0.28);
      }
      .ttd-gloss-card-head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.5rem;
      }
      .ttd-gloss-term {
        font-size: 1.05rem;
        font-weight: 800;
        color: #f8fafc;
        margin: 0;
        line-height: 1.3;
      }
      .ttd-gloss-anchor {
        color: #64748b;
        text-decoration: none;
        font-size: 0.85rem;
        flex-shrink: 0;
      }
      .ttd-gloss-anchor:hover {
        color: #e63946;
      }
      .ttd-gloss-def {
        color: #cbd5e1;
        font-size: 0.92rem;
        line-height: 1.62;
        margin: 0;
      }
      .ttd-gloss-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        margin-top: auto;
        padding-top: 0.35rem;
      }
      .ttd-gloss-alias {
        font-size: 0.76rem;
        color: #94a3b8;
        background: rgba(148, 163, 184, 0.1);
        border-radius: 6px;
        padding: 0.15rem 0.48rem;
      }
      .ttd-gloss-tool-link {
        font-size: 0.76rem;
        font-weight: 700;
        color: #38bdf8;
        background: rgba(56, 189, 248, 0.12);
        border: 1px solid rgba(56, 189, 248, 0.25);
        border-radius: 6px;
        padding: 0.15rem 0.5rem;
        text-decoration: none;
      }
      .ttd-gloss-tool-link:hover {
        background: rgba(56, 189, 248, 0.22);
        color: #e0f2fe;
      }
      .ttd-gloss-cta-box {
        background: linear-gradient(135deg, rgba(230, 57, 70, 0.12), rgba(15, 23, 42, 0.95));
        border: 1px solid rgba(230, 57, 70, 0.32);
        border-radius: 16px;
        padding: 1.6rem;
        text-align: center;
        margin-top: 2rem;
      }
      .ttd-gloss-cta-box h2 {
        font-size: 1.25rem;
        font-weight: 800;
        color: #f8fafc;
        margin: 0 0 0.45rem 0;
      }
      .ttd-gloss-cta-box p {
        color: #cbd5e1;
        margin: 0 0 1.1rem 0;
        font-size: 0.95rem;
      }
      .ttd-gloss-cta-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0.65rem;
      }
    </style>
  `;

  const sectionsHtml = cats.map((cat) => {
    const group = items.filter((it) => it.category === cat.id);
    if (!group.length) return '';
    const cardsHtml = group.map((it) => {
      const term = isHe ? it.term_he : it.term_en;
      const def = isHe ? it.definition_he : it.definition_en;
      const searchText = [it.term_en, it.term_he, it.slug, ...(it.aliases || []), def].join(' ').toLowerCase();
      const aliasesHtml = (it.aliases || []).slice(0, 3).map((a) =>
        `<span class="ttd-gloss-alias">${esc(isHe ? 'או:' : 'aka:')} ${esc(a)}</span>`
      ).join('');
      const relatedHtml = (it.relatedTools || []).slice(0, 3).map((slug) =>
        `<a class="ttd-gloss-tool-link" href="${p}/ai-tools/${esc(slug)}">${esc(slug)}</a>`
      ).join('');
      return `<article class="ttd-gloss-card" id="${esc(it.slug)}" data-cat="${esc(cat.id)}" data-search="${esc(searchText)}">
        <div class="ttd-gloss-card-head">
          <h3 class="ttd-gloss-term">${esc(term)}</h3>
          <a class="ttd-gloss-anchor" href="#${esc(it.slug)}" aria-label="${esc(term)}">#</a>
        </div>
        <p class="ttd-gloss-def">${esc(def)}</p>
        ${(aliasesHtml || relatedHtml) ? `<div class="ttd-gloss-meta">${aliasesHtml}${relatedHtml}</div>` : ''}
      </article>`;
    }).join('');

    return `<section class="ttd-gloss-section" id="${esc(cat.id)}" data-sec-cat="${esc(cat.id)}">
      <div class="ttd-gloss-sec-head">
        <h2 class="ttd-gloss-sec-title">
          <i class="bi ${esc(cat.icon)}"></i>
          <span>${esc(cat.label)}</span>
          <span class="ttd-gloss-sec-count" data-count-cat="${esc(cat.id)}">${group.length}</span>
        </h2>
        <p class="ttd-gloss-sec-desc">${esc(cat.desc)}</p>
      </div>
      <div class="ttd-gloss-grid" data-grid-cat="${esc(cat.id)}">${cardsHtml}</div>
    </section>`;
  }).join('');

  const mainInnerHtml = `
    ${inlineStyles}
    <section class="ttd-tool-hero" style="margin-bottom:1.5rem;">
      <div class="ttd-hero-kicker">
        <i class="bi bi-journal-code"></i>
        <span>${isHe ? 'מילון מונחי AI · TrendingTech Daily' : 'AI Engineering Glossary · TrendingTech Daily'}</span>
      </div>
      <h1>${isHe ? 'מילון מונחי AI, מודלים וסוכנים' : 'AI & Engineering Glossary'}</h1>
      <p class="ttd-hero-sub">
        ${isHe
          ? `${items.length} הגדרות ברורות ומדויקות בעברית פשוטה למושגים החשובים ביותר בעולם מודלי השפה, RAG, MCP ופיתוח סוכנים.`
          : `${items.length} plain-English, zero-jargon definitions of the foundational AI, LLM, RAG, MCP, and agentic terms shaping modern software.`}
      </p>
      <div class="ttd-hero-actions" style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-top:1rem;">
        <a class="ttd-btn-ghost" href="${p}/ai-tools">
          <i class="bi bi-grid-fill"></i> ${isHe ? 'מאגר כלי ה-AI' : 'AI Tools Directory'}
        </a>
        <a class="ttd-btn-ghost" href="${p}/ai-tools/guide">
          <i class="bi bi-compass-fill"></i> ${isHe ? 'מדריך בחירת סטאק AI' : '2026 AI Stack Guide'}
        </a>
        <a class="ttd-btn-ghost" href="${isHe ? enPath : hePath}">
          <i class="bi bi-translate"></i> ${isHe ? 'English Version' : 'גרסה בעברית'}
        </a>
      </div>
    </section>

    <div class="ttd-gloss-controls">
      <div class="ttd-gloss-search-wrap">
        <i class="bi bi-search"></i>
        <input id="ttd-gloss-search" class="ttd-gloss-search" type="search"
          placeholder="${isHe ? 'חפשו מונח (למשל LLM, RAG, MCP, הזיה, טוקן)...' : 'Filter terms (e.g. LLM, RAG, MCP, LoRA, Agent)...'}"
          aria-label="${isHe ? 'חיפוש מונחים' : 'Filter glossary terms'}">
      </div>
      <div class="ttd-gloss-chips" role="tablist" aria-label="${isHe ? 'קטגוריות מונחים' : 'Glossary categories'}">
        <button type="button" class="ttd-gloss-chip active" data-cat="all">${isHe ? `הכל (${items.length})` : `All (${items.length})`}</button>
        ${cats.map((c) => {
          const n = items.filter((it) => it.category === c.id).length;
          return `<button type="button" class="ttd-gloss-chip" data-cat="${esc(c.id)}">${esc(c.label)} (${n})</button>`;
        }).join('')}
      </div>
    </div>

    <div id="ttd-gloss-sections">${sectionsHtml}</div>

    <div id="ttd-gloss-empty" style="display:none;text-align:center;padding:3rem 1rem;color:#94a3b8;">
      <i class="bi bi-journal-x" style="font-size:2.5rem;opacity:0.6;"></i>
      <p style="margin-top:0.75rem;font-size:1rem;">${isHe ? 'לא נמצאו מונחים התואמים לסינון.' : 'No glossary terms match that filter.'}</p>
    </div>

    <section class="ttd-gloss-cta-box">
      <h2>${isHe ? 'רוצים להפוך את המונחים לפרקטיקה?' : 'Put these concepts into practice'}</h2>
      <p>${isHe
        ? 'השתמשו בכלים החינמיים של TrendingTech Daily להשוואת עלויות API, בדיקת VRAM למודלים מקומיים ובניית קונפיגורציית MCP.'
        : 'Use TrendingTech Daily’s live calculators and directories to estimate API costs, test local VRAM fit, and generate MCP configs.'}</p>
      <div class="ttd-gloss-cta-actions">
        <a class="ttd-btn-primary" href="${p}/ai-tools/guide">${isHe ? 'מדריך הסטאק ל-2026' : 'Read the 2026 AI Stack Guide'}</a>
        <a class="ttd-btn-ghost" href="${p}/tools/llm-pricing-calculator">${isHe ? 'מחשבון עלויות LLM' : 'LLM Pricing Calculator'}</a>
        <a class="ttd-btn-ghost" href="${p}/tools/vram-calculator">${isHe ? 'מחשבון VRAM מקומי' : 'Local VRAM Calculator'}</a>
        <a class="ttd-btn-ghost" href="${p}/mcp-servers">${isHe ? 'ספריית שרתי MCP' : 'MCP Servers Directory'}</a>
      </div>
    </section>
  `;

  const clientScript = `<script>
  (function () {
    var input = document.getElementById('ttd-gloss-search');
    var chips = document.querySelectorAll('.ttd-gloss-chip');
    var cards = document.querySelectorAll('.ttd-gloss-card');
    var sections = document.querySelectorAll('.ttd-gloss-section');
    var emptyEl = document.getElementById('ttd-gloss-empty');
    var activeCat = 'all';

    function applyFilter() {
      var q = (input ? input.value : '').trim().toLowerCase();
      var totalVisible = 0;
      cards.forEach(function (card) {
        var matchQ = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
        var matchCat = activeCat === 'all' || card.getAttribute('data-cat') === activeCat;
        var show = matchQ && matchCat;
        card.style.display = show ? '' : 'none';
        if (show) totalVisible++;
      });
      sections.forEach(function (sec) {
        var grid = sec.querySelector('.ttd-gloss-grid');
        var visibleInSec = 0;
        if (grid) {
          Array.prototype.forEach.call(grid.children, function (c) {
            if (c.style.display !== 'none') visibleInSec++;
          });
        }
        sec.style.display = visibleInSec > 0 ? '' : 'none';
      });
      if (emptyEl) emptyEl.style.display = totalVisible === 0 ? '' : 'none';
    }

    if (input) input.addEventListener('input', applyFilter);

    chips.forEach(function (btn) {
      btn.addEventListener('click', function () {
        chips.forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        activeCat = btn.getAttribute('data-cat') || 'all';
        applyFilter();
      });
    });

    function handleHash() {
      var hash = (window.location.hash || '').replace(/^#/, '').trim();
      if (!hash) return;
      var target = document.getElementById(hash);
      if (target && target.classList.contains('ttd-gloss-card')) {
        cards.forEach(function (c) { c.classList.remove('is-target'); });
        target.classList.add('is-target');
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (target && target.classList.contains('ttd-gloss-section')) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    window.addEventListener('hashchange', handleHash);
    handleHash();
  })();
  </script>`;

  const html = renderToolPageShell({
    isHe,
    title,
    description,
    enPath,
    hePath,
    jsonLd,
    mainInnerHtml,
    extraFooterScripts: clientScript,
  });

  res.set('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400');
  res.type('text/html; charset=utf-8').status(200).send(html);
}

module.exports = {
  serveAiToolsGlossaryPage,
};
