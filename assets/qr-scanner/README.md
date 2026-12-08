# QR Scanner UI

Light responsive interface: white cards, a mint/lavender background, clear camera status, scan results and session-only history. The onboarding illustration was created with the available image-generation tool and converted to local WebP. It is decorative, not a QR code intended for scanning.

No external image requests, new libraries or camera uploads are added. The existing local `assets/js/jsQR.js` decoder and Content Security Policy remain in place. Only explicit camera-button actions request access. Pending camera requests can be cancelled; tracks stop on errors, stop, page hide and navigation. Opening scanned links still requires a user click.

## QR generation (2026-12)

The "Create" tab encodes URLs/text with `assets/js/qrcode-generator.js` (qrcode-generator 2.0.4 by Kazuhiko Arase, MIT, vendored unmodified from npm — no CDN). Input is UTF-8, drawn with the standard 4-module quiet zone, and every generated code is decoded again with the local jsQR to confirm it reads back as typed. Nothing typed is sent or stored. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED (noted in the page footer).
