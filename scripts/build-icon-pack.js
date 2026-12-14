#!/usr/bin/env node
/**
 * Builds the subscription icon pack from simple-icons (CC0 brand glyphs, a devDependency only) and
 * the hand-made SVGs in icon-pack/custom/:
 *
 *   icon-pack/pack.json      {version, generatedAt, icons: [{slug, title, hex, path, aliases, domains}]}, 24x24 paths
 *   icon-pack/manifest.json  {version, bytes, sha256} of pack.json, for the app to check before downloading
 *   icon-pack/LICENSE-simple-icons.md  simple-icons' licence and disclaimer, kept with the glyphs
 *   src/features/ledger/components/brandIconsBundled.ts  the common ones, inside the app (works offline)
 *
 * pack.json is written as ASCII (anything else as \uXXXX), so its length is its size in bytes and the
 * app can check bytes and sha256 on the text it downloaded. Run: node scripts/build-icon-pack.js, then
 * node scripts/publish-icon-pack.js to make the icon-pack branch commits (it adds `commit` to the manifest).
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const icons = require("simple-icons");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "icon-pack");
const CUSTOM = path.join(OUT, "custom");
const BUNDLED_OUT = path.join(ROOT, "src/features/ledger/components/brandIconsBundled.ts");
const SIMPLE_ICONS_DIR = path.join(ROOT, "node_modules/simple-icons");

/**
 * Services people pay for again and again: streaming, music, AI, cloud storage, productivity,
 * learning, games, VPNs, news, shopping and delivery, and the Vietnamese ones simple-icons has.
 * Slugs simple-icons does not have (any more) are reported and left out; make them in custom/.
 */
const CURATED = `
netflix youtube youtubemusic youtubetv youtubekids youtubegaming hbo hbomax max paramountplus crunchyroll plex jellyfin emby kodi
vimeo dailymotion twitch kick rumble mubi bilibili vk appletv applemusic applearcade applenews applepodcasts apple icloud
spotify deezer tidal soundcloud pandora audible audiomack bandcamp lastdotfm shazam napster iheartradio podcastaddict overcast
pocketcasts castbox anthropic claude googlegemini perplexity mistralai huggingface githubcopilot cursor replit jetbrains
intellijidea pycharm webstorm phpstorm datagrip rider clion goland sublimetext obsidian notion evernote todoist trello asana
clickup linear jira confluence miro figma sketch framer webflow wix squarespace shopify wordpress ghost substack medium patreon
kofi buymeacoffee grammarly deepl duolingo quizlet coursera udemy skillshare edx khanacademy headspace strava fitbit garmin
peloton nike adidas googledrive google googlephotos googledocs googlesheets googlecalendar gmail googlemeet googleplay
googlecloud googlepay dropbox box mega protondrive proton protonmail protonvpn protoncalendar tresorit backblaze nextcloud
owncloud synology zoom webex discord telegram whatsapp signal viber line wechat zalo messenger facebook instagram threads x
mastodon bluesky reddit pinterest snapchat tiktok tumblr quora tinder badoo steam playstation epicgames ubisoft roblox riotgames
battledotnet humblebundle itchdotio ea origin unity nvidia valorant leagueoflegends fortnite pubg mihoyo supercell rockstargames
sega squareenix konami nordvpn expressvpn surfshark mullvad privateinternetaccess wireguard openvpn 1password bitwarden lastpass
dashlane keepassxc enpass theguardian cnn thewashingtonpost techcrunch vox nba fifa dazn fubo tubi fandango shopee grab gojek
airbnb uber lyft doordash ubereats deliveroo foodpanda zomato swiggy instacart target ebay etsy aliexpress klarna paypal revolut
wise n26 monzo payoneer stripe venmo cashapp vercel netlify cloudflare digitalocean vultr hetzner render railway supabase
firebase mongodb github gitlab bitbucket docker postman sentry datadog newrelic loom calendly typeform surveymonkey mailchimp
hubspot zendesk intercom wattpad goodreads
`.split(/\s+/).filter(Boolean);

/** Shipped inside the app: the ones most people have. */
const BUNDLED = `
netflix spotify youtube youtubemusic anthropic claude googlegemini perplexity githubcopilot googledrive google googleplay icloud
apple applemusic appletv hbomax paramountplus crunchyroll twitch deezer soundcloud shopee grab zalo tiktok telegram discord x
duolingo notion dropbox github figma grammarly zoom steam playstation nordvpn expressvpn protonvpn 1password bitwarden
`.split(/\s+/).filter(Boolean);

