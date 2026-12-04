#!/usr/bin/env node
'use strict';

/**
 * Meadowlane Video practice project: check script.
 *
 * Reads your Cloudinary account and the files you created, requests the video URLs you built,
 * and reports whether each step was completed correctly. It never changes your work.
 *
 * Usage:
 *   export CLOUDINARY_URL="cloudinary://<api_key>:<api_secret>@<cloud_name>"
 *   npm install
 *   node check.js
 */

const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const config = require('./project-config');

if (!process.env.CLOUDINARY_URL) {
  console.error('CLOUDINARY_URL is not set. Copy it from the API Keys page of your demo account and try again.');
  process.exit(2);
}
cloudinary.config({ secure: true });
const cfg = cloudinary.config();

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const lower = (value) => String(value == null ? '' : value).trim().toLowerCase();
const PROCESSING_WAIT_MS = Number(process.env.PROCESSING_WAIT_MS || 5000);
const PROCESSING_TRIES = Number(process.env.PROCESSING_TRIES || 12);

function errorMessage(err) {
  if (!err) return 'Unknown error';
  if (err.error && err.error.message) return err.error.message;
  if (err.message) return err.message;
  return String(err);
}

const results = [];

/** Runs one step. `fn` receives a `check(name, ok, detail)` function. */
async function runStep(id, title, fn, { retries = 0, wait = 5000 } = {}) {
  let checks = [];
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    checks = [];
    const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });
    try {
      await fn(check);
    } catch (err) {
      checks.push({ name: 'Step ran without errors', ok: false, detail: errorMessage(err) });
    }
    if (checks.every((c) => c.ok)) break;
    if (attempt < retries) await sleep(wait);
  }
  const passed = checks.length > 0 && checks.every((c) => c.ok);
  results.push({ id, title, passed, checks });

  console.log(`\nStep ${id}: ${title}  [${passed ? 'PASS' : 'FAIL'}]`);
  for (const c of checks) {
    console.log(`  ${c.ok ? '✓' : '✗'} ${c.name}${!c.ok && c.detail ? `\n      ${c.detail}` : ''}`);
  }
  return passed;
}

function readJson(fileName, hint = '') {
  const file = path.resolve(__dirname, fileName);
  if (!fs.existsSync(file)) return { problem: `${fileName} was not found in the project folder.${hint ? ` ${hint}` : ''}` };
  try {
    return { data: JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch (err) {
    return { problem: `${fileName} is not valid JSON.${hint ? ` ${hint}` : ''}` };
  }
}

/** Like readText, but ignores lines that start with # (the starter notes) and returns null when nothing else is left. */
function readNoted(fileName) {
  const text = readText(fileName);
  if (text === null) return null;
  const kept = text.split(/\r?\n/).filter((line) => !line.trim().startsWith('#')).join('\n').trim();
  return kept || null;
}

function readText(fileName) {
  const file = path.resolve(__dirname, fileName);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : null;
}

/**
 * Requests a URL. A new video version can answer 423 while Cloudinary is still processing it, so
 * the request is repeated for a while before the result is reported.
 */
async function fetchMedia(url, { text = false } = {}) {
  let last;
  for (let attempt = 0; attempt < PROCESSING_TRIES; attempt += 1) {
    const response = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(90000) });
    const body = Buffer.from(await response.arrayBuffer());
    last = {
      status: response.status,
      contentType: response.headers.get('content-type') || '',
      error: response.headers.get('x-cld-error') || '',
      bytes: body.length,
      body: text ? body.toString('utf8') : body,
    };
    if (response.status !== 423) return last;
    await sleep(PROCESSING_WAIT_MS);
  }
  last.processing = true;
  return last;
}

const safeFetch = (url, options) => fetchMedia(url, options).catch((err) => ({ status: 0, contentType: '', error: errorMessage(err), bytes: 0 }));

