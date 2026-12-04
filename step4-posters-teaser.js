'use strict';

// Step 4: build a poster image URL for each video, and a short teaser URL for the hero.
// Run it with:  node step4-posters-teaser.js   Then check your work with:  node check.js

const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const config = require('./project-config');

cloudinary.config({ secure: true });

const posters = {};
for (const video of config.videos) {
  // TODO: build a URL that delivers a still frame of the video as an image (a poster).
  // Documentation: https://cloudinary.com/documentation/video_manipulation_and_delivery
  posters[video.key] = cloudinary.url(video.key, { resource_type: 'video' });
}
fs.writeFileSync(path.join(__dirname, config.files.posterUrls), JSON.stringify(posters, null, 2));

// TODO: build a URL for the hero that plays only the first config.teaserSeconds seconds, as an MP4.
const teaser = cloudinary.url(config.hero.key, { resource_type: 'video' });
fs.writeFileSync(path.join(__dirname, config.files.teaserUrl), `${teaser}\n`);

console.log(`Saved ${config.files.posterUrls} and ${config.files.teaserUrl}`);