/** Names people give the plan, beyond simple-icons' own aliases. */
const EXTRA_ALIASES = {
  youtube: ["YouTube Premium"],
  google: ["Google One"],
  icloud: ["iCloud+"],
  claude: ["Claude Pro"],
  googlegemini: ["Gemini", "Gemini Advanced", "Google AI Pro"],
  githubcopilot: ["Copilot"],
  x: ["Twitter", "X Premium"],
  playstation: ["PS Plus", "PlayStation Plus"],
  hbomax: ["HBO GO"],
  googleplay: ["Google Play Pass"],
  applearcade: ["Apple Arcade"],
  protonvpn: ["Proton VPN"],
  zalo: ["Zalo Cloud"]
};

/** Web addresses of each service, so a plan's manage link (netflix.com/account) picks its icon. */
const DOMAINS = {
  netflix: ["netflix.com"], spotify: ["spotify.com"], youtube: ["youtube.com"], youtubemusic: ["music.youtube.com"], youtubetv: ["tv.youtube.com"],
  hbomax: ["hbomax.com"], max: ["max.com"], paramountplus: ["paramountplus.com"], crunchyroll: ["crunchyroll.com"], twitch: ["twitch.tv"],
  appletv: ["tv.apple.com"], applemusic: ["music.apple.com"], icloud: ["icloud.com"], apple: ["apple.com", "apps.apple.com"],
  deezer: ["deezer.com"], tidal: ["tidal.com"], soundcloud: ["soundcloud.com"], audible: ["audible.com"],
  anthropic: ["anthropic.com"], claude: ["claude.ai"], googlegemini: ["gemini.google.com"], perplexity: ["perplexity.ai"],
  githubcopilot: ["github.com/features/copilot"], cursor: ["cursor.com", "cursor.sh"], jetbrains: ["jetbrains.com"], notion: ["notion.so", "notion.com"],
  evernote: ["evernote.com"], todoist: ["todoist.com"], trello: ["trello.com"], figma: ["figma.com"], grammarly: ["grammarly.com"], deepl: ["deepl.com"],
  duolingo: ["duolingo.com"], coursera: ["coursera.org"], udemy: ["udemy.com"], skillshare: ["skillshare.com"],
  googledrive: ["drive.google.com"], google: ["one.google.com", "google.com"], googleplay: ["play.google.com"], dropbox: ["dropbox.com"], box: ["box.com"],
  mega: ["mega.nz", "mega.io"], proton: ["proton.me"], protonvpn: ["protonvpn.com"], zoom: ["zoom.us"], discord: ["discord.com"],
  telegram: ["telegram.org"], zalo: ["zalo.me"], x: ["x.com", "twitter.com"], tiktok: ["tiktok.com"], reddit: ["reddit.com"],
  steam: ["store.steampowered.com", "steampowered.com"], playstation: ["playstation.com"], epicgames: ["epicgames.com"], roblox: ["roblox.com"],
  nordvpn: ["nordvpn.com"], expressvpn: ["expressvpn.com"], surfshark: ["surfshark.com"], mullvad: ["mullvad.net"],
  "1password": ["1password.com"], bitwarden: ["bitwarden.com"], lastpass: ["lastpass.com"], dashlane: ["dashlane.com"],
  shopee: ["shopee.vn"], grab: ["grab.com"], github: ["github.com"], medium: ["medium.com"], patreon: ["patreon.com"], substack: ["substack.com"],
  strava: ["strava.com"], headspace: ["headspace.com"], dazn: ["dazn.com"], canva: ["canva.com"]
};

const asciiJson = (value) => JSON.stringify(value).replace(/[\u007f-￿]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);

function simpleIconsData() {
  const data = JSON.parse(fs.readFileSync(path.join(SIMPLE_ICONS_DIR, "data/simple-icons.json"), "utf8"));
  const list = Array.isArray(data) ? data : data.icons;
  return new Map(list.map((item) => [item.slug, item]));
}

