'use strict';

// Step 6: build the adaptive streaming (HLS) URL for the hero. It returns a playlist.
// Run it with:  node step6-hls-url.js   Then check your work with:  node check.js

const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const config = require('./project-config');

cloudinary.config({ secure: true });

// TODO: build a URL that asks for an automatic streaming profile and delivers an HLS playlist.
// Documentation: https://cloudinary.com/documentation/adaptive_bitrate_streaming
const url = cloudinary.url(config.hero.key, { resource_type: 'video' });

fs.writeFileSync(path.join(__dirname, config.files.hlsUrl), `${url}\n`);
console.log(`Saved ${config.files.hlsUrl}`);
