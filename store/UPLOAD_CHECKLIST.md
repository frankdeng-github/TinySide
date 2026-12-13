# TinySide v0.1.0 — Store Upload Checklist

All final uploadable packages and pixel-exact graphic assets are assembled in:
`outputs/store-release-0.1.0/`

Run `pnpm store:release` at any time to rebuild both Chrome & Edge packages, regenerate all store graphics from the live built extension, and verify checksums.

---

## 1. Ready-to-Upload Artifacts (`outputs/store-release-0.1.0/`)

| File | Dimensions / Size | Target Store |
| --- | --- | --- |
| `tinyside-0.1.0-chrome.zip` | MV3 Chrome package | Chrome Web Store -> Package upload |
| `tinyside-0.1.0-edge.zip` | MV3 Edge package | Microsoft Edge Partner Center -> Package upload |
| `SHA256SUMS.txt` | Checksums | Release verification / GitHub Release |
| `assets/icon-128x128.png` | `128×128` PNG | Chrome Web Store -> Store icon |
| `assets/icon-300x300.png` | `300×300` PNG | Microsoft Edge -> Store logo (300×300 required) |
| `assets/promo-small-440x280.png` | `440×280` PNG | Chrome Web Store & Edge -> Small promo tile |
| `assets/promo-marquee-1400x560.png` | `1400×560` PNG | Chrome Web Store Marquee & Edge Large promo tile |
| `assets/screenshot-01-sidepanel-and-menu-1280x800.png` | `1280×800` PNG | Screenshot 1: Side Panel + Tools Menu |
| `assets/screenshot-02-workspace-json-tree-1280x800.png` | `1280×800` PNG | Screenshot 2: Workspace Lossless JSON & Tree View |
| `assets/screenshot-03-command-palette-smart-detect-1280x800.png` | `1280×800` PNG | Screenshot 3: Popup & `Cmd/Ctrl+K` Smart Detection |
| `assets/screenshot-04-devtools-dark-mode-1280x800.png` | `1280×800` PNG | Screenshot 4: Dark Mode Precision Dev Suite |
| `assets/screenshot-05-bilingual-24-tools-1280x800.png` | `1280×800` PNG | Screenshot 5: EN / 中文 Bilingual & 24 Local Tools |

---

## 2. Chrome Web Store Submission Steps

Portal: https://chrome.google.com/webstore/devconsole

1. **Package**: Upload `outputs/store-release-0.1.0/tinyside-0.1.0-chrome.zip`.
2. **Store Listing**:
   - Default language: `English` -> copy the plain-text Detailed Description block from `store/LISTING_EN.md`.
   - Localized listings (keep all enabled locales free of comma/slash keyword lists to comply with Chrome Web Store metadata policy / Yellow Argon):
     - `Chinese (China)` (`zh_CN`) -> `store/LISTING_ZH_CN.md`
     - `Chinese (Taiwan)` (`zh_TW`) -> `store/LISTING_ZH_TW.md`
     - `Japanese` (`ja`) -> `store/LISTING_JA.md`
     - `Korean` (`ko`) -> `store/LISTING_KO.md`
   - Category: `Developer Tools`.
   - Store icon: upload `assets/icon-128x128.png`.
   - Screenshots (5): upload `assets/screenshot-01` through `assets/screenshot-05`.
   - Small promo tile: upload `assets/promo-small-440x280.png`.
   - Marquee promo tile: upload `assets/promo-marquee-1400x560.png`.
   - Homepage URL: `https://github.com/frankdeng-github/TinySide`.
   - Support URL: `https://github.com/frankdeng-github/TinySide/issues`.
3. **Privacy Practices**:
   - Copy **Single Purpose**, all **Permission Justifications**, **Remote Code = No**, **Privacy Policy URL**, and **Data Usage Certifications** verbatim from `store/PRIVACY_AND_PERMISSIONS.md`.
4. **Distribution & Test Instructions**:
   - Visibility: `Public`, Regions: `All regions`.
   - Paste **Notes for Reviewer** from `store/PRIVACY_AND_PERMISSIONS.md` -> **Submit for review**.

---

## 3. Microsoft Edge Add-ons Submission Steps

Portal: https://partner.microsoft.com/dashboard/microsoftedge

1. **Packages**: Upload `outputs/store-release-0.1.0/tinyside-0.1.0-edge.zip`.
2. **Properties**:
   - Category: `Developer Tools`.
   - Privacy policy URL: `https://github.com/frankdeng-github/TinySide/blob/main/PRIVACY.md`.
   - Website URL: `https://github.com/frankdeng-github/TinySide`.
   - Support contact / URL: `https://github.com/frankdeng-github/TinySide/issues`.
3. **Store Listings**:
   - English (`en-US`): copy the plain-text Detailed Description block from `store/LISTING_EN.md`.
   - Chinese Simplified (`zh-CN`): `store/LISTING_ZH_CN.md` (optional locales: `store/LISTING_ZH_TW.md`, `store/LISTING_JA.md`, `store/LISTING_KO.md`).
   - Extension Logo: upload `assets/icon-300x300.png`.
   - Screenshots: upload `assets/screenshot-01` through `assets/screenshot-05` (`1280×800`).
   - Promotional Tiles: upload `assets/promo-small-440x280.png` (Small) and `assets/promo-marquee-1400x560.png` (Large).
4. **Submission / Notes for Certification**:
   - Paste **Notes for Reviewer** from `store/PRIVACY_AND_PERMISSIONS.md` -> **Publish**.

---

## 4. Pre-Upload Verification Reminder

- Ensure `PRIVACY.md` is pushed to `origin/main` so `https://github.com/frankdeng-github/TinySide/blob/main/PRIVACY.md` resolves with HTTP 200 for store reviewers (it is already committed on `main`; push any new updates before submitting).
- Keep your Developer Dashboard contact email verified on both portals before clicking Submit.
