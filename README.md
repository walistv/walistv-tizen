# WalisTV for Samsung TV (Tizen)

A Tizen web app (HTML + plain ES5 JavaScript) that plays your own M3U / M3U8 playlists on Samsung Smart TVs from 2016 on (Tizen 2.4+). It is the Samsung edition of [WalisTV](https://walistv.com/), a free media player that is also available for Android TV, Fire TV, Android phones and Windows.

WalisTV is only a player. It does not include any channels or content. You add your own playlist from a provider you are authorized to use.

## Features
- Live TV, Movies and Series sections, built for a TV remote
- Favorites, Continue Watching and fast search
- Add your playlist from your phone or computer with a QR code (no typing on the TV)
- Samsung AVPlay for playback, HTML5 video fallback in a browser
- English, French, Spanish and Arabic
- No ads, no account, no playback analytics

## Screenshots
| Setup | Home | Live TV |
|---|---|---|
| ![Setup](screenshots/01-setup.png) | ![Home](screenshots/02-home.png) | ![Live TV](screenshots/03-live.png) |

| Movies | Player |
|---|---|
| ![Movies](screenshots/04-movies.png) | ![Player](screenshots/09-player.png) |

## Files
- `config.xml`: app ID, privileges and settings.
- `index.html`, `css/app.css`: the 1920x1080 interface.
- `js/`: `api.js` (server calls), `m3u.js` (playlist parser), `player.js` (AVPlay), `nav.js` (remote control and virtual lists), `screens.js`, `app.js`.
- `vendor/qrcode.js`: QR code generator by Kazuhiko Arase (MIT license).

## About this repository
This is the Samsung TV source, published for reference. The address of WalisTV's own server is not included (`js/api.js` has a placeholder), so the app will not pair out of the box.

## Get WalisTV
- Website, help and changelog: https://walistv.com/
- Android TV, Android and Windows downloads: https://sourceforge.net/projects/walistv/
- Privacy Policy: https://walistv.com/privacy-policy/
- Support: https://walistv.com/support/
