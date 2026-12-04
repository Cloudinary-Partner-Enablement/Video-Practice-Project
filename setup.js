#!/usr/bin/env node
'use strict';

// Step 1 helper: gets the three Meadowlane video files into the assets folder (downloading any
// that are missing) and writes the broken video URL you will repair in step 8. Safe to run more
// than once. It does not upload anything: you do that in step 2.

const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const config = require('./project-config');

if (!process.env.CLOUDINARY_URL) {
  console.error('CLOUDINARY_URL is not set. Copy it from the API Keys page of your demo account and try again.');
  process.exit(2);
}
cloudinary.config({ secure: true });

async function main() {
  const cloud = cloudinary.config().cloud_name;
  const missing = [];

  for (const video of config.videos) {
    const file = path.join(__dirname, 'assets', video.file);
    if (fs.existsSync(file)) {
      console.log(`Found assets/${video.file}`);
      continue;
    }
    if (!video.source) {
      missing.push(`assets/${video.file} (no download link yet: ask your Cloudinary contact)`);
      continue;
    }
    try {
      const response = await fetch(video.source, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`status ${response.status}`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
      console.log(`Downloaded assets/${video.file}`);
    } catch (err) {
      missing.push(`assets/${video.file}: download it from ${video.source} and save it with that name`);
    }
  }

  const broken = `https://res.cloudinary.com/${cloud}/video/upload/w_${config.productWidth},c_scale,q_auto/${config.brokenPublicId}.mp4`;
  fs.writeFileSync(path.join(__dirname, config.files.brokenUrl), `${broken}\n`);
  console.log(`\nSaved the broken URL for step 8 in ${config.files.brokenUrl}`);

  if (missing.length) {
    console.log('\nThese files still need to be added by hand:');
    missing.forEach((m) => console.log(`  - ${m}`));
    process.exitCode = 1;
  } else {
    console.log('Setup is done.');
  }
}

main().catch((err) => {
  console.error(`Setup stopped: ${(err && err.message) || err}`);
  process.exit(1);
});