/** A hand-made icon: custom/<slug>.svg (one path, 24x24 viewBox) with custom/<slug>.json {title, hex, aliases?, domains?}. */
function customIcons() {
  if (!fs.existsSync(CUSTOM)) return [];
  const made = [];
  for (const file of fs.readdirSync(CUSTOM).filter((name) => name.endsWith(".svg"))) {
    const slug = file.replace(/\.svg$/, "");
    const svg = fs.readFileSync(path.join(CUSTOM, file), "utf8");
    const meta = JSON.parse(fs.readFileSync(path.join(CUSTOM, `${slug}.json`), "utf8"));
    if (!/viewBox="0 0 24 24"/.test(svg)) throw new Error(`${file}: the viewBox must be 0 0 24 24`);
    const paths = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((match) => match[1]);
    if (paths.length !== 1) throw new Error(`${file}: exactly one <path d="..."> is needed`);
    if (!/^[0-9A-Fa-f]{6}$/.test(meta.hex ?? "")) throw new Error(`${slug}.json: hex must be 6 hex digits`);
    made.push({ slug, title: meta.title, hex: meta.hex.toUpperCase(), path: paths[0], aliases: meta.aliases ?? [], domains: meta.domains ?? [] });
  }
  return made;
}

function build() {
  const bySlug = new Map(Object.values(icons).filter((icon) => icon && icon.slug).map((icon) => [icon.slug, icon]));
  const data = simpleIconsData();
  const missing = CURATED.filter((slug) => !bySlug.has(slug));
  const fromSimpleIcons = [...new Set(CURATED)]
    .filter((slug) => bySlug.has(slug))
    .map((slug) => {
      const icon = bySlug.get(slug);
      const aliases = data.get(slug)?.aliases?.aka ?? [];
      return { slug, title: icon.title, hex: icon.hex.toUpperCase(), path: icon.path, aliases: [...new Set([...aliases, ...(EXTRA_ALIASES[slug] ?? [])])], domains: DOMAINS[slug] ?? [] };
    });
  const custom = customIcons();
  // A hand-made icon with the same slug takes the place of simple-icons' one.
  const all = [...fromSimpleIcons.filter((icon) => !custom.some((item) => item.slug === icon.slug)), ...custom].sort((a, b) => a.slug.localeCompare(b.slug));

  const generatedAt = new Date().toISOString();
  const version = Math.floor(Date.now() / 1000);
  const packText = asciiJson({ version, generatedAt, icons: all });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "pack.json"), packText);
  const manifest = { version, bytes: Buffer.byteLength(packText), sha256: crypto.createHash("sha256").update(packText).digest("hex") };
  fs.writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  const licence = fs.readFileSync(path.join(SIMPLE_ICONS_DIR, "LICENSE.md"), "utf8");
  const disclaimer = fs.readFileSync(path.join(SIMPLE_ICONS_DIR, "DISCLAIMER.md"), "utf8");
  const siVersion = JSON.parse(fs.readFileSync(path.join(SIMPLE_ICONS_DIR, "package.json"), "utf8")).version;
  fs.writeFileSync(
    path.join(OUT, "LICENSE-simple-icons.md"),
    `Brand glyphs in pack.json come from simple-icons ${siVersion} (https://simpleicons.org), CC0-1.0.\n\n${licence}\n\n${disclaimer}`
  );

  const bundled = BUNDLED.map((slug) => all.find((icon) => icon.slug === slug)).filter(Boolean);
  const bundledMissing = BUNDLED.filter((slug) => !all.some((icon) => icon.slug === slug));
  const module = `// Generated by scripts/build-icon-pack.js from simple-icons ${siVersion} (CC0-1.0, see icon-pack/LICENSE-simple-icons.md). Do not edit.
import type { BrandIcon } from "../../../domain/brandIcons";

/** Brand glyphs shipped inside the app (24x24 paths), so common plans show their icon offline. */
export const BUNDLED_BRAND_ICONS: BrandIcon[] = ${JSON.stringify(bundled, null, 2)};
`;
  fs.writeFileSync(BUNDLED_OUT, module);

  console.log(`pack: ${all.length} icons (${custom.length} custom), ${manifest.bytes} bytes, version ${version}`);
  console.log(`bundled: ${bundled.length} icons, ${Buffer.byteLength(module)} bytes`);
  if (missing.length) console.log(`not in simple-icons ${siVersion}: ${missing.join(" ")}`);
  if (bundledMissing.length) console.log(`bundled but missing: ${bundledMissing.join(" ")}`);
}

build();