/** Reads the width, height and duration of an MP4 from its header boxes. */
function readMp4(buffer) {
  const info = { width: 0, height: 0, seconds: 0 };
  if (!Buffer.isBuffer(buffer)) return info;
  const mvhd = buffer.indexOf('mvhd');
  if (mvhd > 0) {
    const version = buffer[mvhd + 4];
    const timescale = buffer.readUInt32BE(mvhd + 4 + (version === 1 ? 20 : 12));
    const duration = version === 1
      ? Number(buffer.readBigUInt64BE(mvhd + 4 + 24))
      : buffer.readUInt32BE(mvhd + 4 + 16);
    if (timescale) info.seconds = duration / timescale;
  }
  let from = 0;
  while (from < buffer.length) {
    const tkhd = buffer.indexOf('tkhd', from);
    if (tkhd < 0) break;
    const version = buffer[tkhd + 4];
    const at = tkhd + (version === 1 ? 92 : 80);
    if (at + 8 <= buffer.length) {
      const width = buffer.readUInt32BE(at) / 65536;
      const height = buffer.readUInt32BE(at + 4) / 65536;
      if (width > 0 && height > 0) {
        info.width = Math.round(width);
        info.height = Math.round(height);
        break;
      }
    }
    from = tkhd + 4;
  }
  return info;
}

/**
 * Splits a Cloudinary delivery URL into its parts.
 * ".../video/upload/w_720,c_scale/q_auto/v123/tent-setup.mp4" gives components
 * ["w_720,c_scale", "q_auto"], tokens ["w_720", "c_scale", "q_auto"], publicId "tent-setup", ext "mp4".
 */
function parseDelivery(url) {
  let decoded;
  try { decoded = decodeURIComponent(String(url)); } catch (err) { decoded = String(url); }
  const match = decoded.match(/\/(image|video)\/upload\/(.+)$/);
  if (!match) return null;
  const segments = match[2].split('?')[0].split('/');
  const looksLikeTransformation = (s) => /^[a-z]{1,3}_[^/]*/.test(s) || /^t_/.test(s);
  const components = [];
  let i = 0;
  while (i < segments.length - 1 && looksLikeTransformation(segments[i]) && !/^v\d+$/.test(segments[i])) {
    components.push(segments[i]);
    i += 1;
  }
  if (/^v\d+$/.test(segments[i])) i += 1;
  const last = segments.slice(i).join('/');
  const ext = (last.match(/\.([a-z0-9]+)$/i) || [])[1] || '';
  const tokens = components.flatMap((c) => c.split(','));
  return { kind: match[1], components, tokens, publicId: last.replace(/\.[a-z0-9]+$/i, ''), ext: lower(ext), decoded };
}

/** Pairs each applied layer with the gravity of the component that applies it. */
function appliedLayers(parsed) {
  const applied = [];
  let pending = null;
  for (const component of parsed.components) {
    const parts = component.split(',');
    const layer = parts.find((p) => p.startsWith('l_'));
    if (layer) pending = layer;
    if (parts.includes('fl_layer_apply')) {
      const gravity = parts.find((p) => p.startsWith('g_')) || '';
      if (pending) applied.push({ layer: pending, gravity });
      pending = null;
    }
  }
  return applied;
}

const isVideo = (r) => r.status === 200 && /^video\//.test(r.contentType);
const isImage = (r) => r.status === 200 && /^image\//.test(r.contentType);
const statusDetail = (r) => (r.processing ? 'Cloudinary is still processing this video. Run the check again in a minute.'
  : `The URL returned status ${r.status}. ${r.error}`);

const ctx = { originals: {} };

/** The size in bytes of each uploaded original, from the Admin API. */
async function originalBytes(key) {
  if (ctx.originals[key] === undefined) {
    try {
      ctx.originals[key] = (await cloudinary.api.resource(key, { resource_type: 'video' })).bytes || 0;
    } catch (err) {
      ctx.originals[key] = 0;
    }
  }
  return ctx.originals[key];
}

// ---------------------------------------------------------------------------
// The steps
// ---------------------------------------------------------------------------

