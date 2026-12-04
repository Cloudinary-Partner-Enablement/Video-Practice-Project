'use strict';

// Step 2: upload the three videos from the assets folder.
// Run it with:  node step2-upload-videos.js   Then check your work with:  node check.js

const path = require('path');
const cloudinary = require('cloudinary').v2;
const config = require('./project-config');

cloudinary.config({ secure: true }); // reads CLOUDINARY_URL

async function main() {
  for (const video of config.videos) {
    const file = path.join(__dirname, 'assets', video.file);

    // TODO: add the options for this upload:
    //   - the video resource type
    //   - the public ID (video.key) and the asset folder (video.folder)
    //   - the tag config.videoTag
    //   - for the hero only (video === config.hero): ask for an adaptive streaming version to be generated
    //     in the background when the video is uploaded (an eager transformation that runs asynchronously)
    // Documentation: https://cloudinary.com/documentation/video_manipulation_and_delivery
    //                https://cloudinary.com/documentation/eager_and_incoming_transformations
    const options = {};

    const result = await cloudinary.uploader.upload(file, options);
    console.log(`Uploaded ${result.public_id} (${result.bytes} bytes)`);
  }
}

main().catch((err) => console.error((err && err.error && err.error.message) || err));
