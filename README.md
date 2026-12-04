# Meadowlane Video practice project

In this project you set up video delivery for a customer, the way you would in a real implementation. You will upload videos with code, deliver a smaller optimized version, create posters and a short teaser, add a text overlay, stream a video adaptively, embed a branded Cloudinary Video Player, and repair a broken video URL.

You write the code yourself, and you do all of your work inside the project folder, where each step has a starter file with TODO notes. When you finish, a Node.js check script requests the URLs you built and confirms they return the right videos, images, and playlists. You then submit the script's results file and your project files.

**Time:** about 53 minutes (47 minutes of steps plus about 6 to run the check and submit). The first request for a new video version can take a little longer while Cloudinary processes it.

**You will need:** your partner demo account and its API credentials (the `CLOUDINARY_URL`), Node.js 18 or later, a code editor, and the project files in this repository.

**Skills practiced:** uploading and processing, video delivery URLs and transformations, posters and trimming, overlays, adaptive streaming, the Video Player, and troubleshooting with the X-Cld-Error header.

## Scenario

Meadowlane is an ecommerce retailer that sells outdoor gear and home goods through its online store. It wants short videos on its product pages and a hero clip for the Fall Sale. Shoppers on phones say the videos stall and start slowly.

Meadowlane has asked your team to set up its video delivery so that:

1. The three videos are uploaded and organized with a tag.
2. Product pages play a smaller, optimized version.
3. Each video shows a poster image before it plays, and the Fall Sale hero has a short teaser.
4. The hero clip carries a Fall Sale text overlay.
5. The hero plays as an adaptive stream that suits any connection.
6. The tent video plays in a branded Cloudinary Video Player on the product page.

## Project files and assets

The setup command in step 1 downloads the three videos into your assets folder. They use the same folders and public IDs as the DAM and Image projects, so doing those projects first does not affect this one.

| Item | File | Public ID | Asset folder | Link | Use |
|---|---|---|---|---|---|
| Trail tent setup | tent-setup.mp4 | tent-setup | Videos/Products | [68413-528670667_large.mp4](https://cdn.pixabay.com/video/2021/03/19/68413-528670667_large.mp4) | Product page video |
| Daypack packing | daypack-packing.mp4 | daypack-packing | Videos/Products | [263298_large.mp4](https://cdn.pixabay.com/video/2025/03/08/263298_large.mp4) | Product page video |
| Fall Sale hero | fall-sale-hero.mp4 | fall-sale-hero | Campaigns/Fall Sale | [18420-292228405_large.mp4](https://cdn.pixabay.com/video/2018/09/25/18420-292228405_large.mp4) | Hero clip for the sale |

## Step-by-step instructions

Keep the exact file names and names below. The check script looks for them. In every file of URLs, use the public ID (for example `tent-setup`) as the key, like this:

```
{ "tent-setup": "https://res.cloudinary.com/...", "daypack-packing": "https://res.cloudinary.com/..." }
```

Each step has a starter file in the project folder: `step2-upload-videos.js`, `step3-product-urls.js`, `step4-posters-teaser.js`, `step5-hero-overlay.js`, `step6-hls-url.js`, and `product.html`. Open the file, finish its TODO notes, and run it with `node <file name>` where it is a script. Then run `node check.js` for guidance. You can run the check after every step.

| # | Step | What to do | Where to look | Time |
|---|---|---|---|---|
| 1 | Get set up | Download and unzip the project files. In a terminal in that folder, run `npm install`, set your credentials (`export CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME`, or use `set` on Windows), then run `npm run setup`. It puts the three videos in the assets folder and creates `broken-url.txt`. | [Node.js SDK](https://cloudinary.com/documentation/node_integration): "Configure" section, setting the required configuration parameters | 4 min |
| 2 | Upload the videos | Meadowlane needs its three videos in the library. In `step2-upload-videos.js`, upload each video as a video with the public ID and asset folder from the table above and the tag `meadowlane-video`. For the hero clip, also ask for an adaptive streaming version to be generated in the background when it is uploaded. | [Node.js upload](https://cloudinary.com/documentation/node_image_and_video_upload): "The upload method"; [Adaptive bitrate streaming](https://cloudinary.com/documentation/adaptive_bitrate_streaming): "Manual streaming profile selection", uploading with an eager transformation | 8 min |
| 3 | Build the product page versions | Product pages should play a smaller version. In `step3-product-urls.js`, build delivery URLs for the two product videos, scaled to 720 pixels wide with automatic quality, delivered as MP4. They are saved in `urls.json`. | [Video optimization](https://cloudinary.com/documentation/video_optimization): "Resize to the dimensions you actually need" | 6 min |
| 4 | Add posters and a teaser | Shoppers should see an image before a video plays. In `step4-posters-teaser.js`, build a poster URL for each of the three videos, and a five-second teaser URL for the hero. They are saved in `posters.json` and `teaser-url.txt`. | [Video previews and posters](https://cloudinary.com/documentation/video_previews_and_posters): "Video thumbnails"; [Video trimming](https://cloudinary.com/documentation/video_trimming): "Trimming videos" | 5 min |
| 5 | Add the Fall Sale overlay | The Fall Sale hero needs a text overlay reading Fall Sale near the top of the frame. In `step5-hero-overlay.js`, build a URL for the hero with the overlay, delivered as MP4. It is saved in `hero-overlay-url.txt`. | [Video text overlays](https://cloudinary.com/documentation/video_text_layers) | 4 min |
| 6 | Stream the hero adaptively | The hero should adapt to each shopper's connection. In `step6-hls-url.js`, build the adaptive streaming URL for the hero so that it returns a playlist. It is saved in `hls-url.txt`. | [Adaptive bitrate streaming](https://cloudinary.com/documentation/adaptive_bitrate_streaming): "Automatic streaming profile selection" | 6 min |
| 7 | Embed the branded player | Meadowlane wants branded video on the tent product page. In `product.html`, embed the Cloudinary Video Player for the tent video. Use streaming with an MP4 fallback, add a poster, give it a Meadowlane brand color, and keep it muted and looping. | [Embed the Video Player](https://cloudinary.com/documentation/video_player_how_to_embed): "Specify the video to play and optional player configurations" | 10 min |
| 8 | Repair the broken URL | One video URL does not work. Request the URL in `broken-url.txt`, read the X-Cld-Error response header, and save its message in `cause.txt`. Then save a repaired URL in `fixed-url.txt`. Both files are already in the project folder: replace their note lines. | [X-Cld-Error header](https://cloudinary.com/documentation/ts_what_are_the_common_error_codes_returned_in_the_x_cld_error_header_when_delivering_assets): "How to diagnose delivery errors" | 4 min |
| 9 | Run the check and submit | Run `node check.js`. Fix anything marked with a cross and run it again. When you are satisfied, submit `results.json` and your project files as directed by your Cloudinary contact. | n/a | 6 min |

## Running the check script

Run `node check.js` from the project folder. It uses the `CLOUDINARY_URL` in your environment, requests the URLs you saved, and prints each step as pass or fail with a short explanation of anything missing. Run it after each step, not only at the end. When something is wrong, the message under the cross tells you what to fix, and a missing file tells you which starter script creates it.

A new video version can answer with status 423 while Cloudinary is still processing it, so the script waits and retries for up to a minute before it marks a URL as failed. If a step says the video is still processing, run the check again in a minute. The script only reads from your account and never changes it. It never prints your API secret.

If the script can't connect, check that `CLOUDINARY_URL` is set in the same terminal.

Requires Node 18 or later. Results are written to `results.json`.
