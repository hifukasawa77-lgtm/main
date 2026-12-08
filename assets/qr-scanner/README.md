# QR Scanner UI

Light responsive interface: white cards, a mint/lavender background, clear camera status, scan results and session-only history. The onboarding illustration was created with the available image-generation tool and converted to local WebP. It is decorative, not a QR code intended for scanning.

No external image requests, new libraries or camera uploads are added. The existing local `assets/js/jsQR.js` decoder and Content Security Policy remain in place. Only explicit camera-button actions request access. Pending camera requests can be cancelled; tracks stop on errors, stop, page hide and navigation. Opening scanned links still requires a user click.

## QR generation (2026-12)

The "Create" tab encodes URLs/text with `assets/js/qrcode-generator.js` (qrcode-generator 2.0.4 by Kazuhiko Arase, MIT, vendored unmodified from npm — no CDN). Input is UTF-8, drawn with the standard 4-module quiet zone, and every generated code is decoded again with the local jsQR to confirm it reads back as typed. Nothing typed is sent or stored. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED (noted in the page footer).

## Read from image / Wi-Fi (2026-12)

- **From image**: "画像から" button, paste (Ctrl+V, scan mode only) or drag & drop. Decoded on-device with jsQR (`attemptBoth`), trying several sizes (1600/1000/600/2400px); transparent pixels are painted white first. Files with an empty MIME type are still tried.
- **Wi-Fi QR**: `WIFI:T:<WPA|WEP|nopass>;S:<ssid>;P:<password>;[H:true;];` with `\ ; , : "` escaped. Scanned Wi-Fi codes are shown as network / security / password with a copy button; history shows the network name. Passwords are never sent or stored.
- Test hooks: `window.QR_SCANNER` (`buildWifi`, `parseWifi`, `readImageFile`).

## Link warnings / saved history (2026-12)

- **Link check (on-device, heuristic)**: every scanned URL shows its destination with the registrable domain in bold. Warnings for shortened links, `user@host` tricks, raw IPs, punycode (`xn--`), plain `http://`, and well-known brand names (incl. 0→o / 1→l / rn→m look-alikes) on a non-official domain. Warned links are not rendered as links; opening needs the "Open anyway" button (`noopener,noreferrer`). The page says a missing warning does not mean safe.
- **Saved history (opt-in)**: off by default. When on, up to 30 entries are kept in `localStorage` key `qrscanner_history_v1` (`{v, keep, items:[{t, at}]}`). Wi-Fi passwords are stripped before saving. Turning it off deletes the key. Loading is sanitized; a broken value is ignored and left untouched. Entries can be deleted one by one.
- Test hooks: `window.QR_SCANNER.analyzeUrl`, `window.QR_SCANNER.onDetected`.
