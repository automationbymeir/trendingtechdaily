// functions/services/omniVideoService.js
// Generates high-retention viral Reel/Short scripts (Gemini 3.8/3.5 Flash)
// and 6-second 9:16 720p cinematic Hook video clips via Gemini Omni 1.2 Flash
// (Interactions REST API) with automatic Firebase Storage hosting & safe fallback.

const fetch = require('node-fetch');
const { admin, logger } = require('../config');

const OMNI_MODEL = 'gemini-omni-1.2-flash';
const INTERACTIONS_BASE = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const FILES_UPLOAD_BASE = 'https://generativelanguage.googleapis.com/upload/v1beta/files';
const FILES_BASE = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Generates a high-retention 4-scene viral vertical video script + bespoke
 * Gemini Omni 1.2 Flash motion prompt using Gemini 3.8 Flash (fallback 3.5 Flash).
 */
async function generateViralReelScript(genAI, { title, summary, content, language = 'en', domainName = 'Tech' }) {
  const isHe = language === 'he' || /[\u0590-\u05FF]/.test(title || '');
  const cleanBody = String(content || summary || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1800);

  const langRule = isHe
    ? 'Write ALL scripts, headlines, and highlightWords in sharp, natural spoken Israeli Hebrew (no robotic translationese). Write omniMotionPrompt in English.'
    : 'Write ALL scripts, headlines, highlightWords, and omniMotionPrompt in sharp, punchy broadcast English.';

  const ctaHint = isHe
    ? 'Mention TrendingTechDaily.com (טרנדינג טק דיילי) for the full report and free AI calculators.'
    : 'Mention TrendingTechDaily.com for the full report and free AI pricing/VRAM calculators.';

  const prompt = `You are a viral YouTube Shorts & Instagram Reels producer for TrendingTech Daily (${domainName} desk).
Convert this tech news article into a tight 30-second 4-scene vertical video script designed for maximum 3-second retention and completion rate.

Article Title: ${title}
Article Summary: ${summary || ''}
Article Excerpt: ${cleanBody}

Rules:
- ${langRule}
- Scene 1 (Hook, ~5-6s): Scroll-stopping opening line (max 14 words). Lead with the biggest shock, number, or stakes.
- Scene 2 (Core Fact, ~8s): The concrete breakthrough, metric, or mechanism (max 22 words).
- Scene 3 (Why It Matters, ~8s): Real-world impact for developers, users, or the industry (max 22 words).
- Scene 4 (CTA, ~6s): Crisp call to action (max 16 words). ${ctaHint}
- Headlines: 3-5 punchy words per scene.
- highlightWords: 2-4 exact words that appear inside that scene's script.
- omniMotionPrompt: 1 concise English sentence describing subtle, broadcast-grade 3D camera motion (slow push-in, gentle parallax, glowing data pulse) to animate the article's cover image into a 6-second 9:16 video. Explicitly forbid text overlays or logos.

Return ONLY valid JSON with this exact schema:
{
  "omniMotionPrompt": "...",
  "scenes": [
    { "headline": "...", "script": "...", "highlightWords": ["...", "..."] },
    { "headline": "...", "script": "...", "highlightWords": ["...", "..."] },
    { "headline": "...", "script": "...", "highlightWords": ["...", "..."] },
    { "headline": "...", "script": "...", "highlightWords": ["...", "..."] }
  ]
}`;

  const models = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'];
  for (const model of models) {
    try {
      const result = await genAI.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });
      const raw = (typeof result.text === 'function' ? result.text() : result.text) || '';
      const match = String(raw).match(/\{[\s\S]*\}/);
      if (!match) continue;
      const parsed = JSON.parse(match[0]);
      if (Array.isArray(parsed.scenes) && parsed.scenes.length >= 4 && parsed.scenes[0].script) {
        logger.info(`[omniVideoService] Generated viral 4-scene script via ${model}`);
        return parsed;
      }
    } catch (err) {
      logger.warn(`[omniVideoService] Script generation failed on ${model}: ${err.message}`);
    }
  }
  return null;
}

/**
 * Uploads an image buffer to Gemini Files API and waits until ACTIVE.
 */
