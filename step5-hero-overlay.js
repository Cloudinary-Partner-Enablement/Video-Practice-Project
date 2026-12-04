'use strict';

// Step 5: build the hero URL with a "Fall Sale" text overlay near the top of the frame.
// Run it with:  node step5-hero-overlay.js   Then check your work with:  node check.js

const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const config = require('./project-config');

cloudinary.config({ secure: true });

// TODO: add a text layer reading config.overlayText, apply it, and place it near the top of the frame.
// Deliver the result as an MP4.
// Documentation: https://cloudinary.com/documentation/layers
const url = cloudinary.url(config.hero.key, { resource_type: 'video' });

fs.writeFileSync(path.join(__dirname, config.files.overlayUrl), `${url}\n`);
console.log(`Saved ${config.files.overlayUrl}`);
