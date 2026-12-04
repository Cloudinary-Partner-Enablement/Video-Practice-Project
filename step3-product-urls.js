'use strict';

// Step 3: build the product page version of each product video and save them in urls.json.
// Run it with:  node step3-product-urls.js   Then check your work with:  node check.js

const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const config = require('./project-config');

cloudinary.config({ secure: true });

const urls = {};
for (const video of config.productVideos) {
  // TODO: add the options for a smaller product page version: scaled to config.productWidth pixels wide,
  // with automatic quality, delivered as an MP4.
  // Documentation: https://cloudinary.com/documentation/video_manipulation_and_delivery
  urls[video.key] = cloudinary.url(video.key, {
    resource_type: 'video',
  });
}

fs.writeFileSync(path.join(__dirname, config.files.productUrls), JSON.stringify(urls, null, 2));
console.log(`Saved ${config.files.productUrls}`);