async function uploadImageToGeminiFiles(buffer, mimeType, apiKey) {
  const boundary = `----ttdOmniBoundary${Date.now()}`;
  const metadata = JSON.stringify({ file: { display_name: `hook_${Date.now()}` } });

  const headerPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    'utf8'
  );
  const footerPart = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8');
  const body = Buffer.concat([headerPart, buffer, footerPart]);

  const res = await fetch(`${FILES_UPLOAD_BASE}?uploadType=multipart`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': `multipart/related; boundary=${boundary}`,
      'Content-Length': String(body.length),
    },
    body,
    timeout: 30000,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini Files upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const fileObj = data.file || data;
  const uri = fileObj.uri;
  const name = fileObj.name;
  if (!uri) throw new Error('Gemini Files upload returned no URI');

  // Wait briefly if state is PROCESSING
  let state = fileObj.state;
  for (let i = 0; i < 10 && state && state !== 'ACTIVE'; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const check = await fetch(`${FILES_BASE}/${name}`, {
      headers: { 'x-goog-api-key': apiKey },
    }).then((r) => r.json()).catch(() => ({}));
    state = check.state || (check.file && check.file.state);
    if (state === 'FAILED') throw new Error('Uploaded reference image failed processing');
  }

  return { uri, mimeType: fileObj.mimeType || mimeType };
}

/**
 * Extracts output video (either { uri } or { base64 }) from an Interactions API response object.
 */
function extractOutputVideo(interaction) {
  if (!interaction) return null;
  if (interaction.output_video && (interaction.output_video.uri || interaction.output_video.data)) {
    return { uri: interaction.output_video.uri || null, base64: interaction.output_video.data || null };
  }
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  for (const step of steps) {
    const content = Array.isArray(step && step.content) ? step.content : [];
    for (const item of content) {
      if (item && item.type === 'video' && (item.uri || item.data)) {
        return { uri: item.uri || null, base64: item.data || null };
      }
    }
  }
  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  for (const out of outputs) {
    if (out && out.type === 'video' && (out.uri || out.data)) {
      return { uri: out.uri || null, base64: out.data || null };
    }
    if (out && out.video && (out.video.uri || out.video.data)) {
      return { uri: out.video.uri || null, base64: out.video.data || null };
    }
  }
  return null;
}

/**
 * Generates a 6-second 9:16 720p living Hook video clip via Gemini Omni 1.2 Flash
 * and hosts it in Firebase Storage for Remotion Lambda.
 * Returns public MP4 URL or null on any failure (caller falls back to static image).
 */
