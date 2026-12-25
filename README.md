# Focused Ah Horse

<img src="Shared%20(Extension)/Resources/images/icon-128.png" alt="A dark roan horse looking at you" width="128"/>

A horse that puts blinkers on distracting websites. A browser extension for Firefox on desktop and Android; it should also work in Chrome and Edge.

| In the popup | What it does |
| --- | --- |
| **Put blinkers on** | Hides feeds, Shorts, comments and other parts of YouTube, Facebook, X, Instagram, LinkedIn, Reddit, Google and WhatsApp Web |
| **Lasso…** | Hides anything you click, on any website |
| **Dapple grey** | Turns the site greyscale |
| **Hold your horses** | Makes you wait before the site opens |
| **Trot elsewhere** | Sends you to another page instead |
| **Back to the stable** | Blocks the whole site after so many minutes a day |
| **The clock beside any item** | Hides just that item after so many minutes a day |
| **The padlock** | Locks the stable, so undoing any of this takes a wait |

It sends nothing anywhere. Your settings, and today's minutes on sites with a timer, stay in your browser.

## Try it

- **Firefox:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and choose `Shared (Extension)/Resources/manifest.json`.
- **Firefox on Android:** turn on USB debugging on the phone and "Remote debugging via USB" in Firefox's settings, plug it in, then run `npx web-ext run --target firefox-android --android-device <id from adb devices> --source-dir "Shared (Extension)/Resources"`.
- **Chrome or Edge:** open `chrome://extensions`, turn on Developer mode, click **Load unpacked** and choose `Shared (Extension)/Resources`.

## Where things are

The extension is in [`Shared (Extension)/Resources`](Shared%20(Extension)/Resources). The look is in `theme.css`, on top of the original's `popup.css`. The iOS and macOS app folders come from the original and are not maintained here.

## Credit and licence

Based on [Digital Habits: Focus](https://github.com/digitalhabits/dh-focus), copyright © Centre for Digital Habits CIC and contributors, and changed since December 2026. It is not made or endorsed by them.

Licensed under the GNU General Public License, version 3 only (`GPL-3.0-only`). See [`LICENSE`](LICENSE) and [`NOTICE.md`](NOTICE.md).

Icon: cropped from [Nokota Horses](https://commons.wikimedia.org/wiki/File:Nokota_Horses_cropped.jpg) by François Marchal, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