async function main() {
  console.log(`${config.customer} Video practice project: checking cloud "${cfg.cloud_name}"`);

  const connected = await runStep('0', 'Connection to your demo account', async (check) => {
    await cloudinary.api.root_folders();
    check('Your credentials work', true);
  });
  if (!connected) {
    console.log('\nThe script cannot reach your account, so it stopped. Check CLOUDINARY_URL and try again.');
    finish();
    return;
  }

  // Step 1: setup -------------------------------------------------------------
  await runStep('1', 'Project setup', async (check) => {
    for (const video of config.videos) {
      check(`assets/${video.file} is in the project folder`, fs.existsSync(path.join(__dirname, 'assets', video.file)), 'Run npm run setup.');
    }
    check(`${config.files.brokenUrl} exists`, readText(config.files.brokenUrl), 'Run npm run setup.');
  });

  // Step 2: uploads -----------------------------------------------------------
  await runStep('2', 'Uploaded videos', async (check) => {
    for (const video of config.videos) {
      let resource;
      try {
        resource = await cloudinary.api.resource(video.key, { resource_type: 'video' });
      } catch (err) {
        check(`${video.name} (${video.key}) is uploaded as a video`, false, `Upload assets/${video.file} with the public ID "${video.key}".`);
        continue;
      }
      check(`${video.name} (${video.key}) is uploaded as a video`, true);
      check(`${video.key} carries the tag "${config.videoTag}"`, (resource.tags || []).map(lower).includes(config.videoTag),
        `Add the tag ${config.videoTag} when you upload.`);
      if (resource.asset_folder !== undefined) {
        check(`${video.key} is in the ${video.folder} folder`, resource.asset_folder === video.folder,
          `It is in "${resource.asset_folder || 'the root'}".`);
      }
    }
    try {
      const hero = await cloudinary.api.resource(config.hero.key, { resource_type: 'video' });
      const derived = JSON.stringify(hero.derived || []);
      check('The hero was uploaded with an adaptive streaming version ready', /m3u8|sp_/.test(derived),
        'Ask for an adaptive streaming version of the hero when you upload (an eager transformation).');
    } catch (err) { /* reported above */ }
  }, { retries: 2 });

  // Step 3: product page versions -----------------------------------------------
  await runStep('3', 'Product page video URLs', async (check) => {
    const file = readJson(config.files.productUrls, `Run node step3-product-urls.js to create it.`);
    check(`${config.files.productUrls} exists and holds valid JSON`, file.data, file.problem);
    if (!file.data) return;
    for (const video of config.productVideos) {
      const url = file.data[video.key];
      if (typeof url !== 'string' || !url) {
        check(`${config.files.productUrls} has a URL for ${video.key}`, false, `Add an entry named "${video.key}".`);
        continue;
      }
      const parsed = parseDelivery(url);
      check(`${video.key}: the URL is for the right video`, parsed && parsed.kind === 'video' && parsed.publicId === video.key);
      check(`${video.key}: the URL sets the width to ${config.productWidth} and automatic quality`,
        parsed && parsed.tokens.includes(`w_${config.productWidth}`) && parsed.tokens.some((t) => t.startsWith('q_auto')),
        `Use w_${config.productWidth} and q_auto.`);
      check(`${video.key}: the URL delivers an MP4`, parsed && (parsed.ext === 'mp4' || parsed.tokens.includes('f_mp4')), 'End the URL with .mp4.');
      const response = await safeFetch(url);
      check(`${video.key}: the URL returns a video`, isVideo(response), statusDetail(response));
      if (isVideo(response)) {
        const info = readMp4(response.body);
        check(`${video.key}: the video is ${config.productWidth} pixels wide`, info.width === config.productWidth, `It is ${info.width || 'unreadable'} pixels wide.`);
        const original = await originalBytes(video.key);
        check(`${video.key}: the version is smaller than the original`, original && response.bytes < original,
          `${response.bytes} bytes compared with ${original} bytes for the original.`);
      }
    }
  });

  // Step 4: posters and teaser -----------------------------------------------------
  await runStep('4', 'Posters and teaser', async (check) => {
    const posters = readJson(config.files.posterUrls, 'Run node step4-posters-teaser.js to create it.');
    check(`${config.files.posterUrls} exists and holds valid JSON`, posters.data, posters.problem);
    if (posters.data) {
      for (const video of config.videos) {
        const url = posters.data[video.key];
        if (typeof url !== 'string' || !url) {
          check(`${config.files.posterUrls} has a poster for ${video.key}`, false, `Add an entry named "${video.key}".`);
          continue;
        }
        const parsed = parseDelivery(url);
        check(`${video.key}: the poster URL is for the right video`, parsed && parsed.kind === 'video' && parsed.publicId === video.key);
        const response = await safeFetch(url);
        check(`${video.key}: the poster URL returns an image`, isImage(response), statusDetail(response));
      }
    }

    const teaser = readText(config.files.teaserUrl);
    check(`${config.files.teaserUrl} exists`, teaser, `Run node step4-posters-teaser.js to create it, or save the URL in ${config.files.teaserUrl}.`);
    if (!teaser) return;
    const parsed = parseDelivery(teaser);
    check('The teaser URL is for the hero', parsed && parsed.kind === 'video' && parsed.publicId === config.hero.key);
    const response = await safeFetch(teaser);
    check('The teaser URL returns a video', isVideo(response), statusDetail(response));
    if (isVideo(response)) {
      const info = readMp4(response.body);
      check(`The teaser is about ${config.teaserSeconds} seconds long`, Math.abs(info.seconds - config.teaserSeconds) <= 1,
        `It is ${info.seconds ? info.seconds.toFixed(1) : 'unreadable'} seconds long.`);
      const original = await originalBytes(config.hero.key);
      check('The teaser is smaller than the full hero', original && response.bytes < original,
        `${response.bytes} bytes compared with ${original} bytes for the full hero.`);
    }
  });

  // Step 5: overlay ------------------------------------------------------------------
  await runStep('5', 'Fall Sale text overlay', async (check) => {
    const url = readText(config.files.overlayUrl);
    check(`${config.files.overlayUrl} exists`, url, `Run node step5-hero-overlay.js to create it, or save the URL in ${config.files.overlayUrl}.`);
    if (!url) return;
    const parsed = parseDelivery(url);
    check('The URL is for the hero', parsed && parsed.kind === 'video' && parsed.publicId === config.hero.key);
    if (!parsed) return;
    const badge = appliedLayers(parsed).find((a) => a.layer.startsWith('l_text:') && lower(a.layer).includes(lower(config.overlayText)));
    check(`The URL adds a text overlay reading "${config.overlayText}"`, badge, 'Add a text layer and apply it with fl_layer_apply.');
    check('The overlay is near the top of the frame', badge && /^g_north/.test(badge.gravity),
      badge ? `The overlay is placed with ${badge.gravity || 'no gravity'}. Use g_north.` : 'Place the overlay with g_north.');
    check('The URL delivers an MP4', parsed.ext === 'mp4' || parsed.tokens.includes('f_mp4'), 'End the URL with .mp4.');
    const response = await safeFetch(url);
    check('The URL returns a video', isVideo(response), statusDetail(response));
  });

  // Step 6: adaptive streaming ---------------------------------------------------------
  await runStep('6', 'Adaptive streaming', async (check) => {
    const url = readText(config.files.hlsUrl);
    check(`${config.files.hlsUrl} exists`, url, `Run node step6-hls-url.js to create it, or save the URL in ${config.files.hlsUrl}.`);
    if (!url) return;
    const parsed = parseDelivery(url);
    check('The URL is for the hero', parsed && parsed.kind === 'video' && parsed.publicId === config.hero.key);
    check('The URL asks for a streaming profile', parsed && parsed.tokens.some((t) => t.startsWith('sp_')), 'Add sp_auto for an automatic streaming profile.');
    check('The URL ends in .m3u8', parsed && parsed.ext === 'm3u8', 'End the URL with .m3u8.');
    const response = await safeFetch(url, { text: true });
    check('The URL returns a playlist', response.status === 200 && String(response.body).startsWith('#EXTM3U'),
      response.processing ? statusDetail(response) : `Status ${response.status}. The playlist should begin with #EXTM3U. ${response.error}`);
    if (response.status === 200) {
      check('The playlist lists several versions for different connections', /#EXT-X-STREAM-INF/.test(response.body),
        'Use an automatic streaming profile (sp_auto) so the playlist offers several versions.');
    }
  });

  // Step 7: player --------------------------------------------------------------------
  await runStep('7', 'Video Player page', async (check) => {
    const html = readText(config.files.page);
    check(`${config.files.page} exists`, html, `${config.files.page} was not found in the project folder. Open it and finish the TODO items.`);
    if (!html) return;
    check('The page loads the Cloudinary Video Player script and styles', /cloudinary-video-player/i.test(html) && /<script[^>]+src=/i.test(html) && /<link[^>]+stylesheet/i.test(html),
      'Add the Video Player script and stylesheet.');
    check('The page creates a player with cloudinary.player or cloudinary.videoPlayer', /cloudinary\.(player|videoPlayer)\s*\(/.test(html));
    check('The player uses your cloud name', new RegExp(`cloud_?[nN]ame\\s*:\\s*["']${cfg.cloud_name}["']`).test(html), `Set cloudName to "${cfg.cloud_name}".`);
    check(`The player plays the tent video (${config.tent.key})`, new RegExp(`["']${config.tent.key}["']`).test(html), `Use the public ID ${config.tent.key}.`);
    check('The player offers streaming with an MP4 fallback', /sourceTypes\s*:\s*\[[^\]]*hls[^\]]*mp4[^\]]*\]/.test(html), "Set sourceTypes to ['hls', 'mp4'].");
    check('The player has a poster', /poster/i.test(html), 'Add a poster.');
    check('The player has a brand color', /colors\s*:\s*\{[^}]*#[0-9a-fA-F]{3,8}/.test(html), 'Set colors with a hex value, for example colors: { base: "#2f6b4f" }.');
    check('The video is muted', /\bmuted\b/.test(html), 'Add muted.');
    check('The video loops', /\bloop\b/.test(html), 'Add loop.');
  });

  // Step 8: troubleshooting -----------------------------------------------------------------
  await runStep('8', 'Repair the broken URL', async (check) => {
    const broken = readText(config.files.brokenUrl);
    check(`${config.files.brokenUrl} exists`, broken, 'Run npm run setup to create it.');
    if (!broken) return;
    const before = await safeFetch(broken);
    const header = (before.error || '').trim();

    const cause = readNoted(config.files.cause);
    check(`${config.files.cause} exists and has the error message`, cause, `Open ${config.files.cause}, replace its note lines with the X-Cld-Error message, and save it.`);
    if (cause && header) {
      check('The message in cause.txt matches the X-Cld-Error header', lower(cause).includes(lower(header).slice(0, 25)) || lower(header).includes(lower(cause)),
        'Request the broken URL and copy the X-Cld-Error response header exactly.');
    } else if (cause && !header) {
      check('The broken URL still returns an X-Cld-Error header', false, 'The URL in broken-url.txt no longer shows an error. Run npm run setup to write a fresh broken-url.txt, then read its error.');
    }

    const fixed = readNoted(config.files.fixedUrl);
    check(`${config.files.fixedUrl} exists`, fixed, `Open ${config.files.fixedUrl}, replace its note lines with the repaired URL, and save it.`);
    if (!fixed) return;
    const parsed = parseDelivery(fixed);
    check('The repaired URL is for the right video', parsed && parsed.kind === 'video' && parsed.publicId === config.tent.key,
      `It should be for ${config.tent.key}.`);
    const response = await safeFetch(fixed);
    check('The repaired URL returns a video', isVideo(response), statusDetail(response));
  });

  finish();
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

function finish() {
  const graded = results.filter((r) => r.passed !== null);
  const passed = graded.filter((r) => r.passed).length;
  console.log('\n----------------------------------------');
  console.log(`Steps passed: ${passed} of ${graded.length} checked by this script`);
  const failed = graded.filter((r) => !r.passed).map((r) => r.id);
  if (failed.length) console.log(`Steps to revisit: ${failed.join(', ')}`);

  const output = {
    project: `${config.customer} Video practice project`,
    cloud: cfg.cloud_name,
    checkedAt: new Date().toISOString(),
    stepsPassed: passed,
    stepsChecked: graded.length,
    steps: results,
  };
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify(output, null, 2));
  console.log('Your results were saved to results.json. Submit that file with your project files.');
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((err) => {
  console.error(`The check script stopped unexpectedly: ${errorMessage(err)}`);
  process.exit(2);
});
