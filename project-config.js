'use strict';

const library = require('./meadowlane-library');

/**
 * Project settings for the Meadowlane Video practice project.
 * The Cloudinary team edits this file. Partners should not need to change it.
 * The videos and their folders come from meadowlane-library.js, shared with the other projects.
 */
const [tent, daypack, hero] = library.videos;

module.exports = {
  customer: library.customer,
  library,

  videoTag: library.tags.video,
  videos: library.videos,
  tent,
  daypack,
  hero,
  productVideos: [tent, daypack],

  // Step 3: product page version.
  productWidth: 720,
  // Step 4: the teaser length for the hero, in seconds.
  teaserSeconds: 5,
  // Step 5: the overlay text.
  overlayText: 'Fall Sale',


  // Step 8: the broken video URL has a misspelled public ID.
  brokenPublicId: 'tent-setupp',

  // Files partners create in the project folder.
  files: {
    uploadScript: 'step2-upload-videos.js',
    productUrls: 'urls.json',
    posterUrls: 'posters.json',
    teaserUrl: 'teaser-url.txt',
    overlayUrl: 'hero-overlay-url.txt',
    hlsUrl: 'hls-url.txt',
    page: 'product.html',
    brokenUrl: 'broken-url.txt', // written by setup.js
    fixedUrl: 'fixed-url.txt',
    cause: 'cause.txt',
  },
};