async function generateOmniHookClip({
  prompt,
  firstFrameUrl,
  duration = 6,
  aspectRatio = '9:16',
  resolution = '720p',
  apiKey,
  articleId = 'hook',
  maxWaitMs = 150000,
}) {
  if (!apiKey) {
    logger.warn('[omniVideoService] GEMINI_API_KEY missing; skipping Omni Hook clip.');
    return null;
  }

  try {
    const inputParts = [];
    let hasFirstFrame = false;

    if (firstFrameUrl && /^https?:\/\//i.test(firstFrameUrl)) {
      try {
        const imgRes = await fetch(firstFrameUrl, { timeout: 15000 });
        if (imgRes.ok) {
          const contentType = (imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
          if (contentType.startsWith('image/')) {
            const imgBuf = await imgRes.buffer();
            if (imgBuf.length > 2048 && imgBuf.length < 15 * 1024 * 1024) {
              const uploaded = await uploadImageToGeminiFiles(imgBuf, contentType, apiKey);
              inputParts.push({
                type: 'image',
                uri: uploaded.uri,
                mime_type: uploaded.mimeType,
              });
              hasFirstFrame = true;
            }
          }
        }
      } catch (imgErr) {
        logger.warn(`[omniVideoService] Could not attach first frame (using text-to-video): ${imgErr.message}`);
      }
    }

    const basePrompt = (prompt || 'Subtle cinematic slow push-in over sleek futuristic technology hardware with soft glowing light pulses, ultra-clean broadcast editorial look, no text or watermarks.').trim();
    const finalPrompt = hasFirstFrame
      ? `${basePrompt} Use this image as the starting frame. Vertical ${aspectRatio} framing, ${duration} seconds, ${resolution} crisp broadcast motion, no text overlays.`
      : `${basePrompt} Vertical ${aspectRatio} framing, ${duration} seconds, ${resolution} crisp broadcast motion, no text overlays.`;

    inputParts.push({ type: 'text', text: finalPrompt });

    const payload = {
      model: OMNI_MODEL,
      input: inputParts,
      background: true,
      response_modalities: ['video'],
    };

    logger.info(`[omniVideoService] Requesting ${duration}s ${aspectRatio} ${resolution} Hook clip via ${OMNI_MODEL} (firstFrame=${hasFirstFrame})...`);

    const createRes = await fetch(INTERACTIONS_BASE, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      timeout: 60000,
    });

    if (!createRes.ok) {
      const errBody = await createRes.text().catch(() => '');
      logger.warn(`[omniVideoService] Interactions create failed (${createRes.status}): ${errBody.slice(0, 260)}`);
      return null;
    }

    let interaction = await createRes.json();
    let videoAsset = extractOutputVideo(interaction);
    const interactionId = interaction.id;

    // Poll async background interaction if not immediately completed
    const started = Date.now();
    while (!videoAsset && interactionId && (Date.now() - started) < maxWaitMs) {
      const status = String(interaction.status || '').toLowerCase();
      if (status === 'failed' || status === 'cancelled' || status === 'error') {
        logger.warn(`[omniVideoService] Interaction ${interactionId} ended with status=${status}`);
        return null;
      }
      if (status === 'completed') break;

      await new Promise((r) => setTimeout(r, 6000));
      const pollRes = await fetch(`${INTERACTIONS_BASE}/${encodeURIComponent(interactionId)}`, {
        headers: { 'x-goog-api-key': apiKey },
        timeout: 30000,
      });
      if (!pollRes.ok) continue;
      interaction = await pollRes.json();
      videoAsset = extractOutputVideo(interaction);
    }

    if (!videoAsset) {
      logger.warn(`[omniVideoService] No video returned within ${Math.round(maxWaitMs / 1000)}s; falling back to static image.`);
      return null;
    }

    let mp4Buf = null;
    if (videoAsset.base64) {
      mp4Buf = Buffer.from(videoAsset.base64, 'base64');
    } else if (videoAsset.uri) {
      const downloadUrl = videoAsset.uri.includes('alt=media')
        ? videoAsset.uri
        : `${videoAsset.uri}${videoAsset.uri.includes('?') ? '&' : '?'}alt=media`;
      const vidRes = await fetch(downloadUrl, {
        headers: { 'x-goog-api-key': apiKey },
        timeout: 60000,
      });
      if (!vidRes.ok) {
        logger.warn(`[omniVideoService] Failed to download Omni clip (${vidRes.status})`);
        return null;
      }
      mp4Buf = await vidRes.buffer();
    }
    if (!mp4Buf || mp4Buf.length < 10000) {
      logger.warn(`[omniVideoService] Downloaded Omni clip too small (${mp4Buf ? mp4Buf.length : 0} bytes)`);
      return null;
    }

    // Host on Firebase Storage so Remotion Lambda can fetch it cleanly
    const safeId = String(articleId || 'hook').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
    const destPath = `omni-hooks/${safeId}_${Date.now()}.mp4`;
    const bucket = admin.storage().bucket();
    const file = bucket.file(destPath);
    await file.save(mp4Buf, {
      metadata: {
        contentType: 'video/mp4',
        cacheControl: 'public, max-age=2592000',
      },
    });
    await file.makePublic();
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${destPath}`;
    logger.info(`[omniVideoService] Omni Hook clip ready (${(mp4Buf.length / 1024).toFixed(0)} KB): ${publicUrl}`);
    return publicUrl;
  } catch (err) {
    logger.warn(`[omniVideoService] Omni Hook generation error (safe fallback): ${err.message}`);
    return null;
  }
}

module.exports = {
  OMNI_MODEL,
  generateViralReelScript,
  generateOmniHookClip,
};
