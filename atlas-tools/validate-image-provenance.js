#!/usr/bin/env node
/**
 * THE IMAGE PROVENANCE GUARD · P1–P14
 * ====================================
 * Closes the blind spot at atlas-tools/validate-image-rights.js:395:
 *
 *     if (!/^https?:\/\//i.test(u)) continue;   // relative = PlotNua's own
 *
 * That assumption was sound when it was written -- everything local was
 * PlotNua's own artwork. It means the rights gate examines 40 externally
 * hosted supplier images and skips 85 locally hosted ones entirely. The
 * moment an AI illustration lands as a local file the assumption becomes
 * "relative = unexamined", and a laundered supplier photograph saved to
 * assets/img/ would pass silently. This guard is what makes a local image
 * declared rather than merely unexamined.
 *
 * IT IS NOT A RIGHTS GATE, AND MUST NEVER BECOME ONE. P11 asserts that:
 * nothing here can produce a permission, a provenance record can never
 * authorise supplier imagery, and the two files are read for two different
 * questions. The rights gate keeps its own job; this one keeps its own.
 *
 * IT FAILS CLOSED. Exit 1 = a violation. Exit 2 = the facts could not be
 * established, which is also a failure: a guard that passes when it is
 * confused is not a guard.
 *
 *   node atlas-tools/validate-image-provenance.js [--root PATH]
 *
 * The legacy backlog count is printed on every run and in the CI summary.
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { createHash } from 'node:crypto';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => {
  const i = process.argv.indexOf('--' + n);
  return i === -1 ? d : process.argv[i + 1];
};
const ROOT = arg('root', dirname(HERE));
const REGISTER = join(ROOT, 'image-provenance-records.json');
const RIGHTS = join(ROOT, 'image-rights-manifest.json');
/* H2, 20 Oct 2026: permission to ADAPT a supplier photograph into a composite.
   Read only for the licensed-photography exception (P6, P10, P13) and to add
   the licensed organisations to the names P6 and P10 protect. */
const LICENCES = join(ROOT, 'image-adaptation-licences.json');

let pass = 0, fail = 0;
const ok  = (n, d) => { pass++; console.log(`  PASS  ${n}${d ? '  [' + d + ']' : ''}`); };
const bad = (n, d) => { fail++; console.log(`  FAIL  ${n}${d ? '  [' + d + ']' : ''}`); };

function refuse(why) {
  console.log('\nIMAGE PROVENANCE GUARD');
  console.log('='.repeat(74));
  console.log('  INSTRUMENT UNAVAILABLE: ' + why);
  console.log('  Nothing was established. A guard that passes when it cannot');
  console.log('  establish the facts is not a guard.');
  process.exit(2);
}

/* ── the register ─────────────────────────────────────────────────────── */
if (!existsSync(REGISTER)) {
  refuse('image-provenance-records.json is missing. Every locally hosted '
         + 'image would be unexamined.');
}
let reg;
try { reg = JSON.parse(readFileSync(REGISTER, 'utf8')); }
catch (e) { refuse('the provenance register is not valid JSON: ' + e.message); }

const records = Array.isArray(reg.records) ? reg.records : null;
const legacy = Array.isArray(reg.legacy_undeclared) ? reg.legacy_undeclared : null;
if (!records || !legacy) {
  refuse('the register has no records array and/or no legacy_undeclared array');
}

/* ILLUSTRATION_VERIFIED_NOT_AI (founder decision PN-FDR-2026-10-26-H6-HOME, 26 Oct 2026): an image
   made without any generative model (e.g. a 3D render of typeset lettering).
   The register has reserved its label, 'Illustration', since 11 Oct 2026.
   Checked by P5b: tool, date, method and a named human review. */
/* FOUNDER_ORIGINAL_ARTWORK (founder decision, 29 Oct 2026): a photograph of an original artwork
   created and owned by PlotNua's founder. Not AI, not a supplier image. Checked by P5c: the
   creator, the owner's attestation, the photograph and its processing, the visible credit and the
   photographer (recorded as NOT YET CONFIRMED until the founder confirms who took it). */
/* ARTIST_SUPPLIED_ARTWORK (founder decision, 29 Oct 2026; PlotArt artist galleries): a published derivative of
   a photograph supplied by a PlotArt artist through PlotArt Studio, under the Gallery Publication and Image
   Licence. Written by atlas-tools/plotart-gallery-ingest.py; checked by P5d. Public fields only: the record
   names the artist's public slug and an opaque permission reference, never personal data. */
/* BRAND_MARK (founder approval of the PlotArt logo, 31 Oct 2026): a brand logo or a brand card made from it. A logo
   depicts nothing real, so it carries no visible AI label; its true origin (including AI generation, from the master's
   content credentials) is recorded here. Checked by P5e: the master's fingerprint, its origin, every processing step, the
   founder's approval, and brand surfaces only. */
const ASSET_CLASSES = ['SUPPLIER_IMAGE', 'AI_ILLUSTRATION', 'ILLUSTRATION_VERIFIED_NOT_AI', 'FOUNDER_ORIGINAL_ARTWORK', 'ARTIST_SUPPLIED_ARTWORK', 'BRAND_MARK'];
const ARTIST_LICENCE_VERSIONS = ['PA-GPIL-2026-10-29', 'PA-GPIL-2026-11', 'PA-GPIL-2026-11-R2', 'PA-GPIL-2026-12-R3'];   // the label accepted from 29 Oct 2026; the consolidated text in PA-FAA-2026-11
/* product-card is DELIBERATELY ABSENT. The founder's rule becomes a
   vocabulary restriction rather than a convention somebody has to remember:
   enabling it is a schema change with its own approval, not an oversight
   away. */
/* FOUNDER-ATTESTED CONTEXT · THE GARDEN ROOM PRICES HERO (PN-FDR-2026-10-23-GRP-HERO).
   The Garden Room Prices hero: an original AI illustration whose exact
   prompt is unavailable and whose reference history is uncertain (supplier
   photographs were in the generation conversation). Instead of a prompt and
   reference_inputs -- which cannot be stated truthfully -- its records carry
   prompt_status UNAVAILABLE, a reference_disclosure with status UNCERTAIN and
   a resemblance_review. ONLY these six files may use that form, and these six
   may use no other. This is not a way to declare images: every new AI
   illustration records its prompt verbatim at creation. */
const FOUNDER_ATTESTED_GRP = {
  decision: 'PN-FDR-2026-10-23-GRP-HERO',
  sha256: new Set([
    'f5ca159b61a95bb129291a693dd1aab37328eadfa076a2b777bb683f5631be7d',
    'a92f40549c52b9f73dfdf9611d9aa1f35e163825a9fc18a8e898c847bc1633ff',
    'a016f563d6f422e42c4f212f8fd929cd28523e304c72171c103064ef27ef97fb',
    'd6a86a11293346b51d49386472803160e5d23d937202ebcc0fdb562c13de6edc',
    'feca00626ff061699a55dd8d1882d74efa0eda57097790f0ce059f4be62ac5b5',
    'e0ca487506f2db412ad00daaa6a60cfec3b01ec4d48e1a2308c30e548c56a531',
  ]),
  surfaces: ['discovery'],
};
/* FOUNDER-ATTESTED CONTEXT · THE H6 HOMEPAGE GARDEN (PN-FDR-2026-10-26-H6-HOME,
   founder approval 26 Oct 2026). Its master is the founder's ChatGPT image, whose
   prompt is unavailable and whose reference inputs are not recorded, so the same
   founder-attested form is the only truthful record. ONLY these eighteen files (hashes updated 2 Nov 2026 for the
   founder-approved Option A re-grade, PN-FDR-2026-11-02-H6-REGRADE: same files, same masters, colour only; the two
   Garden Retreat encodings again on 3 Nov 2026 for the static plume removal, PN-FDR-2026-11-03-H6-LETTERING-SMOKE),
   and ONLY on the homepage. Not a way to declare future images. */
const FOUNDER_ATTESTED_H6 = {
  decision: 'PN-FDR-2026-10-26-H6-HOME',
  sha256: new Set([
    '633b5d9c034f29ff896fe06ab392dc0fc09cbfa505b1691add8a77a270ae94b2',
    '1880b5caef90a021440fb3219f0443e5bfad7f66418024681b802cdbbea9afa9',
    'd694caf99b96d4bf93f489a844020fde671781a8af53ea30c2d40194c8d6e9e6',
    '3218ad9d30407a7a6298630557d71394710eaa759585c78cb35914ae32ed6e19',
    '0098fe2ca32da65eba27338f066f20ca036d94a9d4af6866679fc4edebd021a2',
    'c1d719bbff72e55be282c0a625c1693dbab969333dac1c308365a5b943b523f0',
    '7de0586b1ff6873c9700a98ef32116107f9f503b58cdab95fb8a436dbf57d3fa',
    '98ead368243c56578c775deea999ea3c1b2a48729d170c2674fa29d9f224cd32',
    '97672871786ddf96970af4e4a07364b0ec9d550329b1698ec416f2cf760fa1fa',
    '99696fba6e5f1f9c4241f50ef256be862b7d49d45fe17cdae1e4078b6c1786b9',
    'e231803124019d83890483bbf3e36f01ce5eeb73f181d2ef233f6f46e1e8a431',
    '1c4a18df621b3fd1d69b063cb445d9f9396d5a53de9c07a0895454445be1e3af',
    'a195934f1e9ac06e0b45414f04bb6f4fc31a7d038d75284ed598b70efd6c67c3',
    '004bd678e4e14f63eff0327998bb37fcc30ca443828f79709ea7235a9bbb5656',
    '67e911e13f9e68d390ae99a940f9e269932a429b5f543f5ab21756d45d5e3d09',
    '25cc646287631f5fecd4f5fe7f632f8d9bc6c98df1aa5cf45b5a46ff1ce99370',
    '679286746968d5746e30f2fea04e93a9b70a4587afbe22e6ea17d33a9863d7b4',
    '99fe9fe982ea5d70140395cfc7da18de4dcfad7ed14a53d7691abaf294384c2f',
  ]),
  surfaces: ['homepage'],
};
/* FOUNDER-ATTESTED CONTEXT · DISC-031 THE NATURAL SWIMMING GARDEN (PN-FDR-2026-10-26-DISC031,
   PENDING founder signature). The four masters were supplied in the founder build instruction of
   26 Oct 2026 without their tool, prompts or reference history, so until the founder supplies those
   the founder-attested form is the only truthful record. ONLY these web encodings (thirteen, plus fourteen hero-slider derivatives of the same two masters, 30 Oct 2026), and
   ONLY on the discovery and library-card surfaces. The records are added by
   atlas-tools/declare-disc031-provenance.py from the signed declaration
   governance/DISC-031-PROVENANCE-DECLARATION-DRAFT-2026-10-26.json; until then this pin admits
   nothing, because no record carries the decision. Not a way to declare future images. */
const FOUNDER_ATTESTED_DISC031 = {
  decision: 'PN-FDR-2026-10-26-DISC031',
  sha256: new Set([
    'dadf65fbd5032ab99b8eaaa7958a3dfc70fcf2ad22470e4edac4805b0219dc01',
    'bd4c5d5f9cb9793d8fd17e5d6018f07167a2cfee1612bad044cadd1ca46aea03',
    '9435a1ddcdde1b7b85e9153d1f0cd079959a040a067875c994a46b5c030cee50',
    '529cc02add7b357e909ca8159165d962996e72fa1855cba8e5850929ff809311',
    '6ea8a0cbee36991b4e495ec84cb83af8ef7d4406c6415d9eb837410c8a79a0eb',
    '15bb786bc4f073984929f4f6df0dcdf257ae89af7cbff7de5cbb09829d10b182',
    '28f4a0a4a338fe373d7b2baff83f530109c10e46f19e78811d5f4c75fa21ad91',
    '4188e1e7120e57041801d010c99308cea318bffcd42ebd3a331728c3200851e3',
    'e7ccd4f36d4d4718f459ede823a65fbff02f77446e350fbee90130674db8b3fa',
    '89599340a81d344d6cb894df9905ac26d653934bcd565eb99fba7e12e31e851e',
    '521a6d3d372047b700b88b3fc9956b55da751e14a280bf76005fd8c87f691e6d',
    '85b9df7bf4bfca819a39523b5beb869637c12e94b515f6cf8a52f05062911102',
    // the V2 diagram's two panels, exact crops of the same master (26 Oct 2026)
    '001dcae58abd79f20c41ba30ebaf3b77d3da71c6507523f87d590885b80023d9',
    '2efb18a0ab94104ff1908d8e60ffdd58f2c854866908984bb6371c91ff605300',
    '5daf8859e62ff93b7613b84e940e3b87d66361a88402691cd0183fbbfe2bad6f',
    '42d48d0de2446df8b57524d84441196cf56417d66738daa6fbcfbbbd959a2081',
    // hero-slider web derivatives of the pinned BEFORE / POSSIBLE 1536 encodings (AVIF 960/1200/1536,
    // WebP 1200, 4:5 phone crops): founder Pass 2 performance instruction, 30 Oct 2026
    '6993006506aff51ea475517e6815afdeb707ed3fc164cb9a6f720378603e3528',
    'bc71842ef94e94cd37188388c7e963070c0e4ad5959c0a9a9516dad1a710dc33',
    '63962cd9709879b22e382a313cef893b11f7e7b59ce9e10dfc6e11e0c5e62339',
    '7eb7fe49e92731748de91697314194d9a46b14111318a831d10a681d73180a33',
    '729bff54d70076787245f5aa40362dd3e50f1b2c920a5349931cb8ebe67e765f',
    'd4711b2ad86847dbb02e26f575d4ed32255c5ba4443ff80fe3854698e735e722',
    'e0d11f16743876d700a6070036622eb2c287d5029d8e924eb138a057e9699108',
    '30f0c6cb9f6a536cdc42685fbcf7558b839bd707ba517807c97739f7ae00c880',
    '3e719a1e73f312be7a14a2e25be689101bab33f7e2dc95fe89a63ba12d59179c',
    '4e188983f3b42c7cd178a46f7a60614b285a5aa06f5555a0770c01bc27fc7361',
    '97f5048fdd73cf12d06e9a77132772d78dee4bbd04c99cd7ecdbca506f5232c0',
    'cea11bc9e4691a4cf7a35a7808a8911c3c4ae08954a497d45fc76d0b80ec221b',
    '79a57e6ea958b8076fe6da635558225cf648408f481a4489592a26872c3c542c',
    '4bb302188a8168b51344bf81bf1471641b7ac9263e441d58fb7625215aefe1dc',
  ]),
  surfaces: ['discovery', 'library-card'],
};
/* FOUNDER-ATTESTED CONTEXT · DISC-033 THE HIDDEN FLOOD BARRIER (PN-FDR-2026-10-27-DISC033;
   release candidate, 27 Oct 2026). Founder statements of 27 Oct 2026: both masters made with
   ChatGPT; IMG-02 after IMG-01; no third-party supplier or listing photographs supplied; the
   exact derivation is not verified and the prompts were not supplied. ONLY these thirteen web
   derivatives (badge-retouched, documented in each record), and ONLY on the discovery and
   library-card surfaces. Declaration: governance/DISC-033-PROVENANCE-DECLARATION-2026-10-27.json.
   Not a way to declare future images. */
const FOUNDER_ATTESTED_DISC033 = {
  decision: 'PN-FDR-2026-10-27-DISC033',
  sha256: new Set([
    'd613eecbd2058c61075436459694604055b9f13b1ac1bb221badde5828fb2e02',
    '40133dea4f0a7ecd0bcce0a60050b2a18eaaec39c20e05a7e6bf0e717829aeef',
    'c40babf806476e07a7fd1ae3e30bf81a41337893fcac85eabb7c64c54f54ad30',
    '3d9d3bfbd38de7ca85f082b2a243464bef21f8553695a97597e87f96c09bc0ac',
    'ef847f0fde4cac77277f45414f271b282b5d2ed519429dfd8d54153cf53c03a0',
    '9275eedd9585fb0e001bfaf3084a4eb50e813743c6389280daa9b3134416b678',
    'c1c80efd7c3f39309a92fca1466cc317086f7dec3180b4981231a764a098c532',
    'cb826c5b34159f74514124c4dc59d042f8ebef074f8c8b2615367378fa27e003',
    'd1d2abf2b3f2737600ed4934056e029ebc0e88d54d529f2901a8ccbd7cde8877',
    '99c2cf1ecc026ef88f3ccf4522e12ad8540503de0a3997b49171b1d816286df2',
    '0e508779cbab580cdac03300ef9516b5549b7a49888945ce0b6aea10d04ad5ba',
    '4dcb36804a6e7f29175835a82c4428d86536b6d1214c5a67d8fd3b55e674ccf1',
    '1b9e7e6b0e66eacf2e62ad0c05c75e4e860647010b794b0c8fcfe7a39b58aa6a',
    // hero-slider web derivatives of the pinned encodings (AVIF 768/1024/1536 and 4:5 M-640/M-819):
    // founder Pass 2 Release 2 performance instruction, 30 Oct 2026
    '47b19989e79d62224fcc171a5692f2028a7b5c2e8aadfc4a6c37c28bc930e5f7',
    'cb0097719d1819297765a44e513169859261e7463c2f5377f60fb272c5a24284',
    '15b27b43e02b87ffd9aaff17f7277d492eafe55ae79dd7b3dc69f180657360b9',
    'b58f3de01df55ca7843719689546dcb4f050c4c5f01f55d1196b0ac0d425730f',
    '4f2034d00cf3ff606c3a93379ff53694d7a6aa993fa993a850a82c6587f04cce',
    'e56284f3601790a93dd8f1390f955b8c7f972441fdfa0bb8eeb19e2e3a0aaff9',
    '10864af5a82675d6cc85193e48051781347cff9b01572f2473f7667a7db71246',
    'b3b75b60ecb34b6a1f320627b2d015a4f2d353f97700ca1b1d7f43397bd4cbc2',
    'e1576b70c4bca51118b633acc6aff25229c60f08eb0dc4b4275832f3362d0dd6',
    '60954a0b01e9843998f5abe1c3e3cd3ec7c182c861828fe4122322c623ddced8',
  ]),
  surfaces: ['discovery', 'library-card'],
};
/* FOUNDER-ATTESTED CONTEXT · DISC-032 THE SUPPER CLUB AT HOME (PN-FDR-2026-10-27-DISC032).
   The founder approved the C1 v3 / C2 pair, its provenance chain and the 0.2 px tolerance exception
   on 27 Oct 2026, and instructed that the declaration be applied after validation (Phase 2). The
   prompts were not supplied and the credentials do not record conversation inputs, so the
   founder-attested form is the only truthful record. C1 v3 is a deterministic geometric correction of
   C1 v2 and carries no OpenAI credentials of its own. ONLY these nine web encodings, and ONLY on the
   discovery and library-card surfaces. The records are added by atlas-tools/declare-disc032-provenance.py
   from governance/DISC-032-PROVENANCE-DECLARATION-2026-10-27.json. Not a way to declare future images. */
const FOUNDER_ATTESTED_DISC032 = {
  decision: 'PN-FDR-2026-10-27-DISC032',
  sha256: new Set([
    '3ffd2642ddd0d46873149d37e643d6546bb83ac5a8cd386aaac441bc2e438faa',   // DISC-032-before-768.webp
    '48f892c1c66e6f64c20f8fbd1bfec629d8a53f48bea7ee91dd547b4fa38c396e',   // DISC-032-before-1024.webp
    'eb2e1efe5f14ceab51fd551f78c15b46f22e4230f1546a60b326390a50121007',   // DISC-032-before-1536.webp
    'c0457073b141357e3669763a0b264c6cfb47dfce3fd30595c414be06eb75e45e',   // DISC-032-before-1536.jpg
    'ef0bfb0964b12dfe8e59eb870717c81b351d9ee23883c18fe1d69f74f470d142',   // DISC-032-possible-768.webp
    '13ae00e506e334068aa0d2fcf3f6d5b0c3c79043d95ac2b432bee76dfa0649d5',   // DISC-032-possible-1024.webp
    '5a2dcaedea5913e6fb63de61ad2d252a72be9cf795327235b3e0e0813455d75f',   // DISC-032-possible-1536.webp
    '32159a386d6adfc4bcb0110281446a8239cfed757505d08a51f7f8cd0c54e6f2',   // DISC-032-possible-1536.jpg
    '1b86269f66388e9295633935ce8f2af7d489fb4206ed9b965dd137ad20a7a733',   // DISC-032-og-1200x630.jpg
  ]),
  surfaces: ['discovery', 'library-card'],
};
/* PN-FDR-2026-10-29-PLOTART-LG (founder, 29 Oct 2026): the PlotArt Living Gallery composite. The room was
   generated with ChatGPT (prompt unavailable; the founder supplied a photograph of his own painting as the
   reference); the AI rendition of the painting was then replaced by the actual photograph of the painting.
   28 December 2026: the founder also approved this same image on A Home for Art. */
const FOUNDER_ATTESTED_PLOTART_LG = {
  decision: 'PN-FDR-2026-10-29-PLOTART-LG',
  sha256: new Set(['f4861333a80fda7f704fd3c57d0a2b8f18db589b8505eb11192ac05c08d8d0f9']),
  surfaces: ['plotart', 'discovery'],
};
/* PN-FDR-2026-11-03-PLOTART-MG (founder release authorisation, 3 Nov 2026): the PlotArt Mobile Gallery hero. The actual
   photograph of the founder's painting placed on the empty wall of PlotNua's own credentialed A Home for Art room.
   Pinned to this one file and the PlotArt surface only. */
const FOUNDER_ATTESTED_PLOTART_MG = {
  decision: 'PN-FDR-2026-11-03-PLOTART-MG',
  sha256: new Set(['2a14fdba5c714429e48308aaaa8d550ae4b388e43a0edd08c2f3853e05801b38']),
  surfaces: ['plotart'],
};
const FOUNDER_ATTESTED_FOUNDER_PORTRAIT = {
  /* Founder portrait (founder approval, 30 Oct 2026): an AI-edited portrait of the founder made with ChatGPT
     (gpt-image), shown once on each About page. Crop and resize only; never described as a photograph. */
  decision: 'PN-FDR-2026-10-30-FOUNDER-PORTRAIT',
  sha256: new Set(['63f976772704cd21001cb5cf2afb943d69d112a35b518ac4208e5f88a4be6d45']),
  surfaces: ['about', 'plotart'],
  /* CAPTION EXCEPTION (founder decision PN-FDR-2026-10-30-FOUNDER-PORTRAIT-CAPTION, Colin MacAulay, 30 Oct 2026):
     this one portrait carries no visible AI label; its only visible caption is the founder's name. In place of the
     visible label, P8 requires (a) the record to carry the same caption_exception, and (b) the image's alt text on
     every page to contain alt_disclosure. Pinned by SHA-256 above: no other image, artist photograph or third-party
     image can use it, and every other AI image still needs its visible label. The provenance stays AI_ILLUSTRATION. */
  caption_exception: {
    decision: 'PN-FDR-2026-10-30-FOUNDER-PORTRAIT-CAPTION',
    alt_disclosure: 'AI-edited portrait of Colin MacAulay',
  },
};
/* FOUNDER-ATTESTED CONTEXT · PLOTNUA SUPPLIER INVITATION (PN-FDR-2026-11-02-SUPPLIER-INVITE).
   The founder supplied the ChatGPT graphic and approved the Phase 1 build on 2 Nov 2026 (official logo,
   1200x630 preview card, page wording, AI disclosure). The prompt was not supplied and the credentials do
   not record conversation inputs, so the founder-attested form is the only truthful record. ONLY these
   three web encodings, and ONLY on the supplier-invitation surface (suppliers/invitation.html and its
   social preview). Not a way to declare future images. */
const FOUNDER_ATTESTED_SUPPLIER_INVITE = {
  decision: 'PN-FDR-2026-11-02-SUPPLIER-INVITE',
  sha256: new Set([
    '57b890f52042521d1910f875a1231d4f6bec59f28177b5aa930973bc390f71c1',   // plotnua-supplier-invitation-1200x630.jpg
    '593a3bc7b64b4ccbcef6349eb7a59fd7933164df7e9e472ebf4f9d5dadd061a8',   // invitation-garden-1254.webp
    '7e8dae37743a1e522ed6b4c6b1a05a65e11a0aadee2b8080df4e0892e40c288f',   // invitation-garden-800.webp
  ]),
  surfaces: ['supplier-invitation'],
};
/* FOUNDER-ATTESTED CONTEXT · THE H6 v7 DAYLIGHT HOMEPAGE HERO (PN-FDR-2026-11-09-H6V7-HOME, founder approval for
   production, 9 Nov 2026, provenance Option A). The two masters are the founder's ChatGPT images (gpt-image; OpenAI C2PA
   credentials, created 8 Nov 2026, trainedAlgorithmicMedia); prompts unavailable, reference inputs not recorded. The served
   files are masked layers and re-encodings that cannot carry the credential, so the founder-attested form is the only
   truthful record. ONLY these 22 files, and ONLY on the homepage (the four v1 sky maps were retired on 11 Nov 2026). Not a way to declare future images. */
const FOUNDER_ATTESTED_H6V7 = {
  decision: 'PN-FDR-2026-11-09-H6V7-HOME',
  sha256: new Set([
    '5660cf881d7a68118c539c02985560120135f0d9c3673d31d5cd5d0ec1c1f8dc',   // H6v7-before-1670.avif
    'bb1429075d13fbd1e6998c5f7552819ff2a89649baff22deeeee1ea9def3a0df',   // H6v7-before-1670.webp
    'd45768aeabfd9a6c928e6d335e283628e7b8e753408737ee9f3b7404d1b44e43',   // H6v7-before-960.avif
    'dd6c7956bcdb422dd44eb596ded9052d31ed9b1d87811cbb23156ce9a3e0cd0d',   // H6v7-before-960.webp
    '3936a2e36c29f4d38af0ccd62b54b009f4d1d062c52eb7049ccff836181d5250',   // H6v7-device-heatpump.webp
    'b52a71a4bf36cc6c3cb3cc50e20293585cab5cba26249d9ccfce91b8829506cb',   // H6v7-layer-borrowed-garden-1670.webp
    '681fddb550f82b6aef177672c0da071260c055ddca35010486b2902b2843188b',   // H6v7-layer-borrowed-garden-960.webp
    '68db25252ad046bdf78aaa622dce81191d521ff5527c32a87ccb0aee3d6d6d5b',   // H6v7-layer-garden-retreat-1670.webp
    'e2f6e6d413e4ee2fed7e99511b53a415fe95c3e50f3f74f803672069d65fc739',   // H6v7-layer-garden-retreat-960.webp
    '0f76917d447089247b53a575fbbf253dc48e34569a14fd9177d861d01147f017',   // H6v7-layer-garden-room-1670.webp
    'edeaef43deba06c2976302951fee4e8f74b6ed4ff2050f3fa58b470beaf253be',   // H6v7-layer-garden-room-960.webp
    'fdbaa72b805ca375bc9ff57ad6f8409b55d01a0b4293202d0598922cbe5cc4f9',   // H6v7-layer-garden-room-reflection-1670.webp
    'd2a40988de2232d71ad98e3d8b02d70fa312e36ab5c86275b08da650d242826c',   // H6v7-layer-garden-room-reflection-960.webp
    '208ef0dfd3370dcb3d5c30a0c39b816470fac499575bee47f65e157f70ebb52e',   // H6v7-layer-natural-swimming-pool-1670.webp
    '9125be94253cd29d07ac2078638b52c6e2b26906f9eac3aeaf30bb962b5788e3',   // H6v7-layer-natural-swimming-pool-960.webp
    '089cc5c11713f67eec775986cefa6c33588726f84a48e76b0142ca1073f9260f',   // H6v7-layer-power-station-1670.webp
    'e2a139e2897a7eea6ddf0229e781dc38fb5a39d62b58eac561b0fefa6c12b7ac',   // H6v7-layer-power-station-960.webp
    '05ff1541e4e4c23e2c4fd88bbe6bc5ac699f69f4403e26e12f1887287eab51c3',   // H6v7-layer-treehouse-1670.webp
    '5cb4f484dd8abd5f6f5e2af17dc12aaa64766207f96059f73edbc1da8bc08e67',   // H6v7-layer-treehouse-960.webp
    '30fb11ba35aeaebbc9e09294bc0fe2c0e348d777042c6ea678ddf97c4a0742c2',   // H6v7-water-pool-reflect.webp
    'd592d85556a26e9f72b15a7dad260363c73d6981e80ca9b97eea98671db95d56',   // H6v7-water-pool.webp
    '741fe24ac1d9d1a29e55f1f5361834b21b1bfd893895d13bb3f74f37a912672d',   // H6v7-water-tub.webp
  ]),
  surfaces: ['homepage'],
};
/* PN-FDR-2026-11-08-DISC037-HERO (founder, 8 Nov 2026, Stage 11C release authorisation): the DISC-037 Stage 11 hero
   pair, two views split from one AI-generated two-panel composite with the labels removed, supplied without content
   credentials. The founder confirms ChatGPT image generation; the editing history is not independently verified and
   the prompt, generation date, label-removal tool and any reference inputs are not recorded. Founder-attested form. ONLY these two masters, ONLY on the discovery page and its Library card (Stage 11D); their copies are
   recorded derivatives. Not a way to declare future images. */
const FOUNDER_ATTESTED_DISC037_HERO = {
  decision: 'PN-FDR-2026-11-08-DISC037-HERO',
  sha256: new Set([
    '3c653de3367f6868a416797dfa1391b592fd4e23039e24bd2a613e49b0633e84',   // DISC-037-01-BEFORE-WIDE-MASTER.png
    '8f85339993dbb2d01477f26655944fa79834f1ed3ae030a5ccd986b6f6de54b9',   // DISC-037-02-POSSIBLE-WIDE-MASTER.png
  ]),
  surfaces: ['discovery', 'library-card'],   // Stage 11D (founder, 10 Nov 2026): the Library card shows the POSSIBLE
};
/* CAPTION EXCEPTION · ORIGINAL ART. FOR EVERYONE. CAMPAIGN POSTER (founder decision PN-FDR-2026-12-03-OAFE-POSTER-CAPTION,
   Colin MacAulay, 3 Dec 2026, 09:49). The campaign's branding graphic -- not an artist's artwork and not a representation of
   one -- carries no visible "AI-generated illustration" caption on the campaign teaser page. Everything else stays: the master
   is published byte-for-byte with its signed OpenAI C2PA credential, its record stays AI_ILLUSTRATION (origin C2PA_EMBEDDED),
   its two WebP copies stay hash-bound derivatives, and the alt text on every page discloses the AI generation. Pinned to this
   one master by SHA-256 and to the PlotArt surface only: no other image -- artwork, artist photograph, illustration or
   third-party image -- can use it, and every other AI image still needs its visible label. Its P5 declaration is unchanged
   (the C2PA origin branch is checked before any pinned form). */
const FOUNDER_ATTESTED_OAFE_POSTER = {
  decision: 'PN-FDR-2026-12-03-OAFE-POSTER-CAPTION',
  sha256: new Set(['4ac85b733014aacdc2d0a1e89d778ba2d76fe3619e532bb629057f9f8a7473c1']),   // original-art-for-everyone.png
  surfaces: ['plotart'],
  caption_exception: {
    decision: 'PN-FDR-2026-12-03-OAFE-POSTER-CAPTION',
    alt_disclosure: 'AI-generated campaign graphic',
  },
};
const FOUNDER_ATTESTED_ALL = [FOUNDER_ATTESTED_OAFE_POSTER, FOUNDER_ATTESTED_DISC037_HERO, FOUNDER_ATTESTED_GRP, FOUNDER_ATTESTED_H6, FOUNDER_ATTESTED_DISC031, FOUNDER_ATTESTED_DISC033, FOUNDER_ATTESTED_DISC032, FOUNDER_ATTESTED_PLOTART_LG, FOUNDER_ATTESTED_PLOTART_MG, FOUNDER_ATTESTED_FOUNDER_PORTRAIT, FOUNDER_ATTESTED_SUPPLIER_INVITE, FOUNDER_ATTESTED_H6V7];
const attestedFor = h => FOUNDER_ATTESTED_ALL.find(x => x.sha256.has(String(h)));
/* FOUNDER POLICY EXCEPTION · ONE REFERENCE-BASED AI ILLUSTRATION ON ONE PRODUCT CARD
   (PN-FDR-2026-12-16-CABIN17-AI-CARD, founder decision 16 Dec 2026; governance/PN-FDR-2026-12-16-CABIN17-AI-CARD.md).
   The founder overrode, for this one image only, the rules that an AI illustration never reaches a product card
   (P7), never depicts a named product or uses a supplier's image as reference (P6), never sits beside a supplier's
   name (P10), and carries a register label (P8). It is pinned to ONE file by SHA-256, ONE asset path, ONE Atlas
   product, ONE page and ONE caption. It records the reference truthfully (founder-stated: Atlas asset
   recIlZdLa4xYl01Y6, Concept Modular's own image) and the supplier permission truthfully (NOT granted). It grants
   no permission (P11 unchanged), opens product-card to no other image, and names no other organisation. A changed
   file, path, product, page or caption fails closed. */
const FOUNDER_EXCEPTION_CABIN17 = Object.freeze({
  decision: 'PN-FDR-2026-12-16-CABIN17-AI-CARD',
  sha256: '517a9dfd577375f8b78d2031e360fadec8ed95316e28f2a18be8ab530f336e09',
  asset: 'assets/img/517a9dfd577375f8.png',
  product_id: 'recQ5bWFXPQlaTVkN',
  reference_asset: 'recIlZdLa4xYl01Y6',
  organisation: 'Concept Modular',
  surfaces: ['product-card'],
  page: 'your-plot.html',
  caption: 'AI illustration of this model. Supplier-approved imagery pending.',
});
// Individually pinned illustrations authorised for the Modern €30,000+ shortlist.
const FOUNDER_MODERN_CARD_DECISION = 'PN-FDR-2026-12-16-MODERN-GARDEN-ROOM-AI-CARDS';
const FOUNDER_MODERN_CARDS = [
  {
    "sha256": "118100ec58737f81897ddacb583c11b5bbf987519ccce6d075f039d0a26c3c89",
    "asset": "assets/img/118100ec58737f81.png",
    "product_id": "recompzydsCVirAt1",
    "reference_asset": "https://www.shomera.ie/Contemporary-M14.jpg",
    "organisation": "Shomera",
    "caption": "AI illustration of the Shomera 14. Supplier-approved imagery pending."
  },
  {
    "sha256": "b96c8bad092cfc38b3106615cfb26a40a2b17d08f859e3fd52eba2ede51151f4",
    "asset": "assets/img/b96c8bad092cfc38.png",
    "product_id": "recbwAaAUFUWj5OvT",
    "reference_asset": "https://modularhouse.ie/resource/garden-room/garden-room1.png",
    "organisation": "Modular House",
    "caption": "AI illustration of this model. Supplier-approved imagery pending."
  }
].map(card => ({
  ...card, decision: FOUNDER_MODERN_CARD_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
const FOUNDER_MID_BUDGET_DECISION = "PN-FDR-2026-12-17-MID-BUDGET-GARDEN-ROOM-CONCEPTS";
const FOUNDER_MID_BUDGET_CARDS = [
  {
    "sha256": "443e2ec35a73eb449681244397801859de85f57fbd3973a26bcb436a90b179d2",
    "asset": "assets/img/443e2ec35a73eb44.webp",
    "product_id": "recCeS3wKxXtuJ6Er",
    "organisation": "SIPS-House",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "7e4b54e8b5782884ef7b5ce17224303f30a12dbcc4d31748f8ca3d1a171575dc",
    "asset": "assets/img/7e4b54e8b5782884.webp",
    "product_id": "rectk6hnN6eQRZ0rZ",
    "organisation": "TeachNua Modular Living",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "7322b40379a9217aed40942ad6634946dba695ac1cf13fec1b813f954e3cafee",
    "asset": "assets/img/7322b40379a9217a.webp",
    "product_id": "recN0bJ1hnq0gaZ2R",
    "organisation": "East Coast Carpentry",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "c54ff25e413b6ae72c4d5b1aeebf79db5724d9fdb7f19881cd8034461ae4877d",
    "asset": "assets/img/c54ff25e413b6ae7.webp",
    "product_id": "recMklMPlZN6DAmwc",
    "organisation": "East Coast Carpentry",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "d56fece02d2a5a1f91e92e510bb3ef3d1cd82d38285225eae5711ca510f4f4d4",
    "asset": "assets/img/d56fece02d2a5a1f.webp",
    "product_id": "rec0lmoob3jo4FfNg",
    "organisation": "Concept Modular",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  }
].map(card => ({
  ...card, decision: FOUNDER_MID_BUDGET_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
const FOUNDER_COVERAGE_DECISION = "PN-FDR-2026-12-17-GARDEN-ROOM-COVERAGE-CONCEPTS";
const FOUNDER_COVERAGE_CARDS = [
  {
    "sha256": "c42f5b222da8e843ba11bdd5e92c1b9a7d7964b918fd5f48a1130d936f667674",
    "asset": "assets/img/c42f5b222da8e843.webp",
    "product_id": "recyZV6ZptbMTyXvC",
    "organisation": "Steeltech Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "739aa0c290bc4137ed97db3e5698997b477c5ac90d7dc7c8d1809ccb7e1c90aa",
    "asset": "assets/img/739aa0c290bc4137.webp",
    "product_id": "rechrLK9CR0ukDXrY",
    "organisation": "East Coast Carpentry",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "6edf28bcf8c68a85205eb0ba46f4fe34ad42a66f0dfe3ee74891168ca5658a88",
    "asset": "assets/img/6edf28bcf8c68a85.webp",
    "product_id": "recagT4dAtSxxdqv4",
    "organisation": "Adman Steel Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "ac8b3e5b50ba62a023222952b0aac7c9e1af3df7f299159f70cf0437d05565b1",
    "asset": "assets/img/ac8b3e5b50ba62a0.webp",
    "product_id": "recuyH8VrmIzd3zxC",
    "organisation": "All In One Cabins",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "6c07d2338c2c56683c64f199f4e3cef20a1030fd545e1f6446702f8adee65fb8",
    "asset": "assets/img/6c07d2338c2c5668.webp",
    "product_id": "recMoOtahhXPEK7xM",
    "organisation": "Steeltech Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "045ca6ce5ffeef80dd452dff0d71cb4d2cb4b65c4a7260d2796b10c9fefb41e2",
    "asset": "assets/img/045ca6ce5ffeef80.webp",
    "product_id": "recUpbnPlPJO7N2wa",
    "organisation": "Adman Steel Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "e5afa88a36f7db775ab1f4e1de9258893685d7de982626c27c87efef16ac3c34",
    "asset": "assets/img/e5afa88a36f7db77.webp",
    "product_id": "recfFcnNP9ZV4BcVW",
    "organisation": "Garden Rooms",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "7a30f666bc4246629213eeec4daa249cac314250b5e0c914f2b67fd4254b02cf",
    "asset": "assets/img/7a30f666bc424662.webp",
    "product_id": "recXi7u4Hv7tTcB80",
    "organisation": "Adman Steel Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  }
].map(card => ({
  ...card, decision: FOUNDER_COVERAGE_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
/* PN-FDR-2026-12-18-MODERN-10K-20K-CONCEPTS (Colin MacAulay, 18 Dec 2026): three OpenAI ImageGen
   originals for the Modern €10,000–€20,000 shortlist, for makers that are not Atlas records. Pinned by
   the WebP derivative's SHA-256, path, product key (never an Atlas id), organisation, surface, page and
   caption, with an empty reference_inputs. Opens product-card to no other image.
   Record: governance/PN-FDR-2026-12-18-MODERN-10K-20K-CONCEPTS.md. */
const FOUNDER_M1020_DECISION = "PN-FDR-2026-12-18-MODERN-10K-20K-CONCEPTS";
const FOUNDER_M1020_CARDS = [
  {
    "sha256": "25ed049c5822815bd235e8d46a518ac65b6ce650fb5ed0b0a6fa7cfa967e416c",
    "asset": "assets/img/25ed049c5822815b.webp",
    "product_key": "shed-factory-ultimate-omg-16x10",
    "organisation": "Shed Factory Ireland",
    "caption": "AI illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "75351309b993a9bb70b6b514fc83a06189792d419e78e1db7b45ed38fe8bbac3",
    "asset": "assets/img/75351309b993a9bb.webp",
    "product_key": "steelframe-garden-room",
    "organisation": "SteelFrame Design & Build",
    "caption": "AI illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "9f0efb134742832e54f40cbf9a3e4f0bb62f911bad688258594868105ad2fa84",
    "asset": "assets/img/9f0efb134742832e.webp",
    "product_key": "loghouse-glamping-pod-4x6",
    "organisation": "Loghouse",
    "caption": "AI illustration. Design details may vary. Supplier-approved imagery pending."
  }
].map(card => ({
  ...card, product_id: null, decision: FOUNDER_M1020_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
const FOUNDER_LOGHOUSE_DECISION = "PN-FDR-2026-12-18-LOGHOUSE-CONCEPTS";
const FOUNDER_LOGHOUSE_CARDS = [
].map(card => ({
  ...card, decision: FOUNDER_LOGHOUSE_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
/* PN-FDR-2026-12-18-MODERN-STUDIO-SPROUT-CONCEPTS (Colin MacAulay, 18 Dec 2026): two OpenAI ImageGen
   concept illustrations for two Atlas product cards (Sprout Pod 3.0 x 2.0 m; Modular House, The Studio 25 m2),
   approved by the exact SHA-256 of each WebP. Pinned like the other original-concept decisions: file, path,
   Atlas product id, organisation, product-card on your-plot.html, exact caption, empty reference_inputs and
   supplier permission NOT_GRANTED. Record: governance/PN-FDR-2026-12-18-MODERN-STUDIO-SPROUT-CONCEPTS.md. */
const FOUNDER_STUDIO_SPROUT_DECISION = "PN-FDR-2026-12-18-MODERN-STUDIO-SPROUT-CONCEPTS";
const FOUNDER_STUDIO_SPROUT_CARDS = [
  {
    "sha256": "3af1e311f4391db49679a882801c941cd02e162dc79dd23ad718c1eb7eb741a6",
    "asset": "assets/img/3af1e311f4391db4.webp",
    "product_id": "recJSRoTiZ7nXLGOq",
    "organisation": "Sprout Pod",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "99033b3a0d445c1779606c6f96b97d49ff466452daadb30d82375d66e1dcd95b",
    "asset": "assets/img/99033b3a0d445c17.webp",
    "product_id": "recbwAaAUFUWj5OvT",
    "organisation": "Modular House",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  }
].map(card => ({
  ...card, decision: FOUNDER_STUDIO_SPROUT_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
/* PN-FDR-2026-12-18-MODERN-ALL-BANDS-CONCEPTS (Colin MacAulay, 18 Dec 2026): 14 OpenAI ImageGen illustrations for the
   Modern Garden Rooms cards across all five budget choices, generated in ChatGPT from TEXT PROMPTS ONLY (no image
   inputs). Each record carries its generation prompt from generation-prompts.json (matched by original filename) in
   the standard recorded-prompt form for original concepts. Each card is pinned by the WebP's SHA-256, path, Atlas id or product key, the original PNG's SHA-256 (whose own C2PA
   credential records trainedAlgorithmicMedia), product-card on your-plot.html, exact caption, empty reference_inputs
   and supplier permission NOT_GRANTED. Not a way to declare future images.
   Record: governance/PN-FDR-2026-12-18-MODERN-ALL-BANDS-CONCEPTS.md.
   19 Dec 2026: 13 remain. loghouse-eco-5x3-rendered was withdrawn by the founder (it showed a pitched roof; the
   supplier's photographs show a flat roof): governance/PN-FDR-2026-12-19-LOGHOUSE-5X3-WITHDRAWN.md. */
const FOUNDER_ALLBANDS_DECISION = "PN-FDR-2026-12-18-MODERN-ALL-BANDS-CONCEPTS";
const FOUNDER_ALLBANDS_CARDS = [
  {
    "sha256": "cf347e9ea80ed8ede0a879eb6595f0637751543d421d6caad4b4deb597c05ed7",
    "asset": "assets/img/cf347e9ea80ed8ed.webp",
    "original_sha256": "e63cc99d737a08f43c1e4c15f5dbe8ce45fea93f94c990d02c148671fd52a00a",
    "product_key": "sprout-pod-5x3-anthracite",
    "organisation": "Sprout Pod",
    "caption": "AI illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "2a755767bf660740e49f1d34c50b20dd90ae9108580e655470e84e392998f6af",
    "asset": "assets/img/2a755767bf660740.webp",
    "original_sha256": "709a8ace9b0993a0d0d584a9d7eb7868ed1639928a6d04c4cd373a6cf28683a8",
    "product_id": "recompzydsCVirAt1",
    "organisation": "Shomera",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "7673a0789fcdfee0ac4e43a6bf5ec0275ffbbbb6df9d80c7e2c74cb1066e72c9",
    "asset": "assets/img/7673a0789fcdfee0.webp",
    "original_sha256": "bec9468bb16a013c0ef6ad7ecb82891fdc854a994c2e0a47cbf2abc3af8cabf0",
    "product_id": "recQ5bWFXPQlaTVkN",
    "organisation": "Concept Modular",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "588161bf1408c905857a5effff1734378666897a187d099604efb8615dd97e32",
    "asset": "assets/img/588161bf1408c905.webp",
    "original_sha256": "b8476e39b08f6be08a7e62948a7f09304bde0feaa25d9658c748eccff42a8fc1",
    "product_id": "recyZV6ZptbMTyXvC",
    "organisation": "Steeltech Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "8fdd4917a112830983d5f9747d37c1f9ddae0d9852b40e629c52947dfffa36b4",
    "asset": "assets/img/8fdd4917a1128309.webp",
    "original_sha256": "68a63ce0198f2a9e01c7678887b61eb4c5ed3680a40ed64c159d98fd24328052",
    "product_key": "shed-factory-ultimate-omg-16x10",
    "organisation": "Shed Factory Ireland",
    "caption": "AI illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "86bde28ebad14031de062403493b650c1bc4a0a4769a773565d3d8f3b38b3394",
    "asset": "assets/img/86bde28ebad14031.webp",
    "original_sha256": "d4a040d95791cd82aa6b6e489b02a035ab4182a41a43a6f8c30ea9d9b70ebe95",
    "product_key": "steelframe-garden-room",
    "organisation": "SteelFrame Design & Build",
    "caption": "AI illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "b476191504a9c5b4eea7c088753a56e394a1e0a1a7a8c5755c20fce36612da79",
    "asset": "assets/img/b476191504a9c5b4.webp",
    "original_sha256": "0b2f6cf1586304b9c45b7ff142f40ba8e956f33d1c84a8ac8f2ad43cb2a4cb73",
    "product_key": "loghouse-glamping-pod-4x6",
    "organisation": "Loghouse",
    "caption": "AI illustration. Design details may vary. Supplier-approved imagery pending."
  }
].map(card => ({
  ...card, ...(card.product_key ? { product_id: null } : {}), decision: FOUNDER_ALLBANDS_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
/* PN-FDR-2026-12-18-MODERN-HELD-FIVE-CONCEPTS (Colin MacAulay, 18 Dec 2026): corrected OpenAI ImageGen illustrations
   for the Modern cards held from the all-bands release, generated from TEXT PROMPTS ONLY (generation-prompts.json in
   modern-garden-rooms-held-five). Pinned like FOUNDER_ALLBANDS_CARDS: WebP and original SHA-256, path, Atlas id,
   product-card on your-plot.html, exact caption, empty reference_inputs, permission NOT_GRANTED.
   Record: governance/PN-FDR-2026-12-18-MODERN-HELD-FIVE-CONCEPTS.md. */
const FOUNDER_HELDFIVE_DECISION = "PN-FDR-2026-12-18-MODERN-HELD-FIVE-CONCEPTS";
const FOUNDER_HELDFIVE_CARDS = [
  {
    "sha256": "b620cbca1f559f4d53c35ef7f5c7cc92a58b5ecd89a7228fc6e4f8e4c345a03f",
    "asset": "assets/img/b620cbca1f559f4d.webp",
    "original_sha256": "db84dc27348793ac7b27384e0344160b17b8f09f4a7917843794899704791b28",
    "product_id": "recagT4dAtSxxdqv4",
    "organisation": "Adman Steel Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "814376cef75bf8ac180468604a73713eb317248a196031a897211018a73b0441",
    "asset": "assets/img/814376cef75bf8ac.webp",
    "original_sha256": "fe1b9f7527af37fa66b2cbc80d9a347eb50dff50b7239f5ab531b69e0c9af9b0",
    "product_id": "recXi7u4Hv7tTcB80",
    "organisation": "Adman Steel Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "8591e7dccae969a1c3f7522f9a44a4b4b9d973f4bbfed27ff403b07ed9e24387",
    "asset": "assets/img/8591e7dccae969a1.webp",
    "original_sha256": "62f8085a842dc898b93c80e63adf426b3622ef3f8e2aa4b074e83634b2f746c7",
    "product_id": "recUpbnPlPJO7N2wa",
    "organisation": "Adman Steel Sheds",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  }
].map(card => ({ ...card, decision: FOUNDER_HELDFIVE_DECISION, surfaces: ['product-card'], page: 'your-plot.html' }));
/* PN-FDR-2026-12-20-MODERN-IMAGE-BATCH-1 (Colin MacAulay, 20 Dec 2026): OpenAI ImageGen illustrations from image
   batch 1, generated from TEXT PROMPTS ONLY (prompts_1.json) and approved after review against the product evidence.
   Pinned like FOUNDER_HELDFIVE_CARDS: WebP and original SHA-256, path, Atlas id or card key, product-card on
   your-plot.html, exact caption, empty reference_inputs, permission NOT_GRANTED. The compact Sprout Pod original
   (exec-26eae1cc) is NOT pinned: its prompt (3 x 3 or 3 x 2) is unconfirmed.
   Record: governance/PN-FDR-2026-12-20-MODERN-IMAGE-BATCH-1.md. */
const FOUNDER_BATCH1_DECISION = "PN-FDR-2026-12-20-MODERN-IMAGE-BATCH-1";
const FOUNDER_BATCH1_CARDS = [
  {
    "sha256": "d9556d177f20e1d707ae5d091299c5cdb3a4baf9f2ef5bb6d3069f623479f9ab",
    "asset": "assets/img/d9556d177f20e1d7.webp",
    "original_sha256": "446c107ce951f9adf56119f8759eaad56ae7c09ef0526d79890573d34326d1ed",
    "product_id": "recGGEJJyaWnXwpfY",
    "organisation": "Loghouse",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  },
  {
    "sha256": "8115c15e8df0b17f0e57f2b7a8264a9206c738d15f9700b7f1ff6e818cd67173",
    "asset": "assets/img/8115c15e8df0b17f.webp",
    "original_sha256": "b6d580460b85a0fe7d5689c8df7ef51005fdb9afe9dcb028a764e89fb09f33e7",
    "product_key": "sprout-pod-6x3-anthracite",
    "organisation": "Sprout Pod",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."
  }
].map(card => ({
  ...card, ...(card.product_key ? { product_id: null } : {}), decision: FOUNDER_BATCH1_DECISION, surfaces: ['product-card'], page: 'your-plot.html',
}));
/* PN-FDR-2026-12-20-SHEDIE-COMPACT-1-9X2 (Colin MacAulay, 20 Dec 2026): founder-approved OpenAI ImageGen illustration for the Shed.ie
   1.9 x 2 m Garden Room card only (Atlas recrZuGDCLuEY9w70). Pinned like FOUNDER_BATCH1_CARDS.
   Record: governance/PN-FDR-2026-12-20-SHEDIE-COMPACT-1-9X2.md. */
const FOUNDER_SHEDIE_COMPACT_DECISION = "PN-FDR-2026-12-20-SHEDIE-COMPACT-1-9X2";
const FOUNDER_SHEDIE_COMPACT_CARDS = [
  {
    "sha256": "d3ad6d7506b63cd2ec33363670c6d5b96d70d1cd5f06e3b1ba452c84e8ca9c91",
    "asset": "assets/img/d3ad6d7506b63cd2.webp",
    "original_sha256": "7d34f3c06fba966e2d1ed4ec4c3a5991ddbd3772ff721063353c125739aa0783",
    "product_id": "recrZuGDCLuEY9w70",
    "organisation": "Shed.ie",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.",
    "ai_inputs": ["exec-f8c23c68-58b6-4ad8-a9c2-b862d843ad33.png (AI-generated prior draft by PlotNua, sha256 0930a49f3b0ce565f348cc15fc347d7f38fb465c1742cb4c9f21cc7004832fe2; not a supplier photograph)"]
  }
].map(card => ({ ...card, decision: FOUNDER_SHEDIE_COMPACT_DECISION, surfaces: ['product-card'], page: 'your-plot.html' }));
/* PN-FDR-2026-12-20-MYMODULAR-GARDEN-ROOM-6-2 (Colin MacAulay, 20 Dec 2026): founder-approved OpenAI ImageGen illustration for the MyModular
   Garden Room 6.2 card only (Atlas recjCt5vi3lQI51az), an edit of PlotNua's own AI draft (ai_inputs). Pinned like
   FOUNDER_SHEDIE_COMPACT_CARDS. Record: governance/PN-FDR-2026-12-20-MYMODULAR-GARDEN-ROOM-6-2.md. */
const FOUNDER_MYMODULAR_62_DECISION = "PN-FDR-2026-12-20-MYMODULAR-GARDEN-ROOM-6-2";
const FOUNDER_MYMODULAR_62_CARDS = [
  {
    "sha256": "fcb8dc9c8a8b868259286da756b8255632b3cea02f02e5f00084b35afaf56487",
    "asset": "assets/img/fcb8dc9c8a8b8682.webp",
    "original_sha256": "6cef8df4c7659810665e0a464ba413add53a841e3c4b784f8b8a34be083dcdaf",
    "product_id": "recjCt5vi3lQI51az",
    "organisation": "MyModular",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.",
    "ai_inputs": ["exec-33f19604-5419-4f9c-bd82-566df535818d.png (AI-generated prior draft by PlotNua, sha256 a13d49032ded78731681c90a0bba0a0db2e5b7bc5f8dc48d3d420472a2ae09ee; not a supplier photograph)"]
  }
].map(card => ({ ...card, decision: FOUNDER_MYMODULAR_62_DECISION, surfaces: ['product-card'], page: 'your-plot.html' }));
/* PN-FDR-2026-12-20-MODULAR-SOLUTIONS-OFFICE-4X2-3 (Colin MacAulay, 20 Dec 2026): founder-approved OpenAI ImageGen illustration for the Modular
   Solutions 4 x 2.3 m office card only (Atlas rec5JjZcCvvHUER5p), an edit of PlotNua's own AI draft (ai_inputs).
   Record: governance/PN-FDR-2026-12-20-MODULAR-SOLUTIONS-OFFICE-4X2-3.md. */
const FOUNDER_MODSOL_4X23_DECISION = "PN-FDR-2026-12-20-MODULAR-SOLUTIONS-OFFICE-4X2-3";
const FOUNDER_MODSOL_4X23_CARDS = [
  {
    "sha256": "0efb467d202d3f26f303f88f973c06cd8c6e0fad90680bc22ea29c0f241eabac",
    "asset": "assets/img/0efb467d202d3f26.webp",
    "original_sha256": "7a885a58d024c1bdaa345f0b37219cb1fea5d4e00544d1718c3d4c1a9b53df8e",
    "product_id": "rec5JjZcCvvHUER5p",
    "organisation": "Modular Solutions",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.",
    "ai_inputs": ["exec-e52730bb-fe81-439d-85dd-64dce237737b.png (AI-generated prior draft by PlotNua, sha256 b9dc47b789fdd2e83b60cb574edd7cd4139848b65e50e02b308a80a69cc78890; not a supplier photograph)"]
  }
].map(card => ({ ...card, decision: FOUNDER_MODSOL_4X23_DECISION, surfaces: ['product-card'], page: 'your-plot.html' }));
/* PN-FDR-2026-12-20-CONTAIN-YOURSELF-20X8 (Colin MacAulay, 20 Dec 2026): founder-approved OpenAI ImageGen illustration for the Contain Yourself 20 x 8 ft office card only
   (Atlas recerG20eefrISl2y), an edit of PlotNua's own AI draft (ai_inputs). Record: governance/PN-FDR-2026-12-20-CONTAIN-YOURSELF-20X8.md. */
const FOUNDER_CONTAIN_20X8_DECISION = "PN-FDR-2026-12-20-CONTAIN-YOURSELF-20X8";
const FOUNDER_CONTAIN_20X8_CARDS = [
  {
    "sha256": "838b248ba8757459f72bd5e4c587f71eda4a7dbfec59f5f6b912128f35727986",
    "asset": "assets/img/838b248ba8757459.webp",
    "original_sha256": "6732c410fc57944da76eea14ea4d3e9a5bf9d11ae7716a89fc36b08e7e5449e1",
    "product_id": "recerG20eefrISl2y",
    "organisation": "Contain Yourself",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.",
    "ai_inputs": ["exec-aabcdbbb-41c3-4b6d-98df-252ef34259cb.png (AI-generated prior draft by PlotNua, sha256 4ed799580fb4621088eddca148592feb7824c3268220dcdff5d17e9f71229834; not a supplier photograph)"]
  }
].map(card => ({ ...card, decision: FOUNDER_CONTAIN_20X8_DECISION, surfaces: ['product-card'], page: 'your-plot.html' }));
/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1 (Colin MacAulay, 22 Dec 2026): nine founder-approved OpenAI ImageGen illustrations, each
   on its own building's Living in the Garden gallery listing only (six Garden Rooms, three Garden Homes; temporary until a
   verified supplier image is cleared). Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1.md;
   machine-readable use pinned below (LG_B1_FILE).
   23 Dec 2026: 8 remain. H2 (Van XL Family Timber Cabin, recPRGtH0ycJzbxYw, ee564ebdf2bc1aba.webp) was withdrawn by the founder
   because it materially differs from the supplier's published exterior; the record, pin and file are removed and the listing is
   text-only: governance/PN-FDR-2026-12-23-VAN-XL-WITHDRAWN.md. */
const FOUNDER_LG_BATCH1_DECISION = "PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1";
const FOUNDER_LG_BATCH1_CARDS = [
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH1_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2 (Colin MacAulay, 22 Dec 2026): four founder-approved OpenAI ImageGen illustrations (B1, B2,
   B5, B6), each on its own Garden Rooms building's Living in the Garden gallery listing only; temporary until a verified supplier image
   is cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2.md; use pinned below (LG_B2_FILE). */
const FOUNDER_LG_BATCH2_DECISION = "PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2";
const FOUNDER_LG_BATCH2_CARDS = [
  {"sha256": "f3616077b792390ad93752b974923a7efdd84171973ab42b4b78231474efc7b4", "asset": "assets/img/f3616077b792390a.webp", "original_sha256": "5c55a4aebd48124f1da2f40652d9929332ffbd86490daff73948fe7a51120437", "product_id": "rectLIGqPbuuTcz1f", "organisation": "Total Garden Rooms", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH2_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2C (Colin MacAulay, 22 Dec 2026): two founder-approved OpenAI ImageGen illustrations (B7 v2 Waltons Classic,
   B8 v3 Sweden C), each on its own building's Living in the Garden gallery listing only (one Garden Rooms, one Garden Homes); temporary
   until a verified supplier image is cleared. Text prompts only, no image inputs. Green Retreats G2 held. Record:
   governance/PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2C.md. */
const FOUNDER_LG_BATCH2C_DECISION = "PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2C";
const FOUNDER_LG_BATCH2C_CARDS = [
  {"sha256": "5f3fd7cd74c3d4d662f0faa8d8f6383dbc4eb27e0fa29130d328559b720ebedd", "asset": "assets/img/5f3fd7cd74c3d4d6.webp", "original_sha256": "6d93cdd503dabe28dffff957a708ebc75c526bfecc1863d5b78e134a2099c8c7", "product_id": "recwjSM2Fzqi1ZWB3", "organisation": "Waltons", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []},
  {"sha256": "923057eb980c3c4734400cd2f73d3541d48acd80ab6788ed0358eb5ff31e5985", "asset": "assets/img/923057eb980c3c47.webp", "original_sha256": "b8a19b57db91a267f15a7e57eacaec3efea7e239e59f1a2b97cbf5a3c1b2ad8e", "product_id": "recxZcEXwgG0z2Oj8", "organisation": "Hansa24 Group", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH2C_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-3 (Colin MacAulay, 22 Dec 2026): four founder-approved OpenAI ImageGen illustrations (C1 Lugarde Antwerp, C4 X-Gen
   X-Cosmo, C3 Koto Niwa v3, C5 Osses Model XII v3), each on its own building's Living in the Garden gallery listing only (Garden
   Rooms); temporary until a verified supplier image is cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-3.md. */
const FOUNDER_LG_BATCH3_DECISION = "PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-3";
const FOUNDER_LG_BATCH3_CARDS = [
  {"sha256": "bb2d62b423256a85f4b82c913a427fb387929c7f2da3006bb7ed7d0cccedbd6d", "asset": "assets/img/bb2d62b423256a85.webp", "original_sha256": "ea0425f9b0e8ae92fb22397040b1d10cdb2cdb6c3e1915122baf3375ddee3920", "product_id": "rec4Ze6W85ZIfsAMp", "organisation": "Lugarde", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []},
  {"sha256": "929b0daa410782c0254778d64c9441e7a1c287ba489a8bc251137a5a1272af82", "asset": "assets/img/929b0daa410782c0.webp", "original_sha256": "8f1483b0550a9f5e722ad9b32f6a1b09aaf437bff50340f8faf6a6d11385e17a", "product_id": "recNxBcnoVpaO4u4o", "organisation": "X-Gen Homes", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []},
  {"sha256": "f726e617622187b49822828a0df52abca3ad53112eafc073d80ccbf6883b8a24", "asset": "assets/img/f726e617622187b4.webp", "original_sha256": "347ba40f5a4cb4b47c25db46a979039e725950fd10baedada1bdd8f331e348a7", "product_id": "rec63ZXToYnHjdZTk", "organisation": "Koto", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []},
  {"sha256": "61b209e0c15e3d35249685c8859f5bb79bdef1ab1b3edd1ba68c2d27d2927d89", "asset": "assets/img/61b209e0c15e3d35.webp", "original_sha256": "b497adc095a1957d1f7e3fd1cf9b70eab0b6d312458ef1ac7e4e489d75de6741", "product_id": "recFsExBA8KV2lgXo", "organisation": "Osses Group", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH3_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-22-LIVING-GARDEN-C6-NOVA (Colin MacAulay, 22 Dec 2026): one founder-approved OpenAI ImageGen illustration (C6 Nova v4) on its own building's
   Living in the Garden gallery listing only (Garden Rooms); temporary until a verified supplier image is cleared. Text prompt only,
   no image inputs. Record: governance/PN-FDR-2026-12-22-LIVING-GARDEN-C6-NOVA.md. */
const FOUNDER_LG_C6_DECISION = "PN-FDR-2026-12-22-LIVING-GARDEN-C6-NOVA";
const FOUNDER_LG_C6_CARDS = [
  {"sha256": "5f6a8091d78673ee19b4f26dfb7eb04d9eccb7a6ec43f9abba7a7796fc772d6f", "asset": "assets/img/5f6a8091d78673ee.webp", "original_sha256": "817bc520d6c725943280df938504c62b50eb3289bff8fc79157a608824b64e59", "product_id": "recyMjzPUzBOvXD7Q", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_C6_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-4 (Colin MacAulay, 23 Dec 2026): two founder-approved OpenAI ImageGen illustrations (Batch 4, text-only regenerations:
   Lasita Maja Brava, Garden Office Solutions 12.5 m²) on their own buildings' Living in the Garden gallery listings only (Garden Rooms);
   temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-4.md. */
const FOUNDER_LG_BATCH4_DECISION = "PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-4";
const FOUNDER_LG_BATCH4_CARDS = [
  {"sha256": "3fa8c2b9ec9eb295fc0fc9a7e89af734efd1719342d1fe11c353e7f402b07e0c", "asset": "assets/img/3fa8c2b9ec9eb295.webp", "original_sha256": "a816de7e9a5158cd1c6e0c354279686c8bd3fa18bfd1a457fcbb685b64b345a2", "product_id": "rec8F9RgkYuSmG5OH", "organisation": "Lasita Maja", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []},
  {"sha256": "226ea9ea2942408273b106682d5a7e7e67a3134b94ab554b1bc2d6f37b2aa363", "asset": "assets/img/226ea9ea29424082.webp", "original_sha256": "470bc62a080e0aa0dc702ac2a1d99a83e521007ce002dec756cf98e52d81fdd5", "product_id": "recKHXaApIugjOKti", "organisation": "Garden Office Solutions", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH4_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-5 (Colin MacAulay, 23 Dec 2026): two founder-approved OpenAI ImageGen concept illustrations (Batch 5, one possible configuration:
   Ballyfree Garden Sheds Garden Room, Oeco Music Room) on their own buildings' Living in the Garden gallery listings only (Garden Rooms);
   temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-5.md. */
const FOUNDER_LG_BATCH5_DECISION = "PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-5";
const FOUNDER_LG_BATCH5_CARDS = [
  {"sha256": "b425c5b775881e56fdfc66327a0fb6d0a8d6fa6410ecff223761fc5c4c353b25", "asset": "assets/img/b425c5b775881e56.webp", "original_sha256": "6d0f0522260142856c5e34afd4dd15cae7d2b4c7b6387f2b567853dfdbdef58e", "product_id": "recD12mXzhW3zEo1K", "organisation": "Ballyfree Garden Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "f0eacd7da69bd5e45e2b9a1b2461abb15343348921cee0a25101103078815dd9", "asset": "assets/img/f0eacd7da69bd5e4.webp", "original_sha256": "00929bbbfc21de7a5d0f34f5e2a037bcbde9dcce0d17b7b4d408c098b87b7e1e", "product_id": "rectzAkJGyN8fctMv", "organisation": "Oeco Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH5_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-6 (Colin MacAulay, 23 Dec 2026): three founder-approved OpenAI ImageGen concept illustrations (Batch 6, one possible configuration:
   Shanette Gold Range Gym, Essex Garden Studios Medium, Modular Innovations Garden Room) on their own buildings' Living in the Garden gallery listings only (Garden Rooms);
   temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-6.md. */
const FOUNDER_LG_BATCH6_DECISION = "PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-6";
const FOUNDER_LG_BATCH6_CARDS = [
  {"sha256": "9e7ad6304462537ef87a8e6c4cbda30b914497a3cab6b9c4618fba3dc8f87057", "asset": "assets/img/9e7ad6304462537e.webp", "original_sha256": "a6e77f452ca8b2edfcc5dd7c922feb6f32aa54f0654b7ae96f51a97407106f0d", "product_id": "recFqx8QAXYLjWXIt", "organisation": "Shanette Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "cc75807790d495d21cbd31bb8aa9b445f6103c4cc2a641b9cd5c6848cf204846", "asset": "assets/img/cc75807790d495d2.webp", "original_sha256": "4ca6addf3c6aaa725bfe73bb1e764bb258a4c6ceb10402a463268f217f4d5d3e", "product_id": "rectxhwR0REkJYhYA", "organisation": "Essex Garden Studios", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "1d72dc3f2de80b581c0af0c393261aabcd291db285d4c3f7909d934060f3bebe", "asset": "assets/img/1d72dc3f2de80b58.webp", "original_sha256": "a1b99ab8aa938df6d50256edc879e38167e8f8eea2b77ecbc600ca1502dec5ba", "product_id": "recKwwRCMwUzdqFlX", "organisation": "Modular Innovations", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH6_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-7 (Colin MacAulay, 23 Dec 2026): three founder-approved OpenAI ImageGen concept illustrations (Batch 7, one possible configuration:
   Modern Garden Guest Room, CG Garden Rooms Bespoke Build, Cabin Master Garden Gym 4m x 3m) on their own buildings' Living in the Garden gallery listings only (Garden Rooms);
   temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-7.md. */
const FOUNDER_LG_BATCH7_DECISION = "PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-7";
const FOUNDER_LG_BATCH7_CARDS = [
  {"sha256": "e4694b25808f07f5caff8dae462a2c9bee57e636b20c4776f114ab30e45cdc6e", "asset": "assets/img/e4694b25808f07f5.webp", "original_sha256": "415599ed710d87310e49d056a45ecaf55b4baba7e748cdd24130307ec7933eef", "product_id": "recBW2vBPcT0kOT1o", "organisation": "Modern Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "06ad38b0409d96e15bd47616b094cd03fd31d3ee0e88ba17624345bbdd036f2d", "asset": "assets/img/06ad38b0409d96e1.webp", "original_sha256": "e127fe85f8b2c857b1683825ac6f4a0e164a61a445cce4e03c97895428401b66", "product_id": "recs7HkmTa9mk4yCh", "organisation": "CG Garden Rooms (CG Joinery)", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "a63ca9e95976c039b10318bad0acc387b400ef3f1cab104d97a598b9439374a3", "asset": "assets/img/a63ca9e95976c039.webp", "original_sha256": "b71e101bfb0d39db0032b4b7caf1c487a838d4d8a3aa770c6a307b05a84c57fc", "product_id": "recvwcsiEDuC4FwYx", "organisation": "Cabin Master", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH7_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-8 (Colin MacAulay, 23 Dec 2026): three founder-approved OpenAI ImageGen concept illustrations (Batch 8, one possible configuration:
   Vilarte Pavilion, Sonic Box SB-1 (Entry), Quinn Offsite Abode Collection) on their own buildings' Living in the Garden gallery listings only (Garden Rooms);
   temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-8.md. */
const FOUNDER_LG_BATCH8_DECISION = "PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-8";
const FOUNDER_LG_BATCH8_CARDS = [
  {"sha256": "b98d978ab66b993146b89fdc9a5f64bfb87de9f9ca6139ed531b8d3cbc5501b3", "asset": "assets/img/b98d978ab66b9931.webp", "original_sha256": "c76d94a7a777b5149c32dff857404e4456bc0e5e8e75f95d10cd7a0184d4825f", "product_id": "recltnkyhJrkUdBiA", "organisation": "Vilarte", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "1aa58af60b93baca9a0c69d759487e10bd2825b7d5637137ea37996cb6ace7f5", "asset": "assets/img/1aa58af60b93baca.webp", "original_sha256": "f3f1ca5f5adefccf8a19451dd7e0b5be6064bb156ffbb68f31102eeb325dcb33", "product_id": "rec8qMlJWtfQpIAZM", "organisation": "Sonic Box Studios", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "53c4ac718ee8a7672d87ce9152c331c48eb63fe8a3acc41f4be75de471a83cc7", "asset": "assets/img/53c4ac718ee8a767.webp", "original_sha256": "6edba040e734aa05b2b295c1b84ea6c439c6be8d244f68271a8bcd09b8f34aac", "product_id": "recUL3Oq8EF8GUTrY", "organisation": "Quinn Offsite Ltd", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH8_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-9 (Colin MacAulay, 23 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (Batch 9, one possible configuration:
   Rayco Modular Homes Garden Room (entry range); Booths QC8 Gym excluded) on their own buildings' Living in the Garden gallery listings only (Garden Rooms);
   temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-9.md. */
const FOUNDER_LG_BATCH9_DECISION = "PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-9";
const FOUNDER_LG_BATCH9_CARDS = [
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH9_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-3 (24 Dec 2026): 42 Living in the Garden AI illustrations (30 materially different, 7 insufficient evidence,
   5 supplier-derived under the 16 Dec exception) were withdrawn by the founder after the visual accuracy audit, with their 34
   uses on the Your Plot shortlist. Records and pinned cards removed, listings text-only, use records re-pinned. Image files
   are kept on disk (deletion is a separate step). See governance/PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-3.md. */
/* PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-2 (24 Dec 2026): KODA Loft (3d40ebf5a0842565), The Bofin (0f8ca724fb229c6c) and Rayco entry range
   (412fd1d90c9cac17) were withdrawn by the founder after the visual accuracy audit; record, pin and file removed, listings
   text-only, decision records re-pinned. See governance/PN-FDR-2026-12-24-LG-AI-WITHDRAWALS-2.md. */
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-10 (Colin MacAulay, 25 Dec 2026): three founder-approved OpenAI ImageGen concept illustrations (credible model likeness, not exact
   replicas: Modular House The Compact 15m², Pineca POOLHOUSE 34 mm 4 x 3 m, Hansa24 Nora D G0122) on their own buildings' Living in the Garden gallery listings only
   (Garden Rooms default cards); temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-10.md. */
const FOUNDER_LG_BATCH10_DECISION = "PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-10";
const FOUNDER_LG_BATCH10_CARDS = [
  {"sha256": "cf5f8c66117d3ae0194dd4e53e441b47187db96f34069ea45d010b056579756d", "asset": "assets/img/cf5f8c66117d3ae0.webp", "original_sha256": "9e9407b6d280ca06b7000b6084c163b70634b0188447dc2353e2bef407223539", "product_id": "recm4ShGKIAWDlgg9", "organisation": "Modular House", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "0e1b85229b716f720baf70e49b9ad7047e4137dbb3f44958b2283254dfe373f3", "asset": "assets/img/0e1b85229b716f72.webp", "original_sha256": "83fae53dec6d5de390baf342a8379423acf5e30f46a9552b4876b5024b50d9bf", "product_id": "rec3kF9a2ilxfDwdK", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "1ebf359ea3821196e068258e98d06d7e256c9c67801a64610594edf62db69b8f", "asset": "assets/img/1ebf359ea3821196.webp", "original_sha256": "4a3d7ee656ba18f78cc19544855b87df4ad6528a0f9adb5b1ae6a1b277709b96", "product_id": "recgE5ZH8K0BHs2UU", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH10_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-11 (Colin MacAulay, 25 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: Elevate Modular The Ember) on its own building's Living in the Garden gallery listing only (Garden Rooms default card); temporary until a verified supplier
   image is cleared. Text prompt only, no image inputs. Record: governance/PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-11.md. */
const FOUNDER_LG_BATCH11_DECISION = "PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-11";
const FOUNDER_LG_BATCH11_CARDS = [
  {"sha256": "a2c45e50e205ea198d0260356ba8e2df586e95b034878f07d079b81c6d7c3eab", "asset": "assets/img/a2c45e50e205ea19.webp", "original_sha256": "4f65e3e1da375996c39b645ae208c35c6c569df603914d7f05a09ee044c44cfa", "product_id": "rechlK4GR8rJceNhR", "organisation": "Elevate Modular", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH11_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-12 (Colin MacAulay, 25 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: Timber Living Havana 20, revised) on its own building's Living in the Garden gallery listing only (Garden Rooms default card); temporary until a verified
   supplier image is cleared. Text prompt only, no image inputs. Record: governance/PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-12.md. */
const FOUNDER_LG_BATCH12_DECISION = "PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-12";
const FOUNDER_LG_BATCH12_CARDS = [
  {"sha256": "c5c5ba08cf7fc56541eaed0022221d8d44b237835e0a1ff91597adf403ba492c", "asset": "assets/img/c5c5ba08cf7fc565.webp", "original_sha256": "d30f2d0a29d04737b6ef07ce79017724332d11ce80ac1f369ebc737d55751c75", "product_id": "rec3GvJzP3GvAZYPk", "organisation": "Timber Living", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH12_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-13 (Colin MacAulay, 25 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: East Coast Carpentry Premium Composite Garden Room 3 m x 3 m) on its own building's Living in the Garden gallery listing only (Garden Rooms default card);
   temporary until a verified supplier image is cleared. Text prompt only, no image inputs. Record: governance/PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-13.md. */
const FOUNDER_LG_BATCH13_DECISION = "PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-13";
const FOUNDER_LG_BATCH13_CARDS = [
  {"sha256": "88b1b2e36bfe5defad56b3be2ba8cc86dc468f9f99083dd248b27c2eb904c9c1", "asset": "assets/img/88b1b2e36bfe5def.webp", "original_sha256": "f3d8cfda33f2e11ebabfb1ca64a59b2122e20a919b0c091ad632d014311f2ffe", "product_id": "rec45XRwQ4qqGCQbv", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH13_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-14 (Colin MacAulay, 25 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: Jeszara Insulated Garden Room 8ft x 8ft — Deluxe) on its own building's Living in the Garden gallery listing only (Garden Rooms default card); temporary until a verified
   supplier image is cleared. Text prompt only, no image inputs. Record: governance/PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-14.md. */
const FOUNDER_LG_BATCH14_DECISION = "PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-14";
const FOUNDER_LG_BATCH14_CARDS = [
  {"sha256": "ee715bac0da825a21cc9a02f72aca7297ee9c6c09326e024a42110b3fbe73594", "asset": "assets/img/ee715bac0da825a2.webp", "original_sha256": "0e594066fee5077aa8a9bc3e4f5c9c1ebf4d7f39ffafb7b8dc4662d887ed7ff9", "product_id": "recF4NhyAPpE9QisD", "organisation": "Jeszara Farm & Timber Products", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH14_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-15 (Colin MacAulay, 25 Dec 2026): two founder-approved OpenAI ImageGen concept illustrations (credible model likeness, not exact
   replicas: Elm Doolin Contemporary Log Cabin 4 m x 3 m, TeachNua 20ft Garden Room) on their own buildings' Living in the Garden gallery listings only
   (Garden Rooms default cards); temporary until verified supplier images are cleared. Text prompts only, no image inputs. Record: governance/PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-15.md. */
const FOUNDER_LG_BATCH15_DECISION = "PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-15";
const FOUNDER_LG_BATCH15_CARDS = [
  {"sha256": "c7f75fe22e907189ff41acd2c7743c7cd28077fc941650121b6cc57550ef9c3e", "asset": "assets/img/c7f75fe22e907189.webp", "original_sha256": "10aa2e97a69d47a4346ec7d7220614fe4728b74e4c515e88983842c68139b310", "product_id": "recsmHaT00C5d62O0", "organisation": "Elm Landscaping", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []},
  {"sha256": "d53c24708841f3d11df626e7cf6830b634250f5893f16ac4aa180e9997e0ea66", "asset": "assets/img/d53c24708841f3d1.webp", "original_sha256": "fe4bdc3dd0652901f2a7072356ec01f6d841160128f3875e19056147549903f9", "product_id": "rectk6hnN6eQRZ0rZ", "organisation": "TeachNua Modular Living", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH15_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-16 (Colin MacAulay, 25 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: Irish Log Cabins Dingle 4 m x 4 m, shown with the listed optional steel roof) on its own building's Living in the Garden gallery listing only
   (Garden Rooms default card); temporary until a verified supplier image is cleared. Text prompt only, no image inputs. Record: governance/PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-16.md. */
const FOUNDER_LG_BATCH16_DECISION = "PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-16";
const FOUNDER_LG_BATCH16_CARDS = [
  {"sha256": "6f3d1938e2d21499135d816a0d4ef7590c4f2f11fead15204585c875810f32c8", "asset": "assets/img/6f3d1938e2d21499.webp", "original_sha256": "a69925d5eea38a7153b665c04b861328ec91b4fa7acd3ef13b317d9936d61b2f", "product_id": "rec8zBaDcwc4rl8Hs", "organisation": "Irish Log Cabins", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH16_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-17 (Colin MacAulay, 26 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: Iglucraft Igluoffice 1, Ebony) on its own building's Living in the Garden gallery listing only (Garden Rooms default card); temporary until a
   verified supplier image is cleared. Text prompt only, no image inputs. Record: governance/PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-17.md. */
const FOUNDER_LG_BATCH17_DECISION = "PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-17";
const FOUNDER_LG_BATCH17_CARDS = [
  {"sha256": "fed943ed94a21c0857a0bd6fdbd50b91ee46a5bbdc9270403619d2194be024ed", "asset": "assets/img/fed943ed94a21c08.webp", "original_sha256": "483d195784ba462acf06d863449ac2df928cbcc583cf16ff6ff3f9061c923243", "product_id": "recl7aqko67sA8SGF", "organisation": "Iglucraft", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": []}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH17_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* Founder approval 26 Dec 2026: one text-only illustration on its own Garden Retreat listing. */
const FOUNDER_RETREAT_C11 = {
  "sha256": "f6e2f01ec5d629ff35f742ed8a2609d7a86ee1c0ea1c1dce62543431f4c7a612",
  "asset": "assets/img/f6e2f01ec5d629ff.jpg",
  "original_sha256": "368c21ace17c9c360686faaed5ffa09bd182a834400f07ec547b24f7c79b4823",
  "product_key": "c11-mini-cube-sauna",
  "organisation": "C11 Recovery",
  "caption": "Illustration by PlotNua. Design details may vary.",
  "ai_inputs": [],
  "decision": "PN-FDR-2026-12-26-GARDEN-RETREAT-C11",
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-garden-retreat.html"
};
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-18 (Colin MacAulay, 26 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: Berko Pod Systems The Aurora, 3.0 x 6.0 m) on its own building's Living in the Garden gallery listing only (Garden Rooms default card); temporary until a
   verified supplier image is cleared. An image edit whose only input was PlotNua's own prior AI draft (ai_inputs); no supplier image was an input at any step
   (founder-stated history; the C2PA manifests record 0 ingredients). Record: governance/PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-18.md. */
const FOUNDER_LG_BATCH18_DECISION = "PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-18";
const FOUNDER_LG_BATCH18_CARDS = [
  {"sha256": "13b6fe26427e799232fa50bbfa0e7110daa0aa33802b456c743e64282aa53cf2", "asset": "assets/img/13b6fe26427e7992.webp", "original_sha256": "228a4db4a1a8de2dfccb6dbfd84200d7a30608e46cf967fea2cd658e5ceaebef", "product_id": "recOouN9E03OAvBh4", "organisation": "Berko Pod Systems Ltd", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": ["exec-f7fe83d9-8c8b-4022-a3fc-516540e73e39.png (AI-generated prior draft by PlotNua, sha256 d93d8b37a505ce1b58c417f3848d3cf7c7f7bb3e2296847b52856a0ac7ec1fc0; not a supplier photograph)"]}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH18_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-19 (Colin MacAulay, 26 Dec 2026): one founder-approved OpenAI ImageGen concept illustration (credible model likeness, not an exact
   replica: Dunster House Dominator Classic 5.5 x 2.5 m, unpainted, no canopy) on its own building's Living in the Garden gallery listing only (Garden Rooms default card);
   temporary until a verified supplier image is cleared. An image edit whose only input was PlotNua's own prior AI draft (ai_inputs); no supplier image was an input
   (founder-stated; the C2PA manifests record 0 ingredients). Record: governance/PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-19.md. */
const FOUNDER_LG_BATCH19_DECISION = "PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-19";
const FOUNDER_LG_BATCH19_CARDS = [
  {"sha256": "7dfaa5e6e8587c0902542881dd50de139fa1d3116351def2154825b4e1474cc5", "asset": "assets/img/7dfaa5e6e8587c09.webp", "original_sha256": "efe12553776b2f660b1c7ef2309e85bddce37c5c9babaeeeb67cfb07cf244282", "product_id": "recXmUXm5FxCPWIKK", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": ["exec-6850fc94-084f-437f-8ba4-3f6f2a90bdea.png (AI-generated prior draft by PlotNua, sha256 1da8e2088ef013bc57aad703022d6916c812e6ea3387f7cacd9136fd7e0cd977; not a supplier photograph)"]}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH19_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-23 (Colin MacAulay, 26 Dec 2026): four founder-approved OpenAI ImageGen concept illustrations, published together
   (credible model likenesses, not exact replicas: All About Outdoors Honesty 4 x 4 m Apex, Ecohouse Eco Garden Room 3 x 3 m Thermowood, Home Modular
   Studio / Office 18 m2, Sprout Pod 2m Cedar) each on its own building's Living in the Garden gallery listing only (Garden Rooms default card); temporary
   until verified supplier images are cleared. Each is an image edit whose only input was one PlotNua AI draft (ai_inputs); no supplier image was an
   input (founder-stated; the C2PA manifests record 0 ingredients). Record: governance/PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-23.md. */
const FOUNDER_LG_BATCH23_DECISION = "PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-23";
const FOUNDER_LG_BATCH23_CARDS = [
  {"sha256": "68be441f4fa2e18ead9e8b2385771e048a34a6cffe4cbfaf7e26ab9d70136010", "asset": "assets/img/68be441f4fa2e18e.webp", "original_sha256": "127e73a7f617b4e50083d4cbaf7c20bd2d13faf27e63d39bb1c618d4bb41600f", "product_id": "recdVIxRHcL2ywdCm", "organisation": "All About Outdoors", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": ["exec-29eac816-7294-4c49-80a8-1c444f2d4a7d.png (AI-generated prior draft by PlotNua, sha256 6b7a1fba9a4e0e01b6cf92a70145e4c2ecc6855d351231f7c689387237430849; not a supplier photograph)"]},
  {"sha256": "16ba3a86c9a5cec79727f274a19f5235d30d249293cd9a6464295e31d81429f2", "asset": "assets/img/16ba3a86c9a5cec7.webp", "original_sha256": "0e0aec953748e774e12ddf379aeba862b8e04c57ed810288b4012fcb6248597b", "product_id": "recH01pLG7Ge59UPk", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": ["exec-49fc5c24-baab-4c40-ba34-7cb19f0b0df8.png (AI-generated prior draft by PlotNua, sha256 bb7aba53dce6940df487170cbc542686d49304d9be03b3578b0e1e0546a33014; not a supplier photograph)"]},
  {"sha256": "25921ec9e4cc7d695d3a026e9b7ac83ba31967f70e8d42fb1068006d71523e33", "asset": "assets/img/25921ec9e4cc7d69.webp", "original_sha256": "c3a052ca72bd26d3aa19e2dd4728389e54dc2f94f8ecfd99f172f81cfb7382fa", "product_id": "recMhBmKexZEDt9nL", "organisation": "Home Modular", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": ["exec-8d2c441c-1749-4867-97da-d0db1bbcd41b.png (AI-generated prior draft by PlotNua, sha256 1be7cd26d82623704b4ec43053d4cf33858aeb4752b7bdcef9f0f162d278c7df; not a supplier photograph)"]},
  {"sha256": "56e8936b22dde6176eb9a61ebb33e7c0f38cc8b6057979059e14e252fa484306", "asset": "assets/img/56e8936b22dde617.webp", "original_sha256": "44361e23f779190f5515e0e4ac17bb2512b930dd24627c78ccef5d71f2c944bc", "product_id": "recToZjhvh3r0TiFa", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary.", "ai_inputs": ["exec-18a7629f-33c3-40e4-bb41-29fad57127f5.png (AI-generated prior draft by PlotNua, sha256 678687ea6d99ff1b3ee8dadb09eb0d0b7e86e664647eaa5916a33f5d40da6372; not a supplier photograph)"]}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH23_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-26-LIVING-GARDEN-GPS-MEATH (Colin MacAulay, 26 Dec 2026): one founder-approved OpenAI ImageGen project-level concept illustration (Garden Pod
   Solutions, Co. Meath garden entertainment project; not a replica, and not the separate 12 m2 product, which stays on its founder publication hold) on its own
   building's Living in the Garden gallery listing only (Garden Rooms default card); temporary until a verified supplier image is cleared. Text prompt only, no image
   inputs (prompt supplied by the founder, stored word for word). Record: governance/PN-FDR-2026-12-26-LIVING-GARDEN-GPS-MEATH.md. */
const FOUNDER_LG_GPS_MEATH_DECISION = "PN-FDR-2026-12-26-LIVING-GARDEN-GPS-MEATH";
const FOUNDER_LG_GPS_MEATH_CARDS = [
  {"sha256": "f802c5d474fd6716fed67fd710078367ff7cd4d2932eb038f729b1aaf19394eb", "asset": "assets/img/f802c5d474fd6716.webp", "original_sha256": "d04ce6f4f5b965ee6f5616bb0fc4ab75298a43ab8e68ba56ecd196af8a290c77", "product_id": "recdTH3snJFYUPZdl", "organisation": "Garden Pod Solutions", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."}
].map(card => ({ ...card, decision: FOUNDER_LG_GPS_MEATH_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-26-LIVING-GARDEN-PROMPT-UNAVAILABLE-3 (Colin MacAulay, 26 Dec 2026): a NARROW founder exception for EXACTLY three previously reviewed
   range-level OpenAI ImageGen illustrations (Nuhaus Outroom, Aeropods Home Office Pod, Pods4U Garden Pods) whose exact prompts are unrecoverable. Founder: "Pin each
   exception to its original image SHA-256, web derivative, Atlas product ID, verified original C2PA credential and approved disclosure. Record the original prompts as
   unavailable. Do not reconstruct or invent them. Do not weaken the general provenance requirements or introduce a blanket exception for future illustrations."
   Each card is pinned by its web SHA-256 and path, the original's SHA-256, the Atlas product, the caption and the original's OpenAI C2PA signing time; the record must
   carry prompt_status UNAVAILABLE with the founder's statement, NO prompt, an empty reference_inputs and the pinned credential (issuer OpenAI OpCo, LLC,
   trainedAlgorithmicMedia, 0 ingredients, validation Valid). Nothing else is excepted: every other AI illustration still needs its exact prompt (P5 below).
   Record: governance/PN-FDR-2026-12-26-LIVING-GARDEN-PROMPT-UNAVAILABLE-3.md. */
const FOUNDER_LG_PROMPT_UNAVAILABLE_DECISION = "PN-FDR-2026-12-26-LIVING-GARDEN-PROMPT-UNAVAILABLE-3";
const FOUNDER_LG_PROMPT_UNAVAILABLE_CARDS = Object.freeze([
  {"sha256": "b36c8428fe5101ebb27cccf5511e4a0c3898dab4762e7333f7410a82c9da2aac", "asset": "assets/img/b36c8428fe5101eb.webp", "original_sha256": "1445c7fa326f294e2af30bd5565b1d14e9b75ba37774c21bd760e5f5658a2ef1", "product_id": "rec9kbVHKleN9sL7U", "organisation": "Nuhaus Limited", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "c2pa_signed": "2026-12-26T10:10:51.301653+00:00"},
  {"sha256": "59708d56f70cac7b8da666fb98af2f068b7bd76c6edea19de2babacc5b3d4481", "asset": "assets/img/59708d56f70cac7b.webp", "original_sha256": "c5aa70dfe51cb0c7b69fdc6f321a938f3b6b328c893ebecfa2bd1257b46f1470", "product_id": "recNzICNK2CEcgr2w", "organisation": "Aeropods", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "c2pa_signed": "2026-12-26T10:10:26.793124+00:00"},
  {"sha256": "4ae1298b572b10343c2eab9af86a0cd10c7435920ec2ebf969786b0607d48a03", "asset": "assets/img/4ae1298b572b1034.webp", "original_sha256": "d2e98f6aa43c4aa9884cd7873248726ebeaba1ace84ac1a4a6d04127580d7aa4", "product_id": "recxcGTBqnS0WJbXx", "organisation": "Pods4U Ireland", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.", "c2pa_signed": "2026-12-26T10:04:36.895323+00:00"}
].map(card => Object.freeze({ ...card, decision: FOUNDER_LG_PROMPT_UNAVAILABLE_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' })));
const promptUnavailableCard = r => r && FOUNDER_LG_PROMPT_UNAVAILABLE_CARDS.find(c => r.sha256 === c.sha256 && r.asset === c.asset
  && r.decision_ref === c.decision && r.atlas_product_id === c.product_id);
/* PN-FDR-2026-12-26-LIVING-GARDEN-LUKA-NEST (Colin MacAulay, 26 Dec 2026): one founder-approved OpenAI ImageGen RANGE-LEVEL concept illustration of Luka
   Nest's stock modular units, on representative building 73CBRT only (Garden Rooms default card); not an exact-model or manufacturer-approved visual. The
   supplier places the reference image with 73CBRT, but the adjacent 83CPCTS image carries a conflicting 21 m2 badge (recorded in the provenance record).
   Text prompt only, no image inputs (prompt supplied by the founder, stored word for word). Record: governance/PN-FDR-2026-12-26-LIVING-GARDEN-LUKA-NEST.md. */
const FOUNDER_LG_LUKA_NEST_DECISION = "PN-FDR-2026-12-26-LIVING-GARDEN-LUKA-NEST";
const FOUNDER_LG_LUKA_NEST_CARDS = [
  {"sha256": "9a98dbcceb940e83a4fc265c37f22ce2482f43a7d88cab93d5b62f1a4027605d", "asset": "assets/img/9a98dbcceb940e83.webp", "original_sha256": "0364d15700607bcd3d2d99de405163060ade0eade82ffc59a44dffa781c9ce50", "product_id": "recDhCQoioUbd7pFn", "organisation": "Luka Nest", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."}
].map(card => ({ ...card, decision: FOUNDER_LG_LUKA_NEST_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-27-LIVING-GARDEN-MCD-APEX (Colin MacAulay, 27 Dec 2026): one founder-approved OpenAI ImageGen concept illustration of the MCD Garden Sheds Apex Cabin
   (a concept, not a replica: the opening wall, frame colour and cladding direction differ from MCD's own render, and no size is claimed) on its own
   building's Living in the Garden gallery listing only (Garden Rooms default card); temporary until a verified supplier image is cleared. Text prompt only,
   no image inputs (prompt supplied by the founder, stored word for word). Record: governance/PN-FDR-2026-12-27-LIVING-GARDEN-MCD-APEX.md. */
const FOUNDER_LG_MCD_APEX_DECISION = "PN-FDR-2026-12-27-LIVING-GARDEN-MCD-APEX";
const FOUNDER_LG_MCD_APEX_CARDS = [
  {"sha256": "c8c4dce0f44d62508c8a343188dd3a9372f7c0c3bdf7f1465dffac6e87a233dc", "asset": "assets/img/c8c4dce0f44d6250.webp", "original_sha256": "c2f4efe53b3e6f5e2ae74421f94e6561a9772a858c432bfa4c08e6784482d534", "product_id": "recbCzoK4cORY3W4c", "organisation": "MCD Garden Sheds", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."}
].map(card => ({ ...card, decision: FOUNDER_LG_MCD_APEX_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-33 (Colin MacAulay, 27 Dec 2026): two founder-approved OpenAI ImageGen concept illustrations for Garden Homes
   cards without an image: Kodasema KODA Loft (recQD8jUOrgNw8sX4, EU model; its European product link and dimensions corrected by
   atlas-tools/publish-targeted-home-update.py) and Modular House The Living 32 m2 (recFImuDiFZK3BRWe, with its window-specification caveat). Range-level,
   not exact-model or manufacturer-approved visuals. Text prompts only, no image inputs (stored word for word). Van XL held. Record:
   governance/PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-33.md. */
const FOUNDER_LG_BATCH33_DECISION = "PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-33";
const FOUNDER_LG_BATCH33_CARDS = [
  {"sha256": "7d01d452533f5aebd33c7e468fa2e5644f583d3510b8d0e63b77a4d1162367ae", "asset": "assets/img/7d01d452533f5aeb.webp", "original_sha256": "85a875a6ef2841e42ba16ebb90590543909dfb62d5cb3db4ea59f0b0ff46784d", "product_id": "recQD8jUOrgNw8sX4", "organisation": "Kodasema", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."},
  {"sha256": "dc2ac44b221bd8dee1a143a5a9445a8a72f0613408347a677f2b6bfea72c093d", "asset": "assets/img/dc2ac44b221bd8de.webp", "original_sha256": "1266a097a3b6997c235021643fa061888161894e598e4070737a47dcdb0e62c8", "product_id": "recFImuDiFZK3BRWe", "organisation": "Modular House", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH33_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
const FOUNDER_LG_BATCH34_DECISION = "PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-34";
const FOUNDER_LG_BATCH34_CARDS = [
  {
    "asset": "assets/img/a57b37081c4b3f26.webp",
    "sha256": "a57b37081c4b3f26271366e503dbf3bb77cfc16f7851768fc77464c1640702f7",
    "original_sha256": "8d5d0ef2fae095ea1ce0d5f9477dd51dba7e0e60192a4a6dd551c987e9d3923d",
    "product_id": "recO17811xKx4D2d8",
    "organisation": "All In One Cabins",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.",
    "ai_inputs": [
      "exec-2936bda5-11d9-4783-b5b0-d184681c63a1.png (PlotNua AI-generated prior draft; SHA-256 90690513f0ceccef2f3544a7c8a3d7642801d2d2349caa457d661ca624959d08)"
    ]
  },
  {
    "asset": "assets/img/01bbe600c8526838.webp",
    "sha256": "01bbe600c852683896f0e45d909aab59aaa5deb794a9270846bc94df66c116be",
    "original_sha256": "430eb4bc1e89350bacb4ec6f630997833802f87a1c1369fbb12a5f5610406194",
    "product_id": "recPRGtH0ycJzbxYw",
    "organisation": "All About Outdoors",
    "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending.",
    "ai_inputs": [
      "exec-1d02c319-4bbd-4a12-9cf8-8a8840bb46b0.png (PlotNua AI-generated prior draft; SHA-256 d2650fec14838443a0bdd5770bd0fde3af5b61cc248f5fdc6a8ada8d68950304)"
    ]
  }
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH34_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-27-LIVING-GARDEN-SIGNATURE-36 (Colin MacAulay, 27 Dec 2026): the corrected horizontal-louvre concept illustration of the Concept Modular Signature Cabin 36 m2
   on its own building's Living in the Garden gallery listing only (Garden Homes default card); temporary until a verified supplier image is cleared.
   Text prompt only, no image inputs (prompt EXACT, stored word for word). Record: governance/PN-FDR-2026-12-27-LIVING-GARDEN-SIGNATURE-36.md. */
const FOUNDER_LG_SIG36_DECISION = "PN-FDR-2026-12-27-LIVING-GARDEN-SIGNATURE-36";
const FOUNDER_LG_SIG36_CARDS = [
  {"sha256": "cc9ff20715498fb1c3f26658e4caa08b434339fe67cabe6bc2415a10fe06c8bf", "asset": "assets/img/cc9ff20715498fb1.webp", "original_sha256": "e988c580de2ec70cd4af9f48669b5072c4d104bb8727bb49a110e2b54480b3f8", "product_id": "recqsw7UCWcnwUwas", "organisation": "Concept Modular", "caption": "AI concept illustration. Design details may vary. Supplier-approved imagery pending."}
].map(card => ({ ...card, decision: FOUNDER_LG_SIG36_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-36 (Colin MacAulay, 27 Dec 2026): two founder-approved text-only OpenAI ImageGen concept illustrations (Garden Solutions 4U THE HOP 10 x 8 ft;
   Live in Garden Pods Studio Living Pod), each on its own building's Living in the Garden gallery listing only (Garden Rooms default cards); one possible
   configuration, not exact models; temporary until verified supplier images are cleared. Record: governance/PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-36.md. */
const FOUNDER_LG_BATCH36_DECISION = "PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-36";
const FOUNDER_LG_BATCH36_CARDS = [
  {"sha256": "8828f395b592a70da63863a259e31a76a755e807d84e8a66e196ca703147e7cd", "asset": "assets/img/8828f395b592a70d.webp", "original_sha256": "bf4e63d0642646809d60ea07699c7429efc377a5a90867266054b38ced29028d", "product_id": "recW0YAPA867cz0GC", "organisation": "Garden Solutions 4U", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5d38fbcb85e1dd186fee22a3c78a04794b1a7af4a1301c71d6ab7dd70139128c", "asset": "assets/img/5d38fbcb85e1dd18.webp", "original_sha256": "db8abf5ed7a4ab078f3e2123a566c881a111ac351e4d9d216a8763f161702126", "product_id": "recrfXlRTCNCf8VB5", "organisation": "Live in Garden Pods", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_BATCH36_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2026-12-31-LIVING-GARDEN-ROOMS-01: exact twenty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS01_DECISION = "PN-FDR-2026-12-31-LIVING-GARDEN-ROOMS-01";
const FOUNDER_LG_ROOMS01_CARDS = [
  {"sha256": "1c6da4ab281f07fac4945f02da5b645c1cccf4ec106ee2e237b4e4af79ba9ceb", "asset": "assets/img/1c6da4ab281f07fa.webp", "original_sha256": "76382da6b74ee54aa4c15b5c6e100928f00707ee9860be35b1745815eb028f79", "product_id": "recMhESTgmvdDlR1L", "organisation": "MCD Garden Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b348ac0ba534bf12d54f5c38086c2eda2838d551610627e938e0ad834d7b5170", "asset": "assets/img/b348ac0ba534bf12.webp", "original_sha256": "a9ad0c414a27ed0846eb13c7f2c771fa77bcbdf41ea398a6709f957cb743d385", "product_id": "recBpLvyTixYDkdOe", "organisation": "MCD Garden Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4591a788418ab32eb1e765bc9417bb4f0f0f341bfb3d2a5dc26a1528324ff636", "asset": "assets/img/4591a788418ab32e.webp", "original_sha256": "6507afc4eac277e3e7f0cc36bc919d37582a58c59d782efafb31cc2b9ea3a340", "product_id": "recp4V794QSSHuM3j", "organisation": "MCD Garden Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "3a0b63a73898e778ee53fb3232cf4116a0934ddc328a7d08547fd4ea667c2e70", "asset": "assets/img/3a0b63a73898e778.webp", "original_sha256": "d94faab252d7d9b4ee84a1174904efc0dfbb4bedebd2669e5233ab18b1ec2475", "product_id": "recAn8tKcQ79cym3o", "organisation": "Jeszara Farm & Timber Products", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "75dd62bc217296878c1357d8c673cbe385a67dc10883cf15962bc68655cb5a44", "asset": "assets/img/75dd62bc21729687.webp", "original_sha256": "ed469934e6c0494ec3d249ef6a878d61fd7295885854a71a9da37b5bd447bed2", "product_id": "recq454i8b37nHj3J", "organisation": "MyModular", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e35ba45b747fd06f96984a3223c70dc67e4d62ebd266272a39df25ae716d6ab0", "asset": "assets/img/e35ba45b747fd06f.webp", "original_sha256": "e95a73d6eb708a845d72ea4c0d87ee2ff2193d590e7e2d1b32bb79b306521ca9", "product_id": "recjnpx59YMsUPLkc", "organisation": "Total Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "56c9fad3c3c91991c952e9cdef7a1718b3f9fa3fe0238ae76ff017d57d6f3681", "asset": "assets/img/56c9fad3c3c91991.webp", "original_sha256": "3907764a8ac3855915d034b8fb103616ae4b212fc7b44e8590fc93f7e7936382", "product_id": "recRcFIkZKj31McmU", "organisation": "Shanette Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5c76811a57e508d49eef87739bb7b36f3f030c4c9ae5541b1ccd6e69337be0c0", "asset": "assets/img/5c76811a57e508d4.webp", "original_sha256": "50ad44cdfeb2c3d2352f552e5a9a4331319e23cee5cbb89a8a0113f97c9b92ee", "product_id": "reccXg30m5yYP1Fon", "organisation": "Iglucraft", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5bfe8bd8d97d529c057f8876e77dd9e25e6426b8a657c5d81f0dfe29a4f46998", "asset": "assets/img/5bfe8bd8d97d529c.webp", "original_sha256": "028f23936cfd98b39a60e1617a74f4e272e735002ebfd2adf08680ea0cafed30", "product_id": "recbwAaAUFUWj5OvT", "organisation": "Modular House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9092ced3629e445263c0c8091cd3938788e6151a85fec1b6dba796fa8b366608", "asset": "assets/img/9092ced3629e4452.webp", "original_sha256": "a54f010eb0b91162d7c2b60391af27c16e0c0cf97528a5737573b08976d788f3", "product_id": "recKMy1t1NZCWrbjG", "organisation": "Modular Solutions", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "1683f26ab9ef6bb126d172c8dfc71a77cd33bfb108755afcc416038d8287b582", "asset": "assets/img/1683f26ab9ef6bb1.webp", "original_sha256": "b41e9b80506f7e1b731d56001b0ae66ee76cf1753863e55220124325594f4d8b", "product_id": "recUBD8StpbB2OIcz", "organisation": "Osses Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9e00b9858038501b95134bead2205c4eba3b1992182606df9362a9e5fc653962", "asset": "assets/img/9e00b9858038501b.webp", "original_sha256": "d9b5a9d85f773ea9c20471fe831992bcb1447a435618ada50190bca18d9d9b44", "product_id": "recJSRoTiZ7nXLGOq", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2c2b0b311903912a5c7de8d4791990dc9bde2f12807dce46b3b3406df7afebc5", "asset": "assets/img/2c2b0b311903912a.webp", "original_sha256": "c51c6849247a5cbd137bc7e1117abc2e6790ada70292adaa9df67e28b5f4c680", "product_id": "recS4ar9jaIFmsb8A", "organisation": "Shomera", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "42c5a19436fd1a50b46b41f5d0c72a770b4259306772e8ac421e1e2a6150e3b1", "asset": "assets/img/42c5a19436fd1a50.webp", "original_sha256": "46fd05a92e299ebf0b37a8bd03482b46a9246138cefc9664d41606751d779ab0", "product_id": "recz1YQYHAmVy54tq", "organisation": "Shomera", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "614958f03d13f3052a29aa10a72af2efbafa26366b09186734ed5c5f2bc1fc65", "asset": "assets/img/614958f03d13f305.webp", "original_sha256": "a6c58994060426167446c237c66a30cd4eb90659089393504de657eafbac3280", "product_id": "rechOR32AnF0SaxWD", "organisation": "Shomera", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "34f1e2758496672c1720364804597657b759a20ddeb3f52c993685db12c2263e", "asset": "assets/img/34f1e2758496672c.webp", "original_sha256": "c30ac3d24bff2cdf972964ee69bccf9f8e6a6e756eb04d8e4658ff120116ae91", "product_id": "recKMPyGLGijfoF7Z", "organisation": "Shomera", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2bd9d3f95573ab32575fb98fa4ea54dbf7f8c49b37e0651711a1b9ac3656ced7", "asset": "assets/img/2bd9d3f95573ab32.webp", "original_sha256": "8c88c566f7b135809847f2ce2d87e5cfd3632e7065aed2f8576bdaf881f0b264", "product_id": "recehpri9hsMl3Vyn", "organisation": "Elm Landscaping", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6b9b21f312eb3e151586d2953115c2a586ed9910d9af4cfb3294a7262d5f1ea2", "asset": "assets/img/6b9b21f312eb3e15.webp", "original_sha256": "ed397152b093b875e08850506dace8b1ee2af40f37506b7fe9cbb08e100d0d79", "product_id": "rec6AILkzDIDHZcO8", "organisation": "Elm Landscaping", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "1f587864da9e9ceab44123342de4a57657411ca99baede42b9ba42a0eed5654e", "asset": "assets/img/1f587864da9e9cea.webp", "original_sha256": "7230862c03b2d14285fbd4a659d8a4fbe1c6a1162c771c0458b838e9330acf2a", "product_id": "recQxXVefJDxeGWZz", "organisation": "Elm Landscaping", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "17e496de93ed4de467fcdf9b91b483b3d18271d8dd1ec75cd2cd0642b82ebab1", "asset": "assets/img/17e496de93ed4de4.webp", "original_sha256": "d72f0f562206a8901a43afdb57c13df80392f3a4b2384ad99a259fb926fb951d", "product_id": "recN9555CIihkgea4", "organisation": "Elm Landscaping", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS01_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-02: exact twenty-two independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS02_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-02";
const FOUNDER_LG_ROOMS02_CARDS = [
  {"sha256": "b8e94400d5ecb5a4262b023998cc301b7b25a53acbd674ee9e2b115d4b80b31e", "asset": "assets/img/b8e94400d5ecb5a4.webp", "original_sha256": "282bc0a5b523d04883c6426155a7e1a7473b7e8ef82e42b5474697b0ef1a3a69", "product_id": "recYMOmbQ6p4ht9JX", "organisation": "X-Gen Homes", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4fe6e5caebc68e04cd7c6068b617f69eb8edc887031631dc7b08f64e9f340736", "asset": "assets/img/4fe6e5caebc68e04.webp", "original_sha256": "60a666181aabf7efd645b381b67e869710099492a7b3d3745723868012449cc5", "product_id": "rec3ihCsTPfQZMXXI", "organisation": "X-Gen Homes", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "15eb05e2115f362fddd987a31502f2b2e2c19b54895feaff9153a98553ff8e75", "asset": "assets/img/15eb05e2115f362f.webp", "original_sha256": "d980a0b9d36fe0922c4bec9b3c11eba0b64db78a139c7d47ec15e3e4183c4b3a", "product_id": "rec6SnouLSiZcaW6f", "organisation": "Berko Pod Systems Ltd", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c1fce260a7fbe312d58ad0d1215fc62b7f8a16a13691d1e05968748ac6ae57e4", "asset": "assets/img/c1fce260a7fbe312.webp", "original_sha256": "beb2670d0afd7a1dbb41af0261f748075b90813fd447923df5e1ee4da79f4afc", "product_id": "recTL63qX90OIDx4Z", "organisation": "Berko Pod Systems Ltd", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "23f3221b35bf6ab704479755b9d4c964a8f0bfd59e81f8fafb028ab62c772a7f", "asset": "assets/img/23f3221b35bf6ab7.webp", "original_sha256": "a4431e874bb420fd55d57b6544e69af7e2e54ca041145798dee8276750f77842", "product_id": "rec8RsIScoKYgv8Xm", "organisation": "Berko Pod Systems Ltd", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a3b15243761e842e0a2aa00f7d700deb6175b2e0df5a26b6c3573a53628a9786", "asset": "assets/img/a3b15243761e842e.webp", "original_sha256": "40ce049beed7ed44a70c3cf0ad1729dcfdeff2df19a39ce143d5e79640d645a9", "product_id": "recpYA6pQlRsFUfIm", "organisation": "Concept Modular", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5ce2b752d77e2bda07bf1089b671068adacf8b22f498871d58b972d60a792e44", "asset": "assets/img/5ce2b752d77e2bda.webp", "original_sha256": "f4a13700cbae7ee44157c103adb93c7bcb7d8c7693fcd0a716c5752b7649464d", "product_id": "rec0lmoob3jo4FfNg", "organisation": "Concept Modular", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f6982036e64fa475e917859731399574e13f30b81e1ed52c357e99d4962a0dd4", "asset": "assets/img/f6982036e64fa475.webp", "original_sha256": "7ed5cede231da4c504ddedd16f870405809c294c1fe82198f0e7a918ddded37d", "product_id": "recc97FOzHnBWS3CX", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7a414eb913b8195aa501d1063f09bc6412dd43724435237d524ad72d3b4c9f8b", "asset": "assets/img/7a414eb913b8195a.webp", "original_sha256": "71908b14ece811fe6814bf87459e12ad9e6c4aa8586d22810488aa24ffe95c66", "product_id": "recerRglqc8u2qxkL", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c9603d9e702272ac1c395d47d92c3ec11f55cc31bcf94cadd215b607d5f901cc", "asset": "assets/img/c9603d9e702272ac.webp", "original_sha256": "d8dd728df0f08bb38c0420a426463baee8b948e39aa92e3c578ce8a7c4890a28", "product_id": "recZX63NBfrzmkghd", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b5c678bff245227dea3a6fb70de5d4da44bc8dbb9c85704941bb2d0b0cb52776", "asset": "assets/img/b5c678bff245227d.webp", "original_sha256": "a009280ee217876f9aeba276524b80ca35d2e1167d1b58a8e057f64ab1197f3f", "product_id": "recEZ2nnKMBzuHnQ6", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "eec76c7bf70b608287784ff01d72679f87ea394489e9143496113dffd8c03235", "asset": "assets/img/eec76c7bf70b6082.webp", "original_sha256": "e85975aeb9a40a9d483b577c48d50a21fbc70cd43f6a36bcc747c586103d2256", "product_id": "recP9G0xFJ6R0ic4W", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d2c5d2f94a7fb9433ee43650e1f1ce69985e20d80fea21313c6fd894918db323", "asset": "assets/img/d2c5d2f94a7fb943.webp", "original_sha256": "068c0d637db10eabe2bbdc6b4cb090006da91ad9c56f409af68d9af9fd70981b", "product_id": "rec7j3UAWh2YlI5yY", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "05da2c4afa381e3676d02794219a940414c57a84b345b34be94b731217a102f5", "asset": "assets/img/05da2c4afa381e36.webp", "original_sha256": "1ef10c80e09458a7a00ce4ed4675891fa367a65e942e05c02fc06a2ae6d750b1", "product_id": "recSZs9cj2ied4PUZ", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4cdff03185769fd693b1343fc5113fdf059369fa83623fe99f98568320aa5593", "asset": "assets/img/4cdff03185769fd6.webp", "original_sha256": "161b3522ca31b2f085739cb6f140982584afd91e61b5513b05175fc2e1650a34", "product_id": "recNaU2YoNF4hwr81", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8e7221f2e388c31d8512e007c77f1c89277720b1a3388fb6d6c3c4e4740aa1de", "asset": "assets/img/8e7221f2e388c31d.webp", "original_sha256": "1a2e532ffda1fc33fff57f6dd090614f7d2935213d2772fbbd36fef4eacdd0d6", "product_id": "recXLEgmjPEE8UIOP", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a01e5d12f06616fbb2660062d4cf91bdd0205c86ad8608ab082eb5bcd570f835", "asset": "assets/img/a01e5d12f06616fb.webp", "original_sha256": "470bab98d12e691625d4b24980e3d4f0cb4103709bbfe9a4c18f8290b3e53d6c", "product_id": "rechhovW3DNf2MNKu", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5c1b71f9965c2e62447f0c1bbc37fe4556c63325c230741f78df85de9c40284d", "asset": "assets/img/5c1b71f9965c2e62.webp", "original_sha256": "a1ebea5933378651459e758ae82a85dd5f44b4a0c68f7fd09c71e7336b8dbb92", "product_id": "rec8j5fyNSgYAbKVh", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "34771e551ce4da668377e06b30dad4dba29b760d378fa585fc6e17a0c187486b", "asset": "assets/img/34771e551ce4da66.webp", "original_sha256": "aeab70fd34550f29d4f9527c25058811b89daf2747abc4397cd162bc60966574", "product_id": "recM0LKUQr7kCVIJm", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "3c5beaa5828f8e2b0fa631bad3e6017782744b902fee41e01008a63b2a21993b", "asset": "assets/img/3c5beaa5828f8e2b.webp", "original_sha256": "574f96faa8946c4cf3b5f8a47b63dd05b31a3bf192fb27ee6c2b5e3088f5deb4", "product_id": "recc9Z4pbHa79a232", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f9c6dff600eccff14bd4363c7a025df91580efe5e1493cb75c591c0e45102aa9", "asset": "assets/img/f9c6dff600eccff1.webp", "original_sha256": "13fb7b4559dda792913c232e0ae53c877bb39eae7e9f9404c938719042692383", "product_id": "recio3vgWqV6E6nWP", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "82077e3af4f4583a175e0e2b3e74dfe5bd10a24e602df311165e7c0c41d4a285", "asset": "assets/img/82077e3af4f4583a.webp", "original_sha256": "41055fad5e38cfc3c2ebdb796d08c2d40a6f993c8363ca1d70fcc5591f3082ca", "product_id": "recTtoSx6LPDVshuk", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS02_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-06: exact sixteen independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS06_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-06";
const FOUNDER_LG_ROOMS06_CARDS = [
  {"sha256": "cf9fd08c12d8f831156098e7201bab6f89a29536ae10d289b78638f6c739412f", "asset": "assets/img/cf9fd08c12d8f831.webp", "original_sha256": "da4a5fcd8486c88d68892e342e1dbb995baa64b14b56bc20d84f4789686d9877", "product_id": "recg5tg469ZKE9UwC", "organisation": "All In One Cabins", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f2fbbfd9dac3aef64a2544c728d7b9b2e3bcdf7a1468d3a032d1d7375380ddea", "asset": "assets/img/f2fbbfd9dac3aef6.webp", "original_sha256": "22c5c1803b36dbe348fe0ddb0ce8c4f7807e01f99bfc1ac317079332567f8bf9", "product_id": "recz1fNk9SoCzF2QN", "organisation": "All In One Cabins", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4d02ae92ddbb5ad26dfdab87daec3f017cb7e616edc802649f6636bab2f08e3e", "asset": "assets/img/4d02ae92ddbb5ad2.webp", "original_sha256": "629cc1c379cba3bd0934c79ea01ed855d81e6cd8da3c03b87da5d23dd1c1667d", "product_id": "recsp5WcfaTUUPUEe", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "64fa8ace77ea5f94152b75910c7541ce975a080ff3e2fb4339acb77ef5d833de", "asset": "assets/img/64fa8ace77ea5f94.webp", "original_sha256": "40c75dda3f47241233fa47da7a204eb91cb5e526314d928eddc4a481703306db", "product_id": "recydqpN5Lb53S5QH", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b9632cc413ece447de5e9429fde626748cbcdeab1b4647d1c943b7c1b9aa9a9e", "asset": "assets/img/b9632cc413ece447.webp", "original_sha256": "de4f25ec4c178f6c34ae719e1f44638c8b81a87be828a5460becdd34c6a4a775", "product_id": "rec47JjB2uMP5gkBd", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "31cc493dc426c92235abc8d9154dbb294a5db0377ad939cfc8aabba19f6d5365", "asset": "assets/img/31cc493dc426c922.webp", "original_sha256": "23fa42dd6ee949f3a570d29cebddcc474c2f787dd4755033839062d71fe98986", "product_id": "recXsqRqhNvo7d9jt", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "81a2349081cb42d72b141ca1ead9c340f9d4f80a4bcfd6d09fdc5aadf3568dea", "asset": "assets/img/81a2349081cb42d7.webp", "original_sha256": "f745976ee591977fa35b839f615a4d8fbaae0d44cd150511d9cdfb03323aec11", "product_id": "recQJtDL60DynZGY8", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2fe7c9f61623d35a7d96968bdaca935aee262cbc6637b9440a6e02f390fa689a", "asset": "assets/img/2fe7c9f61623d35a.webp", "original_sha256": "06bed2a248351eac723fbcd9293f46666cdea96dacf2d303aca0ff8690a74bd0", "product_id": "recYuLnuUG6i1kS9V", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "0746712f81123603294d9780e128a2ea1b176f081765d37af50d164c1c8e2434", "asset": "assets/img/0746712f81123603.webp", "original_sha256": "aea6a4c84e1739fb23675b637043c0375a26a54a672bb326db993fcb37ac7c2b", "product_id": "rec5ELeTdtQfsZ0oi", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "abff3324a62c571ae2e09b2e8881a7e7233d940350242b00613353ca7d35388d", "asset": "assets/img/abff3324a62c571a.webp", "original_sha256": "2765be995b2c13fcd781d67c78fea6559ab1a5fc1ebf4c9832ca5a8fb11b7aa6", "product_id": "rec2K9ejMLjEPRKoq", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "70da67adb3ec38edde686a38cc74bb3b1001ac21a6cfa50f21ff13d5ce75c197", "asset": "assets/img/70da67adb3ec38ed.webp", "original_sha256": "1102410472dd440a5460bcb20abfc56ec0a522106c2aa045e58b5c16e2fda54e", "product_id": "recXaAApdni8k0SQb", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f7352d89a61803a23d8dbf51f760ed2f56246f2c89ea3e9ab052972d9d3d7cb6", "asset": "assets/img/f7352d89a61803a2.webp", "original_sha256": "e478760c2bcdcf0d317859f98e22bb0a11accc575fd73ec86895c8831fb994cd", "product_id": "recnCy08NkmZJhddo", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "169643d6e5c5055c80694866a3be6f11f0c322a7df08c3b9267667a27250c602", "asset": "assets/img/169643d6e5c5055c.webp", "original_sha256": "df1e22428ddc733b6fa2739c93586451ef286b3a17d8688afbd62da18576a332", "product_id": "recCdvhzJuoDrj3F0", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4d21486954c0bfc528530738b9b3a6d527bb1dcb2f87b928adadbd8e2530d20b", "asset": "assets/img/4d21486954c0bfc5.webp", "original_sha256": "c32e35859395e86a10ff78cbe8c3da01d0013d48a625f8d68e0bf91fc0b366d5", "product_id": "recGiUv7TVW9ZWgJu", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c3d46a8d51db747c7f9050d32ba9f1aa33ebcf1d2d5205eb2a5a31083a502550", "asset": "assets/img/c3d46a8d51db747c.webp", "original_sha256": "fd13e3e2605e5e0bbe4763ad6ba09b5223d1396575091b898dd41e7b4a9c33e2", "product_id": "recAwfzWN7yA1UNaH", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8132f4bba6f004cba71d53836bd0c17db3d689be1bc119a8a2433b06f125c345", "asset": "assets/img/8132f4bba6f004cb.webp", "original_sha256": "b48d11faf84ab3de91acac9cc1c3117b57f8d037cefb3aa0437a516766cf6b17", "product_id": "reczTXdqSKKYAYLI2", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS06_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-07: exact seventeen independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS07_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-07";
const FOUNDER_LG_ROOMS07_CARDS = [
  {"sha256": "832cc2a95280a66cad4d1c79371d01c5d9cb8512f4d13f0a1c71854a3e74bc18", "asset": "assets/img/832cc2a95280a66c.webp", "original_sha256": "d8c313d71d98064ab23c00503a8eb612baa55219c95866f19781ca80922d159b", "product_id": "recl5EAe5NeUxAbfW", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5f511a6f99b77eaa16ffec083d5c10683e3b979a56e37772a4b5746fce8568e6", "asset": "assets/img/5f511a6f99b77eaa.webp", "original_sha256": "307c1b6af39f48258844c8b21fd34c445a4d047abb48231a8af1d49626326314", "product_id": "recsttJpvO8FKWGtk", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "0adc06a2119f84cd34ec31529e5b0b8a197f90204fee28a0be218121457e79cc", "asset": "assets/img/0adc06a2119f84cd.webp", "original_sha256": "1b631edcf126aae58d29e65d1dbfcc5e01fd534dbd268723b35d674d1f0e712d", "product_id": "recZRWvTGx4FcQRz1", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5054998a6a3f120c6fb66ecfda68374e1ab6b572f1855b011172a8028f0e463d", "asset": "assets/img/5054998a6a3f120c.webp", "original_sha256": "c823c245f7f1ce3fb9b92a2bf50edb887f2eb32f662c18e468bd08318cd0b114", "product_id": "rec0NykprX7IahOTA", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "88938a80355e0f1fa6976be89b6c473f2e9807428129bddc2d9da090ce78a711", "asset": "assets/img/88938a80355e0f1f.webp", "original_sha256": "b0249f457b4d2faa55310f87b9daaefabbeab3159d496c9ee56a49f474cbbda8", "product_id": "recHgANkNQvioppT5", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a4addfc6468ad01ce26d8327966e5110fc15b1b97fe8cf4212c1b1fc13d0bc0c", "asset": "assets/img/a4addfc6468ad01c.webp", "original_sha256": "c65169f113a00420427fe61b4dbbf4a69bb16a52272f7b9d55f1ddf40e8289b3", "product_id": "recnOQWknqfbXkNyJ", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "130201d326cf869652cc2b920cdd085e241d16837fac77509c54a9ae4f045d9a", "asset": "assets/img/130201d326cf8696.webp", "original_sha256": "e03241227a913ac9fb85a505fce033cf1dd05a3ea119a34073635843a175439b", "product_id": "rece0evO5DNtEsGOP", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a5acefb6dceb78a07e647e958986bf7ff11e72075ff49796bbbda57af8d5d070", "asset": "assets/img/a5acefb6dceb78a0.webp", "original_sha256": "f1b821b3f911cbcbed884a01bac15a3452a215458a1991569af5783be3c20278", "product_id": "recf9STcuWf7eHa29", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "392a762f0ae7ac4f0f3114c710d861a28cb24293baba395030f77e6b0c8df6f6", "asset": "assets/img/392a762f0ae7ac4f.webp", "original_sha256": "f2d7da0f26d6dbee5479f5438375deb525ebe062c1601301132cc3555ad14df0", "product_id": "recUs4gexxlfkaiUj", "organisation": "Garden Office Solutions", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e158a4d60463400b88d716361b3b73230ba62bce2bd4bcac39186df5b9acc7f0", "asset": "assets/img/e158a4d60463400b.webp", "original_sha256": "6ce0e66d6230393b8475761aa0a95e63b061cd7dcc9fd9bc421f593f4431fd3d", "product_id": "reciolethPMEn50gQ", "organisation": "Garden Office Solutions", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "89210de688cfc4097446060a05f97e81f25420c58d5f0c54e7003ef62e34c8bc", "asset": "assets/img/89210de688cfc409.webp", "original_sha256": "17b286060ebafe8cfdcdc30046600ccba62133b7177a684acecd06fd4892d80f", "product_id": "recUnUAWq0TWkNO5C", "organisation": "Garden Office Solutions", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "614d6e78e057ace8d8713d50224f607a007c9e15dde6dec46d601b70d5de2175", "asset": "assets/img/614d6e78e057ace8.webp", "original_sha256": "dd18067afc86b990dbf19f1fc09e0412c7a3e027c5a7a8c796fe387f0e28caa3", "product_id": "recnBe46LKTCzLJ3P", "organisation": "Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "89851a421bab216c474eb6eef3dd4cd630001939b74b8f243b467d15dff9d3db", "asset": "assets/img/89851a421bab216c.webp", "original_sha256": "0d4ad8bddb6c828a6ffcc738639cc41f1e6526a1d5705bafc22fcecd01f3b5dc", "product_id": "recMYX68xsyrwVoR1", "organisation": "Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "0b250f5d1dba277af1da53707f0a88081fcaf7cb10a7fac86948416504b62143", "asset": "assets/img/0b250f5d1dba277a.webp", "original_sha256": "1c370cac9d9a69a1e0b922ec0742f86890ec27657a226dff6adec9fd50117d59", "product_id": "recQhafVxkW46trn6", "organisation": "Modern Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4ab36c02538d2d6965e0db19c7f84f3a13ccc22b0bfcca1c2c94b2dca4d9a2dc", "asset": "assets/img/4ab36c02538d2d69.webp", "original_sha256": "0bf0806e32d3bf6bba088298d5253c244ecece1b6a9a694c73289f26ff1cc7e5", "product_id": "recSpzyQeSlo8yylE", "organisation": "Modern Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2d43c2ed1c8b38e8f0b1c13178ed611fa591c391fd33dddd8e1a2906ce3d5c03", "asset": "assets/img/2d43c2ed1c8b38e8.webp", "original_sha256": "6426070ffbb62fbe0d46d1adc75d6dd778920d0a67a1e1b59c590206389f49d3", "product_id": "rec8yqq3yj2qFyU7T", "organisation": "Modern Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "39ed0bdf69adb133a893e974f24a90b5cee1461ef92f1c6ba0426a9dad971d37", "asset": "assets/img/39ed0bdf69adb133.webp", "original_sha256": "f528991c4264c9b89039f34ba065fc5f7860683da7689e67201d4a2540e87142", "product_id": "recGMPCzZKWL0MO10", "organisation": "Modern Garden Rooms", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS07_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-08: exact fifteen independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS08_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-08";
const FOUNDER_LG_ROOMS08_CARDS = [
  {"sha256": "98e253b85a1527d17ef16ef2e9fdfb2272e0ffb92544cda84daaefdc576578fa", "asset": "assets/img/98e253b85a1527d1.webp", "original_sha256": "a1a2c0d13185c35036695c14de568a30916fb09d23e51b97a7c8308ce56b9939", "product_id": "recsgAs9snaK2MAfa", "organisation": "Adman Steel Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ea2fb2bd64cd468dbf8d889672b3fbe6cecc7a5a87034c636f5e01fdf52a7559", "asset": "assets/img/ea2fb2bd64cd468d.webp", "original_sha256": "e34cdbdc632702413bc0b13eafcbb6eb1d9cd6aa5bb1e3707c2dd1b1fba50a76", "product_id": "recA0HnNkzltWWhzi", "organisation": "Adman Steel Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "1176dbd51d9a2c453c223e546fddf1302e18392120fc7712f4ca965cb7616096", "asset": "assets/img/1176dbd51d9a2c45.webp", "original_sha256": "e2dd34dfd587600557a8adaaab899f99dc84a28971ef5c0a80020ae55abb6078", "product_id": "recnbJjoXIbfxOgk2", "organisation": "Adman Steel Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "0b523e3c50e20eba6e807dd085b6fdd57fe762cc774dbb2509f0a98a436e397f", "asset": "assets/img/0b523e3c50e20eba.webp", "original_sha256": "88d4ccaff28c87b33859addc4c863c4a0aa64a4e08a4b7c3766c102e78730634", "product_id": "rechMRoBym2H90To9", "organisation": "Adman Steel Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "21a057434bf6770c052231012a1c8ae06963ee393820a627a4d4c4b8a11cd01a", "asset": "assets/img/21a057434bf6770c.webp", "original_sha256": "c0322f776f86f9ed2b3485cf1481593b44fc05f3cdb3b6ee44e0d5e3fae1b635", "product_id": "recWPmFXg8981XQtw", "organisation": "Adman Steel Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a018cc00ed732ba4376e75c68f54bce4b56a6f971feef2d696961a5e1bb8b928", "asset": "assets/img/a018cc00ed732ba4.webp", "original_sha256": "6874a54d3ad4c1d940c95ad49b065fa3d20b3f7ead4a6fb69495dbcf78fe463a", "product_id": "recaGNRHjWWXqcX52", "organisation": "Adman Steel Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ff5f8d286642522037272e85deb00ac614e231fa03f7e8705c149085e4d81cfd", "asset": "assets/img/ff5f8d2866425220.webp", "original_sha256": "18a05f48d6d077a52054bd957cc68abbb5f068e6de8d36294b048d400c1a271f", "product_id": "recMklMPlZN6DAmwc", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "71018d1f90cbc136bbf8e3166b84b80fdb5f058e7af11d4f6daf96406790786c", "asset": "assets/img/71018d1f90cbc136.webp", "original_sha256": "2f9444bab542629d769de4e0e9b1fcc2bfacf21dd6afe9b5dcdd981de3da742c", "product_id": "recN0bJ1hnq0gaZ2R", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "650ea06015173c37aac8070785d4343332b0c108dbfc65d0e248c2f6eb9f6246", "asset": "assets/img/650ea06015173c37.webp", "original_sha256": "19d3274fe6ac5f84bf4c5d095cebf5719f37a32f061020bb512e0b32e3ff5dfd", "product_id": "rec8hgSQtX38xqHdZ", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "3fb0e5a806f013d5eac3e018fb4b311b357e3accef9c3a048ab17fd4fad8fb2b", "asset": "assets/img/3fb0e5a806f013d5.webp", "original_sha256": "b7c59310fd8f0bc619932d22e6418e5bb791340041064b95121d1e987676ace0", "product_id": "rechrLK9CR0ukDXrY", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "3869e7fec5078eea569c920808be76527542fa7712955e0c5f31d1128e469ef6", "asset": "assets/img/3869e7fec5078eea.webp", "original_sha256": "35818b46b42432e499bcb4b0825459cb9125dd3fd43f6056ad4d6ccbe5913077", "product_id": "recCF6Fdi2i1Qo04Z", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2073ec56f1054bf38fc6f450c5a517cd037bf96ba2019e68e05839a00cb7d9b1", "asset": "assets/img/2073ec56f1054bf3.webp", "original_sha256": "e601122d05144ced6bf9263649bfc42d8549d036bf34e9ae51aa64af3e5b0a44", "product_id": "recXNnHMEexJKnLGA", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "06645b583eaf2e83b41c2317b26406d89b203a600eb360411d36799e44c21943", "asset": "assets/img/06645b583eaf2e83.webp", "original_sha256": "a8f17d48dd05822a15a8d9310762b2cd9b2cf11f9c2e8b1aa59cde9332b03504", "product_id": "reccTIKHePHQoK7XX", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bd570b937cf8f7dbf4764632f466e18c459b563ea83eba966683822524e190c0", "asset": "assets/img/bd570b937cf8f7db.webp", "original_sha256": "436c7d449091757b560bff3e125fba369faa7f594b02683c6c5427b6b6f178a4", "product_id": "reclM4VYSSq9lsMtp", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "21b1121cd96040966083d65f0301ad0d3b37ce2d3612a81e84c898dd876d76ac", "asset": "assets/img/21b1121cd9604096.webp", "original_sha256": "33282886046873514a648d5bd358fb0095cd8fc9be68c5392541faebcf3f4547", "product_id": "rec7SV0aGZjcDYmF7", "organisation": "East Coast Carpentry", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS08_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-09: exact fifty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS09_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-09";
const FOUNDER_LG_ROOMS09_CARDS = [
  {"sha256": "74461b57eb2f5907ac363e6d562d0c2d665e6d54d8faad65bdc31b658e550946", "asset": "assets/img/74461b57eb2f5907.webp", "original_sha256": "eb20a8711b1a741c189e0b247669600fb10de23812d5a4f96704432dac84737b", "product_id": "recBNvHGTweLtP11Q", "organisation": "Quinn Offsite Ltd", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ecd9683f363bcfb2ddc81cbf537719ef5a79ff8cf1f3f4feba72c7481fa9978a", "asset": "assets/img/ecd9683f363bcfb2.webp", "original_sha256": "977bba9ee9f953161a2c01975c22f3377dd889951ccd96e3a41912c8c62e306b", "product_id": "recV5fkX17bQhKyK6", "organisation": "Quinn Offsite Ltd", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "905d86c56dc6f42840d13085e0156d4f069d08bc0b278d8fac7b963b67abad16", "asset": "assets/img/905d86c56dc6f428.webp", "original_sha256": "f51498e06b8718d27b2f3d6fd81ffa34a84899e51ab7f20d0ccd0948e7f0f916", "product_id": "recVIn52BXtBRL0XY", "organisation": "Sonic Box Studios", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b338b357161179a54366afe8d17aada2f8c0824fdeef5bf9ff7cf5efefd54623", "asset": "assets/img/b338b357161179a5.webp", "original_sha256": "59e86ec8ad49164755ec6e1ef6784277296fb6898e7f74c7ef8edaa329f28d0f", "product_id": "recn7Scwt64Udigb5", "organisation": "Waltons", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c2396483405d2690e23ce46350baf2ec277da9497a36abd790ac01e64b1343f3", "asset": "assets/img/c2396483405d2690.webp", "original_sha256": "faf0a7cb11df91d3a12a97ba9f87f111ef63aa02d67d620b45168c93339a2887", "product_id": "recmUztxenbT07NQD", "organisation": "Waltons", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "83b9f8ce56843b214d700368ab16bd58e7e422d9763c14a4717e00ca04d25891", "asset": "assets/img/83b9f8ce56843b21.webp", "original_sha256": "e08564754f08e4e1970958138c79056dffd5fb7320697edb6b14dbd782797e80", "product_id": "recFQ6LsmRjnd581W", "organisation": "Waltons", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b4e5c3619a10e4f89a9e209bc8f9173495d408118b4620c067080adb727d70e8", "asset": "assets/img/b4e5c3619a10e4f8.webp", "original_sha256": "efaf48a7f272da4d87113149381ee5a9693295301f5a00a3f611cb229f732701", "product_id": "recErdzg5LWrkYNas", "organisation": "SIPS-House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "15e72b3f3b1600548f1789a6a4b58a99612fadaee6e4b2e9566a0d46ef5cdd06", "asset": "assets/img/15e72b3f3b160054.webp", "original_sha256": "676af0662a232f739a7fbe682a786140c9eff31cc331c69d812da5edd1165720", "product_id": "recMEoBeFD3t9qknz", "organisation": "SIPS-House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "25ebe3c19f7b2753691a83f8672ddec4cf24a515eaf78e2c96f9e02955bdbe22", "asset": "assets/img/25ebe3c19f7b2753.webp", "original_sha256": "43a08624e59a4e9b61c6fe286b7564130de298748506d701e1e68807aac26dd2", "product_id": "recd1HzZxLve2wQal", "organisation": "SIPS-House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f0549c5abaa08b7b69ea89e1972c15aba688fe5aa6aa55b88477211ad723cb0a", "asset": "assets/img/f0549c5abaa08b7b.webp", "original_sha256": "20d0b8253135c5556d816f09f9b0c44f5d217d96bebdba6898050ea38c5654ec", "product_id": "recVNmE92vIrF71er", "organisation": "SIPS-House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "83e01272b7f10598d9133a45ed05a03b5e6e998b3bd0d995da7a4c55a48b1a39", "asset": "assets/img/83e01272b7f10598.webp", "original_sha256": "6370295fe7f699c0f40644eb829c089c3a9fd757ea97e816e6f9b9f119af1024", "product_id": "recLFcbd91L8vYyeC", "organisation": "SIPS-House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5d3c267d4ee8ef26aab27fa35135bf7fd9f968320805651630359a526c03cc4e", "asset": "assets/img/5d3c267d4ee8ef26.webp", "original_sha256": "119ae3560209644c4057b96ee2b8a8def7009a16aa76a50de71cce73a92960ae", "product_id": "recWfFQ7j7PLFXDwz", "organisation": "SIPS-House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a3cf2732f0c7b923118f1813a31bd17c88f03b1c9c6e11aca8b9ead21f3bb9be", "asset": "assets/img/a3cf2732f0c7b923.webp", "original_sha256": "3ce7c65fb844bd60b951bed63e72dceb187581d4f65a00cab5ef7798fea44945", "product_id": "rec2kgqP990nZPkmN", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c90a4795c3ed5f7eb4cd8b9c4fa47824208cbfbf6bad14e079b60bd3cde6d853", "asset": "assets/img/c90a4795c3ed5f7e.webp", "original_sha256": "ff0938e85c6e7beae13bc4d100409aef2cf42c515ef6764efd728fc45b7ac06f", "product_id": "recQIhbMjC2B1EJvR", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "00e74d20e9b4d479e809f3d408dc1b8b70afa1732eeeff754f0f98cc77a34033", "asset": "assets/img/00e74d20e9b4d479.webp", "original_sha256": "2c0d7829c3f7483cdd8f7d29b643991d1419a582909c1fb17fc8ef7e4c8f4902", "product_id": "recTm0jDWfdkDrV1T", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "0e7e81641b5da57d9ccf656fcf97505a11b7646102a22cd58ae9c33521e55560", "asset": "assets/img/0e7e81641b5da57d.webp", "original_sha256": "2fa9222f9c0f086e3b9c04fa8bcd418ee79361497651e8a8d5bc6cca4f5b2aa8", "product_id": "recrTAV9qTBQqNMhB", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "299bf9dd91f63767b144092e05b76b5522b377bd0dc463a26b7332da2031009f", "asset": "assets/img/299bf9dd91f63767.webp", "original_sha256": "a372a50b3e3f4d3938aa824bf21405da7eea05d5ca209af11d80cf05cf0b3259", "product_id": "recw0oy0R5hOJwoAs", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "242700621a5d1e069477d75c5bad339f387d992dce3c84599c633796f174d08e", "asset": "assets/img/242700621a5d1e06.webp", "original_sha256": "15ec504ecf4d87435941a285b5ac80ba4dd637db4c9537d5ca05bd08525726d2", "product_id": "recgzy5w1BEgaXIWh", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ecf0a07127f178f659c084d981e96a964ed7b242e6671ad6f31bdc7a3e62cbfd", "asset": "assets/img/ecf0a07127f178f6.webp", "original_sha256": "513395dd0284122bfc68e8d92cd94bf8a084c638e86692e67882423c6c27d6c3", "product_id": "recjtDoDYtp7TKCze", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b3c80d9468ee110a80ab58c468f0f9f5b494b00f6c8b496aef1278c7409b5b3e", "asset": "assets/img/b3c80d9468ee110a.webp", "original_sha256": "b95bd323be653f61ce721b9ddcd1023462e55e90c8534ad375b52c01bd58b741", "product_id": "rechyfJmxqpq0gXar", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ec8134c02c73e909b9eb7f154fdb50925a869220b71dd430589a883d26a47c61", "asset": "assets/img/ec8134c02c73e909.webp", "original_sha256": "5169c79ef27e19c97c7d19f4cdd1099b298f3c719b3f0162fc13f75315af7b0f", "product_id": "rec6JXaajiwtnUdwY", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "1e2e98d2a5b9198f4be7ad2f5cf59dce4f8005708625b009e577483d38e20b9e", "asset": "assets/img/1e2e98d2a5b9198f.webp", "original_sha256": "bbf148763b12adf61a201ea929387f78f5c0cfb30f637ea865e7e81ae8c0eaa8", "product_id": "recjgqTDUHFpSLnQd", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8bc3412c998b809000b6cb42edcc08cde2348f84c8463e8c34dc4c0528eac55d", "asset": "assets/img/8bc3412c998b8090.webp", "original_sha256": "1c7e518db85e276dc5a4c42e00361f32a3e23f56499290ade2a9f4bffa9abba8", "product_id": "recF5h6dy0Aa4h2o9", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5a2f66c19465d956643263ee9070a0a7f7c6b9ac946fe198313090ebb959e099", "asset": "assets/img/5a2f66c19465d956.webp", "original_sha256": "53c5d4ffdb7c8d19f7216230027a3a4672aaea63cb304febec1698f8dacb6f4d", "product_id": "recLnwgY1hYQ7RoFZ", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible upgraded glazing configuration. Design details vary."},
  {"sha256": "7e1f3275ba0f4ae33af536bf180403acc967f551e270bc632a3e2e413370351c", "asset": "assets/img/7e1f3275ba0f4ae3.webp", "original_sha256": "1754026c952b5ee3de9667990edaada1ede0eec8c973179135df0b539ad47e39", "product_id": "recdwhLA4peghJDCp", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "374f9484bd57a3edf46ffd57c2a9718649c8ef57712a353e2d6af78bca2dd1b4", "asset": "assets/img/374f9484bd57a3ed.webp", "original_sha256": "cbfb6483e1f482b262116b5416c0a087e4535ddeed33bdfa92cdba9e7a5ac924", "product_id": "rec5fNhz7DqBLYWCj", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "668e65b7de45fc2b80a64611016d5c9174e5135083bc4fc16fe5de430cf43cbf", "asset": "assets/img/668e65b7de45fc2b.webp", "original_sha256": "3c8b5d0e8144419c84b049b00cf62ee771df1869ca3a0731f498de955ec8df53", "product_id": "recuWKnbVWYbEhrK3", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5c96adb50c3e4392bd9d6719ea1e4f70a220a333fe4dab0faa7516fbfdc661d4", "asset": "assets/img/5c96adb50c3e4392.webp", "original_sha256": "c82440668867c0e0171ae1c541cfb69ff384eeecfdaf5c0bb24db58bd05c3941", "product_id": "recUKmP4ZlYiDeVLd", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "be292c99cd57d408be01168b4a70bb3637ea8719d0b92396c8d30912c94c00dc", "asset": "assets/img/be292c99cd57d408.webp", "original_sha256": "4a7dc0acb623e398b74c956141a14bd6a98070164fff45c56632535c10cefda7", "product_id": "recW7uUuoy4Wfm9q5", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "35b24a8b21cd2ced4b2a961f652d8e2c5197f3c560739c5f398c73b7124845f0", "asset": "assets/img/35b24a8b21cd2ced.webp", "original_sha256": "8271442c352d961371b7f3b89d2ce3dea3e44397b17a68b9fbc0eab8f0d3d650", "product_id": "recMoOtahhXPEK7xM", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5bce6dc9ee7931e81d084b1b74ea36bf71b0e3d4e4186e164209e83fcb0d7e10", "asset": "assets/img/5bce6dc9ee7931e8.webp", "original_sha256": "a12b29b5e283f80e5402664cc9f32b0b56de26d18174c5ecc1d03253c766ef6a", "product_id": "recoyHTOe3a23d2xv", "organisation": "Steeltech Sheds", "caption": "AI concept illustration of one possible upgraded glazing configuration. Design details vary."},
  {"sha256": "0d49eb1ac11875060dd43c97808659c193ccb1a624ba40abc359fcb221d4f584", "asset": "assets/img/0d49eb1ac1187506.webp", "original_sha256": "c1c13241531d897cafea60db4bc03b67635ab7f1f2e6793e3b197de66b81311e", "product_id": "recI4u9qUr2DfWHdo", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "2074889e86240e047c82700e2e062a1c77a3ddcd7e3d82468c565aa3285580be", "asset": "assets/img/2074889e86240e04.webp", "original_sha256": "cb6f35187de5dfe008a1ab48cbf707fc6a05a640cea097f75a77369e92f4ae04", "product_id": "rec7va4elQhxQ0YvV", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "90d74a9ad13108ccc71c054ee7ebf0f2e3da49e5cb601e9ec2a6242239bdef9e", "asset": "assets/img/90d74a9ad13108cc.webp", "original_sha256": "f1b64c2e8dd053ac530d21a69d26877afd425f9f3fe5fa5a58026ec33e8200b2", "product_id": "recoxB8dRxrqmSg7L", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "f2a5bcdacd775f1b257b3e56a9ff0d677749a018e3d35d7594e8a60406caf899", "asset": "assets/img/f2a5bcdacd775f1b.webp", "original_sha256": "627ca1d667871d345fdd7499c370722690fd1fd708b2de7a540f196fa6ae0558", "product_id": "recstfGDfONMJJk4P", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "9020570dfab119f0f86a029e558dcdfc782d061ab13d91beecebbefc5bf5c893", "asset": "assets/img/9020570dfab119f0.webp", "original_sha256": "4d27daaad4f43136964f1c97f4e73e5adf4e069fff1940f825bae91ea2bc6ec0", "product_id": "recdTWdhauaxBp3I8", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "68d6b617f3b3e4921d17d0387cf1bb51b960d0b45a6aedeb0bff755c52ae99d1", "asset": "assets/img/68d6b617f3b3e492.webp", "original_sha256": "70d7ce5fc2feb90b81e38f9f6f5d6e04f21871ae6a1ff062a693f001af80c6a8", "product_id": "recJhNR1MNaNySnqE", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "a0281b3c7e1b14333c4df19e32960667a21e048180dcda9879ab30d8b01dee52", "asset": "assets/img/a0281b3c7e1b1433.webp", "original_sha256": "807dfb75fcac364d328756423733e1d6d90811240d261627b3a654f04ccf99ce", "product_id": "recmSMswDKnieOdnI", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "d0210ea9cb67d9624eb3caa8beeac460617d27e60e02bc396094e169429e20b6", "asset": "assets/img/d0210ea9cb67d962.webp", "original_sha256": "840e4e33c32b713e70a87a860988117a8db0863e1c6dfa458b7f72458edce6a1", "product_id": "recs7MhTctE0OXJAo", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "a8b0dd5a65ee655ecd0f96164a287cd93e5fe56859b5444cf80185d39d9438d1", "asset": "assets/img/a8b0dd5a65ee655e.webp", "original_sha256": "f4f0fc68727264e66e04450401b46703cac3fc683349153c1d17626c5fc47b4f", "product_id": "recTmznLRs94g9fls", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "4431c1e04ce31012a0d01f62acf69ab74c2893489f76b162171cb617d68ff730", "asset": "assets/img/4431c1e04ce31012.webp", "original_sha256": "0ca9c2e1547124a5939ab53fc8956a64804f9964d069214cfefce71403eac035", "product_id": "recltaZF2FYRo2Qg6", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "17702ecf858ca500e15078c5ca2c62b94b245567b2e7e4a76c54273db5c2e35f", "asset": "assets/img/17702ecf858ca500.webp", "original_sha256": "77ef6cc9c01b3502520e147c7746a1152338c06939faff5f2329f3f22a0c5973", "product_id": "recBwIwkgMXs2tLHU", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "83208892d160ca5c9ed4523765b09d94cbc269d900ef88f1161b6bb51bc55bb0", "asset": "assets/img/83208892d160ca5c.webp", "original_sha256": "2918cbe548792119ee8abbd24b7e258b732e296c345da0a4e6e8e20eb47dfb3a", "product_id": "rec4ZpfM1zYyV5DIy", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "c5a2dea281e64a9c5cc8a30812c039107e56c3b79bbc4396ea60804261daae95", "asset": "assets/img/c5a2dea281e64a9c.webp", "original_sha256": "958ef2afbe5b1db11e40e8cad8cd8a9fb5499e055ce523dcc8b40218a781d96b", "product_id": "recIF1lYitX83aO0Z", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "54a27cfdb6c4769e1161f5e4a5c535b9b5fc93df469fffd347b357cde166d089", "asset": "assets/img/54a27cfdb6c4769e.webp", "original_sha256": "91c288279722eb7ee10db4947b023db1eacc53e4ae5347f801daa284d7878cab", "product_id": "recu5t35P6aTRSjsd", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "bccaf4e62d6e2ead93edfcdf7f2ff74fa87701776c9f54ebea341541312f787e", "asset": "assets/img/bccaf4e62d6e2ead.webp", "original_sha256": "1a3f829a0559999cb15a8d5df189bb2fdcb351d37cc3a000b0f0f06ed8a902ae", "product_id": "recE6YWfhBPoo6rnO", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "62f140281cc9cb3f5663765687b80479293f8272787bc65dd90b56e686d1a7aa", "asset": "assets/img/62f140281cc9cb3f.webp", "original_sha256": "b0aeb416d751cf5b06e63da3fe7861c050c1ef2f74a4681b6f251d87442565a2", "product_id": "recre3F4kjawIxrr3", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "063737fcb7fd97be5d98e2776260f558f4818924eb1000b282a6e404a7cc8aea", "asset": "assets/img/063737fcb7fd97be.webp", "original_sha256": "54beaced8df66fbeb26912489be508df49ed9c27312a8e3630b348ffa1aabf30", "product_id": "recmmVA8lLGddxG2b", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "7b71ba4f3f7ab8460f2fdd3ecf72642e7cb1525c66f6ed85aaa2fe4d8ffa3910", "asset": "assets/img/7b71ba4f3f7ab846.webp", "original_sha256": "808543159e74e8822b541760ab58ca19de554cbb283b481479d3234e6db5414d", "product_id": "recfChiaXoSuRvriV", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "698e783ea2702f887de7e03f792d0e67ada165818fd9264f704dfc6f510ca775", "asset": "assets/img/698e783ea2702f88.webp", "original_sha256": "ae879a0b59c1d608952acfcc7497aca8164d06a8ea1163efe849c41082ead4e4", "product_id": "recAg0XHsUdWwBRlr", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS09_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-10: exact fifty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS10_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-10";
const FOUNDER_LG_ROOMS10_CARDS = [
  {"sha256": "a5a1abbb127bad1405ecad2091d51d10093843d34a6e8d47af03941bdfe666c8", "asset": "assets/img/a5a1abbb127bad14.webp", "original_sha256": "0f84d0806bf95bf3af16dbd08e318c458bf2d96a95402803a863d7ab1689d408", "product_id": "reccBngfWSjD3vMR9", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "3ed8c055855b340c5bd86aedf3138fb6adff6ab08a104fb582432cab01a4674a", "asset": "assets/img/3ed8c055855b340c.webp", "original_sha256": "944a77a2d7a6efb2315f76c498f2444be616332cb44b83d1320c7ca3b2eaf01c", "product_id": "recGQnRl8rdrb10OT", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "b217c0ebdd09903dc49ab8f25876f2b2acd6f926409327fec888c9114438a7e2", "asset": "assets/img/b217c0ebdd09903d.webp", "original_sha256": "982b4ecb827d30ea630fded6779c14a8cdffa86dee5e1c85be57fc04b1d4d77f", "product_id": "rec24lUlKe85rkQZr", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "581d0b03e6a55fd1888afa0913efe087464aeef3a3648e1413f180e345d81460", "asset": "assets/img/581d0b03e6a55fd1.webp", "original_sha256": "4a7a9ab09cc4484f497ebb0ca283e4baaefb987154eb8b487205358d159b3507", "product_id": "recUl20yByFnlGf3c", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "255444a5e99a86ac4bc798d63ee89352f90c80a77102fe7344411547ba9f0984", "asset": "assets/img/255444a5e99a86ac.webp", "original_sha256": "6c135e2ac9e98c52de160efa8ca61c999f0867aadd6eb339fb4530bd586ea356", "product_id": "rec23XrAeAQXjZOhP", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible bespoke configuration. Design details vary."},
  {"sha256": "27622e1003497769c9039ea688f9b59a816c7fcae861bd05862724383b4ea6d0", "asset": "assets/img/27622e1003497769.webp", "original_sha256": "1afa2492753a39fe32b112e538e140146bf4c2eff41d20342f25eb72e75fd94e", "product_id": "rechjA8DWp9vpkQCU", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a5ea1cad75b6483ccb674570d0930016d5a2056f1e748ac89be8fdb9cce3e149", "asset": "assets/img/a5ea1cad75b6483c.webp", "original_sha256": "e54c032b2090d581776bc4a0ae99861fe891e001a256de052b251bfc3758d183", "product_id": "recQQla3qVqvygPGW", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d1e6d6f50edb933b831dfb983d3b1c1c0ae327844324ee03eeee850402cf71cd", "asset": "assets/img/d1e6d6f50edb933b.webp", "original_sha256": "5fb230875d620bddeb6907fe90414ca1e35b8cb64f90e5458c208eabad143a44", "product_id": "rech1bMcgWKvoGOSC", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e29bc283d7dcd8b1d8427df968218c72142481cb65104acf107bab9d8ca61942", "asset": "assets/img/e29bc283d7dcd8b1.webp", "original_sha256": "cdc3461386a3da0c99b798463e4980d96ce0bd6ca447d6e91df4f234b89c570a", "product_id": "recbJJoG6XfPVmQaw", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "653479968ebe1d4e16f77c3b772b3d835bb246d009ec125cfde731a0cf97a2ee", "asset": "assets/img/653479968ebe1d4e.webp", "original_sha256": "5c38649aae213d444562122ae3219394d50f04691da811b443b4c5846856388c", "product_id": "recNmbK35U3CuKSGZ", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5996cdf4f0ae3e79ce4a2c2547cdee14c87c85dd1cee4f0381e6967a445ac480", "asset": "assets/img/5996cdf4f0ae3e79.webp", "original_sha256": "bbade6acc362f022db32b9373e4b0fc5ce920ea8df202313af07485e476031b7", "product_id": "recPfsCrGVQPRqhDa", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e792696b4b42a1bf20510630b0d372df631e01c772df1b5a435028aff5133cb9", "asset": "assets/img/e792696b4b42a1bf.webp", "original_sha256": "77654789ab19a0aef1c1deb484f074292eca3b2f02e8c7dc6bd42f33a9ecb9d6", "product_id": "recX7QAMiJrBxhQlN", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "78dbf096823a2bb51f4c0ee41493b11b3f2bf58388cb1ab463fe837477383cce", "asset": "assets/img/78dbf096823a2bb5.webp", "original_sha256": "7533c4039a3ba0d309d69c9305883028f9b1b5461335e37a23d5c7aa427aa2ca", "product_id": "recUJaJaAzeZHOezH", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a7ee4a9ad7ccbeefaad6615a8678ccef64cfafa66d3ab843c785b79d94bf5135", "asset": "assets/img/a7ee4a9ad7ccbeef.webp", "original_sha256": "26e337da408247239a4511ce04ea7af938303dab4da9323a11e06bb26533dd03", "product_id": "rec7C36FNJeiQYgfn", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6810d7e4eb61ad6bfb13662248b875d3de988645a0092e24288934f7ef4bceda", "asset": "assets/img/6810d7e4eb61ad6b.webp", "original_sha256": "e4c31d2d01885ce133d2348db453daa61ec1ee8e5b56e12159e490a0bf2ac1e5", "product_id": "recOD7UXF4dq0uDuq", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6fbc1ef18d39221a4e81f7e711b7d24e0b8f62caf234d681cccee50e547c8758", "asset": "assets/img/6fbc1ef18d39221a.webp", "original_sha256": "3bae5b678d336df4c40f5dda567fd551a1b76da21ff7bd48ff74e676b8f0756c", "product_id": "rec6K2sgykCb8MJkS", "organisation": "Dunster House", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bceda18adfc4ef303d1549f1d176c7f6fc78ede7637bec2d92780ebcc3da4467", "asset": "assets/img/bceda18adfc4ef30.webp", "original_sha256": "a966a5788d047888b0becbf919caa5395fd5c1169aac37e89794876de0a5dc1f", "product_id": "recOBCPZVp10Sih6d", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "726c15ebad2170ee0dad1558e2877fae9c87f7ec3d82149e37c4c58856adaabd", "asset": "assets/img/726c15ebad2170ee.webp", "original_sha256": "2a2b478c123a0b61540d445c3e7229d14a95676c84356739a7c30db015e4c4a8", "product_id": "recQeFJIxr82ld90H", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ee1e1c74471f861b63d43c9d045f09a63bec60659636b1842d78ed9c99b607e3", "asset": "assets/img/ee1e1c74471f861b.webp", "original_sha256": "7b1df362ccdaeea44ab1c8069d8122525a7f561568b32f4bd3e095504779ba33", "product_id": "rec3Ef709wq0wsUN9", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8d6bad2d01ec0e55368042db6a62e742a80da3b852753b01bf2bcc2368084d6d", "asset": "assets/img/8d6bad2d01ec0e55.webp", "original_sha256": "309ae5737c317a59551ec59858b6674d79d8d29ff31398d9ee954a1a9aa4e68a", "product_id": "rec1IAgtmO6bsqnBv", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bfb821bf4b10410b69c928cfce0659d610cab1123f1ff2749ef01521f90fd3d6", "asset": "assets/img/bfb821bf4b10410b.webp", "original_sha256": "e831d599079f9cc5dcd4206ff0e9ae129dd94ffe4e01452740fbb86190a8a9b9", "product_id": "rec65Ty3MUeC4ymAn", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e7cd84d7e460fb18c7639907ddcedfa6db0659ef56bfc257684a4ee98f4a7a77", "asset": "assets/img/e7cd84d7e460fb18.webp", "original_sha256": "82a481b4959b690a63bb7088bba7a64ff348be9b3ae11ecab48472730a171a54", "product_id": "recF6TUlG04EkjZAs", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b2a0b7cb29ffe715cd60b077e3d25f8fdefe44998d49db9690f663fd48ba90fc", "asset": "assets/img/b2a0b7cb29ffe715.webp", "original_sha256": "38476bcca076a18f0eae7b9a4c01e0107d7d183354ecf2a60c71ccb2795224f1", "product_id": "rec8vsGqSdavbumir", "organisation": "Sprout Pod", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d4c829ccdcb962ca600e92e2973201a0ac4a9069a549ab700e1c4680d3ca8028", "asset": "assets/img/d4c829ccdcb962ca.webp", "original_sha256": "bf3324db3c17318d1e3e3a056ed7c6404d0494fe9804b11aaa666047a1155cdd", "product_id": "recDzCduv5x3q1MIS", "organisation": "Quick-Garden", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bb765f6e94a8e8086585140da1ab67ec7855d3f72d0859ae4d240b5c3c536366", "asset": "assets/img/bb765f6e94a8e808.webp", "original_sha256": "0ceb087a81605c94ad9b7e6948c735257f8f55d019c889024a3a78097bbdd813", "product_id": "recX34lTvJT2y9CVY", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "082960b872f55036d7fe4f3821b2b207d5dd2cdf0d366c97ff2c919c9e032c3b", "asset": "assets/img/082960b872f55036.webp", "original_sha256": "f77a12f15d2e6157cf2bb4849228088d847261914d977cc0e011f54dbabfa640", "product_id": "recLg4z2cQydV02Ky", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "cfb4fa2f7622c70b31390fc41b55a4b0f4bcabe486497e1dcf39091ea2be6c0f", "asset": "assets/img/cfb4fa2f7622c70b.webp", "original_sha256": "0148672445ab8bdf74267189c23f41c94058ead2023afed850547bdc90a17da3", "product_id": "recsgMN8y8DV2On4I", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5af5972dac40038cbbed6f85089289424566f462702905cd2dd247d2995cfca0", "asset": "assets/img/5af5972dac40038c.webp", "original_sha256": "229a1d76e7acaeabe40b0c9ad18fa44267d83c29bde7ad0718e564b87c98205f", "product_id": "recP4MFfAPeQfrRvG", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "22baa000904eac88103c7973bb4845a470de1cd61ab9515580953d3d7c902c17", "asset": "assets/img/22baa000904eac88.webp", "original_sha256": "6214589a8d361401c02fae7733993a4163bd9ca134f9a82ffd2e7094a10a3350", "product_id": "recAq2NceovXy5f1P", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9594d0d175648668bdc72518f7bdbb04b4a0cc8636fa6456d00b4a80ad61cc01", "asset": "assets/img/9594d0d175648668.webp", "original_sha256": "97ce0dc6d744835b975d7e9d758caa7d8cee84ea9912cab8e3fd39ae5572cb2a", "product_id": "rec77bRmubsyg6yOL", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b69f8e58a526b48c132a7c2faef4a2139c6df47049a3a5a921c58bbe5765a21b", "asset": "assets/img/b69f8e58a526b48c.webp", "original_sha256": "55fc39b7a5bf6ac9c23d4e4fbe15c9d02410e95fb70ac075ea9438e72a4ae860", "product_id": "recs0H7XsOVufI4ap", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "511e31e2614f20c1206840d50d54e46fc1f130857b8c9eec29487c57a1c61cb5", "asset": "assets/img/511e31e2614f20c1.webp", "original_sha256": "b1dd404d3be503f4de0aa820c18faebe243037cd2d4e53464aff8d39f6db8176", "product_id": "rec5lkqEoNRHGuXn3", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6c5c18f5f572b04689e6eda29bcd9612b64a63ba09d1de312b9ec9722ba7817c", "asset": "assets/img/6c5c18f5f572b046.webp", "original_sha256": "ff2b5c94d05295676c929584a25a47566268d98b96f2bd8f4af2004f14dcc7b4", "product_id": "recT2DoASzrfwSgDm", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a0acb75b745959ef711f9347f714adc43bb541b08d072a8f21a191ae0e70b94b", "asset": "assets/img/a0acb75b745959ef.webp", "original_sha256": "75abd645fe53f54261461d30761949fc01310d1d634af8c2d41d588c4c1c8bf8", "product_id": "recFj5XNkQlgAdgQo", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "581267acda0769c36f8a3a4fa4478940583be1853a8432f8600234a0b0a1ec3f", "asset": "assets/img/581267acda0769c3.webp", "original_sha256": "7bb7841abeba509ecd436bed7245844d628ec597111c35d15eb3dd76c07d5a24", "product_id": "recZKjt6uyincLYdW", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8341ea2c6ac8c9dacb4d0da32ef29a37401ddbd5113a9d38c6a1fbcf68dd3550", "asset": "assets/img/8341ea2c6ac8c9da.webp", "original_sha256": "3e87c5d8ba87b43d3520baa2989a99f0f106d816b0b206d249be6c5154f132d7", "product_id": "recdxtMLemYPmia3L", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "78fda996f1fecb50f3680f8175e29585753bc3038399732b43d25a7d7b15e2f6", "asset": "assets/img/78fda996f1fecb50.webp", "original_sha256": "38226f3b76918de467138525b45556c0973240cd0cce7db3edd41f4f5ef83777", "product_id": "recps04FNsKlopszs", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e5a7264a3859353af3de0fcca1a7bfd058e83d4755e2cfafa7c1551fa966b2ff", "asset": "assets/img/e5a7264a3859353a.webp", "original_sha256": "8fe1dce84409cc2194910d64f3c2a21cf747cfe0d66d4f7e342a21437c8c3a5d", "product_id": "recI5kYLShcneUIs8", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "73ec67edbdd34374e6a8b854e2c7a8026fb53319e54d0994010dd287715c339d", "asset": "assets/img/73ec67edbdd34374.webp", "original_sha256": "f74e54fda8929137f3107e0343e86124b5021b31bbc982dc5a035d0418a98ba4", "product_id": "recdFhlMLdM8H81Ij", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bf0f9fde2c236a601023af13bffe9193ffeb5dea899a0c1a2a72120bfbf3c39d", "asset": "assets/img/bf0f9fde2c236a60.webp", "original_sha256": "d2c4579c0eab03befaa99a7f3a551eaf08446c8c7ef6656b4a659dd27c2bc210", "product_id": "recXte1rzrrNGFLf4", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "fc5440b7e5d269955c00ea801cdbb4df594252ad1619446a732c16970324bb80", "asset": "assets/img/fc5440b7e5d26995.webp", "original_sha256": "575033fae40e15764435f99ec2aee2125e9643d77e3fed8e796a5b1b7301c04a", "product_id": "recLxYfzOghqV7Er8", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "22aa3eb38be966fcd2d378c77c1bac95d76f8285dfab336619c053a90c88f8d6", "asset": "assets/img/22aa3eb38be966fc.webp", "original_sha256": "a10a388a85c05d2159f763cdba1d4fa402bcaef51b4feae5a8fbe874ad981d4a", "product_id": "recJw2eZmsMUZOCKh", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "19b06d3c89bfb8cc365997a36014d83331bacf30eed06d7b8f8c4e46b10d7042", "asset": "assets/img/19b06d3c89bfb8cc.webp", "original_sha256": "c611429d650bd85bdf6e77014fccdcf77777fa5b9e43a080b62ab2b942c3b481", "product_id": "recBo2syeTpdt1pq8", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a433d8a500b900c2dcafe8c8ca63b1826361c99984fa267fe023295bb38f573b", "asset": "assets/img/a433d8a500b900c2.webp", "original_sha256": "745023c2fff22fe9d6c25f14d5a74d804c317a8b9fb0916c8a9b55c2b0904abe", "product_id": "recKEvzfeojtRYUeB", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d523f0da8c974755933a77d94fcdb6bfa2e9973e013c5912bdbd3b08f10ffded", "asset": "assets/img/d523f0da8c974755.webp", "original_sha256": "a0fceda2b70e5d8535754abd49bb90608de7bbe84738055edd9a5b366b278117", "product_id": "recr3iKcGfovQ89IX", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "a1dcbcec00a8f43bbb249e6d5ac057d0cb1523aa6a366432750a3f1713ab4761", "asset": "assets/img/a1dcbcec00a8f43b.webp", "original_sha256": "0c10896cbbb7790c54cdfba29f8404bb65537a562870828b9ce7598385cf4100", "product_id": "recXjnThLhyeZxRH4", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6f2fc1dbaf135a3547fe6bb11d6ffb72f8add1167f61a4c2c4b8b0286e017d72", "asset": "assets/img/6f2fc1dbaf135a35.webp", "original_sha256": "1a842411c0592d824c4ff67bd575bc8db25344d4e608533484fcc4157478a108", "product_id": "recbdz0iT8UJbK9Dp", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9fad993b322c0046837516c6ec77c85f8a09dff82082d179d848d68bd6bd4df9", "asset": "assets/img/9fad993b322c0046.webp", "original_sha256": "c7eaf56458b4b97c4da29e6764e11001c040bae64d389dbe6b3406883bc7aeb0", "product_id": "recTRD5b10gxD2yDP", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "02bc82c510829c429e26e0bbc7da3216c8716e80d8338f00a2d58f4700250ce4", "asset": "assets/img/02bc82c510829c42.webp", "original_sha256": "8b94ae28db3a38c834c322647f86281d5c6c1531892f00c934003f9512e0bb09", "product_id": "recU4arbWMrit65S9", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "460fae8443ac9e22af51d229640235d40cd39d9e43a424c8e98253fe075a4b35", "asset": "assets/img/460fae8443ac9e22.webp", "original_sha256": "2a5c1aa0273c68004337e465135dcee389ee5981612ab7310c3f13793a630348", "product_id": "recsMmTBKHHyMt0Sn", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS10_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-11: exact fifty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS11_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-11";
const FOUNDER_LG_ROOMS11_CARDS = [
  {"sha256": "029576bfbede4390faa1c7e30def1139b73daac69107e754bfa8dfe843bbaa53", "asset": "assets/img/029576bfbede4390.webp", "original_sha256": "1a1f0e0309175904f5ee78466d750b03d324c8048a34bded129ef48b8b915e0a", "product_id": "recc8L2y90pwVkaSd", "organisation": "Lasita Maja", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c808269fd0c867a4122e10d12f40f9b48b5c2adf75f2e2c9cab682b55617f446", "asset": "assets/img/c808269fd0c867a4.webp", "original_sha256": "6c39bbfc7552d4f897405c7da6dd2c821d98af97d08296ea3b0dfd998a89cc60", "product_id": "reckmUiP9cOyZqvWX", "organisation": "Lasita Maja", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "62b4aeffaef01076de464cbde555ccc21cd18bb82e0e1e19257f41edb2e06a3a", "asset": "assets/img/62b4aeffaef01076.webp", "original_sha256": "35a1cb70e6437c4fcdbefac121e00b4d86a9e74e4671cae77f517f2bbe556b09", "product_id": "recqlTeGlYmQPLEPc", "organisation": "Lasita Maja", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "89f9802d74effd41a607f82019f939e6a6cf2ed382f31561ce99a80c03b97eb1", "asset": "assets/img/89f9802d74effd41.webp", "original_sha256": "672ae6ef9e25398b294df4f4dfe9a4c41f49171073cc46ef82aceee430694619", "product_id": "recP919wrvdMWbonl", "organisation": "Lasita Maja", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "39885b13cc46cbc666706da2ed78ed56a41b5edd7b79b68b4d5edba883334e08", "asset": "assets/img/39885b13cc46cbc6.webp", "original_sha256": "5168219151f504bdfca6da3066aa8e038735c571b53660c6c644be24011d571b", "product_id": "rec5GQJc6JkQnKEQb", "organisation": "Lasita Maja", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "3e49248854c5b680a0a70980568cda30fdb8628f98184211ec3453af17364f04", "asset": "assets/img/3e49248854c5b680.webp", "original_sha256": "181df3d2f6468882903491a07c95017a39eb01ab02037b4133ffb445c20ad891", "product_id": "recCHp7HhaDdDm2dG", "organisation": "Lasita Maja", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "51bde1cb209f02c71c830ff698212b2b0a02e1fcb7b9652ae87f2a950a4fe188", "asset": "assets/img/51bde1cb209f02c7.webp", "original_sha256": "b5c436fafdc91804d64259e88854160013874a22a65a429f7890a653298c4ad6", "product_id": "recqSEwvfVhTRbzBn", "organisation": "Lasita Maja", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "91bcff6e07c8c0ad8f81238e0ec3c99c7b634b15ee86ecd72de872c162fb0410", "asset": "assets/img/91bcff6e07c8c0ad.webp", "original_sha256": "6973a2982e0f5ce30a37caac6883134160f306be0ca6f17fb2b65a4c82aa69ea", "product_id": "recYXzu6v4toDzUMF", "organisation": "Irish Log Cabins", "caption": "AI concept illustration of the documented Dingle design family at the listed nominal size. Design details vary."},
  {"sha256": "8e4e39b42fe1c2d2c3e2bf7012cbbf169b8d765755a9c90bcb83a954af093fa7", "asset": "assets/img/8e4e39b42fe1c2d2.webp", "original_sha256": "0e9efe304d83f9e15c1a3e8214ad2cf02a494ae1023c74a9b5f678bbbfa68260", "product_id": "rec4dBfSJaa42sAfS", "organisation": "Irish Log Cabins", "caption": "AI concept illustration of the documented Dingle design family at the listed nominal size. Design details vary."},
  {"sha256": "657c3920771561c4843b385f9f5e6cd783a99845914a13adf1da703227053f1a", "asset": "assets/img/657c3920771561c4.webp", "original_sha256": "e8fc89b7e05f650916edd748d7b5f94b579c47ddcaa762994d9d0567a77ebf1f", "product_id": "reccrnXRZotxAmCgb", "organisation": "Irish Log Cabins", "caption": "AI concept illustration of the documented Dingle design family at the listed nominal size. Design details vary."},
  {"sha256": "08b28e4edb9d22df93ac6ce41e7bb2b7843323b808968bde89476787c0ed5836", "asset": "assets/img/08b28e4edb9d22df.webp", "original_sha256": "9c588005704a63653a7ed21e35392dbdc67c55a8bc8eb2c54ec4e8dd44ba2e1f", "product_id": "rec8tUc1TgnwE7bPd", "organisation": "Irish Log Cabins", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bec09789c87facd6d3aa8bfbb4bc54fec714db9762a1e174542417c64dd3ec3f", "asset": "assets/img/bec09789c87facd6.webp", "original_sha256": "88613c804f6c5ef1551c55ec9beda731dc7096751a5623eb69d6a05ffd0ddbbc", "product_id": "reczbwzic42zd7twf", "organisation": "Loghouse", "caption": "AI concept illustration of one possible Thermowood configuration. Design details vary."},
  {"sha256": "7b51315c17f444dcf60fb83f8c8a31d4ddf7477ac565e3686772cf960c2b2330", "asset": "assets/img/7b51315c17f444dc.webp", "original_sha256": "8b82d4e28a9dbf0b8417f24c7ed5a6c292b12ea23827a8a8cad1d72e617f2d8d", "product_id": "recODrrEjdVVhjlIF", "organisation": "Loghouse", "caption": "AI concept illustration of one possible external rendered finish. Design details vary."},
  {"sha256": "a49ec9bcbb3019b3d32c2ba900ac37353940feffccf9800b77276b727ca60b1f", "asset": "assets/img/a49ec9bcbb3019b3.webp", "original_sha256": "9069841c5d189c74845536bebd9d572a6bda7de7ed02409d49fb12a4090232db", "product_id": "recpvyuLmexYLqi7p", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d5b46a476f88cf2dea5d53ce910fdd58d804fc859c0584eaaf4630fea8125990", "asset": "assets/img/d5b46a476f88cf2d.webp", "original_sha256": "cb66ac8eba42e8d416f800560ea19d20836c83cc25bec1e5edf6a0b9a3d44843", "product_id": "recrFFekZa6jNZsKe", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6756e372e952441a4c4aa19f52558ade903d5367c385109e6a77ae6cda80803c", "asset": "assets/img/6756e372e952441a.webp", "original_sha256": "79ebf187cf643cc9b3567d364e27558356fc969faeb90ab3c26b0cbfe56f4032", "product_id": "recJrM9Ubx8WyWXCS", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f829aecf89cca359cdcd46b750796228976060691c32187d636f9393efec63a0", "asset": "assets/img/f829aecf89cca359.webp", "original_sha256": "ad1d945401cd5b5fe57112be763913b90d05c306cf975ee6ee2050d6ac3ee43b", "product_id": "recXnoELVoiRNfgzR", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "597940c453b592904ae421dc01c03eda9ea13547912d9feb46a847c2e8637cf2", "asset": "assets/img/597940c453b59290.webp", "original_sha256": "3b5f3493e5d94645852ad6ef07499cd3b601704103144fd9f5c2e4e030d273b7", "product_id": "recFbjneFCeQ95d9U", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "1ef07731391c034b3222f9fc8d28d89ed30faa55fc980cb5ac2c7b122372e424", "asset": "assets/img/1ef07731391c034b.webp", "original_sha256": "829e65ebfd0ba504aaf7865692dc17be6d79481449942fd354599387fe2f296e", "product_id": "rec4j76czA6CK2y75", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "cd5d4747739b011749c5ba0d52c78973e9dc6b48791a2afe9bf281d0b36ad76c", "asset": "assets/img/cd5d4747739b0117.webp", "original_sha256": "e173cb851b800f5e2f2a67c532eceb89f1e448f2ce04c6968b9a79c7c7e6636f", "product_id": "recdqMIoZCYMeRVgw", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "913d93f2ceab51272cbfc93f4672d07880e8cf79302c34fad5b748b5347ea4c3", "asset": "assets/img/913d93f2ceab5127.webp", "original_sha256": "4a6d70bf1143ae4b4eca9dbfcf5e705dfa3c50cdeecace16f144de6ef9a80356", "product_id": "recAtLJPMIqn2fXMJ", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f6b82f3baf02d89e465cefc4e2837343a9d199fce0a5f19daa139afe235b9442", "asset": "assets/img/f6b82f3baf02d89e.webp", "original_sha256": "95cc41824c18127f4f06829ae58c0d7d40218352df12f936061dff4e1b47643e", "product_id": "reccpfjXSuc2gt9vi", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "de53b0d3ec42215a8f76ccc98a752c570dae85ae0e3c354d70b4eb649aaa4b6a", "asset": "assets/img/de53b0d3ec42215a.webp", "original_sha256": "302d0204d3828e2eaa9d19ac3b44c7002d9d18ecab99d90b052a21a3320fc87a", "product_id": "recmRlTbKXL0c4FAf", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "11fd112aed207bd6f1b683e3e0105f5a5019eabad3189257414caafcc5bd7fb7", "asset": "assets/img/11fd112aed207bd6.webp", "original_sha256": "2320bf7639c458d8b444570fab6b033e9c0aef27cf362c8503447e356ef9957e", "product_id": "recbfj9EpBAQJVojj", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2e79701a776f1ed687ab13bedceedfe5ab285036ab4576660ba3c39648ac3891", "asset": "assets/img/2e79701a776f1ed6.webp", "original_sha256": "c01dff56be4248573c5969ff751110053457adc76aa59778f47e1b8735b23b44", "product_id": "recY4qougMHHxJ2BX", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bde9b16aabc2377551862dc719df303ae1e40e7de69f634e74d1e6807828f4ec", "asset": "assets/img/bde9b16aabc23775.webp", "original_sha256": "e1b2f7e8772a5df9b18004efc67f2a264d9b2c6fe8743e8ca6b58940f387ab96", "product_id": "recPf1sgAK27FBATY", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7a4aa4e09c85245ed9bc3df39b84c95d75e62a8b3e59110667f6cdc01be2949b", "asset": "assets/img/7a4aa4e09c85245e.webp", "original_sha256": "fefc8727cc9cbc5d58e7db14f954171c58a08109dac81df872b497cfced9362d", "product_id": "rec0IMBwT7pLSTX7s", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "fb42904d556f94a9551b73a10b9ff1033521d155fe29a0465ff439ffdd560709", "asset": "assets/img/fb42904d556f94a9.webp", "original_sha256": "68eb25826bc77eb7da18e203e7bab383da069218c0b9e72fb35fede16df11f97", "product_id": "recBJkV2lgaMdBYAj", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "fc0a2433fc7b57466af31cbdc1d33eb5bc562db91c103d7bf8dd1555a72c15c1", "asset": "assets/img/fc0a2433fc7b5746.webp", "original_sha256": "f3b54a471ef684273a1e3619d371648eb3b16675b365e23b6eddd90901422c0f", "product_id": "rec1wl0WdZT3fqtYU", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "70410c9940972f7c6c39b0c0b9a8790e9a8ed95f56e550f77cbde58372d356a5", "asset": "assets/img/70410c9940972f7c.webp", "original_sha256": "28ebddf6a1ed05a0fae011704bb34fdcced03da48db0ec6b41249228eda600b9", "product_id": "recriVSJZvTvJCC3N", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9f16a2036e1c026a45cd0fe55339ce78eb32d30f3abfe75b07537545d6a10fea", "asset": "assets/img/9f16a2036e1c026a.webp", "original_sha256": "ae4cf96d16e5f1e5b898fabba435cbc15e29543c1f0916d24da62f272330ee6e", "product_id": "recMzNDRbqdvQzU3l", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "41fad16f909b5182413894ffd181f68305b21c329fb71dae3a13a53a4206df25", "asset": "assets/img/41fad16f909b5182.webp", "original_sha256": "b40453feb20a0b32c873aaa3c0495c8b44ae443c86fac84fd8c6d4f2d1032c67", "product_id": "recnT8CvqYEU89nBO", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "bbe0bcd4e326494b5023732a3b8d75ccdcbe0cdef33535a2776ec6935a69484b", "asset": "assets/img/bbe0bcd4e326494b.webp", "original_sha256": "12c6723f5e2318f2cd8eab4be056bd99eaacfb6b4a29b043029e8b1c7801a680", "product_id": "recCzU3zoDU8Kh3E5", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "47e49683daf9230c5f717cb9ee1cfb1c5154037c308d00751e80ca49a75eea55", "asset": "assets/img/47e49683daf9230c.webp", "original_sha256": "23ee9ee4bef435ed84afa742edcfeda0203cbd9cb87f5365f6957116f830c610", "product_id": "recR72cgr3K378iBJ", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ddec2871db4e65368832bd14c07d19bf84361845ba87877443441a3ff8416fd7", "asset": "assets/img/ddec2871db4e6536.webp", "original_sha256": "98c73cd80c754277793de4971651aac6344f6ea4783751953a6b3a67cf530b6e", "product_id": "recMl4iXshSpnRiW7", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "aab7c1bc12dc5c712feb66df8a1a1183821780d96f6487159627bf7ff95a8950", "asset": "assets/img/aab7c1bc12dc5c71.webp", "original_sha256": "5cba184cb6b8e83af4e2940513c480e634126cb89b18e70bc824d678611edeeb", "product_id": "recJoiGxpDME4NpKs", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "99abb94d6462394fc60e53469e1a548f788e4f2d9348156fecce413f582efefe", "asset": "assets/img/99abb94d6462394f.webp", "original_sha256": "bdedbcf73343dedf1d938b9bbcc7ce83641d55420388507c261f4028d02d767a", "product_id": "rectYErBjekO7S60e", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "85c5b6ee6ea289cf14c6d02296e9666b094a6522cb93020b2dbac23baf476df5", "asset": "assets/img/85c5b6ee6ea289cf.webp", "original_sha256": "25f29808439dce469127d573a3d586b296b10880e8b1a12868d3c06287951d47", "product_id": "recELvKJfjXzAr9s8", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "600b4a89049fcce5d3824247c47b5a7f3f8763c30699e473e0cb2f687babab87", "asset": "assets/img/600b4a89049fcce5.webp", "original_sha256": "ab7ea98ca1e72f7ec9253d36febd6f12ddb5fe70c168051cbe1a1dfefd520b52", "product_id": "recQMkJPkm4K51WWb", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "80afce7df05c80f66540411d5c419357e70d6bfe9240e337ab65651a9f4db802", "asset": "assets/img/80afce7df05c80f6.webp", "original_sha256": "eb07aa4555e41521f6d3847b6f5090ee825b9a38c487c925e6443d5cf0116699", "product_id": "recoUUxGGtvWFcywn", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "3a15748519584063a8fefd65be975103b0ce9622f3e4ac32376fb7786aecbef1", "asset": "assets/img/3a15748519584063.webp", "original_sha256": "b1c8d923b65e2c298b1277eba307ce9c8e5b8a5d1d05a1431e3006654e93ac86", "product_id": "recpGXhZ31shUKDRF", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2f238f69933c151ca114ce9cb44a7b9920af463685cb6966aa88fdac382cd9e2", "asset": "assets/img/2f238f69933c151c.webp", "original_sha256": "4792422463ba4105101c602dc7f025adb11436d6cc8e5ac711f02f36507e1b41", "product_id": "recN0eyXwNoGQcVOe", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "93dd56d59be62e931875cf13752f7918fa1c77b236ff25dd0d125668ac854e53", "asset": "assets/img/93dd56d59be62e93.webp", "original_sha256": "9565ba8722e9f48145076bb3763cb365e922bd266d940e84fae7f53d3970a7f3", "product_id": "recM7eVMG0vS0FGUe", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "550c783a557d22e4c46661648b7e33e83d9f504c4175fc2a49c0d2fe4034638a", "asset": "assets/img/550c783a557d22e4.webp", "original_sha256": "f0a61f6651c1051cbdfc80e5d7aa8b899727e4630ae7a0469b689c1ec1446198", "product_id": "recks5ktWZQGQ26e4", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b115f953ca4b3f7347f58834b4bbd687bb947584bb0c037e113ce7f93fe132df", "asset": "assets/img/b115f953ca4b3f73.webp", "original_sha256": "d0f0102ae15e7e32490cee753165452ccacc08698aea10ed89475fdbc265e983", "product_id": "recJDyyw8FJfN9j1a", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9b3e8ad6201c3677b8835936cf6e1dcf3b25c78a7fbfc773004b4ab23b503f87", "asset": "assets/img/9b3e8ad6201c3677.webp", "original_sha256": "f4d7e95372a578570e56f3453a890576b59b9aef764d35696132baeff7bc531d", "product_id": "recCYOPggfliZAvQW", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "30d180cfda0fbae58d9f278acf29960d10ebe5be76c0dd5801063e0625eab0f6", "asset": "assets/img/30d180cfda0fbae5.webp", "original_sha256": "aa510ec03f6e3d73c4f28f4e1cc5364d8381981939067f196a43a971570af6b7", "product_id": "rec74jHDrOU6IOM32", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8f189904189b3dc5de52cdf578678ba8e2d48ff543282c4f3e36daccd2c80fd6", "asset": "assets/img/8f189904189b3dc5.webp", "original_sha256": "36e576357c55ee6b49d00fc8bb69ea23636f13fd771370e281878c4e83886cd3", "product_id": "recyeygxZoAXfut9Z", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "867a37e6ff34fdf5dcef9200873f7be248a90de9d6e5a7c30b96acb9c216e069", "asset": "assets/img/867a37e6ff34fdf5.webp", "original_sha256": "031644f965054f8a2276eb5c2e86b3fcad132f7268ae4949f17d9ccdd3e36971", "product_id": "recHz87seqU3XQXRL", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "58e67027302e0129af64b7e6ccaba431b6bd6c97244c7e15d81fb2e8f2496e48", "asset": "assets/img/58e67027302e0129.webp", "original_sha256": "ea92da6cdc9378cfc85e753bfd439a45265b869930905b4fb3c9898351b93841", "product_id": "rec1pR9uJl4GJdulC", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS11_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-12: exact fifty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS12_DECISION = "PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-12";
const FOUNDER_LG_ROOMS12_CARDS = [
  {"sha256": "6a963386e2ecfb27d37876a0c49f8b5786a0b2fb576513e04488cfadd0b12415", "asset": "assets/img/6a963386e2ecfb27.webp", "original_sha256": "f3dc7c8d0495f582732961b109ad6206cbcff7cd863f243f7066b734f3ac9ced", "product_id": "recg24eTdOz4r7spM", "organisation": "Quick-Garden", "caption": "AI concept illustration of the documented PREMIUM design at the listed size. Cladding options and design details vary."},
  {"sha256": "5bcf0aea168fdc27938313f51a372339e895ef542afdc65418628832ee3a14ae", "asset": "assets/img/5bcf0aea168fdc27.webp", "original_sha256": "8919f2c46b7aa9a946ec3919f500bd85b882f3863269ab285492dedab1361c29", "product_id": "recCYqVXnF0MSxB8f", "organisation": "Cabin Master", "caption": "AI concept illustration of one possible bespoke 5 \u00d7 3 m gym configuration. Design details vary."},
  {"sha256": "41517efdd699043170c79a76cab8c2935e487b048b1f7bd5cdd240f9e7d90cf1", "asset": "assets/img/41517efdd6990431.webp", "original_sha256": "7e8a90bde8324f0d9d8f6e28cbfc1ae575ee9624dbb483d10a22d15bd58da9b9", "product_id": "recapo48Ejtu6CnKk", "organisation": "Cabin Master", "caption": "AI concept illustration of one possible bespoke 6 \u00d7 3 m gym configuration. Design details vary."},
  {"sha256": "9e8537870fbf1611d8abe1e9f23e0c83a909b6dcf36f0201723aaea020563695", "asset": "assets/img/9e8537870fbf1611.webp", "original_sha256": "825df0de0175b37c709028b38884663cbd3dfcad2df41d8950eb70255ee43cf2", "product_id": "rec4po0qH7QdpSYct", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "18895be215d3e4e64b2e527d7c109f4d020892ac0b2edae3ba911ef21a3f7e2b", "asset": "assets/img/18895be215d3e4e6.webp", "original_sha256": "aa27c50b84dbaa84690a9cfdb6a0f3501b0f63c507886ea6761b251787dc8ed1", "product_id": "recPmdokw4KU1uSCb", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "763edd9767508757a09b838f23bea11521751be10d61fe6def8a81bf26bae029", "asset": "assets/img/763edd9767508757.webp", "original_sha256": "03fba86352aef45c236b9b31bd3bed5deb5f06d400d6bf8bb0d46b43c930f334", "product_id": "recAQfnR3x0QkMq6W", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c45f80e5fc238a8dabe5eb15c5c08460c6c43f76dcb02a1b94b32804276cd296", "asset": "assets/img/c45f80e5fc238a8d.webp", "original_sha256": "ee56f479f502df0d5a51c0de40950b3a02ea86db17abb2f2b81993dbea6bc334", "product_id": "recF7UuFQftO8qoEC", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b773d94c4230b29e0a927ad4e111be90196477a60aa956dbb10bd6c314712280", "asset": "assets/img/b773d94c4230b29e.webp", "original_sha256": "0a3fc2819cec0f529f0589f8fa3a9254fe2782efff63036d0dc3ede72f2e6fbc", "product_id": "recfFE3fvs3AyWJJV", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "fe791742aa80831cafb28d4207139bdcd16312ee7d49c444ab919b1aeea48c33", "asset": "assets/img/fe791742aa80831c.webp", "original_sha256": "f801b98d4d4a9d09dee75fc4f30d3c5e0f08721ec5350c7c3d5a7a7d4a39c6f3", "product_id": "rec1N3Nk3syFuega5", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "fc54076d6ddea9c6a70488d42997e5437b4a479713f09d79b2d2398f9ebdbbfe", "asset": "assets/img/fc54076d6ddea9c6.webp", "original_sha256": "ca0c8bd9cfb1dd4621b516c811fd0eb90cce10ca5ac459d7e57e71d381ca616e", "product_id": "recRhYcvhMHoR8FTf", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5bf0e82e2589f5e61fbd97d2e846963fd36f9ceb41172ed8fa8a44614c4393ea", "asset": "assets/img/5bf0e82e2589f5e6.webp", "original_sha256": "e62637cc9c0b9343967610954940a41b65f2a6339a040f80c507fe7913b442ba", "product_id": "recnz0dYBdb95jpUA", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "21069f51524fed167d13fe9c9183b78c0538b853fbaeaf0d6d0bd16e044203df", "asset": "assets/img/21069f51524fed16.webp", "original_sha256": "6503084414e0144c59fe086c6c464e2be6db968727377799a83c7dcabf8dc5ed", "product_id": "recldnlBYTnpxfY3a", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "fda73150f5c650ff776cf0b3a31aef117f08893aa18d39cea9f75ae89c860048", "asset": "assets/img/fda73150f5c650ff.webp", "original_sha256": "67ecac474b7ce8f8bd1e1ef519b3dc400700eb3fc798ae2e520dfec7870def78", "product_id": "recuScjdzUmWaGDKy", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "78d6eb53284a3e846eb29e147a08652936263df19641a13e22d99d3c5458112e", "asset": "assets/img/78d6eb53284a3e84.webp", "original_sha256": "3710b01415e4b5f30891ffc3687fe193a29bc3a5d5d8de618c5d7bf10b9de04f", "product_id": "reckpxBs1ZkYdPEZY", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9524fbbf82b004a6f6ad2933d8e52e0ab3efcea32c34260832aea4e8568a4faa", "asset": "assets/img/9524fbbf82b004a6.webp", "original_sha256": "f309d78900b86249b1658b1b53c266fb2232316e81621c49e4bdc508484dbf9f", "product_id": "recZQE4vdTOY4k081", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e5d6a4f90abae43dece149db9f9bb4ba3c338f71d11d0209fb6694e43b90d80c", "asset": "assets/img/e5d6a4f90abae43d.webp", "original_sha256": "e9430a6dd6982b92d9f284801b6a9ea7bb404fc5e090aad6016232715eba01ab", "product_id": "recLXzBKOHCTZDq0z", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "cd8900b618de3afbf973950680ba695cfb6c92b535f7ea10d2a1e28b828dd6b0", "asset": "assets/img/cd8900b618de3afb.webp", "original_sha256": "4ef5e28b9983024a07e99ea40403e8592c12c2989a96fcb16c44cd01765b8ae4", "product_id": "recuf0hjaMX4UjajA", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d7bcc4a3b4a25a62e2ffb1a2bf88aeeb63be586947c29b2809df9a976ceb06a3", "asset": "assets/img/d7bcc4a3b4a25a62.webp", "original_sha256": "e6786189ff8b09910e6e63f33ff4d79a84f0a904f0efbbf12d6766a9951bece3", "product_id": "rec6knDHpGnLPk10q", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "851b327264fe2ffaa9e25993ab3dc70d1c5b03129fd57e275afe6563281943a9", "asset": "assets/img/851b327264fe2ffa.webp", "original_sha256": "9c5e1d71f5cf86c231f230aea6e5cddbbd8ae9b0d536dd3326c786042ad24910", "product_id": "rec5vWzjIqSh17vrw", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "42e76f4a2926c5de9d6b2522acd80a0ac7c5e25af39deb6d2a626b374587598a", "asset": "assets/img/42e76f4a2926c5de.webp", "original_sha256": "55bbdbab3f7e56dbac010993cfa9179246b11f406d1f1beba3be265cf0b0537c", "product_id": "recl3VI1veyjsT24l", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "448a09588f588b059827309842cbef28cae18c4f90861a255766ef763f3868ea", "asset": "assets/img/448a09588f588b05.webp", "original_sha256": "061d64b40b0eddf479d6900c4c25fb37c1ff698f75a9c1787d7e8848630313a7", "product_id": "recfHdGREBnhONH0z", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "afb44839a4858ce64311edec685980aa03f5d7ef5ae63cbef74abf1a8d2fe386", "asset": "assets/img/afb44839a4858ce6.webp", "original_sha256": "7f69ea4a041962e2afbe08b59c58ae7aeeb45b5c02864ff4ff3cce2614d484ce", "product_id": "recvDRTUlerLWVQsG", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "63cf69c85d0bfe0223fb9e589e558aa557647821d27a92a811d58b4fbdc16fa6", "asset": "assets/img/63cf69c85d0bfe02.webp", "original_sha256": "4ce205d0e8b6abed49fd6aa1ecef761fe19a25fc37febbfb849cc6bfc08ed5a1", "product_id": "recStQFDuLyEMVYaG", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4094fcb03ee98bde43f50aec4a594edcf33522cf0dfc03e8d6f8e831a3a0891b", "asset": "assets/img/4094fcb03ee98bde.webp", "original_sha256": "bfa273d071c193d70b30046606cfd52c10fefbcdb1ef62a957de2bb4839d56e1", "product_id": "recD2MUDOfcVYhVAD", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d5a32118197ecee807c25e89fdace5dae73ce9ac586034f6329caf301fe159ea", "asset": "assets/img/d5a32118197ecee8.webp", "original_sha256": "c9cabc1304e298b8748a72b984cf73fb38c83efaa2158ec6a06885c794d2acbe", "product_id": "recaKjk3mMaplGfZn", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2523012a65dc5d45e6cabe623581e97d217a33b547e172788222f4f3df75f9e8", "asset": "assets/img/2523012a65dc5d45.webp", "original_sha256": "e48fe2ad3c482bef98e359809e31d77cd00bb617d838300a3013908a422771c2", "product_id": "recwDvaFmzWXHhtxK", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "03139e11d650c9795ad739d797f356ffed44300e11ba8bb27d0fe627afc35ebc", "asset": "assets/img/03139e11d650c979.webp", "original_sha256": "e05cdec986e4b69f9cb4c7750de14a97a37bd845d3056c26a7e5018e8e757a25", "product_id": "receZA66qs0E5LT2p", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d36f0c3e8a64e20aec21649df0df0ddf042cacbc55a5393aa84a941c02e16855", "asset": "assets/img/d36f0c3e8a64e20a.webp", "original_sha256": "e8085d92ed42baf40a5bb7587b20c6f952841d25ff9877bc27aa66b306b52ded", "product_id": "recuwK4UChkiBcXSD", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4a4af1034146b605bf1eec4b15991286b50b0219ecbee04b0734a9b6eade2185", "asset": "assets/img/4a4af1034146b605.webp", "original_sha256": "98d9de101ead820dca1c714431bb89c2e014687c472bb82b661be6d02c1902a8", "product_id": "recBOEv8CRZDDg7ti", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c67885f50c4b6ce5ddb4e526c6cbbdbcdfaffff3eaaf117ffa098fb5123501ae", "asset": "assets/img/c67885f50c4b6ce5.webp", "original_sha256": "47c3d42b2fdb28bfae2f84d6654bd352ac0ac2d5668ef1bc018efc153269a0ac", "product_id": "rec3idYKdchyLPRmw", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6fb904b320aea2f326c3f73724ec5e8afb05390697536f2824aa8a00a295b3af", "asset": "assets/img/6fb904b320aea2f3.webp", "original_sha256": "c6135d205c2bb56d520163cd7225c7b13e20e1acb0eae800fd89c01d47dc16c4", "product_id": "recn2jneZ7gvsz5bP", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b67f99699720e4e44670c0a646fb170b322daa421efcf0cdd33ac1a87ae51556", "asset": "assets/img/b67f99699720e4e4.webp", "original_sha256": "3ad6e7c6aa73c3b0dd141e4b098771ecb7ab636df7b6a6ff32163a46409a2468", "product_id": "recVXGQJUJjzrnvoS", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8852b6bfffcedfa0ac56ccbfce63a446be2f003876a7dd5a09b816ebbf02f86b", "asset": "assets/img/8852b6bfffcedfa0.webp", "original_sha256": "86015434f8439d0199ddfdaa4cbe10d46da6ca8f7a9aed24f653c74c58545cc3", "product_id": "recgW5dzgjNE0SfUm", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "0db2446a63869c4c97b86d26175411410eaea29d685a84559a221e7b57e8dfe2", "asset": "assets/img/0db2446a63869c4c.webp", "original_sha256": "5688112a85dfc3c87bda5d05d1f3e20b29e82cc5bb0ee0ee1652903be3f786fd", "product_id": "recP87CaHz3Xnnirc", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "af1a5e0ecc9f100ab0f7eadcd97a21145375ec137dfe50b82a02d023652cf755", "asset": "assets/img/af1a5e0ecc9f100a.webp", "original_sha256": "9f76f14797e4d1f58c2755b054770fef90466a9421f23a1acb15b8979078d502", "product_id": "recdmqC4R70FUdBB9", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "63f5e854d378b3c80c4f1762080c8cc88459fd310d1ad8602928bf7392346477", "asset": "assets/img/63f5e854d378b3c8.webp", "original_sha256": "384c22aaaafe260c4ff312214feaa399f5ce66568d50ac7964792aa0aabd308e", "product_id": "rec9emjJtN4YXaAOF", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "18fc96d20872410df39ef2b69e61cc00dac913426d68f1709535be611a876e29", "asset": "assets/img/18fc96d20872410d.webp", "original_sha256": "f942d3ee090dbbafc1a3718ad4d63d095347561a6c2719bef465e8f89676698e", "product_id": "recZnSAtp1fnsH1F4", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "49923dcb693c6abc08769c44bc6ef6f77d65dc86284fca2eb3c079e40352b08e", "asset": "assets/img/49923dcb693c6abc.webp", "original_sha256": "ff56d57224dceec5c9c82086608e09730eb13efaac6bc5d6328a5d2503e65bcd", "product_id": "recSqpr8Hbph72Lsl", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b806820653aa931464600506b1313350c0d38ea1bf2678959a375818a430d01e", "asset": "assets/img/b806820653aa9314.webp", "original_sha256": "92b7d2b8b9b9e26bc6903ea15cabeafcad98c922c0fd9611329174a57862c5ec", "product_id": "rec4nfCU2DriX8FTw", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b376bf063117e45338c620ae84324ccb8c9d10511fe612c905ba52b28918b3c3", "asset": "assets/img/b376bf063117e453.webp", "original_sha256": "8adeae30e4e1b8cffbfeb6636d2610d9f47ab5352b3e2e3c9674ba1cf41051b8", "product_id": "recmjltdnxHrLHFGY", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "773482c3a8b166c609a5ffbc0e44282188a35a831ccb8c8d56353e6c8f9b7eda", "asset": "assets/img/773482c3a8b166c6.webp", "original_sha256": "6437b7ad1a4233cdf2d58c73bd751d33b2f6aa3166361f031a3a75609536b2ea", "product_id": "recBe8RNLA9PMLnKn", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e54910d6d5bfd64a51c3490b4fab99a63653bb3425aef89727cd834add572967", "asset": "assets/img/e54910d6d5bfd64a.webp", "original_sha256": "b494a38146ce9e91e01905dec8b1997a21100e91d61cbe856fed971862198e7c", "product_id": "recmLjSRTqGnWo2HH", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "da6c829bb32fa089aa2daef00ac6fe76ffffde4d94fa6317dd19ed690d857e3e", "asset": "assets/img/da6c829bb32fa089.webp", "original_sha256": "d46fbd543b7bbab5104afcfd3e6227c9829f78331ab7bcace84cd08e1d8159c9", "product_id": "recMRt5v3NinVqVZA", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "72dcaf660b4d2152d73c4748286ad048fea42323cd229b2cbe38b20b1216b5c3", "asset": "assets/img/72dcaf660b4d2152.webp", "original_sha256": "665765f24a9ecb607f8819bfab51c783f9598da6be2821ed9c351853761fdbf4", "product_id": "recLZzmBaX7HTUL64", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "cc7fc489ee8e00893735ff54ec9a463e7e23679db97f709823d76d5b7b741b02", "asset": "assets/img/cc7fc489ee8e0089.webp", "original_sha256": "34e747e1d5bc07ecaa5416c7de6cd8d5bcd5db88a952bba6fdeebd4b9c784cdf", "product_id": "rec7XxofruouZ8Ky0", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "549ac1ae46e086508ea1d8038f5bedaf8d59021673def8c7e122ec6a3e2316c7", "asset": "assets/img/549ac1ae46e08650.webp", "original_sha256": "88a1a4f40051e6d9c8a55dad579598340b16de57bd9b4992aad1599f4d2cc075", "product_id": "reci2mq7Tol26wCfU", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "144219fd1168d61d1039b2ac565061e08a8e06785eca77e66c9caf93f683c18a", "asset": "assets/img/144219fd1168d61d.webp", "original_sha256": "11acb9a1a17867491f6225881867e3fcfac5f74fc2d429a4288d083850a8326d", "product_id": "recSWydkgzSMz5B7j", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "999294ebadcb2cf5bc1288a5e6bb8c8d9e84de59cc2d145e7801d6a4034e3a63", "asset": "assets/img/999294ebadcb2cf5.webp", "original_sha256": "54c750d55dbdc9518a348306e0966a5ad432090d1f6515770bb665943b5b10a7", "product_id": "recDhG3uyGgWDOaRc", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2f716425d06c41f2decf47e0fe234d5198c7dcd2c8bbd0b58f426a1fe00489ca", "asset": "assets/img/2f716425d06c41f2.webp", "original_sha256": "d1f1158a5623d5a896309c9624a69d178cda56951cb95c9c7c420c69a45d39a7", "product_id": "recqDgZWzbf4ZBCjV", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ffe42dedc6b69252a4050a7bb21a83dcd6ebaba93b683a500ddab6336a6bd182", "asset": "assets/img/ffe42dedc6b69252.webp", "original_sha256": "f93067c73153a11c0f1a5c02fc399ab4c59c5626e33952715ac8730496424202", "product_id": "recKNc0MiKQsCBxPp", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS12_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-13: exact fifty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS13_DECISION = "PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-13";
const FOUNDER_LG_ROOMS13_CARDS = [
  {"sha256": "5ade0acee1e7eae2626bf77f472b8a5b9c4b5d54d8014e3d16f9abd2b2127e5a", "asset": "assets/img/5ade0acee1e7eae2.webp", "original_sha256": "31e9a729ea48c24fb900507d6e1b72ac0fb5d34f20167812046c1bae26ce51f3", "product_id": "recGfh1sJT5PoGlPy", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2a6e3725fa17b1b3d429b22ff10998e5c05bbc0f0728cb1b5e73d1ad72cce5f9", "asset": "assets/img/2a6e3725fa17b1b3.webp", "original_sha256": "3f604f985394b8c7d6c37760f55ac977410cd7983ef754eec3ca79d40e9185e7", "product_id": "recN9D3RTtuasOQZf", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7bb316a5df570cc42915770f63393b4f31a87c7d2580f7f7a6f4bea3fa3caf5f", "asset": "assets/img/7bb316a5df570cc4.webp", "original_sha256": "9e21de0bd121afc497461f4d2dc7eaf3847d5b4cee5a5289943aa49ba454418d", "product_id": "recmVHWJUDvgVkhir", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "32fba541744581cf8ed3458f687e9e7455282e9e14151f173344c0e259dacd84", "asset": "assets/img/32fba541744581cf.webp", "original_sha256": "48db61dfb9d6859d5f27e456fc5ef1cce7b2c7a2ec5038e0f25b57b396c67b09", "product_id": "recAKghANvktTh5th", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c061bfd9efead5ee1acb2792d7b4134533e4ca12517086c4a7f80bdaccb6c360", "asset": "assets/img/c061bfd9efead5ee.webp", "original_sha256": "aa198681c820648b47dfb75904101e9b0de7e2b480b562204ea73817a122fbe4", "product_id": "recKdqQuuzZJq5HsA", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "69f15d71f36febad2d274e2d69db89c30efc2900940a2dbd00c73669c492f221", "asset": "assets/img/69f15d71f36febad.webp", "original_sha256": "86952da106a42113621adb5c9b6ebc1accb30460c4bbe790b6eff529cf040995", "product_id": "rec4mZnfwNaZY3Cct", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "80b70dbe352b26c88fe2a427d30b613bf13e914f81559250f74fceb39e511c4c", "asset": "assets/img/80b70dbe352b26c8.webp", "original_sha256": "62be4e5d5db4652ab0b5107b4ca900b9d29a68e8fe5130f5e95d9ee978122f57", "product_id": "recDnzOilx5J3gZkq", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9f62ddef3c74054a8fb6940647cbeed26ea78c1f542b20f86f6723248840760d", "asset": "assets/img/9f62ddef3c74054a.webp", "original_sha256": "264ca2843722c76927f4e86370cfd296be6c8ab694cccf250b35d3d8544c8b22", "product_id": "recSmHx380ErbPKqR", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c386896ac4364c82119fbdf9876911ac4c8540cb3c0dc17d84e65891c3d51eb2", "asset": "assets/img/c386896ac4364c82.webp", "original_sha256": "a80ea27f58f0ed2a79acee4e2db1ca43e4faa748ddf6955425bdce9cd7f8f751", "product_id": "recLJUSuiWceOIhB2", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7dfb6160dfb268257b5b7a5caa5066a2124d61f9f23aaa4c81955a76cbac2051", "asset": "assets/img/7dfb6160dfb26825.webp", "original_sha256": "c645459ee8284934ea13a84ccb44433e2db0f6a2ed480300b274f8a8d98aa79c", "product_id": "rec7lCEgSoUMphJOK", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "473d01fee5a8e20d10d27d1549127a4707b2292fdc7a84ababd8f985555f7d8a", "asset": "assets/img/473d01fee5a8e20d.webp", "original_sha256": "2468ab42cbc70c45f60ce2efd78368ed800e8e7dcaec3961efc47154d839f969", "product_id": "recEEE6kGA3EH47QV", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b08b5482d38223bfe82d16b65792ef536e4c5abd7af314995c7ae59b72dff464", "asset": "assets/img/b08b5482d38223bf.webp", "original_sha256": "2bbc660af7dfc2d3161f403104157fa828c0a4e983da2046c0195dd189d514be", "product_id": "recX7MXMp0JZ0U02A", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e2be4d71f843c22ecf94832cbf2c921860f67b25a04d738ac4339f11a220b974", "asset": "assets/img/e2be4d71f843c22e.webp", "original_sha256": "c80e3c3128da496eb6d9e6ddb49cae9646ed925c8a27666003106fc21611cb36", "product_id": "recqCSPBdJNaxXdj8", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "1e6dbc285baa903270a6ad27d02bbe057e2fd1cd10e86fa11b22312143ac6ec0", "asset": "assets/img/1e6dbc285baa9032.webp", "original_sha256": "b64d8679559afcd604489877bc657ab6ab8374d44ff1b078fd99acd380a3434d", "product_id": "recaj7Ngc6yeMuLg8", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7f13bae1632b0e97e800461eea0f868148edb5a3840c086a5882981a800121f2", "asset": "assets/img/7f13bae1632b0e97.webp", "original_sha256": "f1569d0cc2251e4a1d23303efb15252af54ce195e13f08692d7f2ea450366484", "product_id": "recxIO17c0iIsnnN2", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d1b10e2658e4364b12cf0260e52b8e7b0c99c48c2aedd42eb00bee1bc0c7dc17", "asset": "assets/img/d1b10e2658e4364b.webp", "original_sha256": "4ff8037eee2a5b4b4309481b99d65f2ea50c1732e839ff0d1354c0c1355f0273", "product_id": "recTiY6gVXP1zbBOF", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "2a526b874ee3fd57ad47911eef358a040e3d12f8e48a7ed9a8a6522ce997076f", "asset": "assets/img/2a526b874ee3fd57.webp", "original_sha256": "e0d22bdda8171f09ac4a116e389806057195e090681889f11d5129ca06c694e7", "product_id": "recE1sTxnHbf6CDKI", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "acf13c437b3a19002411b84bf4072fb66d403cdf142b42b3004372352cc345e6", "asset": "assets/img/acf13c437b3a1900.webp", "original_sha256": "3c64aac08604522a1dd5f7d4d3b7b2275dc7ef214d573b2418a19f7753a33201", "product_id": "recS6JnqOR9U2sJdN", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e75d99c27b8f647ae463aa01b1b91af856e616f4998702e7133e43afc7d349b8", "asset": "assets/img/e75d99c27b8f647a.webp", "original_sha256": "68c144fe5831e7d3efca610d021010c5ed67c2f5b12684067150a5d906733fb1", "product_id": "recPnncp3xgUp4fXe", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9542e2d345d2f15f95327f234e9c2af7b44295cd1613b03b57250850962850e2", "asset": "assets/img/9542e2d345d2f15f.webp", "original_sha256": "300b2a838ff1246c964c8effaf5ed14be2512befd44e8633f3d1de5990a1a1e8", "product_id": "recSCARXaKNvNB6jz", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ce0342d4a69eeccaeb26227ea0da4e5c0b12e64b5e705237b42fa678df33cae5", "asset": "assets/img/ce0342d4a69eecca.webp", "original_sha256": "0f0557a7ce0eff1201601209a95c8ee0bb84341ad62f171c316e4eb2e12a5e70", "product_id": "rec2HcpQC2XLbXB6u", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "79919769a408d98413cad66fb91c8e7c1d55ea9d7fb98538101ef22960a38150", "asset": "assets/img/79919769a408d984.webp", "original_sha256": "3ab217bc3f8c4d7f4a630a09031a881af7408acc9301f64d73fb84f4ea7b6989", "product_id": "reconmJKlMWJ5pyMP", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "35bf6d799cc030f05c5a74897e4dba72764c5e56310afe3a2a8ea524af8edba8", "asset": "assets/img/35bf6d799cc030f0.webp", "original_sha256": "2b8c0b0e5b48145d866b571bbc1bd976001f2f6c4f1b1065ef13da9eccf4e798", "product_id": "recgzLoJn6ZqFrRQa", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b506566d18f97cdece4ee71637fb82ccb3167c024837b9779e30df48532bafcf", "asset": "assets/img/b506566d18f97cde.webp", "original_sha256": "2446a1ef57bcd1278872a0ab2c81191d4db16e4f0a3d80175357fcc33a5b508c", "product_id": "recmmfGslZeE7icQG", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7deb62c846f8f25d9aea0240990a8acd8171784568c81a0ed2e818664b9e28da", "asset": "assets/img/7deb62c846f8f25d.webp", "original_sha256": "ce5db368b60723af99a17473e8cade1ab7a87a6b1a1420bd7b68c71b02c49613", "product_id": "recyhf1UYBH0UyQCZ", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "fb1a9e58c1aaab20b1a25172440e71bf3369dde291f5304cf2244520b0e2cb5c", "asset": "assets/img/fb1a9e58c1aaab20.webp", "original_sha256": "933c10f8f788713bda1d7281f5a9f3f75df15280994e803cd33c683ad382467e", "product_id": "recvyBqUCGJbgR7KF", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d3d424d7a9e285656d250b36130f394ccfe2ccec1586f0b8441032cd25d2953c", "asset": "assets/img/d3d424d7a9e28565.webp", "original_sha256": "c3e327e4f2e097da3d8abb5c51e9501b5cdc039d703079f58ed40b0c008c5488", "product_id": "recS2oSLmZfE52362", "organisation": "Pineca Ireland", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "598dbab1704a044e4a291c0159b9762207b1f0fbdc9ba502223f4deebbaf2b45", "asset": "assets/img/598dbab1704a044e.webp", "original_sha256": "09ca52c3b8d95992c1cdbf51db223811fc7a78238ff55a5df619036afa2d58f0", "product_id": "recKzzABQROrsghWQ", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the standard design family in a nominal 4 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "e43c06f17c321d68ad571f910b9495c30bc163657574748111d21024e62a5d13", "asset": "assets/img/e43c06f17c321d68.webp", "original_sha256": "681d548166e6983aea36dda3a62c0eb0dd58e7a5e2057b4c96010a77f93bf4ca", "product_id": "recWXmRw2oeyvQKiC", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the standard design family in a nominal 4 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "aeee17c87bc349a67dbc5756f79acd93e367b7da00d15fed06afaa2c1a98d1bb", "asset": "assets/img/aeee17c87bc349a6.webp", "original_sha256": "06e90cee7395e303bfa3fb539f1a5318b750ab2326b368d8ba03607c26514fd3", "product_id": "recpfkE6APPXD4kES", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the standard design family in a nominal 5 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "d9a86f56c567265894636bbe39d9973b8e3181f8d05297a52ec3a1101df8470b", "asset": "assets/img/d9a86f56c5672658.webp", "original_sha256": "f2f333994cf4c2dab62ca41a54dcd2073658d61f13893136f7c616a9aecfc457", "product_id": "recbw7iIgPJ5KHYfk", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the standard design family in a nominal 5 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "126013aa80514bd5fc34f601bcea2ab28295cf72cb2b2007837b7c5fcbaa634b", "asset": "assets/img/126013aa80514bd5.webp", "original_sha256": "735c5ded2175b98e6c3ac2b3900d15f99efcb8f39a7031071e61db03d8487815", "product_id": "recPrS0p3j4uel1hA", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the standard design family in a nominal 6 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "51e9919dae3d9c47fe57d5269eac96eb4582529be21294edf177ef90baf65483", "asset": "assets/img/51e9919dae3d9c47.webp", "original_sha256": "5b456805e1050cea013b20f2632e907ce4e77367b9407709ce9bbdf609380a3a", "product_id": "recw7nbBogSsdXlxG", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the standard design family in a nominal 6 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "33256fbc83a2cc3a428f6fa5f4bcaeecab18e6e1900a070246bff8bbc9a39960", "asset": "assets/img/33256fbc83a2cc3a.webp", "original_sha256": "84e60107f497d28c7233426793ff946f8c7a211d97d46b9024488177ea289343", "product_id": "rec6Dq9maQC1n64fl", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type A design family in a nominal 4 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "85d50a00e2504d0da2079dec90534486619268f2274f1df06ceda326467b821d", "asset": "assets/img/85d50a00e2504d0d.webp", "original_sha256": "b25ce28338e932958d2c59714b95d9361e9672919e57dcbf1cf16c528eca59c5", "product_id": "rectqsDl3ICG1zBLI", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type A design family in a nominal 4 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "7ac60ebbf999424f8858a8ef402b1e0620ac0992e1b729c51e261874e028a109", "asset": "assets/img/7ac60ebbf999424f.webp", "original_sha256": "721c3c815568c1075f095e0364df94f6dcdbd2c15dec8551beade5cce35d26a6", "product_id": "rec6RlGMXfiOKLoXI", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type A design family in a nominal 5 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "fe47876c5d24167fa7c911f147c0a729a9810926b3b4252b07dfa9b8f6f1f8db", "asset": "assets/img/fe47876c5d24167f.webp", "original_sha256": "f00cfa5e6fb4fb3a1d5590ac84a150b75c69dfb4788e7cac049c822dc04c6d64", "product_id": "recKVpAYv1FFQawt3", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type A design family in a nominal 5 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "66f3073442088f221ef1d894338080008389b92edc0a44ba1af53d98ae5c06ad", "asset": "assets/img/66f3073442088f22.webp", "original_sha256": "047237e96edd3e7cec8bde9d4cfbee4acb41303eecd2b21858b254f3fb24b994", "product_id": "rec2TsWvU33Zvo5Oq", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type A design family in a nominal 6 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "f74ab74fda4ba326ef51026f141450bea056dd9808923e0d5aa33d29e65d619d", "asset": "assets/img/f74ab74fda4ba326.webp", "original_sha256": "25730620241678c3279943fecdfb0e4aa86859cdb3a9eeca048c29c7b8a34c88", "product_id": "recc8O4ZqcKZj6ggg", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type A design family in a nominal 6 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "4b6bc09e97ac2969559ba6f1d3b4b5d915f25a8b752ccf2b375f0dfe4aafd9cc", "asset": "assets/img/4b6bc09e97ac2969.webp", "original_sha256": "3cb2ddf43c2e37e4eba858ce241e86c5eca92150f61e6e6ca5dae82f9eb63dc3", "product_id": "recBrj7ekM04xztik", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type C design family in a nominal 5 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "4d1a57d84f4a12a1ab08057b0b24d1e8bce2f7a73137e059b735d027ba85565b", "asset": "assets/img/4d1a57d84f4a12a1.webp", "original_sha256": "afc349c1220c473e27654190c13a642337e650d599f36dc791dc43a35a9a4bd7", "product_id": "recvjnDJw3Jb7B6ec", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type C design family in a nominal 5 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "6c99e4aa6d23e286650a6f4d1e376ae4919084968bddbde6d5b19facd652417f", "asset": "assets/img/6c99e4aa6d23e286.webp", "original_sha256": "5fe3d11cc60fd14abc317f92b79d8a899ca4cfc6e34c9531cdedc2ef3297463c", "product_id": "rec2W2zY3M4H0PmtR", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type C design family in a nominal 6 \u00d7 3 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "43f849d1096dc31eb5941090b198e23589cec17b3a5702ad0c1147ab08f0fde7", "asset": "assets/img/43f849d1096dc31e.webp", "original_sha256": "6144ef77919cdd8b1077f69345836c325e25acafbebbd12f31e3b29aa5eed1fa", "product_id": "recdCRssy0iQOAS1i", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Type C design family in a nominal 6 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "db78b969db08bc1e60aa29a3f2812d1ce7e7712b318c52aea22591a317058dbc", "asset": "assets/img/db78b969db08bc1e.webp", "original_sha256": "9d3cc5611063588365bdca9d62a2cd00b90b9b2c42cb03e6949551cbecfb45bd", "product_id": "rec8zUEze2SpvNGeJ", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Studio design family in a nominal 5 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "a1672e8a67e9947091c86c60189d09b7d527ebe74656d933fa683866442f3220", "asset": "assets/img/a1672e8a67e99470.webp", "original_sha256": "97beb22daa0cb9fa6fa0e5356ef8053e75bef88287e5e6bba8b472ef8044037a", "product_id": "rechuxNjdIT5stZeF", "organisation": "Ecohouse Building Systems", "caption": "AI concept illustration of the Studio design family in a nominal 6 \u00d7 4 m configuration; design details vary. Not a supplier photograph."},
  {"sha256": "73bc26b6ec680729c5a0f2d41be136c1367ecc4ce239154d23d3b700b77e37c5", "asset": "assets/img/73bc26b6ec680729.webp", "original_sha256": "fc83a71e305ca89ac1ec9e979ceb6f67411d35a58af77d287b7f77323468b80f", "product_id": "recF2QtFKSZu0mO40", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Tarasola Cubic configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "50ff77a4485ac863499e4d9813c1ad20e8a2f9fdfc4624141c16b653a3c50517", "asset": "assets/img/50ff77a4485ac863.webp", "original_sha256": "f7ce4e11575d159f7e592a93711558b82b40bbbd87e9e8f2d5f01720429f8a4f", "product_id": "recNMo253um1OBsa6", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Tarasola Essential configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "2a9380f42ae577344bc49d3320d3630feb25bd9be63ada01f39f1bae519660a4", "asset": "assets/img/2a9380f42ae57734.webp", "original_sha256": "cc6d4e540b59a8c87ade5ad6fe14bf926b0a098900ec2f15a77b61a648e7b715", "product_id": "recL23KSE2PS53tp5", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Garden Dreams Helios configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "5e354c727bf642c3484d5137194ddd24bc1b86b0355abe14b553ca92da64c71a", "asset": "assets/img/5e354c727bf642c3.webp", "original_sha256": "f2c62492c5a1b7ebe67e4660729ca38b6552f632bc887898b76811e6d6fa881a", "product_id": "recHIuqLhtCVVrsYd", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Garden Dreams Legend configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "9d6de8285d0f59ed516795108dd3260d6bd6f28e0a7127741ad1184c7c70f916", "asset": "assets/img/9d6de8285d0f59ed.webp", "original_sha256": "e8f9201357c815fdde53f692686902762f110f45cab621d4c164fb0a6a907899", "product_id": "recji49CB2IkwCR2K", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Garden Dreams Superior configuration. Size, finish and optional features vary. Not a supplier photograph."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS13_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-14: exact fifty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS14_DECISION = "PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-14";
const FOUNDER_LG_ROOMS14_CARDS = [
  {"sha256": "c37308e08065579ab0c0507a00f88214af6a0cbecd3ba944b9a5e2bbf7e85c16", "asset": "assets/img/c37308e08065579a.webp", "original_sha256": "4dfdc34fed730a362d29ca8dcc477b344444211f2eb613a6729ee7681d235f89", "product_id": "recBVDyal8VGGVEZM", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of the Palmako Nova 21.5 m\u00b2 sun room. Design details vary; not a supplier photograph."},
  {"sha256": "6b6704d7bc36418cc1aaf76e76f87589ebd2bc54f9ce35330424815648339db7", "asset": "assets/img/6b6704d7bc36418c.webp", "original_sha256": "d49b9e7fc5f501e5abbc6a49cc3c5ddb63c7bd00f3b6abbd593a5d012f663f6c", "product_id": "rechcExGS29Sm2NkR", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Tarasola Technic New configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "da729b4b9dbc82aad748fb34b4cbf058db67c47ee2d00b041061bcca338e2cac", "asset": "assets/img/da729b4b9dbc82aa.webp", "original_sha256": "e11f2b0255f3f258a68784cf8d0e47f75330c8a77abea7c55b482ffe8a1dc39f", "product_id": "recZdLUX4dDO9WsAw", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Tarasola Technic Pro configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "5e3d2d4c6bd8c3a568770de431821a344a2d30885e030edd4bd4fd96d9af7d18", "asset": "assets/img/5e3d2d4c6bd8c3a5.webp", "original_sha256": "b58dcf359b0ab8a4519b1f137fc5e9fa3095c7ae484c60da656e0daad3e18c90", "product_id": "recrwpGXeCPX9VMlX", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Tarasola Flat configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "22702aca1aa5953cd0108df9f9cd9aab877b200f167fad2e5aafa1f51540e197", "asset": "assets/img/22702aca1aa5953c.webp", "original_sha256": "d92aecfe42cd1ab8b306dc932a1a256ad94ba9d775a9524525d7e9956affdf1e", "product_id": "recieuzZxfA0TP4kF", "organisation": "Outdoor Living (ModPod)", "caption": "AI concept illustration of one possible Tarasola Wave configuration. Size, finish and optional features vary. Not a supplier photograph."},
  {"sha256": "168667151883bfb8c6e5645ee9c6a18bf73a633255b6c71e300fcbc9551cad56", "asset": "assets/img/168667151883bfb8.webp", "original_sha256": "e1eb4b15c6b96af357f19ec9a10d40e7916a0d46e42c91ebf006bfbfa4d77ba6", "product_id": "rec7MWC4V4J6v73TT", "organisation": "Lugarde", "caption": "AI concept illustration of the Bruges bespoke starting design. Dimensions, finish and configuration may vary; not a supplier photograph."},
  {"sha256": "d59596674a9ae067888d2b60f63b545223f9198fe65312110527e8b22b7a19ba", "asset": "assets/img/d59596674a9ae067.webp", "original_sha256": "20d408e346f57a16a135d7e8b16c708bf2d33ccc08e2187173d752855de146aa", "product_id": "reczRlPZ6QEtXGU2I", "organisation": "Lugarde", "caption": "AI concept illustration of the Copenhagen bespoke starting design. Dimensions, finish and configuration may vary; not a supplier photograph."},
  {"sha256": "719b83f2363a01ad6b0ec609edbe3c2da94fb05b4a80353207e5e2eeebf1b53b", "asset": "assets/img/719b83f2363a01ad.webp", "original_sha256": "d0757587652a98ff1d242a875ef314dc1493dda0ff77d13359b2ad2515410a2e", "product_id": "recFyJvpQrlawL682", "organisation": "Lugarde", "caption": "AI concept illustration of the Gda\u0144sk bespoke starting design. Dimensions, finish and configuration may vary; not a supplier photograph."},
  {"sha256": "ee1c33d3680d6628dc35d0e7ead6d6923850575de1ae85d09ba61074761a9b90", "asset": "assets/img/ee1c33d3680d6628.webp", "original_sha256": "e09991d48492ec934677242244c47e4b225ba798ec63adbbbe7338bc421022b1", "product_id": "rec9I4XauqjWlZ7Uf", "organisation": "Lugarde", "caption": "AI concept illustration of the Ghent bespoke starting design. Dimensions, finish and configuration may vary; not a supplier photograph."},
  {"sha256": "6329738e5dce213f31470247bb32ba551e59ee8baa73fde580f6f6d23367a552", "asset": "assets/img/6329738e5dce213f.webp", "original_sha256": "3340e7880c4267dcb9dee3fd59d4ee9b1235aa7c0e06c4c3db79d932e0327a24", "product_id": "rec3N3KVuxnX6VYS1", "organisation": "Lugarde", "caption": "AI concept illustration of the Helsinki bespoke starting design. Dimensions, finish and configuration may vary; not a supplier photograph."},
  {"sha256": "e70e96100157af6e8a03fcd8f4a3db2a7f99f08835473ffa8eb2be2b044b1b71", "asset": "assets/img/e70e96100157af6e.webp", "original_sha256": "48b22a2818fee0d6d1b5327d73ecca727adca99da88ffd76771e379049b0a5e4", "product_id": "recTZtBkNzRmQ4zpl", "organisation": "Lugarde", "caption": "AI concept illustration of the Lisbon bespoke starting design. Dimensions, finish and configuration may vary; not a supplier photograph."},
  {"sha256": "31071689f62add06fdc0407762b18b5c8f480655bff1ff691f80a4cd9eaf1a43", "asset": "assets/img/31071689f62add06.webp", "original_sha256": "e1f1e79ded4c718a9b0e6672ff575fb8ae74ce7ae349839a2f672540cabcbd75", "product_id": "recrcB8pgFufpvizK", "organisation": "Lugarde", "caption": "AI concept illustration of the Marseille bespoke starting design. Dimensions, finish and configuration may vary; not a supplier photograph."},
  {"sha256": "c29174948fb909011f0cdd010d90123e653fa7db0d82b653134e7f0d80baea77", "asset": "assets/img/c29174948fb90901.webp", "original_sha256": "70740bc60aa581063229248c71b7aaa4d493527ff0abf1b4732158e7b3b627dd", "product_id": "recDQUSsaXJZirHjf", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Athens bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "0cbc55883832ff47d743c1844eee1dfa0b62e728aaa8c319b93b8a82a5cb1f32", "asset": "assets/img/0cbc55883832ff47.webp", "original_sha256": "dcd80325901b168944706f714f77d7dab047ed756fc3e1a22ccbc9359ae9cc96", "product_id": "recTtCCDTDeldC46y", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Krakow bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "9456dc1145b6f0cd482a14901c3cdc95de393435b13d89f0f1e708c611a13a06", "asset": "assets/img/9456dc1145b6f0cd.webp", "original_sha256": "2943f38c19b6c0b375c954ecc130b556df41bb97f9174ae8ca8007d7298a7e3b", "product_id": "reckbjGkcLFsjui17", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Li\u00e8ge bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "8b2376c673cc42ca34f171d74e8a6c8acd9657edac8719e90afc0ece80af4eed", "asset": "assets/img/8b2376c673cc42ca.webp", "original_sha256": "14dc7cb9da05e0acc54cb8962adb05d7068b948c57e1d499a475a6957516f90c", "product_id": "reczizQyovkJktppg", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Lyon bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "20c554e37a55408d70ab547779b70a082e8c75ada12d13468465a5702833a1e1", "asset": "assets/img/20c554e37a55408d.webp", "original_sha256": "8fc115285da0d732949253ea5d83d0c11902cb9706272c994177f12b06330080", "product_id": "recWZxT5YoWkHo8Z2", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Milan bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "f4386dbec9fae8030f4d8553a3a6865ef195503ddfb03a9dcce64ce652c3c524", "asset": "assets/img/f4386dbec9fae803.webp", "original_sha256": "a5f809a99ad827979b917c574815774ebb13ec0285f1ae6691400485b56cb5a5", "product_id": "recXNj9G5xWP7bTKV", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Munich bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "817e5b2f44d14cb1c767f2fb09fed330606585b8b1c3cb7b4d13b657f7957911", "asset": "assets/img/817e5b2f44d14cb1.webp", "original_sha256": "3529adbe001de6764e98e768074174f5853cee46f3a56bf35fe55bf8f60197f1", "product_id": "recWSp6lPbZejPLyy", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Nottingham bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "613638be77d8738a9bbbfe61d5252be2a6ff19aecf2128b95b3d3ad846c90333", "asset": "assets/img/613638be77d8738a.webp", "original_sha256": "4e5d9435c96bfe9bdde9d019afac87581c098476362dd9f6e0cc90bd8caf706e", "product_id": "recVEOJnbDshl4Wh4", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Oslo bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "b0caa4aaeb22ef71f1a5e9beb9e7d28ba30c192f430e5782f8cc70ce665a9be9", "asset": "assets/img/b0caa4aaeb22ef71.webp", "original_sha256": "88a10b8a44108d4d3aa4b987c22dd8644968758c1af15cf376aefff610b5f20d", "product_id": "recH2Hb0tWlLEEbWY", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Prague bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "0d26bc9440a7024195d2e9bf3b5951bb4929c1bc29c483ea72871d983b650793", "asset": "assets/img/0d26bc9440a70241.webp", "original_sha256": "48c8b4ac2ac971c49d1332b544d553e0a8a38e9a29a3213595e90ff5e640e437", "product_id": "recGYNATTQs9GbNkl", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Stockholm bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "7f6a0013c5dfdd124b80ee1c4d5285ff7a7e611cf3766de4a2b4d70a1c94fe73", "asset": "assets/img/7f6a0013c5dfdd12.webp", "original_sha256": "bf1cfac42e7e95b9b2888948ecde15e110d81199ba46d81f993097e761b8317c", "product_id": "rec5ffitnJKaKLZsZ", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Verona bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "fd6af970635d3f77f2bad0f7a6e4c82a1d3cdf9932fbce814062d46a68d654d3", "asset": "assets/img/fd6af970635d3f77.webp", "original_sha256": "4b917417c681775a48c435cf95e9e957f45318c30111530fbb7052ce514481d6", "product_id": "rec9WBVilPouugzCG", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Vienna bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "93220eb8fd75ecc36f7baf32d857b883e9f24c2ec59d9d58e5a8e87967056643", "asset": "assets/img/93220eb8fd75ecc3.webp", "original_sha256": "956e82766e67684d5b78b0fda9154a61c99aff91f7e466643b67fb8e8c2516bb", "product_id": "recM8E9hO1O5rMh2v", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's York bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "e46d04ffe7e3811ea5d2c9d0c470d2c7d7418eb3954976d86933189f618a0d0e", "asset": "assets/img/e46d04ffe7e3811e.webp", "original_sha256": "64b94402aa25b2993521edafde0bb1a1ab9bf42d7d1528683f265ec8d37f2a14", "product_id": "recQjDysuvebThsgy", "organisation": "Lugarde", "caption": "AI concept illustration of Lugarde's Zurich bespoke starting design; details, options and finishes vary. Approved supplier images pending."},
  {"sha256": "8e16f37f0713af789b90404f938c40b4c1bb650bc4c03dd5b0a6fa20d7c40b38", "asset": "assets/img/8e16f37f0713af78.webp", "original_sha256": "c6fbaa975593f6110e70c18152e2cdc6d6127f07f1ddbe29585027f568653087", "product_id": "recq74tv2QuEkF2Ev", "organisation": "Lugarde", "caption": "AI concept illustration of the Lugarde Select Arran \u00d8300cm summerhouse; finish and options vary. Not a supplier photograph."},
  {"sha256": "710ba4f624f6bede6c280ff2a314ac39d82b21d3080dc72a13d485a625f1fcc2", "asset": "assets/img/710ba4f624f6bede.webp", "original_sha256": "b631e898653676d215fed40933b30aa72d39633e20715c5aa1d5c9dc07789ecc", "product_id": "recXbQkN2pdTRsXRA", "organisation": "Lugarde", "caption": "AI concept illustration of the Lugarde Select Helensburgh \u00d8300cm summerhouse; finish and options vary. Not a supplier photograph."},
  {"sha256": "7171b5c90111d37b68ebeeeb14bdb83250495858c2e54b73bfde85116442d3e3", "asset": "assets/img/7171b5c90111d37b.webp", "original_sha256": "9fa35fe9198b45b90cf980ebb3e44cc1d567342311008b1bf79bb99e4cf5eaf0", "product_id": "rec06ZGcmh6Rii2cA", "organisation": "CG Garden Rooms (CG Joinery)", "caption": "AI concept illustration inspired by CG Joinery's extra living space example; bespoke layout and fit-out vary. Not a supplier photograph."},
  {"sha256": "b03e5c99957bf08d5924c07b0058a44c78fbcfe93d93b27372f98f0344db0031", "asset": "assets/img/b03e5c99957bf08d.webp", "original_sha256": "9d10e9a0d4084339d5c71d6bd39fd485ca17a581880541ddb2c7f3208a874135", "product_id": "recZZEwIkAOAZhAbb", "organisation": "CG Garden Rooms (CG Joinery)", "caption": "AI concept illustration inspired by CG Joinery's home office example; bespoke layout and finish vary. Not a supplier photograph."},
  {"sha256": "17f9facea311a2edce1e8017ffd084e722db9f423d928442c03b9370447eebf7", "asset": "assets/img/17f9facea311a2ed.webp", "original_sha256": "e04cab323aadd37c413129f50def4b73b100b3b64fb440b4bbba57f7d0691889", "product_id": "recZ7EVCGzbY3BJWi", "organisation": "CG Garden Rooms (CG Joinery)", "caption": "AI concept illustration inspired by CG Joinery's home gym example; bespoke design and equipment vary. Not a supplier photograph."},
  {"sha256": "bf2e1a82a6ab062c07e1588a7c7664537fb4a97a3f58aee2c3f0eb195b273314", "asset": "assets/img/bf2e1a82a6ab062c.webp", "original_sha256": "e6b6d47393ec6c6d76507d5664372187daf0e69ceda14427d647a258298bb675", "product_id": "reckBCrumgiHsZR6R", "organisation": "CG Garden Rooms (CG Joinery)", "caption": "AI concept illustration inspired by CG Joinery's sensory room example; bespoke layout and features vary. Not a supplier photograph."},
  {"sha256": "755b715e52d024772e7c9b6a73bae87d6cec436d91d2eacd5325e38b5d01440c", "asset": "assets/img/755b715e52d02477.webp", "original_sha256": "c1e66deff17aadc26a56b9b34e310a7720ece85c49a23b9a698b54a340b456bd", "product_id": "recdsv9K7rmPYi8UU", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room MAJA. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "e7bbf0a9b76a6b2a56ceee631546989b75b9320b92304403d2d6ba5c6ac7c040", "asset": "assets/img/e7bbf0a9b76a6b2a.webp", "original_sha256": "3f6b19f191e15e0fbefbe7a11c06663ed7a9bdc733e6ff74697a8a0c31b8258f", "product_id": "rec5peu653lMb8Mwr", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room MAJA 44 mm \u2014 30 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "00075bf68ce738e821577c674430ec5f7a3e63d331e53730427e3e5e52c97c29", "asset": "assets/img/00075bf68ce738e8.webp", "original_sha256": "3b1334355e19246fdccb7205587dfdbd563f1ac10961a8e2597cd63d4d1ddd14", "product_id": "recAw3tJ6Tbv2NApd", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Studio MAJA 66 mm \u2014 30 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "dc2d4db5fb88f90406e9192f3adbafd89eb3d96030226e814e1fd6eecaaadb99", "asset": "assets/img/dc2d4db5fb88f904.webp", "original_sha256": "2da869cef1f88d5fd81a2ea3cf1f43be2b1d3c84fda1fd8c90745b197b6540eb", "product_id": "recG8ZURqipnYxkPv", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room POOLHOUSE 44 mm \u2014 4 \u00d7 3 m, 12 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "b8b885ff11bcdba056fa45a0941fe32cfc21a2c7c557912cfe05f5b69f372590", "asset": "assets/img/b8b885ff11bcdba0.webp", "original_sha256": "aa56e9e4a371d1bef4e51a0b9e02d0bcc633a10c607ab282f21f8d3606e2da48", "product_id": "recM97JxF5ApSVDEN", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Office Shed ESSEX 34 mm \u2014 5 \u00d7 4 m, 20 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "13d56575ead27ae4f1aa08ce69747f91cd35a3e063bd3210cfff072a9f3ec75c", "asset": "assets/img/13d56575ead27ae4.webp", "original_sha256": "76baa9134d07e9d47e381d0d962ed393a53d372dbc9c278b348e74fb862f1731", "product_id": "recuZ2uhqaZ7vTHXn", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room ESSEX 44 mm \u2014 20 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "3aec40b2642dce20d0be621789046228414d49e66752125ada9369f9ba57dc0a", "asset": "assets/img/3aec40b2642dce20.webp", "original_sha256": "d81174735bed0e77e43bca5eea78ec115b5a89736f49273d950fe4d59f500984", "product_id": "recmBwEjSR1XciA4e", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Studio MARTA 44 mm \u2014 5 \u00d7 4 m, 20 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "9f93b6b6bcbff42de27cee8a8a2c02863543f48a0b5398ab432567570e80e9f9", "asset": "assets/img/9f93b6b6bcbff42d.webp", "original_sha256": "2e264174447491aac587002fc0a5250b71e3dc64e296dbf268efd39a810eb655", "product_id": "recY2qfKsFU8AiRF7", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Studio MARTA 66 mm \u2014 5 \u00d7 4 m, 20 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "fc9afe165e2e15c65919eb52f3448b915b46d0916893eb36cf43ef34c47d468d", "asset": "assets/img/fc9afe165e2e15c6.webp", "original_sha256": "8d847d394218eda824e77bee30e5bcad75b9a8f2c732562ea1998da0209bc00e", "product_id": "recHIPdYOuXrB58Ja", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room CLOCKHOUSE 44 mm \u2014 5.5 \u00d7 4 m, 22 m\u00b2. Finishes and options may vary; not a supplier photograph."},
  {"sha256": "b45e381a4c4aee490cf87f7afa356c77c3479c4f1679016a371cb697e9b4f393", "asset": "assets/img/b45e381a4c4aee49.webp", "original_sha256": "a6f0966385a96156498ee1c7ae0dd68b09dc0d9103b419046321bad092448b9e", "product_id": "recc9X2WIaSTIDdpM", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Studio ANNA 34 mm \u2014 20 m\u00b2 + 16 m\u00b2 terrace. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "28c24b8bbf6485a8dc91f0ca330bae355c90e2b0f7ba0374847934cb20c8ec70", "asset": "assets/img/28c24b8bbf6485a8.webp", "original_sha256": "bc0c9bf3adeb59f6c57a188c64b72169f04e144f0fc66e5265c5112f13135593", "product_id": "recvzbW2TrkQJ2Jri", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Studio ANNA 44 mm \u2014 20 m\u00b2 + 16 m\u00b2 terrace. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "166d11997c3dc376ccac5ef75eccef4f10bfcd4f337b7fcd2637adb65a0aad9f", "asset": "assets/img/166d11997c3dc376.webp", "original_sha256": "1680947f58e8d7da8549b2f60b49055ce6d054e93b2089230e6f2c4a3abfbba5", "product_id": "rec6xZihu22JTKLHa", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Studio MARINA 44 mm \u2014 48 m\u00b2. Finishes and options may vary; not a supplier photograph."},
  {"sha256": "db19d7042818876a4d298f0600e4f439ac276b7d9c1fad35d7fe4274a7ab6016", "asset": "assets/img/db19d7042818876a.webp", "original_sha256": "53d09286112401d133e90201a07d6398420317d165617c03e8d1e6c36ffb6f93", "product_id": "recJ7l2wnNtqA81Di", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room Studio MARINA Modern 34 mm Insulated \u2014 48 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "38a3ef1e9813a685f18be841a7361cea502cb8faa0940413e49f79f6a75915dc", "asset": "assets/img/38a3ef1e9813a685.webp", "original_sha256": "a15984274c99c332e6f0a41ab4a17a04c350089234f7fb011acf947944739c5f", "product_id": "recqztqIHLNw0oxiC", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room Studio MARINA Modern 44 mm Insulated \u2014 48 m\u00b2. Exterior design shared across wall-thickness variants; Finishes and options may vary; not a supplier photograph."},
  {"sha256": "57f3fdaefe1079b39ec2e478f6dae2b1164e1ad99e1b31a21c58a16f91172695", "asset": "assets/img/57f3fdaefe1079b3.webp", "original_sha256": "00595005e6418b98787538c95b32e3cd5c85050a9ace15839b03d7e8c12a6bcd", "product_id": "recacexFxPvge0zmd", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room TONIA PLUS Insulated \u2014 15 m\u00b2 (5 \u00d7 3 m). Finishes and options may vary; not a supplier photograph."},
  {"sha256": "49eb5b0a6de6f1c6f41ac4c426098eef159d63662b275cffc8ca435280805b12", "asset": "assets/img/49eb5b0a6de6f1c6.webp", "original_sha256": "a89b693b95aec733a367f4798f2062979ccd7ddc7a63033428a67852896c472b", "product_id": "recmfx280vF18ZMio", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room PIA PLUS Insulated \u2014 15 m\u00b2 (5 \u00d7 3 m). Finishes and options may vary; not a supplier photograph."},
  {"sha256": "bd605eb618f750916054ca6cfef52de4002baceeaf5a9006a16e79d9ec18df22", "asset": "assets/img/bd605eb618f75091.webp", "original_sha256": "6cf3175b5101b1a82ad3f388076609c7cb419dd03076025d46f146dfaee47254", "product_id": "recMa9xyEmfP70YFw", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Garden Room EVELIN PLUS Insulated. Finishes and options may vary; not a supplier photograph."},
  {"sha256": "2cb200ea7d56b3271ffc3257d634ef3c0aa889b8a86b786c744c5183f135a264", "asset": "assets/img/2cb200ea7d56b327.webp", "original_sha256": "19cecba5739194ab33aa122011317e39085d63d004c59c373cc3054d27a63191", "product_id": "recEbONDLwU5yM5VO", "organisation": "Pineca Ireland", "caption": "AI concept illustration of Granny Annexe PREMIUM 6.5 \u00d7 4.5 m \u2014 30 m\u00b2. Finishes and options may vary; not a supplier photograph."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS14_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-03: exact twenty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS03_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-03";
const FOUNDER_LG_ROOMS03_CARDS = [
  {"sha256": "33b7bd401750c622387059d36c38ab5d5c8cd50c0c5eb0867137d4ab311784c6", "asset": "assets/img/33b7bd401750c622.webp", "original_sha256": "801b448f221f872433d004092044501377fb3784c925b69fed498aa6d4b635f0", "product_id": "reca6osEFyjYGJIHr", "organisation": "All About Outdoors", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8e4b2c739d949befc96bd9fe9d3a3b2dde163a3271533f63934f0a21218a9f5b", "asset": "assets/img/8e4b2c739d949bef.webp", "original_sha256": "c19b06757196bdc12a688dd9a19627f32ae3bf8914499dd9cd663cdc8caf1045", "product_id": "recyysMprWR4Cl6Rv", "organisation": "All About Outdoors", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7d193d9ca96d34eed258b9f101338941bd48ed6542406827d00aaaad620df89b", "asset": "assets/img/7d193d9ca96d34ee.webp", "original_sha256": "b8867d79e865595c2458974dc02fc8ab4577b2ee7a4c8e98a2fd3f8c6e16fbe3", "product_id": "recs6rMHh99U2iXVP", "organisation": "All About Outdoors", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d2ec1a1aac7c175048af31ebe605dfd50ec3b30a7100ffb23865e73f0d3414a5", "asset": "assets/img/d2ec1a1aac7c1750.webp", "original_sha256": "e818bbc23ac5e9b1944bcbdb344cce8171f0f83bdcf5bd8058d9269654a17704", "product_id": "recJj1JKXyxYLP6Uo", "organisation": "All About Outdoors", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "830244bbfc5c8404d709932bf1e900f750f6ca95f595e6c4f7e7fc671779befd", "asset": "assets/img/830244bbfc5c8404.webp", "original_sha256": "3294282c7f7534baf361d0adabd4c3e2439f75ffafdf268e6cb2cb482bfa1706", "product_id": "recO3kGBMw9wlkaMA", "organisation": "Garden Solutions 4U", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "93b4c270d2a7a2849bed7a7a4b0cb1afc061077f33ec655cd9447984be8bdaac", "asset": "assets/img/93b4c270d2a7a284.webp", "original_sha256": "9ae8e882a02d8ed0711517dd927b3b0ddda67e37c819f4830fec3a3b984d2346", "product_id": "recmGwqgnn8o3AN3n", "organisation": "Garden Solutions 4U", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "09b3330909206c0e1d426f7345817bf2fe792fd8219428cf88b9d20fb0d6e771", "asset": "assets/img/09b3330909206c0e.webp", "original_sha256": "59609b059b53204a47a771bcd42f8802fba233c716705c95bf9d0bd2ee02c257", "product_id": "rec1hwUPmBOpE720N", "organisation": "Shed.ie", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "febaac2d1de96f75df87bc80bc51d2754040b06d528f5c9ac681443dda0a732b", "asset": "assets/img/febaac2d1de96f75.webp", "original_sha256": "00daee356e0732a8256a3e03765863adedd4a56054670903b760eda55c80011d", "product_id": "recSy28REoWPQ2Qa4", "organisation": "Shed.ie", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4ae367d756e08a8eb4b974f8e4b1a97535a6729474748547c5f05397d27d80ea", "asset": "assets/img/4ae367d756e08a8e.webp", "original_sha256": "159dbfe348dbf004d0cf168128dc32ada116aac263458e19374de75d905757da", "product_id": "rec8B6vrwCj8hjuKk", "organisation": "Timber Living", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "737c174ac9d4e55ffaae0de0bba3c74799da13814964bf75dab9ed8caad799f6", "asset": "assets/img/737c174ac9d4e55f.webp", "original_sha256": "60aae67fe9b4d522dbf326e5e18ef1abeb6c3c554a7360d83a9600a39626556d", "product_id": "recL4sDGEMK33JGw7", "organisation": "Timber Living", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "997775e35a3915d9d0e9debc870ac6599df30197bfe34a02463e399a25f2f96d", "asset": "assets/img/997775e35a3915d9.webp", "original_sha256": "27596c2190bb01c83c6f33a289eb981e38babebdb73b95ba25a46201d230a961", "product_id": "rec6UZ9EfM9119T1N", "organisation": "Timber Living", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f9d13fa204a917d941a43cb04f44c98b9f2c2af67cd8c203398bd1d999034f27", "asset": "assets/img/f9d13fa204a917d9.webp", "original_sha256": "3e6a985bd20f2f2c605a602ef87237784ef353d6fa2fca2224fff1a4dc9888d3", "product_id": "recVVue3BQWtxnBx1", "organisation": "Timber Living", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f39382331001d5a4d60ce34d88bfd4e439533f888c638fbdc2dba3868f0f520b", "asset": "assets/img/f39382331001d5a4.webp", "original_sha256": "985e201a3af63d66de68847ba790fe8fbc6fa6b356a8c7fd650b3c1226d93ab4", "product_id": "rec1zG67NZtl7Q9eA", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8ea16a0097db4646b5ef6335cf0b4c2e6e62ebb26f43467a425c285252d8a369", "asset": "assets/img/8ea16a0097db4646.webp", "original_sha256": "1035bf2dcfecf3d5cc3d2383f6bb9ddd4e3f6fc6624465e889e4f48e6d20340f", "product_id": "rec2si77KhUCXZugl", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f0e88143c4ea0381674350acfc6e5f5f1189e1f89b69db51b48b0a56d62b3a09", "asset": "assets/img/f0e88143c4ea0381.webp", "original_sha256": "25012e36b20468894533d7f61d33a734acad74b12d9f9ced558f77eea1cc16d3", "product_id": "rec5jsM7fGx7P1gSh", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b65447221b76805efed6253cf2c3fec464449bb121d08f6edd4c46662bd4c67e", "asset": "assets/img/b65447221b76805e.webp", "original_sha256": "05faad5ae1ffdb41acf309aa685720bf98f6b460c3f48f81164f79a95ff37f6d", "product_id": "rectGPQCXEwkJXCvg", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "c0938e88da0d5d740ebafe323d2371ff02949c29f8a72b11ed41051e2b657edc", "asset": "assets/img/c0938e88da0d5d74.webp", "original_sha256": "5b148f52df7d2e68a20a76349ed1b0d06cce394cea6f3755b1a2ff586dc3502f", "product_id": "rec8ySMAa9imdlneW", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "36a919f2fdf0c79a80e4884d0b6f2aa557e4882881c74fd776fe352813d6eda1", "asset": "assets/img/36a919f2fdf0c79a.webp", "original_sha256": "5e64a0934be7915cd9e706e81729becd8abf92165f97bab2f52cd67263621ec6", "product_id": "recwZgVdrpD1osfLQ", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "60212925ba6fab91ea2e1997415c88de371eec73b7649220c73dcc432fcb5427", "asset": "assets/img/60212925ba6fab91.webp", "original_sha256": "af36c3ff9f2ad1acd5e9c917bf455ae65669d44ff46138d8c7317a0ccd54eb60", "product_id": "recRjS5zLEtgaJ5d7", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ff55212eac9ec2224ef884aeb7491631bfabcee20cf11b12a2a7b5c6918f120b", "asset": "assets/img/ff55212eac9ec222.webp", "original_sha256": "2fc8d91567e76fd52998b34e49e679d76911ccdf6347befee980a5826d7cdec5", "product_id": "recyCTqnOalHib0g1", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS03_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-04: exact twenty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS04_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-04";
const FOUNDER_LG_ROOMS04_CARDS = [
  {"sha256": "39d9cba782f6a0f8595fcf28d25d099d15a9b186bbcf0c4caf9d6930475d7a6e", "asset": "assets/img/39d9cba782f6a0f8.webp", "original_sha256": "312f63e4a81b3df77f33111397d3bfa5cc4912c9e5625d06d43229d831c2d2ad", "product_id": "recnap1ZFZTEgZSdI", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4c6da1e22cda4711791f715987d1cb8a183f0b8b2762bdd265c48b4816826416", "asset": "assets/img/4c6da1e22cda4711.webp", "original_sha256": "0c5ed093ddf797fc160cc861c3a5717443efd753e38da366345e85eabba26099", "product_id": "rec40GLrRzbq956q8", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "f5cf7cdde015577edf2c77ec92a16e1cd076ed9bb9f29ba4d886cb82271a631d", "asset": "assets/img/f5cf7cdde015577e.webp", "original_sha256": "05fe974806cd40bb134c3ba560aae5f42aa3fc1c29e7a2099d8296434544de9e", "product_id": "rec7IyEabywa7puy7", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "66a209eeeb12dacd5d16aa16888b9dfc868b5e7329a6a3ea95667b3666c33bab", "asset": "assets/img/66a209eeeb12dacd.webp", "original_sha256": "509c94cebc626764a13f599825e8633583c3be166f9cde2d0fdd4808467397f9", "product_id": "recK4nTiHYZ5mJ7o7", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9b230b8f2482e1a82fbc6ed003ecae20e8e9b4a11d27cc0cb3707bce171d1801", "asset": "assets/img/9b230b8f2482e1a8.webp", "original_sha256": "808d9d1f1f625c547f479d047173bb1e44e7b0024a3874124fbee23677322a74", "product_id": "recuQImLOt9s9VJDu", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9f45632ec5012b697bb50d22dc3adb19128a4a262e356fc4950ef12b6eb7b3d5", "asset": "assets/img/9f45632ec5012b69.webp", "original_sha256": "f5c95482b19cf34c2deb8a3431bf32cc16e9f9d651b5ebea9a2e18250503dbfa", "product_id": "rect7v3hUmAWgWjWT", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "77fe7f06851243a302f3b88cf8013f18baca32252732bef368bc66ae914f11ad", "asset": "assets/img/77fe7f06851243a3.webp", "original_sha256": "0013dcf1d4b5cda8d7cf2f36db7df756baf83b78ad2ae35e19e45b078f3239df", "product_id": "recq8nX17n2q49H2f", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "36aa79e95b13eb8e4e10eb96a1fb6dbe6570b2dac01a4ea38495683cd2d4dd8a", "asset": "assets/img/36aa79e95b13eb8e.webp", "original_sha256": "97adcdcf0555888acf077e41e73807e98265b15734867c21faba36fa3769d14f", "product_id": "recYDEfa3KQoMd5Sd", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "04a820a19597aac8f1e96891f2932ceaf57ce9e6e8cc051bab9b6c1fae9e167c", "asset": "assets/img/04a820a19597aac8.webp", "original_sha256": "29c9dd478e2efde29e85c0c6dbf20b64a5493ec60db84a47aa595a38e6e22248", "product_id": "recBWMhvf0YnN3vlL", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5073fd2892d31dec4773833de0db983ee375ed67f28772e6d61e02f0a8db899f", "asset": "assets/img/5073fd2892d31dec.webp", "original_sha256": "0f6751167f95be462ef4be71a56e96641e6bc0523fbc292963388c20515638b0", "product_id": "recIHXPqRzpU4nrbD", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "9ee84a81873af5b1c23492b2bd66a9749940635f61c03a25d13e6c000d10e526", "asset": "assets/img/9ee84a81873af5b1.webp", "original_sha256": "1b49b0f9e08644c23d0464450f0ba65d0bc357fc100406a5bf96532634122f76", "product_id": "rec3f5ixmbUNppYkn", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7a90dcb64eca71d8e9c20604963d6157ba6d56622d11147e99e46dffbfc3da3d", "asset": "assets/img/7a90dcb64eca71d8.webp", "original_sha256": "63d84794c365d70eb076819a24858d2da0599ba99c01d196842acd8212d84c8d", "product_id": "rec6hBlyxKfJEA6C5", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "5cd9cec877e5cd50305881e1b7c880bf855f96574e33bd60b41b564ec665daf4", "asset": "assets/img/5cd9cec877e5cd50.webp", "original_sha256": "49623bb9e53bcbeb8bf647dbe21e4f3e49ae60cc1424ff42798aa17fd6516a3a", "product_id": "rech7TfmJLA8n4Jj9", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "ddc72dddd0a1419a4a948dd7cc4c1095df5be20c101a8e8a5d8bb4575aee72d4", "asset": "assets/img/ddc72dddd0a1419a.webp", "original_sha256": "c78bc791ee3962b43d01360881c1aa2da0bae0aef3c2e34fdfb3ec971cd7ac9a", "product_id": "recTpjQUJ7rIgemhk", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "52610e9e9aa1a533c408f963315f3975ef403378353bd22ba5361f297facc342", "asset": "assets/img/52610e9e9aa1a533.webp", "original_sha256": "794b6d53f54bab5532992f77fdc97aa3b725f2d487255559a9b18cffea55fa08", "product_id": "recr7HRb2CIqnyoAa", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "89cbc0cc62e3f5575c49908cc86272413a08f62772540a4b2c07f675e7df16e0", "asset": "assets/img/89cbc0cc62e3f557.webp", "original_sha256": "0991e5ab9644ce2070913f849e396f855779efcf743ffc1326f0bd5c9e6526f4", "product_id": "rec66xKgPx0ipzfOQ", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "6bada63ab2b67d1d73365ad9ce39e1f74464be6746dfb81cc89bf7794b021b14", "asset": "assets/img/6bada63ab2b67d1d.webp", "original_sha256": "7dc6d2eeb65e566ef3b538222aa6ce748d2d1924f05694d465fe3b7e687b82d9", "product_id": "rec6pnA2GkdMzlmPf", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "27ac7e127c3223e13a1d707a9778161651f58425215a577c383ff4a1a0076122", "asset": "assets/img/27ac7e127c3223e1.webp", "original_sha256": "f70900ac0f945b31294b60b947d158500d399d75681bf14d451282877bc0f7f8", "product_id": "recDHVxszqcxMTrXs", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "8d4ff528cc8363da54b406fbab8c8463d2983e5172aaaf92e895cd03c52dfdb0", "asset": "assets/img/8d4ff528cc8363da.webp", "original_sha256": "f7bf0aeac71bc5073491bce39c381855168843f3f0b5913fb6dc450becfccda7", "product_id": "recJ3HPVMPrYzaXvH", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "7c0fbca4f15b5a27712414db68f3cfbc36a031c843a89edad5bfcb4b73c61e74", "asset": "assets/img/7c0fbca4f15b5a27.webp", "original_sha256": "05e25f144e4e193b36f7c6f6518f0f863246413f868c938b9d0814f5548d8424", "product_id": "reczbw97koaxirUiS", "organisation": "Loghouse", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS04_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));

/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-05: exact twenty independently generated, reviewed concepts; no blanket exception. */
const FOUNDER_LG_ROOMS05_DECISION = "PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-05";
const FOUNDER_LG_ROOMS05_CARDS = [
  {"sha256": "1f583b867635e05d0a28d51e5b837a63849ed16582d0b9db9bd6658fc78db451", "asset": "assets/img/1f583b867635e05d.webp", "original_sha256": "f61d3bc2efc496c98ddd89b2991c18ca227b0db3c3ab8cda14611c844538fcd9", "product_id": "recwzT2mdlQs6M1Z9", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "f413d6dc00c156c6910d30be6f897309511bcb352ebcee6f8e17ccd2ab4d9e80", "asset": "assets/img/f413d6dc00c156c6.webp", "original_sha256": "fd7d4ebd2cb843fa1f57667913401bd434482d820c27dac3247f118d618819c1", "product_id": "recmco8WpFDvXlTyz", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "f2fcd2c31dc6a82ac1a16358c669f76f93a581a4312be5e4325b102010e82d18", "asset": "assets/img/f2fcd2c31dc6a82a.webp", "original_sha256": "93d3c4353cb932849efcc8a2d08b18a4ce2c762748601f691f9496710d381ebc", "product_id": "recaW2IvYZ7FsFd4N", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "cfd52801afb86fc616bb0aa99025e6b57179e0f4d0f5de9dc99f6f62f4aef6ce", "asset": "assets/img/cfd52801afb86fc6.webp", "original_sha256": "31f40ccaaf29cf035a1ef6a449bc4f76d4ddc5b81bf55a7c848e63705b2c3050", "product_id": "recPH4VD6lrABSCEe", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "fbf17dccd7420e82abc5c6010e1b6b9614202df5efd5c891cee47ecaee5e66ce", "asset": "assets/img/fbf17dccd7420e82.webp", "original_sha256": "3efc5a383817cba2d9b208fd7f160d2d0abf2d17cf16f9f47dc841721429ce5e", "product_id": "recWkJry9JTm05yK8", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "1554cdd1edbccd2f9d8501470242aa5b43e67fab64dc1fabc1fb20edfe557fa0", "asset": "assets/img/1554cdd1edbccd2f.webp", "original_sha256": "a56691c58acf70af3f9d8a818ca50a26f7a7171e621479b951b53f503998d9ef", "product_id": "rec0rLjJ01rUywucm", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "2d9f9ea710550f01bc90a217f2b55924fcc8d8de44c5552d9fe697d07a820f80", "asset": "assets/img/2d9f9ea710550f01.webp", "original_sha256": "0ce75b06b1a38d9dd59aed991690e3650e85222afc041e47806b95c7ccea0694", "product_id": "recHvJiqAbNhvaRQN", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "74e1a39b2eb55d390d5978aa838f34d3e4829a2cbf3cde3f122c4ce210e9ab6a", "asset": "assets/img/74e1a39b2eb55d39.webp", "original_sha256": "caf59b8e4363a67987be53043fc7f58355a6a21f60cc923568853fbc490ee449", "product_id": "rec6s03hJ8hPHAKkk", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "686a2c173c289b39e463be0925c5c91ad470b748b0f32fd30217d08f5548d0af", "asset": "assets/img/686a2c173c289b39.webp", "original_sha256": "95f3bb908d36387413cf71ff4df74d644d16425aff7ae2866ae529383c0c85ef", "product_id": "recNaL5MDUWAVCvql", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "fe7c42fe4b9ae11d78dccb527e6ba9b9982ef99572bed836dbdfdc32cedece31", "asset": "assets/img/fe7c42fe4b9ae11d.webp", "original_sha256": "85786563c309daaf632e0e8fd69667d080e5bbf98183684a787b36cfea98cd30", "product_id": "recquIcthfA8iC9oH", "organisation": "Ecohouse Building Systems", "caption": "AI design-family concept illustration of one possible configuration. Dimensions, openings and finishes may vary."},
  {"sha256": "61ac182da3017c987552eb3b3c7a27179d467351af86a9e022c18d4f070e39e5", "asset": "assets/img/61ac182da3017c98.webp", "original_sha256": "a1e1bfaa573236b783b268b1b9c9a83bd643fb47596e18269ab825be0ed51258", "product_id": "recdvevmu5LvJ3iNe", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "d2f4a6e9dc04cccb8bd45d3c6f731cb8b190328aa31caf00bac6e81251619a03", "asset": "assets/img/d2f4a6e9dc04cccb.webp", "original_sha256": "fee782df65a03a46a70d39cfe88eebf546783efa778d999926276c994a4f1f80", "product_id": "receZKzDGBygAPUmx", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "60d235e0c666298369dff4fae35804e4024529c991ace339f0a1434e53b6fafa", "asset": "assets/img/60d235e0c6662983.webp", "original_sha256": "fb5121abbd7c67cb1e9eeacd9d6f4ec5284857b1946ade1660e4b34a0e70b681", "product_id": "recUWK2T4YkXEahne", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4ec4d41568f94550f3c1764155bb2aa53158e4f6f462d833b8deb7f033c5ee66", "asset": "assets/img/4ec4d41568f94550.webp", "original_sha256": "0ada1dfa2f1a70478654ef1b09a15fe3eacc839b7da454dec3a399bbd789161f", "product_id": "rec4sje6wXjpOsYKG", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4c47af998769cbd0353528fb47970d9415e0044ada524d2ad0d2cd40644b8851", "asset": "assets/img/4c47af998769cbd0.webp", "original_sha256": "d043a029686901e46de5f6a1184ab0ff9f30f491e9df444182fb4c858df4bb9f", "product_id": "recikE6QKqPbkeovi", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "4225a1e103dcde7ca4ce16a6c0991b0cfd452117c5084d8396150baf1b8c4fb4", "asset": "assets/img/4225a1e103dcde7c.webp", "original_sha256": "925cb21716e0c4fd290de556cac1e53e6115fc8e3a41608b9c348eab107e658e", "product_id": "recpxuTAtQkRURSTk", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "b0a5fb7ab678cf46530720ee9ab1f0527c0894b3a05b4baa0563c05bc085912b", "asset": "assets/img/b0a5fb7ab678cf46.webp", "original_sha256": "53c2fb85d1d414898a9ea379483eeba473d30f9473c2f94976bab25948f70942", "product_id": "recwrKkR8cwI5Mru5", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "661ac32abe349c676a8c73a38160c7e286cfc1fabe7c47b0531acfb004eb7bdc", "asset": "assets/img/661ac32abe349c67.webp", "original_sha256": "75100c651e012864db50d697529a09a6b2a1ef6cceff0491f999692e9c8f9ec1", "product_id": "recClI0ZejdwUFLQc", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "018067a6652a36132413bdf2d1989cdc35a4d6639d700288a626db5df568b0fd", "asset": "assets/img/018067a6652a3613.webp", "original_sha256": "db00f1bc57dc878e754da965af683d1d0bb80a7604967ca39c4e84075f5a0d50", "product_id": "rec9uQSpCV1OnrV9y", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."},
  {"sha256": "e6ab78753fe331722ac6c1e9694aee3e43c5ae1510b347070044eccd1c3b3209", "asset": "assets/img/e6ab78753fe33172.webp", "original_sha256": "36132950d57944ac91c445a6b2b7f223afc7ee35e6a2247e93bd65ed1e199f13", "product_id": "rec4HouUyfBlLhfGw", "organisation": "Hansa24 Group", "caption": "AI concept illustration of one possible configuration. Design details vary."}
].map(card => ({ ...card, decision: FOUNDER_LG_ROOMS05_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html' }));
/* Founder-approved text-generated studies on the dedicated Pods gallery. */
const FOUNDER_PODS_DECISION = "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS";
const FOUNDER_PODS_CARDS = [
  {
    "sha256": "e8460d9e26036bdab789f75fe9d03a8920ad31e184d4e89f0136bdfd380bb7ad",
    "asset": "assets/disc008/img/pods-tipi-e8460d9e2603.jpg",
    "original_sha256": "b4a665fa61c6448e452032f3be6f902059e228edaf264b0a752b6945a6088001",
    "product_key": "tipi",
    "organisation": "Pineca Ireland",
    "title": "TIPI Log Cabin",
    "product_source": "https://www.pineca.ie/log-cabin-tipi-44-mm-4-5x7-m-15x23-23-m2-14-m2-loft.html",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  },
  {
    "sha256": "ef73e3166102c4652e448a10c28e97c1578d6420dff968bf136cbf3f08e9b8de",
    "asset": "assets/disc008/img/pods-oval-office-ef73e3166102.jpg",
    "original_sha256": "22abe54d7ab8a509e8e7bfca0e0224d3e0cd945e90292fc85225726ac76d3696",
    "product_key": "oval-office",
    "organisation": "Timber Kit Buildings",
    "title": "Oval Office Log Cabin",
    "product_source": "https://www.timberkitbuildings.ie/glamping-pods/oval-office-log-cabin-4-05m-x-4-0m/",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  },
  {
    "sha256": "64f3567bad33a1d271e0390f2a3b51345caed2482ae6909e4e53d46869d76067",
    "asset": "assets/disc008/img/pods-side-entrance-pod-64f3567bad33.jpg",
    "original_sha256": "47221fb409d58c9ed2d55f3b93925a9f7c924426c1c732c4abd8500f03b56862",
    "product_key": "side-entrance-pod",
    "organisation": "Shed Factory Ireland",
    "title": "19 × 8 Garden Camping Pod",
    "product_source": "https://www.shedfactoryireland.ie/ie/19x8-garden-camping-pod-side-entrance.html",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  },
  {
    "sha256": "d8aee07388754130ca5a4c9219571f829051bd47e60d945b44ae7372596d785c",
    "asset": "assets/disc008/img/pods-lushna-aframe-icon-d8aee0738875.jpg",
    "original_sha256": "7ab3d5f0aef7fe64385a3f7ae455114db40f2b0d69ca49c36d1ca5b2fa470e05",
    "product_key": "lushna-aframe-icon",
    "organisation": "Lushna",
    "title": "Lushna Aframe Icon",
    "product_source": "https://www.glamping-lushna.com/lushna-aframe-icon-cabin-glamping",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  },
  {
    "sha256": "b27e32889d9cf1e5e723c67f6d776969b56200d150905c0bb928a87ee08e0c42",
    "asset": "assets/disc008/img/pods-breta-b27e32889d9c.jpg",
    "original_sha256": "53c82bc2ccf380fb80cbdea88ddeb404fb46c6d82b02023bf93e36ef5e92bf93",
    "product_key": "breta",
    "organisation": "Pineca Ireland",
    "title": "BRETA Camping Pod",
    "product_source": "https://www.pineca.ie/glamping-camping-pod-breta-44mm-4-x-6-m-13-x-20-24-m2.html",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  },
  {
    "sha256": "26f4d25e20b4c02e50280dcf2e03bad67634ee8e99c29141a536e23e2eee7666",
    "asset": "assets/disc008/img/pods-roald-26f4d25e20b4.jpg",
    "original_sha256": "d4861b157536bcff0967c903a1d24a3c0c2f2fc8312a8440632e9dfc6d11dcbb",
    "product_key": "roald",
    "organisation": "Summerhouse24 Ireland",
    "title": "Roald Camping Pod",
    "product_source": "https://summerhouse24.ie/large-camping-pod-roald-tg020/",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  },
  {
    "sha256": "df254e8be3785e60c67948e3ece2107bc2951c9e154c81ce20db01a912fc473e",
    "asset": "assets/disc008/img/pods-nkn-softshell-df254e8be378.jpg",
    "original_sha256": "e02ea5fb1d95d8cd8f3783c13546b4eec5b7fedfd203c508c8062b0ca7760ea5",
    "product_key": "nkn-softshell",
    "organisation": "Nokken",
    "title": "NKN-Softshell",
    "product_source": "https://nokken.com/softshell",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  },
  {
    "sha256": "f03e480bf1eac34d46e94b368c305050a90d8e8c2e40c26a219637140e8ba67d",
    "asset": "assets/disc008/img/pods-nolla-marimekko-f03e480bf1ea.jpg",
    "original_sha256": "89a1f0d2c57d4aae4336609f135e4e51f2afc1cfc4c16f2a44c367e2f0f96f08",
    "product_key": "nolla-marimekko",
    "organisation": "Nolla Cabins",
    "title": "Nolla × Marimekko",
    "product_source": "https://nollacabins.com/destinations/rantapuisto",
    "caption": "AI concept illustration. Design details may vary.",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-pods-and-unusual-spaces.html",
    "decision": "PN-FDR-2026-12-27-PODS-GALLERY-ILLUSTRATIONS"
  }
];
/* Founder approval 27 Dec 2026: exact text-only illustration files and their Garden Retreat sauna cards. */
const FOUNDER_RETREAT_SAUNA_DECISION = 'PN-FDR-2026-12-27-GARDEN-RETREAT-SAUNA-IMAGES';
const FOUNDER_RETREAT_SAUNA_CARDS = [
  {"sha256":"99b41958214b9fbf7da620f2433aff5f114d82a499b80fa577b91b7cf156fec6","asset":"assets/img/99b41958214b9fbf.jpg","original_sha256":"b81b582fa813541876d9eeae0ad738564b9963d7c6e83e1fc48a45cd4dcc5488","product_key":"recdDCBpXBKOa7leI","organisation":"Gardenhouse24 Ireland","caption":"Illustration by PlotNua. Design details may vary.","alt":"AI illustration of the BENE 70 pale timber sauna and lounge with a recessed entrance and slatted screen","reference":"https://gardenhouse24.co.nz/product/sauna-bene-70/","ai_inputs":[]},
  {"sha256":"46212a777e061503078b735eda0c4b007c19654ffa2331a8bed49a18783f40c7","asset":"assets/img/46212a777e061503.jpg","original_sha256":"e421e45be3dfeece2a84b106e5542e56472d727d7c7abe779136e3ab209d9cc5","product_key":"recIy8ghdKxo7PTjP","organisation":"Hansa24 Group","caption":"Illustration by PlotNua. Design details may vary.","alt":"AI illustration of the Aurland sauna with a wide glazed front and horizontal timber cladding","reference":"https://summerhouse24.ie/contemporary-garden-sauna-aurland-g0428/","ai_inputs":[]},
  {"sha256":"6e52a44171b3a446c8c0319f7a98624c0d3e4e718f82f6aed2aef6c83b9dfdd4","asset":"assets/img/6e52a44171b3a446.jpg","original_sha256":"b6cf2682e5561aad3967efafdb87ae16aac41a5a228d38912dd0a1bde501b883","product_key":"recfuOvNvJDJI2DX0","organisation":"Arctic Wellness","caption":"Illustration by PlotNua. Black-clad configuration shown. Design details may vary.","alt":"AI illustration of a black-clad, broad glass-front configuration of the full-size Ember sauna","reference":"https://www.arcticwellness.ie/prebuilt-saunas/ember","ai_inputs":[]},
  {"sha256":"1013659797b2ab77e8e205ae80a819218d906ab05992324890882d76034bf22a","asset":"assets/img/1013659797b2ab77.jpg","original_sha256":"96bb4417d65fd3f8c9ff1e4695778cb970ddfc656ec3937626629d008f8994a4","product_key":"recnnzXeiXIoKdP7d","organisation":"Pineca Ireland","caption":"Illustration by PlotNua. Design details may vary.","alt":"AI illustration of the short HELGA 17 pine barrel sauna with a narrow window in the timber door","reference":"https://www.pineca.ie/outdoor-barrel-sauna-helga-17-46mm-1-7m-1-97m.html","ai_inputs":[]},
  {"sha256":"d3f250ced7d6b27aff0529065133ddfde37ecdb6b7da101fe9fbd4eadbfa663e","asset":"assets/img/d3f250ced7d6b27a.jpg","original_sha256":"85e943090bb0288409ab60946fc03d999f8763dee57fff2230c209cd994ca3a5","product_key":"recAOXD7lxH1fXFT2","organisation":"Polaris Sauna","caption":"Illustration by PlotNua. 2.4 m Thermowood configuration shown. Design details may vary.","alt":"AI illustration of the 2.4 m Polaris Comfort Thermowood barrel sauna with a glazed front","reference":"https://polaris-sauna.ie/comfort-barrel-sauna-installation-waterville-county-kerry/","ai_inputs":[]},
  {"sha256":"90310c306cce66b72ee611fdcfe7c382f34e438365922b4d79e27a99a5f3eba1","asset":"assets/img/90310c306cce66b7.jpg","original_sha256":"694f005a7cbcbf36a936243520798131e791f85246d47b495bf67f420708c960","product_key":"recbqK8aatwfEhbh2","organisation":"TimberIN","caption":"Illustration by PlotNua. Design details may vary.","alt":"AI illustration of the TimberIN Nordic Barrel Duo with an open seating bay between the sauna and hot tub","reference":"https://www.woodenhottubsale.co.uk/product/nordic-barrel-duo/","ai_inputs":[]}
].map(card => ({ ...card, decision: FOUNDER_RETREAT_SAUNA_DECISION, surfaces: ['discovery'], page: 'discovery-garden-retreat.html' }));
/* Founder approval 27 Dec 2026: two text-only illustrations on their Garden Retreat Hot tubs cards. */
const FOUNDER_RETREAT_HOT_TUB_DECISION = 'PN-FDR-2026-12-27-GARDEN-RETREAT-HOT-TUB-IMAGES';
const FOUNDER_RETREAT_HOT_TUB_CARDS = [
  {"sha256":"004a664fa2707726c1e35222c231b525bdef23a246289f07fc740900ef813692","asset":"assets/img/004a664fa2707726.jpg","original_sha256":"6a9e67515aa9891bc459de85880ee66b78459a9f1d43f29a26195e4957823932","product_key":"recEDHcHJ5dWaWklV","organisation":"Gardenhouse24 Ireland","caption":"Illustration by PlotNua. Design details may vary.","alt":"AI illustration of the round DeLux 200 timber hot tub with a built-in wood-fired stove and curved steps","reference":"https://arcticfinland.com/outdoor-wellness-solutions/hot-tub-delux-200/","ai_inputs":[]},
  {"sha256":"ba8f5d590c863a8592044f73188e055e748a170931e1aa9dd2da92112f0ab268","asset":"assets/img/ba8f5d590c863a85.jpg","original_sha256":"1d45d7b85d0fbf2cb38e1f79925ec74cef8b5ef7036de472773208c30dbc0247","product_key":"recPrtVFdTXzhJ95d","organisation":"Polaris Sauna","caption":"Illustration by PlotNua. Wood-fired configuration shown. Design details may vary.","alt":"AI illustration of the narrow Polaris 1.8 m Oval hot tub with its external wood-fired heater","reference":"https://polaris-sauna.ie/product/hot-tub-1-8m-oval/","ai_inputs":[]}
].map(card => ({ ...card, decision: FOUNDER_RETREAT_HOT_TUB_DECISION, surfaces: ['discovery'], page: 'discovery-garden-retreat.html' }));
/* Founder approval 27 Dec 2026: two text-only illustrations on their Garden Retreat Cold plunges cards. */
const FOUNDER_RETREAT_COLD_PLUNGE_DECISION = 'PN-FDR-2026-12-27-GARDEN-RETREAT-COLD-PLUNGE-IMAGES';
const FOUNDER_RETREAT_COLD_PLUNGE_CARDS = [
  {"sha256":"657491c9d2a134179eaab06cdd5bc57f9a430cdde754e101ec8cc7ab419acadf","asset":"assets/img/657491c9d2a13417.jpg","original_sha256":"08f06fe3846860bed80a65255f0f4476b48ca6bbf74b96f98c91bdeccbe6c735","product_key":"rec2AZfhqqSoRvz6R","organisation":"Polaris Sauna","caption":"Illustration by PlotNua. Design details may vary.","alt":"AI illustration of the Polaris one-person fibreglass cold plunge with Thermowood cladding and timber steps","reference":"https://polaris-sauna.ie/product/fibreglass-cold-plunge-tub-1-person/","ai_inputs":[]},
  {"sha256":"8bec5568b60fcc84c37544faf4cd2b0b301ca50f954abb3f3b576301a5c7961f","asset":"assets/img/8bec5568b60fcc84.jpg","original_sha256":"76711e4a51f2a4e16ffd47991b8ac1a4956d23a8f0b29dbc122d5a563000c7a5","product_key":"rechyMNmPvPrIhZKx","organisation":"TimberIN","caption":"Illustration by PlotNua. Design details may vary.","alt":"AI illustration of the TimberIN Nordic Ice cylindrical cold plunge with a pale liner, steps and an external chiller","reference":"https://www.woodenhottubsale.co.uk/product/timberin-nordic-ice-cold-plunge/","ai_inputs":[]}
].map(card => ({ ...card, decision: FOUNDER_RETREAT_COLD_PLUNGE_DECISION, surfaces: ['discovery'], page: 'discovery-garden-retreat.html' }));
/* Requested 28 Dec 2026. Production approval is recorded by the release workflow. */
const RETREAT_SANNA_DELUXE = {
  "sha256": "6e213e03b4277328c84342718fe77b0f7d8d6a3a2bd3751de7978c394d09cb8b",
  "asset": "assets/img/6e213e03b4277328.jpg",
  "original_sha256": "2c3ad02faa94823ca710482972824e1eb2dc095e73c2813f4b3d3e4b528999d9",
  "product_key": "recel1exhG5G3Rfpa",
  "organisation": "OutdoorLiving.ie",
  "caption": "Illustration by PlotNua. Design details may vary.",
  "alt": "AI illustration of a pale spruce sauna with a slatted porch, glass door and two windows.",
  "reference": "https://outdoorliving.ie/sanna-deluxe-2-5m-x-3-7m-wooden-sauna-with-6kw-narvi-heater",
  "title": "Sanna Deluxe Wooden Sauna",
  "ai_inputs": [],
  "decision": "PN-FDR-2026-12-28-GARDEN-RETREAT-SANNA-DELUXE",
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-garden-retreat.html"
};
/* Requested 28 Dec 2026. Production approval is recorded by the release workflow. */
const RETREAT_ROUND_WINDOW = {
  "sha256": "bc161a7728cf563588aa952dd48fe3210eb4a55c3ab11adac7b79b0727818975",
  "asset": "assets/img/bc161a7728cf5635.jpg",
  "original_sha256": "c8b2c9f91021180318319d2f9f4710ad0dd93642f01a8da8004cc9f736fa22a4",
  "product_key": "gardenhouse24-round-window-sauna",
  "organisation": "Gardenhouse24 Ireland",
  "caption": "Illustration by PlotNua. Design details may vary.",
  "alt": "AI illustration of a pale timber garden sauna with a large circular window and recessed glazed entrance.",
  "reference": "https://www.instagram.com/gardenhouse24.ie/",
  "title": "Round-window garden sauna",
  "ai_inputs": [],
  "decision": "PN-FDR-2026-12-29-GARDEN-RETREAT-ROUND-WINDOW-SAUNA",
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-garden-retreat.html",
  "preview": true
};
const RETREAT_IGLUCRAFT_SINGLE = {
  "sha256": "ce807228f6b2344c2996de456d23c1e35fbc4f5df8e901e8ce2616d66425befe",
  "asset": "assets/img/ce807228f6b2344c.jpg",
  "original_sha256": "62840c58ee3778a096a646fadc8383785928fae6804a1f9dd8f785fbc90650c0",
  "product_key": "reccDWcPtFi0Lcy6E",
  "organisation": "Iglucraft",
  "caption": "Illustration by PlotNua. Design details may vary.",
  "alt": "AI illustration of a round timber-shingled Iglusauna with an arched door and wood-fired flue.",
  "reference": "https://iglucraft.com/en/saunas/single",
  "title": "Single Iglusauna",
  "ai_inputs": [],
  "decision": "PN-FDR-2026-12-28-GARDEN-RETREAT-IGLUCRAFT-SINGLE",
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-garden-retreat.html"
};
const TINYONE_PODS_CARD = {
  "asset": "assets/disc008/img/tinyone-1-b8950cc0747c.jpg",
  "sha256": "b8950cc0747c0cd2f7e37241e7f65f6bf91804dc71d96b4028000ca580a26d57",
  "original_sha256": "0bfec0e5b0253788ca0cc0425f606aa00834e6bf099f9e85af5b9118b0ba5c9f",
  "product_key": "tinyone-1",
  "organisation": "T1 Houses",
  "title": "TinyOne 1.0",
  "product_source": "https://www.t1house.com/",
  "caption": "AI concept illustration. Design details may vary. Supplier photo permission pending.",
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-pods-and-unusual-spaces.html",
  "decision": "PN-FDR-2026-12-30-TINYONE-LISTINGS"
};
const ZENTHERMA_CARDS = [
  {
    "asset": "assets/img/zentherma-solo-pod-24df381b0f45.jpg",
    "sha256": "24df381b0f454f342775b9b8cca565fb919f219c37bb668fc3a8f04b35554ef1",
    "original_sha256": "13d2e1fe16e5afeccfbb58788a9a2c39e9ee3b7c8328f54c68c75f51f6e48ea6",
    "product_key": "zentherma-solo-pod",
    "organisation": "ZenTherma",
    "title": "Solo Pod Indoor Infrared Sauna",
    "reference": "https://zenthermaonline.com/products/solo-pod-sauna",
    "caption": "AI concept illustration. Design details may vary. Supplier photo permission pending.",
    "alt": "AI illustration of a compact square hemlock indoor sauna with a glass door and timber bench.",
    "ai_inputs": [],
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-garden-retreat.html",
    "decision": "PN-FDR-2026-12-30-ZENTHERMA-LISTINGS",
    "blockId": "wellness-editorial-indoors"
  },
  {
    "asset": "assets/img/zentherma-outdoor-sauna-c2f325dcd386.jpg",
    "sha256": "c2f325dcd3867770a22cf2ac6f39d115aebb1d6ee7fc8816935fef98ef95ed65",
    "original_sha256": "638e21321be6fbe340e0a50c55947f2e353d9b49acc0ad7f7f3687708c265bff",
    "product_key": "zentherma-outdoor-sauna",
    "organisation": "ZenTherma",
    "title": "4–6 Person Outdoor Sauna",
    "reference": "https://zenthermaonline.com/products/four-six-person-outdoor-sauna",
    "caption": "AI concept illustration. Design details may vary. Supplier photo permission pending.",
    "alt": "AI illustration of a Thermowood outdoor sauna with a glazed entrance and tiered benches.",
    "ai_inputs": [],
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-garden-retreat.html",
    "decision": "PN-FDR-2026-12-30-ZENTHERMA-LISTINGS",
    "blockId": "retreat-editorial-saunas"
  },
  {
    "asset": "assets/img/zentherma-solo-ice-bath-a563f453c166.jpg",
    "sha256": "a563f453c1661ff8377e34fc2d7e8da0c2b61fd8ceb27f04c9a435ad4074a75e",
    "original_sha256": "18295191980bde84a64f2d19a94b17690e5a2a00e618cc9c8f6f9c0fdf2f7212",
    "product_key": "zentherma-solo-ice-bath",
    "organisation": "ZenTherma",
    "title": "Solo Ice Bath",
    "reference": "https://zentherma.com/solo-ice-bath/",
    "caption": "AI concept illustration. Design details may vary. Supplier photo permission pending.",
    "alt": "AI illustration of a round Thermowood ice bath with a stainless-steel lining and a timber step.",
    "ai_inputs": [],
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-garden-retreat.html",
    "decision": "PN-FDR-2026-12-30-ZENTHERMA-LISTINGS",
    "blockId": "retreat-editorial-cold-plunges"
  }
];
const ZENTHERMA_DECISION = ZENTHERMA_CARDS[0].decision;
const TINYONE_RETREAT_CARD = {
  "asset": "assets/img/tinyone-sauna-s-708ca4669f5f.jpg",
  "sha256": "708ca4669f5f1d20207035aadce801c955bf718df8ff5855f7b04be055faf25b",
  "original_sha256": "503b8ae4bff510677a6ad5082fb348ead045134378277f2207db38fe199806a6",
  "product_key": "tinyone-sauna-s",
  "organisation": "T1 Houses",
  "title": "TinyOne Sauna S",
  "reference": "https://www.t1house.com/",
  "caption": "AI concept illustration. Design details may vary. Supplier photo permission pending.",
  "alt": "AI illustration of a compact TinyOne Sauna S with reflective glazing and timber benches.",
  "ai_inputs": [],
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-garden-retreat.html",
  "decision": "PN-FDR-2026-12-30-TINYONE-LISTINGS"
};
const RETREAT_ROCK_2 = {
  "sha256": "101a6457327fb45af19716b49fc2506a0de86e9656ea17b817e813954e037f0f",
  "asset": "assets/img/101a6457327fb45a.jpg",
  "original_sha256": "31d9c587a736815e5fa792051978f84b37c3095be04f9f6175b034245f90603c",
  "product_key": "sauna-ireland-rock-2",
  "organisation": "Sauna Ireland",
  "caption": "Illustration by PlotNua. Design details may vary.",
  "alt": "AI illustration of a compact charcoal garden sauna with a glazed front and pale timber interior.",
  "reference": "https://www.saunaireland.ie/product/rock-2-garden-sauna/",
  "title": "Rock 2 Outdoor Garden Sauna",
  "ai_inputs": [],
  "decision": "PN-FDR-2026-12-28-GARDEN-RETREAT-SAUNA-IRELAND-ROCK-2",
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-garden-retreat.html"
};
/* Approval 28 Dec 2026: seven text-only illustrations on the named Published models cards. */
const FOUNDER_ABOVE_IMAGES_DECISION = 'PN-FDR-2026-12-28-ABOVE-AND-BEYOND-IMAGES';
const FOUNDER_ABOVE_IMAGES_CARDS = [
  {"sha256":"11d4f486cf7c62c3b1d88bb016a2721f8fc396382b3bafeef0176d16190b971b","asset":"assets/img/11d4f486cf7c62c3.jpg","original_sha256":"82b342f5114929e5a2ce026658f61322074cc24d532942933ab687cd89cc7ffe","product_key":"above-abwood","organisation":"Abwood","maker":"Abwood","title":"Kids Timber Tower","caption":"Illustration by PlotNua. Design details may vary.","alt":"Open wooden play tower with a pitched roof, ladder and blue slide.","reference":"https://shop.abwood.ie/products/copy-of-kids-wooden-tower-playhouse","ai_inputs":[]},
  {"sha256":"865986fa50a49d8b7e6925e442ad48464b467139e6685893b7391f3462942296","asset":"assets/img/865986fa50a49d8b.jpg","original_sha256":"b6c8e4b21fb773385ad5361701fd7085cf915a94410e550578cad2cff264ace7","product_key":"above-serena","organisation":"Bennett Wood","maker":"Bennett Wood","title":"Serena Playhouse on Stilts","caption":"Illustration by PlotNua. Design details may vary.","alt":"Raised timber playhouse with a red slide, stairs and a two-seat swing frame.","reference":"https://www.gardenplayhouses.ie/product/serena-playhouse-on-stilts/","ai_inputs":[]},
  {"sha256":"d4803210879a05c777f7b66c4f10f18a58dcd0eab162148d0b989e1bb6627873","asset":"assets/img/d4803210879a05c7.jpg","original_sha256":"cc1dd021ee4b022d3a0cffe8484ca347834535da00c178024c103b2ed8469cf5","product_key":"above-ecte","organisation":"East Coast Timber Engineering","maker":"East Coast Timber Engineering","title":"Standard 6 × 6 ft Treehouse","caption":"AI illustration based on published specifications. Design details may vary.","alt":"Raised wooden cabin with a shallow veranda and front steps.","reference":"https://ecte.ie/store/product/standard-6x6-treehouse-1","ai_inputs":[]},
  {"sha256":"cef796a91559c5e6a23a546c4c97ee9a3efd64f0a57beaa584654ec4860caf9b","asset":"assets/img/cef796a91559c5e6.jpg","original_sha256":"aca4892c79e40143928154bbe2c64d06d4973b36d93ec793aa0490ded638f1cf","product_key":"above-small","organisation":"Abbeylawn","maker":"Garden Sheds Dublin","title":"Small Tree House, Flat Packed","caption":"Illustration by PlotNua. Design details may vary.","alt":"Low rustic timber playhouse with a front veranda and short flight of steps.","reference":"https://www.gardensheds-dublin.com/play-houses-and-tree-houses/","ai_inputs":[]},
  {"sha256":"a2637739954de308ed28a721b93d44bc05d8135d465ffa82f9d35d8ab222280b","asset":"assets/img/a2637739954de308.jpg","original_sha256":"65b9ea78dad4f7c49165ad2f210ab09d90a93dbd6b03c0ec9bc5665dc1d8f2c9","product_key":"above-bella","organisation":"Geppetto Land","maker":"Geppetto Land","title":"Bella House, Rustic Type","caption":"AI illustration based on published specifications. Design details may vary.","alt":"Rustic timber playhouse with a veranda, green slide, ladder and two swings.","reference":"https://geppettoland.ie/product/bella-house-rustic-type/","ai_inputs":[]},
  {"sha256":"4fe62a4719d2299edead423ef43e48c8fe8f4b9963b4f613211e313f3a384537","asset":"assets/img/4fe62a4719d2299e.jpg","original_sha256":"7cdbcfb34bd89b7e31f02981122cab3b4b881edc1ed83bd5825546a055a4c72b","product_key":"above-green","organisation":"Green Tree Play","maker":"Green Tree Play","title":"Playhouse on Stilts with Swing","caption":"AI illustration based on published specifications. Design details may vary.","alt":"Small raised timber playhouse with a ladder, decking underneath and one swing.","reference":"https://www.greentreeplay.ie/product-page/owl-3-279","ai_inputs":[]},
  {"sha256":"4097600eaf7a7728989f2dd98efdbb66a9e400596289b4a3e3d26b2be22fec33","asset":"assets/img/4097600eaf7a7728.jpg","original_sha256":"b77b477af8086734823380e66bc7ae2f0aac43e753d584d7747c2206f24dc67c","product_key":"above-hide","organisation":"Timbertrove","maker":"Timbertrove","title":"Hide Out Treehouse","caption":"Illustration by PlotNua. Design details may vary.","alt":"Raised pine playhouse with front decking, mesh-panel rails and timber stairs.","reference":"https://timbertrove.com/collections/playhouses-treehouses/products/hide-out-treehouse","ai_inputs":[]}
].map(card => ({ ...card, decision: FOUNDER_ABOVE_IMAGES_DECISION, surfaces: ['discovery'], page: 'discovery-above-and-beyond.html' }));

/* Approved 28 Dec 2026: one bespoke playhouse concept on the WoodEver build-quote card. */
const FOUNDER_ABOVE_WOODEVER = {
  "sha256": "5dbb6d23c1f59572b834f8687da8e42f34201cc617c64b2327f4a9b278891862",
  "asset": "assets/img/5dbb6d23c1f59572.jpg",
  "original_sha256": "ac59d4863985cbf260cbf0a5407f2f00163c653448b77709f17894ff340d0b4a",
  "product_key": "above-woodever-raised-playhouse",
  "organisation": "WoodEver Carpentry & Joinery",
  "maker": "WoodEver Carpentry &amp; Joinery",
  "title": "Raised Playhouse to Order",
  "caption": "One possible design, illustrated by PlotNua. Final designs vary.",
  "alt": "Raised timber playhouse on posts, with a covered landing and a short stair.",
  "reference": "#who-builds-these",
  "ai_inputs": [],
  "decision": "PN-FDR-2026-12-28-ABOVE-AND-BEYOND-WOODEVER",
  "surfaces": [
    "discovery"
  ],
  "page": "discovery-above-and-beyond.html"
};

function aboveIllustrationCard(html, card) {
  if (card === FOUNDER_ABOVE_WOODEVER) {
    const quote = html.match(/<section id="raised-quote"[^>]*>[\s\S]*?<\/section>/)?.[0];
    const article = quote?.match(/<article class="dg-tile">[\s\S]*?<\/article>/)?.[0];
    return article?.includes(`src="${card.asset}"`) ? article : null;
  }
  const panel = html.match(/<section id="raised-ready"[\s\S]*?<\/section>/)?.[0];
  const cards = panel?.match(/<li data-maker="[^"]+"[\s\S]*?<\/li>/g) ?? [];
  const matches = cards.filter(entry => entry.includes(`src="${card.asset}"`));
  return matches.length === 1 ? matches[0] : null;
}

/* Approved 29 Dec 2026: one original illustration per Hidden Shelter company card. */
const FOUNDER_HIDDEN_SHELTER_IMAGES_DECISION = 'PN-FDR-2026-12-29-HIDDEN-SHELTER-IMAGES';
const FOUNDER_HIDDEN_SHELTER_IMAGES_CARDS = [
  {"sha256":"49cc7560c9f96b56050a73806112d4cbb10ddb7baea805c60604fe9c84d0fb8e","asset":"assets/img/49cc7560c9f96b56.jpg","original_sha256":"117b98bb400bc99d70ad35f69496b5ca44994a0e7f16c4dff6aed470ef6114de","product_key":"hidden-shelter-portugal-bunkers","organisation":"Portugal Bunkers & Shelters","maker":"Portugal Bunkers & Shelters","title":"Armatis The Good Bunker Basic","caption":"AI illustration based on the published model. Design details may vary.","alt":"Compact olive-grey shelter module on a workshop floor.","reference":"https://www.portugalbunkers.pt/product/bunkers_shelters/underground_unker/tgb_basic_eng/en-gb"},
  {"sha256":"db163a30b10c432d627e8ef922de8ab74420d97282c536d166e289b688a1fa04","asset":"assets/img/db163a30b10c432d.jpg","original_sha256":"7dd4d6484710934dbd88d889b58a06c3581f8824eef5f47eaa18b2a5bb549756","product_key":"hidden-shelter-burrowed","organisation":"Burrowed","maker":"Burrowed","title":"9 m fitted shelter","caption":"AI illustration based on the published model. Design details may vary.","alt":"Curved shelter interior with a kitchenette and a sofa.","reference":"https://www.burrowed.co.uk/wp-content/uploads/2024/06/Burrowed-Bunker-Brochure.pdf#page=14"},
  {"sha256":"f567545ff0dfdb878a5331afb6650f5a381b4cded0d7e3bc4a4b0d63bdcddb5f","asset":"assets/img/f567545ff0dfdb87.jpg","original_sha256":"56af5e1df9cceae94251df3b146155db927bf55dabf71a5a9ec737c30cd16911","product_key":"hidden-shelter-nuclear-bunker-company","organisation":"Nuclear Bunker Company","maker":"Nuclear Bunker Company","title":"Bunker M","caption":"AI illustration based on the published model. Design details may vary.","alt":"Shelter living area with two wall-mounted bunks and a kitchenette.","reference":"https://nuclearbunkercompany.com/bunker-m"},
  {"sha256":"b9dcb27cdb11d3bc6485e4ea97290d409f7201ed7cebaa813673c6b3098da3e4","asset":"assets/img/b9dcb27cdb11d3bc.jpg","original_sha256":"563610365e65787fdc7c068816f93f8c1946a7db5f608da3e85f6dd30b1fe3cf","product_key":"hidden-shelter-protected-underground","organisation":"Protected Underground","maker":"Protected Underground","title":"S2 Top Entrance Compact","caption":"AI illustration based on the published model. Design details may vary.","alt":"Flush access hatch beside a house on a timber terrace.","reference":"https://protectedunderground.com/products/"},
  {"sha256":"c59efdb0f21aa39a835d76caae4713857cee7ae8536afeb84b93c93e849be7f7","asset":"assets/img/c59efdb0f21aa39a.jpg","original_sha256":"d9ba029240d451712dd53666093484105564a369ad706a6f96754db38ec5c870","product_key":"hidden-shelter-bssd-defence","organisation":"BSSD Defence","maker":"BSSD Defence","title":"House-Bunker SafeOffice V1","caption":"AI illustration based on the published model. Design details may vary.","alt":"Concrete shelter room with shelves, a folding table and stowed cots.","reference":"https://www.bunker-bssd.de/en/shop/high-security-construction-projects/bunkers-shelters/house-bunker-safeoffice-autonomous-shelter-kopie-kopie/"},
  {"sha256":"1c05ec7421ed33c4ec8c43ae037243ab9ad8116ff5f7390d2c9fbe6e9c61c9ec","asset":"assets/img/1c05ec7421ed33c4.jpg","original_sha256":"5bb21e66f82019b5b891cc28c89f201bbd0a4301d63ba5f660dad72f3d1a2155","product_key":"hidden-shelter-bremer-tresor","organisation":"Bremer Tresor","maker":"Bremer Tresor","title":"Aegis compact garden shelter","caption":"AI illustration based on the published model. Design details may vary.","alt":"Compact grey shelter with a single door beside a garden hedge.","reference":"https://www.bremertresor.de/en/products/aegis-container-bunker-industrie-schutzraum"},
  {"sha256":"ff9484c8b931dc830dff9813bc665bbc009c292517eaf0732fb44fc4c14aeb80","asset":"assets/img/ff9484c8b931dc83.jpg","original_sha256":"5a0c96f71c2448c83d84438d7dc14367f1b4d8aeffc545fcdc6ab3cc3009baec","product_key":"hidden-shelter-atlas-survival-shelters","organisation":"Atlas Survival Shelters","maker":"Atlas Survival Shelters","title":"Round Culvert","caption":"AI illustration based on the published model. Design details may vary.","alt":"Curved steel shelter interior with wood cabinetry and a dining nook.","reference":"https://atlassurvivalshelters.com/gallery/"},
  {"sha256":"459fe61529c46f0f6be613b0590f550dd878828fb783487d54f23b1434cc8fa5","asset":"assets/img/459fe61529c46f0f.jpg","original_sha256":"2a44beb08fcb8efba65d9a65b4d6145e4acbf9409b44f5ad2d36205e9755f731","product_key":"hidden-shelter-rising-s-company","organisation":"Rising S Company","maker":"Rising S Company","title":"10 × 40 ft Survival Shelter","caption":"AI illustration based on the published model. Design details may vary.","alt":"Long graphite-grey shelter module outside a warehouse.","reference":"https://www.youtube.com/watch?v=wbzf3r6CQDA"}
].map(card => ({ ...card, decision: FOUNDER_HIDDEN_SHELTER_IMAGES_DECISION, surfaces: ['discovery'], page: 'discovery-the-hidden-shelter.html' }));

function hiddenShelterIllustrationCard(html, card) {
  const panel = html.match(/<ul class="hs-company-gallery"[^>]*>[\s\S]*?<\/ul>/)?.[0];
  const cards = panel?.match(/<li data-maker="[^"]+"[\s\S]*?<\/li>/g) ?? [];
  const matches = cards.filter(entry => entry.includes(`src="${card.asset}"`));
  return matches.length === 1 ? matches[0] : null;
}

const POOL_DISCOVERY_REVAMP = 'PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP';
const POOL_DISCOVERY_IMAGES = [
  {
    "sha256": "665dc8377906784dbed826a1c8cf892e02f4e673268d79b94b87338c95bfe67f",
    "asset": "assets/disc015/img/revamp-pools-and-leisure.jpg",
    "original_sha256": "564a9a7b515f96fd8eefb829f7860fabeb494c20fd4963c0e96b4454870233d0",
    "product_key": "pools-and-leisure",
    "organisation": "Pools & Leisure Ireland",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. Blue indoor lap pool with garden-facing glazing and a reflective dark ceiling.",
    "reference": "https://www.poolsandleisure.com/swimming-pools/",
    "title": "Indoor residential pools",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "0d5ddb2d9c0efbae17c4c22e07f831dd512df7b0e50f1dd7f5a67f301f7c6390",
    "asset": "assets/disc015/img/revamp-castle-pools.jpg",
    "original_sha256": "098ec78e7f11f1a52677059b48666e53989a3a709c98078df13b95bca57d94b5",
    "product_key": "castle-pools",
    "organisation": "Castle Swimming Pools",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. Indoor blue pool with timber rafters and warm stone paving.",
    "reference": "https://www.castlepools.ie/indoor-pools",
    "title": "Indoor concrete pools",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "c094ea28f316465efe117143afa8bbf514621d74dcb28d1f30953b1377186641",
    "asset": "assets/disc015/img/revamp-blu-pool.jpg",
    "original_sha256": "28375b77a08616db8fe755fcf087a3ace0044c0d20e63e0bbd888c292fcd33f9",
    "product_key": "blu-pool",
    "organisation": "Blu-Pool",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. Blue mosaic pool beside a pale deck, tall blinds and a lounge chair.",
    "reference": "https://www.blu-pool.ie/swimming-pools/",
    "title": "Bespoke indoor pools",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "ceb14de3b82846cc85636d5854032d9ef14805861b40cc133a2aacb3b56784b0",
    "asset": "assets/disc015/img/revamp-pool-and-wellness.jpg",
    "original_sha256": "d637634d8f639edb4e5388f39c37ff68b47738253d5e231085c93e0af682263a",
    "product_key": "pool-and-wellness",
    "organisation": "Pool + Wellness",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. An illuminated outdoor infinity pool on a hillside with terraced planting and two glazed garden rooms.",
    "reference": "https://www.poolandwellness.com/",
    "title": "Bespoke pool construction",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "cc1cfdf8fd990bee559d609f60877251aeb13840c75d2784fc391520cd6d6701",
    "asset": "assets/disc015/img/revamp-carmody-groarke.jpg",
    "original_sha256": "776122183dabf3de9c17ecd7db9c74ee5e419f7f1553c82eb416b521def67850",
    "product_key": "carmody-groarke",
    "organisation": "Carmody Groarke",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. A dark basalt-lined pool in a pale stone room below a folded, indirectly lit ceiling.",
    "reference": "https://carmodygroarke.com/work/underground-spa",
    "title": "Underground Spa",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "122ce426f55e80033e6be29426e69d1cd5bf6057179584934acecdaa8e4bb9dd",
    "asset": "assets/disc015/img/revamp-sweeney-architects.jpg",
    "original_sha256": "336b6daae443b8fafb15c2595931bff44ec98f406ea7f05073274ae46cf5f8ef",
    "product_key": "sweeney-architects",
    "organisation": "Nicholas Sweeney Architects",
    "caption": "AI concept · Written brief",
    "alt": "AI illustration. An interpretive basement pool with a pale stone feature wall and integrated square spa.",
    "reference": "https://sweeneyarchitects.ie/project/shrewsbury-road/",
    "title": "Shrewsbury Road",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "951a9c32e3aa91bf2cdba7170db236ff02f68fdfbf48560c7c572b30a052e533",
    "asset": "assets/disc015/img/revamp-joe-mcsweeney.jpg",
    "original_sha256": "552d962a2571862ef52c96c8929908780d61f055b0ddfc397c4796f633a02f73",
    "product_key": "joe-mcsweeney",
    "organisation": "Joe McSweeney Architects",
    "caption": "AI concept · Written brief",
    "alt": "AI illustration. A coastal hillside pool pavilion built into a slope below a house, with stone walls and a roof terrace.",
    "reference": "https://www.jmcsweeney.ie/p-rec-swimmingpool.html",
    "title": "Hillside pool, Howth",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "df77fb7ea36251f2430e7fda859c402957e83d8a8ed1f52b64285a52f558b2e3",
    "asset": "assets/disc015/img/revamp-mp-lisheen.jpg",
    "original_sha256": "79ba8287e3cc8482057302754d35cb0c7ba6a409d5e7a150ac4058ee3e1ddc6a",
    "product_key": "mp-lisheen",
    "organisation": "M&P Building & Civil Engineering",
    "caption": "AI illustration · Exterior",
    "alt": "AI illustration. A glazed contemporary residence on a landscaped slope with pale stone terraces and lower-level glazing.",
    "reference": "https://mpconstruction.ie/lisheen-private-residence/",
    "title": "Lisheen private residence",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "97a120d9188f9bb8eb14840c6daaaef6f4186e6aad681df3d6730838a4f34f51",
    "asset": "assets/disc015/img/revamp-haines-phillips.jpg",
    "original_sha256": "b5398ce00bb394a21064256e6d1cea18e164cc41f2fb93cd50649bab3e4b6baf",
    "product_key": "haines-phillips",
    "organisation": "Haines Phillips Architects",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. A narrow blue pool beside a pale stone stair rising towards a rooflight.",
    "reference": "https://www.hainesphillips.co.uk/projects/holland-park-subterranean-extension-kensington-and-chelsea/",
    "title": "Holland Park moving-floor pool",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "b36f532419a38e00c750fa491fcf8469753297e397f91bdad376149d31a29535",
    "asset": "assets/disc015/img/revamp-dyer-grimes.jpg",
    "original_sha256": "f6489bf5f86bbf0017729dbb4dd16e0094d66079826eb9e3b1c489ed807ac664",
    "product_key": "dyer-grimes",
    "organisation": "Dyer Grimes Architects",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. A long reflecting pool beside warmly backlit stone panels and a glazed gym.",
    "reference": "https://dyergrimesarchitects.com/our-projects/london-private-basement-pool/",
    "title": "Wimbledon Villa",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "a5076e963ee891988cee6261724de048052a86cb3b3dc9e594aec51e61df5bdf",
    "asset": "assets/disc015/img/revamp-guncast.jpg",
    "original_sha256": "30d85974f1effec5185b7981d1a10111cf3265cb314a42397da55064acb245ba",
    "product_key": "guncast",
    "organisation": "Guncast Pools & Wellness",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. Teal deck-level pool with a dark stone water wall and glazed timber sauna.",
    "reference": "https://www.guncast.com/portfolio/basement-swimming-pool/",
    "title": "Wimbledon basement wellness suite",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "1c01286c2ddd3fee0f30654bec3210c0c1c5c9e1d08bb5f5485a19156c8f2121",
    "asset": "assets/disc015/img/revamp-london-swimming-pool-company.jpg",
    "original_sha256": "bf35dc60e1a02d92ef8c46535aed17d7313b45ce5bef9a864e1ff2c64458a5e3",
    "product_key": "london-swimming-pool-company",
    "organisation": "London Swimming Pool Company",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. A dark green mosaic pool beneath warm limestone walls with discreet ceiling spotlights.",
    "reference": "https://www.londonswimmingpools.com/our-portfolio/zen-pool-and-leisure-area/",
    "title": "Zen Pool and Leisure Area",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "f97d2f17f9410b2554fb316153ff6e84946dab18f145992e2fab1891b91b5595",
    "asset": "assets/disc015/img/revamp-swimming-pool-company.jpg",
    "original_sha256": "d395da6b2a1fa1f4aaa5c7047a96525b34a574c548c3a72b7f8096dd448cf28b",
    "product_key": "swimming-pool-company",
    "organisation": "The Swimming Pool Company",
    "caption": "AI-generated illustration",
    "alt": "AI illustration. A subdued dark mosaic basement pool with a skylight and an adjacent spa zone.",
    "reference": "https://www.swimmingpoolcompany.co.uk/cave-pool",
    "title": "Cave Pool, Sydenham Hill",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  },
  {
    "sha256": "3d1a2a30c41f38f09712f5da73770c5a00aeffd3aeb1bb990ccebeb76d39cdbe",
    "asset": "assets/disc015/img/DISC-015-POSSIBLE-REVAMP.jpg",
    "original_sha256": "62e5bb8f79e356ff9189629c83d94c99f0da2a2f9e5fb69549dbe08682664364",
    "product_key": "possible",
    "organisation": "PlotNua",
    "caption": "AI-generated illustration",
    "alt": "Possible: the same house with fresh cream render and charcoal-framed glazing, a contemporary outdoor seating area and pale stone patio, and a narrow rooflight flush with the lawn.",
    "reference": "",
    "title": "Possible garden and house",
    "ai_inputs": [
      {
        "filename": "renovated-possible.jpg",
        "sha256": "a03db40119ffff573b6ef85726cb67abf0b92c17717f956871d04e1e3a6934ee",
        "what": "PlotNua’s approved preview of the same house and garden."
      }
    ],
    "decision": "PN-FDR-2026-12-29-UNDERGROUND-SWIMMING-POOL-REVAMP",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-underground-swimming-pool.html"
  }
];

const ENERGY_DISCOVERY_REVAMP = 'PN-FDR-2026-12-29-POWER-STATION-REVAMP';
const ENERGY_DISCOVERY_IMAGES = [
  {
    "asset": "assets/disc026/revamp/hero-possible.jpg",
    "sha256": "85db8e70fb5c57bea791c0f7a529d92e8e68c391137179e7765081d02d60b6a1",
    "original_sha256": "68f0727a237ff5deec9485faeefc7af8130a9158c43a5af180ad52342d86d6aa",
    "product_key": "hero-possible",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Future energy concept",
    "surfaces": [
      "discovery",
      "library-card",
      "homepage"
    ],
    "ai_inputs": [
      {
        "filename": "hero-possible.jpg",
        "sha256": "7156e55cf189f5793ec381f4d62818a85a4ed155888b2fc41e7551598d3e794f",
        "what": "PlotNua’s preceding AI-generated retrofit illustration, used as the camera and house reference."
      }
    ],
    "page": "discovery-house-as-power-station.html",
    "thumbnail": false,
    "alt": null,
    "organisation": "",
    "reference": null
  },
  {
    "asset": "assets/disc026/revamp/solar-carport.jpg",
    "sha256": "3a30cf5e2ba784603be80ff4aebb22025f3cce2a1127ade98006bff6ecc65e12",
    "original_sha256": "2a417547522b8b8ea4c6373b3584a6bb27f056d73538f1c292bfe7cdf9c0679b",
    "product_key": "solar-carport",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Approved photography pending.",
    "surfaces": [
      "discovery"
    ],
    "ai_inputs": [],
    "page": "discovery-house-as-power-station-solar-and-batteries.html",
    "thumbnail": false,
    "alt": "A solar-panel canopy shelters an electric car on an Irish driveway",
    "organisation": "Solar Carports Ireland",
    "reference": "https://solarcarportsireland.ie/residential-carports/"
  },
  {
    "asset": "assets/disc026/revamp/pinergy.jpg",
    "sha256": "2927ecc3cc1901bde7a9f5bc5444b8460514d1e85369da8826ccfae7c4f882fc",
    "original_sha256": "daf27285aeafdad35ce8eb9653f2d0b65e3b9b5e82b36557dd02d3638f85abb3",
    "product_key": "pinergy",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Approved photography pending.",
    "surfaces": [
      "discovery"
    ],
    "ai_inputs": [],
    "page": "discovery-house-as-power-station-solar-and-batteries.html",
    "thumbnail": true,
    "alt": "Dark rooftop panels on a two-storey home behind a green hedge",
    "organisation": "Pinergy",
    "reference": "https://pinergy.ie/a-smarter-home-in-meath/"
  },
  {
    "asset": "assets/disc026/revamp/solar-nrg.jpg",
    "sha256": "ddfc466e5e2d6ebb2518cc63bd6dda9fd59d43f395feb6871f1eaad34aeec830",
    "original_sha256": "daf27285aeafdad35ce8eb9653f2d0b65e3b9b5e82b36557dd02d3638f85abb3",
    "product_key": "solar-nrg",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Approved photography pending.",
    "surfaces": [
      "discovery"
    ],
    "ai_inputs": [],
    "page": "discovery-house-as-power-station-solar-and-batteries.html",
    "thumbnail": false,
    "alt": "A modular battery and inverter on the wall of a domestic garage",
    "organisation": "Solar NRG",
    "reference": "https://www.solarnrg.ie/projects/"
  },
  {
    "asset": "assets/disc026/revamp/superhomes.jpg",
    "sha256": "5b5b347ff74f17f8ed7b7f5a5bb2532108107a2ebceb2a1b76818dc0ee341205",
    "original_sha256": "daf27285aeafdad35ce8eb9653f2d0b65e3b9b5e82b36557dd02d3638f85abb3",
    "product_key": "superhomes",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Approved photography pending.",
    "surfaces": [
      "discovery"
    ],
    "ai_inputs": [],
    "page": "discovery-house-as-power-station-heat-pumps.html",
    "thumbnail": true,
    "alt": "An outdoor air-source heat pump beside a rendered house",
    "organisation": "Electric Ireland Superhomes",
    "reference": "https://electricirelandsuperhomes.ie/case-study/1950s-home-transformed-to-a1-ber-with-electric-ireland-superhomes/"
  },
  {
    "asset": "assets/disc026/revamp/eurotech.jpg",
    "sha256": "9fd0ad1de45e76f9423b5a4df9027c483c9f07f7eff199f72b7b9068c41cda4c",
    "original_sha256": "daf27285aeafdad35ce8eb9653f2d0b65e3b9b5e82b36557dd02d3638f85abb3",
    "product_key": "eurotech",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Approved photography pending.",
    "surfaces": [
      "discovery"
    ],
    "ai_inputs": [],
    "page": "discovery-house-as-power-station-heat-pumps.html",
    "thumbnail": false,
    "alt": "A ground-source heat-pump cabinet with insulated pipes in a plant room",
    "organisation": "Eurotech Renewables",
    "reference": "https://eurotechrenewables.ie/projects/heritage-heating-system/"
  },
  {
    "asset": "assets/disc026/revamp/ohme.jpg",
    "sha256": "4d5b2eb89b6d9a37660bcc9eafdfb431a291488e8c34591361d9fa489bbc1951",
    "original_sha256": "daf27285aeafdad35ce8eb9653f2d0b65e3b9b5e82b36557dd02d3638f85abb3",
    "product_key": "ohme",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Approved photography pending.",
    "surfaces": [
      "discovery"
    ],
    "ai_inputs": [],
    "page": "discovery-house-as-power-station-ev-charging.html",
    "thumbnail": false,
    "alt": "A compact black EV charger with a screen and tethered cable mounted on light brick",
    "organisation": "ePower · Ohme Home Pro",
    "reference": "https://www.epower.ie/product-category/ev-chargers/"
  },
  {
    "asset": "assets/disc026/revamp/zappi.jpg",
    "sha256": "a05edf5888417a08e93d675c1f4abee6b929fdc52f1d9dab5ddc01f988671f8f",
    "original_sha256": "daf27285aeafdad35ce8eb9653f2d0b65e3b9b5e82b36557dd02d3638f85abb3",
    "product_key": "zappi",
    "decision": "PN-FDR-2026-12-29-POWER-STATION-REVAMP",
    "caption": "AI-generated illustration · Approved photography pending.",
    "surfaces": [
      "discovery"
    ],
    "ai_inputs": [],
    "page": "discovery-house-as-power-station-ev-charging.html",
    "thumbnail": true,
    "alt": "A screenless graphite EV charger beside a plugged-in car on a driveway",
    "organisation": "myenergi · zappi GLO",
    "reference": "https://www.myenergi.com/ie/product/zappi-glo/"
  }
];

const SELF_BUILD_DISCOVERY_REVAMP = 'PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER';
const SELF_BUILD_DISCOVERY_IMAGES = [
  {
    "sha256": "9661c8cc8d036810212fe11f462fe6c597d29a26d1c3af9d3cf91cb689d4c2cc",
    "asset": "assets/disc040/img/self-build-don.jpg",
    "original_sha256": "5b0ae55bff5b6ae140f7ef966c4d5ac0ff3017bc0203ae1428f906207b15d989",
    "product_key": "don",
    "organisation": "Don Modular Homes",
    "caption": "AI-generated illustration",
    "alt": "Illustration of a compact anthracite-clad modular home on a rural plot.",
    "reference": "https://donmodularhomes.ie/2-bed-modular-homes/",
    "title": "View the two-bedroom range",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  },
  {
    "sha256": "65ed38356eb034c2b8062b9040eaf0f14ab0f5df85eca17fe5ea0fa3024dc6ee",
    "asset": "assets/disc040/img/self-build-pod52.jpg",
    "original_sha256": "f5423953332682c6336b65cb1ebe9c182658bcac0d2c3b7ad115320f7cae9fc4",
    "product_key": "pod52",
    "organisation": "The Pod Factory",
    "caption": "AI-generated illustration",
    "alt": "Illustration of a single-storey modular home with pale render and dark framed glazing.",
    "reference": "https://www.thepodfactory.ie/garden-office/pod-52-two-bed-modular-home-2/",
    "title": "View Pod 52",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  },
  {
    "sha256": "d87e0b17b0ccffe52ac2451a95b4a63526425323c49b9bb25aace73a789d01de",
    "asset": "assets/disc040/img/self-build-scanhome.jpg",
    "original_sha256": "9f788f8dd67af574e13a1ceaefcb5ce51ea82dee8f1f96a033bf91e8cb349fb8",
    "product_key": "scanhome",
    "organisation": "Scandinavian Homes",
    "caption": "AI-generated illustration",
    "alt": "Illustration of a pale timber-clad Scandinavian-style house with a simple pitched roof.",
    "reference": "https://www.scanhome.ie/house-types/",
    "title": "Browse house types",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  },
  {
    "sha256": "216a518a0b7205de9108416db4f9f5f8e335b46196e39f5dd176a865f0aab568",
    "asset": "assets/disc040/img/self-build-sheridan.jpg",
    "original_sha256": "27d3795bddc6cc9df680b00cb05cfbc9a58018dc53469b401bcdda0c297f2913",
    "product_key": "sheridan",
    "organisation": "The Timber Frame Company",
    "caption": "AI-generated illustration",
    "alt": "Illustration of a rendered Irish family house with slate-coloured roofs.",
    "reference": "https://www.ttfc.ie/portfolio/case-study-sheridan-house/",
    "title": "See the Sheridan House case study",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  },
  {
    "sha256": "5fb60b0a8a6489ba9cc26caa0cb6e2651dda7dc6870b25af63d5cd06ec3bf72a",
    "asset": "assets/disc040/img/self-build-huf.jpg",
    "original_sha256": "76c06e391e7e8c3393d1e27450c85f6852b10fce9677aa05f3280e513ce25451",
    "product_key": "huf",
    "organisation": "HUF HAUS",
    "caption": "AI-generated illustration",
    "alt": "Illustration of a dark timber post-and-beam house with large windows looking onto a garden.",
    "reference": "https://denisbyrnearchitects.ie/huf-house-has-arrived/",
    "title": "See the Malahide project",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  },
  {
    "sha256": "9b6351ab858127968d092eed9889ac6204707eece022642239385bdda17b7341",
    "asset": "assets/disc040/img/self-build-heb.jpg",
    "original_sha256": "9a8a5a0a288c8a4f1d6ffaa4b7c60120efd955c25cb44e52d7837ebca82c0f8a",
    "product_key": "heb",
    "organisation": "HebHomes",
    "caption": "AI-generated illustration",
    "alt": "Illustration of a larch-clad coastal longhouse with a glazed gable.",
    "reference": "https://www.hebhomes.ie/gallery/lh402d-portuairk--ardnamurchan",
    "title": "See the Portuairk Longhouse",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  },
  {
    "sha256": "9e1f656aa7d9c5110925dbf250fc8e786abb07b160613d62c16ffb002cbb49f8",
    "asset": "assets/disc040/img/self-build-ecococon.jpg",
    "original_sha256": "48d03ced1e0c9a3e00d6dbdff9e95556aab79530947a370eb70f7368f7d0f410",
    "product_key": "ecococon",
    "organisation": "Ecological Building Systems",
    "caption": "AI-generated illustration",
    "alt": "Illustration of timber wall panels with exposed compressed straw infill on a building site.",
    "reference": "https://www.ecologicalbuildingsystems.com/post/ecococon-and-ecological-building-systems-join-forces",
    "title": "View the panel system",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  },
  {
    "sha256": "d3dc61eb3f28e9a1f824b804f9fa114e9bd4f0ee7bd50ce072b4dbe9742c0fa2",
    "asset": "assets/disc040/img/self-build-icf.jpg",
    "original_sha256": "1281b100a46d3892f81f0aa5fdf484e90df009b580cb4b024ebf2ed04730ea3d",
    "product_key": "icf",
    "organisation": "Amvic ICF",
    "caption": "AI-generated illustration",
    "alt": "Illustration of insulating concrete formwork being assembled on a foundation.",
    "reference": "https://amvicicf.com/about-us/",
    "title": "View the ICF supplier",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-SELF-BUILD-HOMES-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-the-home-you-build.html"
  }
];

const DRIVEWAY_DISCOVERY_REVAMP = 'PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER';
const DRIVEWAY_DISCOVERY_IMAGES = [
  {
    "sha256": "b5355f1ba713b94df11e54f46398132bb0c9f499c9eb5d4abe3d1876dcb5104a",
    "asset": "assets/disc022/img/driveway-tudor.jpg",
    "original_sha256": "a93d903070f3103bf87117f5d7a287bdfc40b85d2ebc6a6220d55bc24fa896cd",
    "product_key": "tudor",
    "organisation": "Tudor Engineers",
    "caption": "AI-generated illustration",
    "alt": "AI illustration of a two-tier parking system with a car on the upper tray and a second car partly below floor level.",
    "reference": "https://www.tudorengineers.ie/car-stackers/",
    "title": "View the stacker range",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-hidden-cars.html"
  },
  {
    "sha256": "92c5cf14e026332e8642904c294747e6d465d9bce5ea3a8df2e08a4a457871cc",
    "asset": "assets/disc022/img/driveway-parkmatic.jpg",
    "original_sha256": "9ad4cf6866919b8e85e4e4aedae49d9ac75c1fafce9823eea337400a3f444d5f",
    "product_key": "parkmatic",
    "organisation": "Parkmatic Ireland",
    "caption": "AI-generated illustration",
    "alt": "AI illustration of one car raised on a steel platform above another in a covered parking bay.",
    "reference": "https://www.parkmatic.ie/double-stacker-car-park-construction/",
    "title": "View the Double Stacker",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-hidden-cars.html"
  },
  {
    "sha256": "769c831cb8a60dc28a567f2264db2e448f4c0be20a95c67808c470ba810bf319",
    "asset": "assets/disc022/img/driveway-premier.jpg",
    "original_sha256": "dcc551e586e1baee7cde771bceaa985d7ee71e833a70f89d823bda7fff55b0fb",
    "product_key": "premier",
    "organisation": "Premier Lifts",
    "caption": "AI-generated illustration",
    "alt": "AI illustration of a driveway platform rising from a recessed concrete lift chamber.",
    "reference": "https://www.lifts.ie/vehicle-lifts",
    "title": "View hidden garage lifts",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-hidden-cars.html"
  },
  {
    "sha256": "d750cf8527298dcd58244895bccb522ccec3aaa4b27ecec312a82b11b02c0f8d",
    "asset": "assets/disc022/img/driveway-cardok.jpg",
    "original_sha256": "699a30587d17a9b4c62c5dce6257bf32d2c16d1ebf72880a00f96b4ff00f3705",
    "product_key": "cardok",
    "organisation": "Cardok",
    "caption": "AI-generated illustration",
    "alt": "AI illustration of two cars on vertically stacked platforms, with the upper platform open to the sky.",
    "reference": "https://cardok.com/wp-content/uploads/2025/02/CARDOK-Multi-3000-6000-EN.pdf",
    "title": "View the Multi specification (PDF)",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-hidden-cars.html"
  },
  {
    "sha256": "c2ba5e9a34ea0eb470c81072ba7b27e5b5900ed70b8439afa167e5a1774a232f",
    "asset": "assets/disc022/img/driveway-idealpark.jpg",
    "original_sha256": "63f8c7072ad9160034b1ac945b2d2e54bbdd4486e93f38e8c530f5ed743b3d72",
    "product_key": "idealpark",
    "organisation": "IdealPark",
    "caption": "AI-generated illustration",
    "alt": "AI illustration of a closed vehicle lift cover blending into the stone forecourt of an Alpine farmhouse.",
    "reference": "https://www.idealpark.com/Products/Projects/From-maso-to-luxury-residence-Italy/",
    "title": "See the Alpine farmhouse project",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-hidden-cars.html"
  },
  {
    "sha256": "6cf5ac70a3fede65808bcfaf6dc4969de02f28778f36dc08ae7b92118a0c02c5",
    "asset": "assets/disc022/img/driveway-spr.jpg",
    "original_sha256": "3d676166379233ddf9fd304f47f7ac857311e4910fea7920f1cf8617e35194a9",
    "product_key": "spr",
    "organisation": "Parking Lift Solutions",
    "caption": "AI-generated illustration",
    "alt": "AI illustration of a vehicle platform between two parking levels in a compact courtyard.",
    "reference": "https://www.parkingliftsolutions.co.uk/parking-lifts/spr-car-platform-lift",
    "title": "View the SPR platform",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-hidden-cars.html"
  },
  {
    "sha256": "de04b89596f48d04f6bb555004fd758dadef50d4037bfef5544eb4d4db5e51a4",
    "asset": "assets/disc022/img/driveway-turntable.jpg",
    "original_sha256": "412a60d1ed173c64bd884da07d289ce1872e411c29b14183e287dfe5720438da",
    "product_key": "turntable",
    "organisation": "Electro Automation",
    "caption": "AI-generated illustration",
    "alt": "AI illustration of an estate car on a circular turntable set flush into a paved driveway.",
    "reference": "https://www.electroautomation.com/product/roi/vehicle-turntables",
    "title": "View vehicle turntables",
    "ai_inputs": [],
    "decision": "PN-FDR-2026-12-29-HIDDEN-CARS-MAKEOVER",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-hidden-cars.html"
  }
];

const FOUNDER_LG_BIOBUILDS_DECISION = 'PN-FDR-2026-12-29-LIVING-GARDEN-BIOBUILDS-EXTERIORS';
const FOUNDER_LG_BIOBUILDS_CARDS = [
  {
    "asset": "assets/img/biobuilds-nest-24-exterior-ai.jpg",
    "sha256": "4ee3e3389ef9288ca100cb4a05a438a43ae3a5df49d8b0dcbf4006b240087a42",
    "original_sha256": "1150100e6685fce857c936843d4e3694d0e5be5372ad417be7e649fd464ddf35",
    "product_id": "rec30WJRNrhVjDtkf",
    "organisation": "BIOBUILDS",
    "caption": "AI concept illustration based on the published design. Details may vary.",
    "ai_inputs": [
      "pn-bio-nest-yakisugi.2x37bppif_8-8.preview.jpg (downscaled BIOBUILDS supplier configurator exterior used as a geometry reference; SHA-256 1835e056188aa259a1aa4cd712c69d8df2842d1c354a7ad7673914b3513df624)"
    ]
  },
  {
    "asset": "assets/img/biobuilds-serenity-exterior-ai.jpg",
    "sha256": "0dc3cfd3f6b7a41d7048a6fc6d0d14495fe46c942e505b59907368c16f8be53f",
    "original_sha256": "458d3234006efb1695005808470acddfab5cf3e3504a3b07c7c30531de1c4797",
    "product_id": "reczLG8Iw4k7TY2Nq",
    "organisation": "BIOBUILDS",
    "caption": "AI concept illustration based on the published design. Details may vary.",
    "ai_inputs": [
      "pn-bio-serenity-yakisugi.08kkbys8pu-cb.preview.jpg (downscaled BIOBUILDS supplier configurator exterior used as a geometry reference; SHA-256 8abd20cb78d50966115a0ccd6179c4d74e5e4a9331ce1b57ad602c6756feaa7e)"
    ]
  },
  {
    "asset": "assets/img/biobuilds-sanctuary-exterior-ai.jpg",
    "sha256": "302ae0dc1f1e7f5e7f6a862b7f152463e84f39b9246fdc6919db647dc16feddf",
    "original_sha256": "7707445f6c53ff428d05dcc051ad0866cf6b3fe8cd028e1665e95da6d1d636cd",
    "product_id": "recV5stNWzbeL1L7A",
    "organisation": "BIOBUILDS",
    "caption": "AI concept illustration based on the published design. Details may vary.",
    "ai_inputs": [
      "pn-bio-sanctuary-yakisugi.3bmb90v7gly3d.preview.jpg (downscaled BIOBUILDS supplier configurator exterior used as a geometry reference; SHA-256 0243b139d332aaa14134ab9abfa9aa9bc2d44247c766d149af63525494977de8)"
    ]
  },
  {
    "asset": "assets/img/biobuilds-bloom-exterior-ai.jpg",
    "sha256": "1bf17351e18f35087a469ffbee04703d8ac90139e5ccd5d17a7de6a8dc33e99c",
    "original_sha256": "d77ecf24ae502ade38b6559063070229db3a9f630e00682ca3a959b02b09fa8c",
    "product_id": "recjdCtvV26NtbNA0",
    "organisation": "BIOBUILDS",
    "caption": "AI concept illustration based on the published design. Details may vary.",
    "ai_inputs": [
      "pn-bio-bloom-yakisugi.0merehtb690zy.preview.jpg (downscaled BIOBUILDS supplier configurator exterior used as a geometry reference; SHA-256 a382e2505b743c9064bff9b998a32f6c72ab969b2fb35c6b56b28f90d972e564)"
    ]
  }
].map(card => ({
  ...card, decision: FOUNDER_LG_BIOBUILDS_DECISION, surfaces: ['discovery'], page: 'discovery-living-in-the-garden.html'
}));
// Six founder-approved Home Extensions renders. Pin the exact assets, references and gallery pages.
const HOME_EXTENSIONS_REVAMP = 'PN-FDR-2026-12-30-HOME-EXTENSIONS';
const HOME_EXTENSIONS_IMAGES = [
  {
    "asset": "assets/disc036/img/extension-corbawn.jpg",
    "sha256": "81dabac10a4d7ab3edde378ff5e2199089886434ca20190ad329daceb35c9761",
    "original_sha256": "454551e1398bee1690bcdb33619b28d03bd29da6b36dac28bb9a5cf71329f0ff",
    "product_key": "corbawn",
    "organisation": "MHF Architects",
    "caption": "AI-generated illustration by PlotNua",
    "alt": "Illustrated kitchen and dining room at Corbawn Wood with rooflights and dark-framed garden glazing.",
    "reference": "https://mhfarchitects.ie/project/corbawn/",
    "source": "https://mhfarchitects.ie/wp-content/uploads/2020/07/DSC3970-2-1.jpg",
    "ai_inputs": [
      "https://mhfarchitects.ie/wp-content/uploads/2020/07/DSC3970-2-1.jpg"
    ],
    "decision": "PN-FDR-2026-12-30-HOME-EXTENSIONS",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-extend-the-house-rear-extensions.html"
  },
  {
    "asset": "assets/disc036/img/extension-pinewood.jpg",
    "sha256": "9622f55240d9c9843ad59bed3ba1b06f8ab28d4310853ddd58b531f3871d8d8b",
    "original_sha256": "285d4e70104c6c53a2088daa71b11f2bde46f866658ff3a66a3d21198eb4feac",
    "product_key": "pinewood",
    "organisation": "MHF Architects",
    "caption": "AI-generated illustration by PlotNua",
    "alt": "Illustrated rear extension on Pinewood Avenue with a dark projecting frame and broad glazing.",
    "reference": "https://mhfarchitects.ie/project/pinewood-avenue/",
    "source": "https://mhfarchitects.ie/wp-content/uploads/2020/07/DSC4234-1.jpg",
    "ai_inputs": [
      "https://mhfarchitects.ie/wp-content/uploads/2020/07/DSC4234-1.jpg",
      "https://mhfarchitects.ie/wp-content/uploads/2020/07/Untitled13-Rev-1.jpg"
    ],
    "decision": "PN-FDR-2026-12-30-HOME-EXTENSIONS",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-extend-the-house-rear-extensions.html"
  },
  {
    "asset": "assets/disc036/img/extension-side-1980.jpg",
    "sha256": "c093ed0d5841842a64768cacc896e75e1574c50d40bf00eb261711f5ce17b134",
    "original_sha256": "73522541d4d8941582c894c685ab020cdbd551b7ed114717b7bb617bbec368c2",
    "product_key": "side-1980",
    "organisation": "nineteeneighty",
    "caption": "AI-generated illustration by PlotNua",
    "alt": "Illustrated two-storey side extension with a rounded white upper volume over an exposed masonry base.",
    "reference": "https://nineteeneighty.ie/?portfolio=side-extension",
    "source": "https://nineteeneighty.ie/wp-content/uploads/2025/03/SideExtension1.png",
    "ai_inputs": [
      "https://nineteeneighty.ie/wp-content/uploads/2025/03/SideExtension1.png"
    ],
    "decision": "PN-FDR-2026-12-30-HOME-EXTENSIONS",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-extend-the-house-side-extensions.html"
  },
  {
    "asset": "assets/disc036/img/extension-dunboyne.jpg",
    "sha256": "b7c234081a752f1712c7b993cd357f771603f90b16676a57063eea69a5ce2dfb",
    "original_sha256": "204415d61b706f4d0a28818a188f5d1839acd0fb78b463a79b16c9e1dbb3f6f6",
    "product_key": "dunboyne",
    "organisation": "CK Architecture",
    "caption": "AI-generated illustration by PlotNua",
    "alt": "Illustrated Dunboyne side extension with a white upper bay, tile-hung apron and red-brick lower storey.",
    "reference": "https://www.ckarchitecture.ie/2%20Story%20Extension%20(Dunboyne).html",
    "source": "https://www.ckarchitecture.ie/ck-details/img/1168d6a7239ba4.webp",
    "ai_inputs": [
      "https://www.ckarchitecture.ie/ck-details/img/1168d6a7239ba4.webp",
      "https://www.ckarchitecture.ie/ck-details/img/167115e32b6fe1.webp"
    ],
    "decision": "PN-FDR-2026-12-30-HOME-EXTENSIONS",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-extend-the-house-side-extensions.html"
  },
  {
    "asset": "assets/disc036/img/extension-perrystown.jpg",
    "sha256": "05e6489ab98c73c8f077021a9e1b272287cb71339b2c763f799a2019dcab8234",
    "original_sha256": "8805ed92f1035a76e53eab717dd2f7fa1742f4e381ce07e472e37bce47400ea2",
    "product_key": "perrystown",
    "organisation": "MHF Architects",
    "caption": "AI-generated illustration by PlotNua",
    "alt": "Illustrated garden elevation of the Perrystown extension with dark framed glazing and a light projecting frame.",
    "reference": "https://mhfarchitects.ie/project/perrystown/",
    "source": "https://mhfarchitects.ie/wp-content/uploads/2020/07/DSC3722-Rev.jpg",
    "ai_inputs": [
      "https://mhfarchitects.ie/wp-content/uploads/2020/07/DSC3722-Rev.jpg",
      "https://mhfarchitects.ie/wp-content/uploads/2020/07/DSC3716-1-2.jpg"
    ],
    "decision": "PN-FDR-2026-12-30-HOME-EXTENSIONS",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-extend-the-house-wraparound-extensions.html"
  },
  {
    "asset": "assets/disc036/img/extension-howth.jpg",
    "sha256": "f455cda53a7076873ea0517d5373b14ee35730c811fb4fa9d9e3023452181c67",
    "original_sha256": "28790a5ce06c98f5ba3f6ad20b203fab482ea06574636c65094d6be221f38d28",
    "product_key": "howth",
    "organisation": "RYAN+LAMB Architects",
    "caption": "AI-generated illustration by PlotNua",
    "alt": "Illustrated Howth Road extension with an olive-green overhang, dark glazing and a garden-facing window seat.",
    "reference": "https://www.ryanandlamb.ie/private-houses/howth-road",
    "source": "https://images.squarespace-cdn.com/content/v1/63b82613d0c3437e853a9cd2/51378eee-5af3-4e8f-8348-3059714d38cd/HOWTH%2BROAD-001.jpg",
    "ai_inputs": [
      "https://images.squarespace-cdn.com/content/v1/63b82613d0c3437e853a9cd2/51378eee-5af3-4e8f-8348-3059714d38cd/HOWTH%2BROAD-001.jpg",
      "https://images.squarespace-cdn.com/content/v1/63b82613d0c3437e853a9cd2/6b5a641d-61a6-4c0d-ba78-e611fa0a8ec0/HOWTH%2BROAD-002.jpg"
    ],
    "decision": "PN-FDR-2026-12-30-HOME-EXTENSIONS",
    "surfaces": [
      "discovery"
    ],
    "page": "discovery-extend-the-house-wraparound-extensions.html"
  }
];
const ORIGINAL_CONCEPT_DECISIONS = [HOME_EXTENSIONS_REVAMP, ZENTHERMA_DECISION, TINYONE_PODS_CARD.decision, DRIVEWAY_DISCOVERY_REVAMP, SELF_BUILD_DISCOVERY_REVAMP, POOL_DISCOVERY_REVAMP, ENERGY_DISCOVERY_REVAMP, FOUNDER_HIDDEN_SHELTER_IMAGES_DECISION, FOUNDER_ABOVE_WOODEVER.decision, FOUNDER_ABOVE_IMAGES_DECISION, RETREAT_ROCK_2.decision, RETREAT_ROUND_WINDOW.decision, RETREAT_IGLUCRAFT_SINGLE.decision, RETREAT_SANNA_DELUXE.decision, FOUNDER_RETREAT_COLD_PLUNGE_DECISION, FOUNDER_RETREAT_HOT_TUB_DECISION, FOUNDER_RETREAT_SAUNA_DECISION, FOUNDER_PODS_DECISION, FOUNDER_MID_BUDGET_DECISION, FOUNDER_COVERAGE_DECISION, FOUNDER_LOGHOUSE_DECISION, FOUNDER_STUDIO_SPROUT_DECISION, FOUNDER_ALLBANDS_DECISION, FOUNDER_HELDFIVE_DECISION, FOUNDER_BATCH1_DECISION, FOUNDER_SHEDIE_COMPACT_DECISION, FOUNDER_MYMODULAR_62_DECISION, FOUNDER_MODSOL_4X23_DECISION, FOUNDER_CONTAIN_20X8_DECISION, FOUNDER_LG_BATCH1_DECISION, FOUNDER_LG_BATCH2_DECISION, FOUNDER_LG_BATCH2C_DECISION, FOUNDER_LG_BATCH3_DECISION, FOUNDER_LG_C6_DECISION, FOUNDER_LG_BATCH4_DECISION, FOUNDER_LG_BATCH5_DECISION, FOUNDER_LG_BATCH6_DECISION, FOUNDER_LG_BATCH7_DECISION, FOUNDER_LG_BATCH8_DECISION, FOUNDER_LG_BATCH9_DECISION, FOUNDER_LG_BATCH10_DECISION, FOUNDER_LG_BATCH11_DECISION, FOUNDER_LG_BATCH12_DECISION, FOUNDER_LG_BATCH13_DECISION, FOUNDER_LG_BATCH14_DECISION, FOUNDER_LG_BATCH15_DECISION, FOUNDER_LG_BATCH16_DECISION, FOUNDER_LG_BATCH17_DECISION, FOUNDER_LG_BATCH18_DECISION, FOUNDER_LG_BATCH19_DECISION, FOUNDER_LG_BATCH23_DECISION, FOUNDER_LG_GPS_MEATH_DECISION, FOUNDER_LG_PROMPT_UNAVAILABLE_DECISION, FOUNDER_LG_LUKA_NEST_DECISION, FOUNDER_LG_MCD_APEX_DECISION, FOUNDER_LG_BATCH33_DECISION, FOUNDER_LG_BATCH34_DECISION, FOUNDER_LG_BIOBUILDS_DECISION, FOUNDER_LG_SIG36_DECISION, FOUNDER_LG_BATCH36_DECISION, FOUNDER_LG_ROOMS01_DECISION, FOUNDER_LG_ROOMS02_DECISION, FOUNDER_LG_ROOMS03_DECISION, FOUNDER_LG_ROOMS04_DECISION, FOUNDER_LG_ROOMS05_DECISION, FOUNDER_LG_ROOMS06_DECISION, FOUNDER_LG_ROOMS07_DECISION, FOUNDER_LG_ROOMS08_DECISION, FOUNDER_LG_ROOMS09_DECISION, FOUNDER_LG_ROOMS10_DECISION, FOUNDER_LG_ROOMS11_DECISION, FOUNDER_LG_ROOMS12_DECISION, FOUNDER_LG_ROOMS13_DECISION, FOUNDER_LG_ROOMS14_DECISION, FOUNDER_RETREAT_C11.decision];
const founderCardException = r => r && [...ZENTHERMA_CARDS, TINYONE_PODS_CARD, TINYONE_RETREAT_CARD, ...FOUNDER_PODS_CARDS, FOUNDER_EXCEPTION_CABIN17, ...FOUNDER_MODERN_CARDS, ...FOUNDER_MID_BUDGET_CARDS, ...FOUNDER_COVERAGE_CARDS, ...FOUNDER_M1020_CARDS, ...FOUNDER_LOGHOUSE_CARDS, ...FOUNDER_STUDIO_SPROUT_CARDS, ...FOUNDER_ALLBANDS_CARDS, ...FOUNDER_HELDFIVE_CARDS, ...FOUNDER_BATCH1_CARDS, ...FOUNDER_SHEDIE_COMPACT_CARDS, ...FOUNDER_MYMODULAR_62_CARDS, ...FOUNDER_MODSOL_4X23_CARDS, ...FOUNDER_CONTAIN_20X8_CARDS, ...FOUNDER_LG_BATCH1_CARDS, ...FOUNDER_LG_BATCH2_CARDS, ...FOUNDER_LG_BATCH2C_CARDS, ...FOUNDER_LG_BATCH3_CARDS, ...FOUNDER_LG_C6_CARDS, ...FOUNDER_LG_BATCH4_CARDS, ...FOUNDER_LG_BATCH5_CARDS, ...FOUNDER_LG_BATCH6_CARDS, ...FOUNDER_LG_BATCH7_CARDS, ...FOUNDER_LG_BATCH8_CARDS, ...FOUNDER_LG_BATCH9_CARDS, ...FOUNDER_LG_BATCH10_CARDS, ...FOUNDER_LG_BATCH11_CARDS, ...FOUNDER_LG_BATCH12_CARDS, ...FOUNDER_LG_BATCH13_CARDS, ...FOUNDER_LG_BATCH14_CARDS, ...FOUNDER_LG_BATCH15_CARDS, ...FOUNDER_LG_BATCH16_CARDS, ...FOUNDER_LG_BATCH17_CARDS, ...FOUNDER_LG_BATCH18_CARDS, ...FOUNDER_LG_BATCH19_CARDS, ...FOUNDER_LG_BATCH23_CARDS, ...FOUNDER_LG_GPS_MEATH_CARDS, ...FOUNDER_LG_PROMPT_UNAVAILABLE_CARDS, ...FOUNDER_LG_LUKA_NEST_CARDS, ...FOUNDER_LG_MCD_APEX_CARDS, ...FOUNDER_LG_BATCH33_CARDS, ...FOUNDER_LG_BATCH34_CARDS, ...FOUNDER_LG_BIOBUILDS_CARDS, ...FOUNDER_LG_SIG36_CARDS, ...FOUNDER_LG_BATCH36_CARDS, ...FOUNDER_LG_ROOMS01_CARDS, ...FOUNDER_LG_ROOMS02_CARDS, ...FOUNDER_LG_ROOMS03_CARDS, ...FOUNDER_LG_ROOMS04_CARDS, ...FOUNDER_LG_ROOMS05_CARDS, ...FOUNDER_LG_ROOMS06_CARDS, ...FOUNDER_LG_ROOMS07_CARDS, ...FOUNDER_LG_ROOMS08_CARDS, ...FOUNDER_LG_ROOMS09_CARDS, ...FOUNDER_LG_ROOMS10_CARDS, ...FOUNDER_LG_ROOMS11_CARDS, ...FOUNDER_LG_ROOMS12_CARDS, ...FOUNDER_LG_ROOMS13_CARDS, ...FOUNDER_LG_ROOMS14_CARDS, FOUNDER_RETREAT_C11, ...FOUNDER_RETREAT_SAUNA_CARDS, ...FOUNDER_RETREAT_HOT_TUB_CARDS, ...FOUNDER_RETREAT_COLD_PLUNGE_CARDS, RETREAT_SANNA_DELUXE, RETREAT_ROCK_2, RETREAT_IGLUCRAFT_SINGLE, RETREAT_ROUND_WINDOW, ...FOUNDER_HIDDEN_SHELTER_IMAGES_CARDS, ...POOL_DISCOVERY_IMAGES, ...SELF_BUILD_DISCOVERY_IMAGES, ...DRIVEWAY_DISCOVERY_IMAGES, ...HOME_EXTENSIONS_IMAGES, ...ENERGY_DISCOVERY_IMAGES, ...FOUNDER_ABOVE_IMAGES_CARDS, FOUNDER_ABOVE_WOODEVER].find(card =>
  r.sha256 === card.sha256 && r.asset === card.asset && r.decision_ref === card.decision
  && (card.product_key
    ? r.product_key === card.product_key && !r.atlas_product_id
    : r.atlas_product_id === card.product_id)
  && JSON.stringify(r.permitted_surfaces) === JSON.stringify(card.surfaces)
  && r.visible_caption === card.caption
  && (![FOUNDER_ALLBANDS_DECISION, FOUNDER_HELDFIVE_DECISION, FOUNDER_BATCH1_DECISION, FOUNDER_SHEDIE_COMPACT_DECISION, FOUNDER_MYMODULAR_62_DECISION, FOUNDER_MODSOL_4X23_DECISION, FOUNDER_CONTAIN_20X8_DECISION, FOUNDER_LG_BATCH1_DECISION, FOUNDER_LG_BATCH2_DECISION, FOUNDER_LG_BATCH2C_DECISION, FOUNDER_LG_BATCH3_DECISION, FOUNDER_LG_C6_DECISION, FOUNDER_LG_BATCH4_DECISION, FOUNDER_LG_BATCH5_DECISION, FOUNDER_LG_BATCH6_DECISION, FOUNDER_LG_BATCH7_DECISION, FOUNDER_LG_BATCH8_DECISION, FOUNDER_LG_BATCH9_DECISION, FOUNDER_LG_BATCH10_DECISION, FOUNDER_LG_BATCH11_DECISION, FOUNDER_LG_BATCH12_DECISION, FOUNDER_LG_BATCH13_DECISION, FOUNDER_LG_BATCH14_DECISION, FOUNDER_LG_BATCH15_DECISION, FOUNDER_LG_BATCH16_DECISION, FOUNDER_LG_BATCH17_DECISION, FOUNDER_LG_BATCH18_DECISION, FOUNDER_LG_BATCH19_DECISION, FOUNDER_LG_BATCH23_DECISION, FOUNDER_LG_GPS_MEATH_DECISION, FOUNDER_LG_PROMPT_UNAVAILABLE_DECISION, FOUNDER_LG_LUKA_NEST_DECISION, FOUNDER_LG_MCD_APEX_DECISION, FOUNDER_LG_BATCH33_DECISION, FOUNDER_LG_BATCH34_DECISION, FOUNDER_LG_BIOBUILDS_DECISION, FOUNDER_LG_SIG36_DECISION, FOUNDER_LG_BATCH36_DECISION, FOUNDER_LG_ROOMS01_DECISION, FOUNDER_LG_ROOMS02_DECISION, FOUNDER_LG_ROOMS03_DECISION, FOUNDER_LG_ROOMS04_DECISION, FOUNDER_LG_ROOMS05_DECISION, FOUNDER_LG_ROOMS06_DECISION, FOUNDER_LG_ROOMS07_DECISION, FOUNDER_LG_ROOMS08_DECISION, FOUNDER_LG_ROOMS09_DECISION, FOUNDER_LG_ROOMS10_DECISION, FOUNDER_LG_ROOMS11_DECISION, FOUNDER_LG_ROOMS12_DECISION, FOUNDER_LG_ROOMS13_DECISION, FOUNDER_LG_ROOMS14_DECISION, FOUNDER_RETREAT_SAUNA_DECISION, FOUNDER_RETREAT_HOT_TUB_DECISION, FOUNDER_RETREAT_COLD_PLUNGE_DECISION].includes(card.decision) || (r.original || {}).sha256 === card.original_sha256)
  && ([...ORIGINAL_CONCEPT_DECISIONS, FOUNDER_M1020_DECISION].includes(card.decision)
    /* 20 Dec 2026: a pinned card may name its AI-generated image inputs (card.ai_inputs); every other card stays []. */
    ? Array.isArray(r.reference_inputs) && JSON.stringify(r.reference_inputs) === JSON.stringify(card.ai_inputs || [])
    : (r.reference_disclosure || {}).status === 'FOUNDER_STATED'
      && String((r.reference_disclosure || {}).statement || '').includes(card.reference_asset))
  && (r.supplier_permission || {}).status === 'NOT_GRANTED');
/* 'gridnua' (founder approval of the GridNua limited launch, 29 Oct 2026): the GridNua initiative pages.
   'supplier-invitation' (founder approval, 2 Nov 2026): the private supplier invitation page and its social preview. */
const PERMITTED_SURFACES = ['discovery', 'library-card', 'homepage',
                            'about', 'journey', 'preview', 'plotart', 'gridnua',
                            'plotart-artist-gallery', 'plotart-virtual-gallery', 'supplier-invitation'];
const IMG_EXT = /\.(jpe?g|png|webp|avif|gif|svg|ico)$/i;
/* PlotNua's own origins. An absolute self-reference is still one of our
   images and still needs declaring: twitter:image points at
   https://plotnua.ie/assets/og/... on 23 pages, which a "skip anything
   absolute" rule would have missed entirely. */
const SELF_ORIGINS = [/^https?:\/\/(www\.)?plotnua\.ie\//i];
/* Not part of the published site. */
const SKIP_DIRS = new Set(['.git', 'node_modules', 'outputs', '.github',
                           '__pycache__', 'atlas-tools']);

/* ── every local image a published page can show ──────────────────────────
   WIDENED 11 October 2026 after a coverage audit, and four of the gaps were
   real and in use:

     <link rel="icon|apple-touch-icon" href>   122 references, never scanned
     <meta twitter:image>                       23 references, never scanned
     site.webmanifest icons                      2 images, not HTML at all
     pages below the root                       12 files, never walked

   The first version walked only readdirSync(ROOT) for *.html and read four
   attribute shapes. The rights gate next to it walks recursively, so the two
   disagreed about what "published" means -- which is itself a defect.

   The remaining mechanisms below are covered PRE-EMPTIVELY: <img srcset>,
   imagesrcset, image-set(), <video poster>, <input type=image>, <object
   data>, xlink:href, SVG <image href>, msapplication-TileImage and
   JavaScript .src assignments to literal paths. None is in use today. That
   is exactly why they are covered -- the ratchet exists for the image
   somebody adds next month, and a mechanism nobody uses yet is the one most
   likely to slip in unexamined. */
function publishedLocalImages() {
  const found = new Map();      // asset path -> Set(pages)
  let pages = 0;

  const sources = [];
  (function walk(dir, rel) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name) || e.name.startsWith('.')) continue;
      const full = join(dir, e.name);
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(full, r);
      else if (/\.(html|webmanifest)$/i.test(e.name)) sources.push([full, r]);
    }
  })(ROOT, '');

  for (const [full, rel] of sources) {
    let body;
    try { body = readFileSync(full, 'utf8'); } catch { continue; }
    pages++;
    body = body.replace(/<!--[\s\S]*?-->/g, ' ');   // comments are not published
    const urls = new Set();
    const addSet = v => v.split(',')
      .forEach(part => urls.add(part.trim().split(/\s+/)[0]));

    /* ---- in use today ---- */
    for (const m of body.matchAll(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<source\b[^>]*?\bsrcset\s*=\s*["']([^"']+)["']/gi)) addSet(m[1]);
    for (const m of body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image|msapplication-TileImage)["'][^>]+content=["']([^"']+)["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<link\b[^>]*\brel=["'][^"']*icon[^"']*["'][^>]*\bhref\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*\brel=["'][^"']*icon[^"']*["']/gi)) urls.add(m[1]);
    // the web manifest's icon list
    for (const m of body.matchAll(/"src"\s*:\s*"([^"]+)"/gi)) urls.add(m[1]);
    // JS assigning a literal path
    for (const m of body.matchAll(/\.src\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);

    /* ---- covered pre-emptively, not in use today ---- */
    for (const m of body.matchAll(/<img\b[^>]*?\bsrcset\s*=\s*["']([^"']+)["']/gi)) addSet(m[1]);
    for (const m of body.matchAll(/\bimagesrcset\s*=\s*["']([^"']+)["']/gi)) addSet(m[1]);
    for (const m of body.matchAll(/image-set\(\s*["']?([^"')]+)["']?/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<video\b[^>]*?\bposter\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<input\b[^>]*?\btype=["']image["'][^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<object\b[^>]*?\bdata\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/<embed\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']+\.(?:jpe?g|png|webp|avif|gif|svg|ico))["']/gi)) urls.add(m[1]);
    for (const m of body.matchAll(/\bdata-(?:src|bg|image|background)\s*=\s*["']([^"']+)["']/gi)) urls.add(m[1]);

    for (let u of urls) {
      if (!u) continue;
      if (u.startsWith('data:')) continue;             // inline, nothing to declare
      const self = SELF_ORIGINS.find(re => re.test(u));
      if (self) u = '/' + u.replace(self, '');         // our own origin, our own image: site-root path (30 Oct 2026: from a page below the root it was resolved against the page's folder)
      else if (/^(https?:)?\/\//i.test(u)) continue;    // somebody else's: the rights gate's job
      u = u.split('?')[0].split('#')[0];
      /* A relative path resolves against the page's own folder (29 Oct 2026: the first image on a
         page below the site root, plotart/index.html). Root-relative and root-level paths are unchanged. */
      const pageDir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/') + 1) : '';
      u = u.startsWith('/') ? u.replace(/^\/+/, '') : posix.normalize(pageDir + u.replace(/^\.\//, ''));
      if (!u || !IMG_EXT.test(u)) continue;
      if (!found.has(u)) found.set(u, new Set());
      found.get(u).add(rel);
    }
  }
  return { found, pages };
}
const { found, pages } = publishedLocalImages();
if (!pages) refuse('no published HTML page was found under ' + ROOT);

const byAsset = new Map();
for (const r of records) if (r && r.asset) byAsset.set(r.asset, r);
const legacySet = new Map();
for (const e of legacy) if (e && e.asset) legacySet.set(e.asset, e);
/* HASH-BOUND DERIVATIVES (SEO Phase 1b, 16 Oct 2026). A re-encoding of one
   enumerated source file. It is accounted for ONLY through its source, is
   checked by P12, and is never counted in -- or added to -- the backlog. */
if (reg.derivatives !== undefined && !Array.isArray(reg.derivatives)) {
  refuse('the register has a derivatives field that is not an array');
}
const derivatives = Array.isArray(reg.derivatives) ? reg.derivatives : [];
const derivSet = new Map();
for (const d of derivatives) if (d && d.asset) derivSet.set(d.asset, d);
/* GOVERNANCE 2.0 (Rule 3, 31 Oct 2026): a declared record is SHOWN wherever one of its derivatives is shown.
   A routine edit (e.g. artefact removal) may stand on a page instead of its source; the record still describes
   what the visitor sees, so P8 requires its label there and P9 counts it as published. This only widens what
   P8 checks; it never lets a page show a derivative of a declared AI image without the label. */
/* PN-FDR-2026-12-21-LIVING-GARDEN-GALLERY-USE (founder decision, 21 Dec 2026, draft PR #294 at 2607bcea): the 48 AI
   illustrations in their Garden Buildings placements on discovery-living-in-the-garden.html (the page's on-page gallery):
   each on its own building's tile, range and detail, labelled, with its recorded caption. Pinned by SHA-256; lgUse() binds
   a use to the page's own gallery data (#dg-data). It grants nothing else: other pages and images fall through (P11). */
const LG_USE_FILE = 'governance/living-garden-gallery-use-2026-12-21.json';
const LG_USE_SHA = '74bc8e844abacf29b4d604ed48f05c7dbd15dd153b16ae1af0b45e14d9f9f699';
const LG_PAGE = 'discovery-living-in-the-garden.html';
const LG_USE = (() => {
  if (!existsSync(join(ROOT, LG_PAGE))) return { absent: true };   /* a tree without the page (the guards' synthetic proofs) */
  try {
    const raw = readFileSync(join(ROOT, LG_USE_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_USE_SHA) return { error: 'record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== 'PN-FDR-2026-12-21-LIVING-GARDEN-GALLERY-USE' || rec.page !== LG_PAGE
        || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-21') return { error: 'record is not the pinned decision' };
    const m = readFileSync(join(ROOT, LG_PAGE), 'utf8').match(/<script type="application\/json" id="dg-data">([\s\S]*?)<\/script>/);
    return { rec, data: m ? JSON.parse(m[1].replace(/<\\\//g, '</')) : null };
  } catch (e) { return { error: 'record unreadable (' + e.message + ')' }; }
})();
const lgUse = (r) => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data || !r) return null;
  const ill = (LG_USE.rec.illustrations.items || []).find(i => i.asset === r.asset);
  if (!ill) return null;
  if (r.class !== 'AI_ILLUSTRATION' || r.sha256 !== ill.sha256 || r.decision_ref !== ill.card_decision
      || r.atlas_product_id !== ill.atlas_product_id || r.visible_caption !== ill.visible_caption) return { ok: false, why: 'record differs from the approved use' };
  const src = x => ((x && x.img) || {}).src;
  const on = (LG_USE.data.products || []).filter(x => src(x) === r.asset);
  const homes = ((LG_USE.data.homes || {}).products || []).filter(x => src(x) === r.asset);
  if (homes.length) return { ok: false, why: 'shown on a Garden Homes listing' };
  if (on.length !== 1 || on[0].id !== ill.atlas_product_id) return { ok: false, why: 'not on exactly its own building' };
  if (on[0].img.kind !== 'ai' || on[0].img.caption !== ill.visible_caption) return { ok: false, why: 'label or caption changed' };
  return { ok: true };
};

/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1: the second Living in the Garden gallery use, pinned by SHA-256 like the first. Its
   items name their collection: an image may stand only on its own building, in that collection, labelled, with its caption. */
const LG_B1_FILE = 'governance/living-garden-batch-1-use-2026-12-22.json';
const LG_B1_SHA = '37b28742620af0a2f2ac78c3ffb96b5d238f1d22e3a090fcfd085deb8839ac03';
const LG_B1 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B1_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B1_SHA) return { error: 'batch 1 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH1_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-22')
      return { error: 'batch 1 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH1_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `batch 1 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH1_CARDS.length) return { error: 'batch 1 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'batch 1 record unreadable (' + e.message + ')' }; }
})();
const lgUseB1 = (r) => {
  if (!LG_B1 || LG_B1.error || !r) return null;
  const it = LG_B1.rec.items.find(i => i.asset === r.asset);
  if (!it) return null;
  if (r.class !== 'AI_ILLUSTRATION' || r.sha256 !== it.sha256 || r.decision_ref !== LG_B1.rec.decision
      || r.atlas_product_id !== it.atlas_product_id || r.visible_caption !== it.visible_caption) return { ok: false, why: 'record differs from the approved use' };
  const src = x => ((x && x.img) || {}).src;
  const rooms = (LG_USE.data.products || []).filter(x => src(x) === r.asset);
  const homes = ((LG_USE.data.homes || {}).products || []).filter(x => src(x) === r.asset);
  const own = it.collection === 'homes' ? homes : rooms, other = it.collection === 'homes' ? rooms : homes;
  if (other.length) return { ok: false, why: 'shown outside its approved collection' };
  if (own.length !== 1 || own[0].id !== it.atlas_product_id) return { ok: false, why: 'not on exactly its own building' };
  if (own[0].img.kind !== 'ai' || own[0].img.caption !== it.visible_caption) return { ok: false, why: 'label or caption changed' };
  return { ok: true };
};

/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2: the third Living in the Garden gallery use, pinned by SHA-256 and bound exactly as Batch 1. */
const LG_B2_FILE = 'governance/living-garden-batch-2-use-2026-12-22.json';
const LG_B2_SHA = '5d4ea5acbc84d705b51e8d64d918fa20ed9c7c82db37bf14b9baaf6acfa41eab';
const LG_B2 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B2_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B2_SHA) return { error: 'batch 2 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH2_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-22')
      return { error: 'batch 2 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH2_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `batch 2 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH2_CARDS.length) return { error: 'batch 2 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'batch 2 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2C: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B2C_FILE = 'governance/living-garden-batch-2c-use-2026-12-22.json';
const LG_B2C_SHA = '4385947e410b8814ef612b86603a438e86c3932e01394a9040c558da1a2f9f33';
const LG_B2C = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B2C_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B2C_SHA) return { error: 'batch 2c record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH2C_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-22')
      return { error: 'batch 2c record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH2C_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `batch 2c record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH2C_CARDS.length) return { error: 'batch 2c record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'batch 2c record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-3: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B3_FILE = 'governance/living-garden-batch-3-use-2026-12-22.json';
const LG_B3_SHA = 'f0afe6e5e9f9dbaf4549f38ce53dbaa9b93216c42ad226e4503807895410530b';
const LG_B3 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B3_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B3_SHA) return { error: 'batch 3 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH3_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-22')
      return { error: 'batch 3 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH3_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `batch 3 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH3_CARDS.length) return { error: 'batch 3 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'batch 3 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-22-LIVING-GARDEN-C6-NOVA: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_C6_FILE = 'governance/living-garden-c6-nova-use-2026-12-22.json';
const LG_C6_SHA = '5f72db303226de4272616c57feb0d06e7cade033636b9e44c02843b9c158ed08';
const LG_C6 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_C6_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_C6_SHA) return { error: 'C6 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_C6_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-22')
      return { error: 'C6 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_C6_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `C6 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_C6_CARDS.length) return { error: 'C6 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'C6 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-4: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B4_FILE = 'governance/living-garden-batch-4-use-2026-12-23.json';
const LG_B4_SHA = '17ed21931c46d85f6ee561a802ef8679924de521392325140545ece40de7b405';
const LG_B4 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B4_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B4_SHA) return { error: 'Batch 4 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH4_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-23')
      return { error: 'Batch 4 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH4_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 4 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH4_CARDS.length) return { error: 'Batch 4 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 4 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-5: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B5_FILE = 'governance/living-garden-batch-5-use-2026-12-23.json';
const LG_B5_SHA = 'e40378aa74ddc67f82ad736cf4e5cc0e68e30ba089b4ce7fdaa2a2ab31c70f81';
const LG_B5 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B5_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B5_SHA) return { error: 'Batch 5 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH5_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-23')
      return { error: 'Batch 5 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH5_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 5 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH5_CARDS.length) return { error: 'Batch 5 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 5 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-6: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B6_FILE = 'governance/living-garden-batch-6-use-2026-12-23.json';
const LG_B6_SHA = '2c6bd4914e55d44f804b2512c00667e2c14da024681392e4d0899f954788b688';
const LG_B6 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B6_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B6_SHA) return { error: 'Batch 6 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH6_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-23')
      return { error: 'Batch 6 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH6_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 6 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH6_CARDS.length) return { error: 'Batch 6 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 6 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-7: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B7_FILE = 'governance/living-garden-batch-7-use-2026-12-23.json';
const LG_B7_SHA = '797f4293f437ada7dec840b534f825b02091ed2bfa3e46e2e6f7a7dee0f0c910';
const LG_B7 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B7_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B7_SHA) return { error: 'Batch 7 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH7_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-23')
      return { error: 'Batch 7 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH7_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 7 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH7_CARDS.length) return { error: 'Batch 7 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 7 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-8: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B8_FILE = 'governance/living-garden-batch-8-use-2026-12-23.json';
const LG_B8_SHA = '1947013851710a2c722e2a3e4cea905b61e62f0a4e107b9e5b7fdc9459734568';
const LG_B8 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B8_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B8_SHA) return { error: 'Batch 8 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH8_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-23')
      return { error: 'Batch 8 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH8_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 8 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH8_CARDS.length) return { error: 'Batch 8 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 8 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-9: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B9_FILE = 'governance/living-garden-batch-9-use-2026-12-23.json';
const LG_B9_SHA = '137b12a243519c6df4463a5756e08912951423273202091a9c78bc418e5df004';
const LG_B9 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B9_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B9_SHA) return { error: 'Batch 9 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH9_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-23')
      return { error: 'Batch 9 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH9_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 9 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH9_CARDS.length) return { error: 'Batch 9 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 9 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-10: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B10_FILE = 'governance/living-garden-batch-10-use-2026-12-25.json';
const LG_B10_SHA = 'a33bd4c33eb3fde94209c4cf3ad2d6f92d050affc77701c82f4927dfec767e44';
const LG_B10 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B10_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B10_SHA) return { error: 'Batch 10 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH10_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-25')
      return { error: 'Batch 10 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH10_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 10 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH10_CARDS.length) return { error: 'Batch 10 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 10 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-11: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B11_FILE = 'governance/living-garden-batch-11-use-2026-12-25.json';
const LG_B11_SHA = 'c63d9d9c662f51fa7131637f0d82ffc936c8fe3708b4df54cffcf7146747ef00';
const LG_B11 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B11_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B11_SHA) return { error: 'Batch 11 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH11_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-25')
      return { error: 'Batch 11 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH11_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 11 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH11_CARDS.length) return { error: 'Batch 11 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 11 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-12: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B12_FILE = 'governance/living-garden-batch-12-use-2026-12-25.json';
const LG_B12_SHA = '3e52e144e1c49a65d9d4e00299473207ff331ce465a82bc079dcfe5a825561bd';
const LG_B12 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B12_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B12_SHA) return { error: 'Batch 12 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH12_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-25')
      return { error: 'Batch 12 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH12_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 12 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH12_CARDS.length) return { error: 'Batch 12 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 12 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-13: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B13_FILE = 'governance/living-garden-batch-13-use-2026-12-25.json';
const LG_B13_SHA = 'd60232f824e0134ccf067d6cc5f5447327e5cfcd3b6799d7a8a5252e4ca0a5e1';
const LG_B13 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B13_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B13_SHA) return { error: 'Batch 13 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH13_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-25')
      return { error: 'Batch 13 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH13_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 13 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH13_CARDS.length) return { error: 'Batch 13 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 13 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-14: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B14_FILE = 'governance/living-garden-batch-14-use-2026-12-25.json';
const LG_B14_SHA = 'de03ddf347cfdb021c40ec1c61de86f181accf54c2dd8abf9473f7494a005616';
const LG_B14 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B14_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B14_SHA) return { error: 'Batch 14 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH14_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-25')
      return { error: 'Batch 14 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH14_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 14 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH14_CARDS.length) return { error: 'Batch 14 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 14 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-15: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B15_FILE = 'governance/living-garden-batch-15-use-2026-12-25.json';
const LG_B15_SHA = 'e20be10ae937f0069d2ca2deb94e0bb1aaaa4b31f6b165efc71a199b47d99327';
const LG_B15 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B15_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B15_SHA) return { error: 'Batch 15 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH15_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-25')
      return { error: 'Batch 15 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH15_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 15 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH15_CARDS.length) return { error: 'Batch 15 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 15 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-16: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B16_FILE = 'governance/living-garden-batch-16-use-2026-12-25.json';
const LG_B16_SHA = '1167e9697acdf2c7759ba6df5ea78ce20c8edd7ebd0218fbfb2e3930c75efe8b';
const LG_B16 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B16_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B16_SHA) return { error: 'Batch 16 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH16_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-25')
      return { error: 'Batch 16 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH16_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 16 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH16_CARDS.length) return { error: 'Batch 16 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 16 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-17: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B17_FILE = 'governance/living-garden-batch-17-use-2026-12-26.json';
const LG_B17_SHA = '5967443c2b9e061053d0401e09588d9d14b9433aeb206b94b412c3cec15a8719';
const LG_B17 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B17_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B17_SHA) return { error: 'Batch 17 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH17_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-26')
      return { error: 'Batch 17 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH17_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 17 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH17_CARDS.length) return { error: 'Batch 17 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 17 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-18: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B18_FILE = 'governance/living-garden-batch-18-use-2026-12-26.json';
const LG_B18_SHA = '25cc9e6a0c95358f05dadcf7597434b2175368bb435ce03ce7610cdf89b24eac';
const LG_B18 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B18_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B18_SHA) return { error: 'Batch 18 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH18_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-26')
      return { error: 'Batch 18 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH18_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 18 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH18_CARDS.length) return { error: 'Batch 18 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 18 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-19: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B19_FILE = 'governance/living-garden-batch-19-use-2026-12-26.json';
const LG_B19_SHA = 'cb58d7107372c65f4c2cf8e5f4bf0f8a31a44ed7350f849915272a4bb6e1d5e6';
const LG_B19 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B19_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B19_SHA) return { error: 'Batch 19 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH19_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-26')
      return { error: 'Batch 19 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH19_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 19 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH19_CARDS.length) return { error: 'Batch 19 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 19 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-23: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B23_FILE = 'governance/living-garden-batch-23-use-2026-12-26.json';
const LG_B23_SHA = '85dae7fb55c7816f5547806d6d484a7fcd5b45c2b2c20a6687f3015d5390683c';
const LG_B23 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B23_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B23_SHA) return { error: 'Batch 23 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH23_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-26')
      return { error: 'Batch 23 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH23_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 23 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH23_CARDS.length) return { error: 'Batch 23 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 23 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-26-LIVING-GARDEN-GPS-MEATH: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_GPS_FILE = 'governance/living-garden-gps-meath-use-2026-12-26.json';
const LG_GPS_SHA = '089b2c3769a71d7e2d9bd4193b8b755ebda5899eeef4e010d8aaef632744d673';
const LG_GPS = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_GPS_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_GPS_SHA) return { error: 'GPS Co. Meath record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_GPS_MEATH_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-26')
      return { error: 'GPS Co. Meath record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_GPS_MEATH_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `GPS Co. Meath record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_GPS_MEATH_CARDS.length) return { error: 'GPS Co. Meath record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'GPS Co. Meath record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-26-LIVING-GARDEN-PROMPT-UNAVAILABLE-3: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_PU_FILE = 'governance/living-garden-prompt-unavailable-3-use-2026-12-26.json';
const LG_PU_SHA = 'f6190f4189e162fbc83f4bbb8e11592b7d6d85b79e81a764168f5e258641a9ad';
const LG_PU = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_PU_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_PU_SHA) return { error: 'Prompt-unavailable record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_PROMPT_UNAVAILABLE_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-26')
      return { error: 'Prompt-unavailable record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_PROMPT_UNAVAILABLE_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id && c.original_sha256 === i.original_sha256))
      return { error: `Prompt-unavailable record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_PROMPT_UNAVAILABLE_CARDS.length) return { error: 'Prompt-unavailable record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Prompt-unavailable record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-27-LIVING-GARDEN-MCD-APEX: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_MCD_FILE = 'governance/living-garden-mcd-apex-use-2026-12-27.json';
const LG_MCD_SHA = 'fbaf68216e57a3bae6499efcf34570ab927cd6ada6e8c2f22eb366de79a1ef06';
const LG_MCD = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_MCD_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_MCD_SHA) return { error: 'MCD Apex record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_MCD_APEX_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-27')
      return { error: 'MCD Apex record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_MCD_APEX_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `MCD Apex record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_MCD_APEX_CARDS.length) return { error: 'MCD Apex record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'MCD Apex record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-26-LIVING-GARDEN-LUKA-NEST: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_LUKA_FILE = 'governance/living-garden-luka-nest-use-2026-12-26.json';
const LG_LUKA_SHA = '6edaa0b2618605c9df8cdef42d5a748ed24718242fdd717430b38536c6976316';
const LG_LUKA = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_LUKA_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_LUKA_SHA) return { error: 'Luka Nest record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_LUKA_NEST_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-26')
      return { error: 'Luka Nest record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_LUKA_NEST_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Luka Nest record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_LUKA_NEST_CARDS.length) return { error: 'Luka Nest record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Luka Nest record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-33: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B33_FILE = 'governance/living-garden-batch-33-use-2026-12-27.json';
const LG_B33_SHA = 'c1df8cb3de5a4bae51d4125e6f0d7a1fe885200427e1011d68f63104368954a5';
const LG_B33 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B33_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B33_SHA) return { error: 'Batch 33 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH33_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-27')
      return { error: 'Batch 33 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH33_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 33 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH33_CARDS.length) return { error: 'Batch 33 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 33 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-36: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_B36_FILE = 'governance/living-garden-batch-36-use-2026-12-27.json';
const LG_B36_SHA = '36083ba9b30a826cca63dc848f19309363d725a788da0dadb7343b11de4ce9ae';
const LG_B36 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B36_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B36_SHA) return { error: 'Batch 36 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH36_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-27')
      return { error: 'Batch 36 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH36_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 36 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH36_CARDS.length) return { error: 'Batch 36 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 36 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-31-LIVING-GARDEN-ROOMS-01: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS01_FILE = 'governance/living-garden-rooms-01-use-2026-12-31.json';
const LG_ROOMS01_SHA = '209a15ce6fa83114c5dfb184d573e18cdb07c2bca5d5ce3df27548eb2a19fc20';
const LG_ROOMS01 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS01_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS01_SHA) return { error: 'Rooms 01 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS01_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-31')
      return { error: 'Rooms 01 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS01_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 01 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS01_CARDS.length) return { error: 'Rooms 01 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 01 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-02: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS02_FILE = 'governance/living-garden-rooms-02-use-2027-01-01.json';
const LG_ROOMS02_SHA = 'dc6275ae0c72df585d16c30796710a5deefcc75210221dda11368ecbb294ff00';
const LG_ROOMS02 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS02_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS02_SHA) return { error: 'Rooms 02 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS02_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 02 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS02_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 02 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS02_CARDS.length) return { error: 'Rooms 02 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 02 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-06: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS06_FILE = 'governance/living-garden-rooms-06-use-2027-01-01.json';
const LG_ROOMS06_SHA = '58702eab680a5eb853034979c2459ac16071501f6750206779524bc1a486f07e';
const LG_ROOMS06 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS06_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS06_SHA) return { error: 'Rooms 06 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS06_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 06 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS06_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 06 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS06_CARDS.length) return { error: 'Rooms 06 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 06 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-07: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS07_FILE = 'governance/living-garden-rooms-07-use-2027-01-01.json';
const LG_ROOMS07_SHA = '507473b29b48431108898e24bb0d512927ca24a3e2d20bb5fd0077fd90d337f9';
const LG_ROOMS07 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS07_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS07_SHA) return { error: 'Rooms 07 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS07_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 07 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS07_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 07 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS07_CARDS.length) return { error: 'Rooms 07 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 07 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-08: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS08_FILE = 'governance/living-garden-rooms-08-use-2027-01-01.json';
const LG_ROOMS08_SHA = 'c05c54ecf7c75b995a1b494f27ef097ca253209ecc9fa2c77dc04bcf4ba9af0a';
const LG_ROOMS08 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS08_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS08_SHA) return { error: 'Rooms 08 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS08_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 08 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS08_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 08 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS08_CARDS.length) return { error: 'Rooms 08 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 08 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-09: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS09_FILE = 'governance/living-garden-rooms-09-use-2027-01-01.json';
const LG_ROOMS09_SHA = 'c998e7f735e97ff3c0130652429cd7073de6d00c0871fdc325aca71c8b6fee92';
const LG_ROOMS09 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS09_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS09_SHA) return { error: 'Rooms 09 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS09_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 09 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS09_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 09 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS09_CARDS.length) return { error: 'Rooms 09 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 09 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-10: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS10_FILE = 'governance/living-garden-rooms-10-use-2027-01-01.json';
const LG_ROOMS10_SHA = '015ecafb52892c7b3fd1c4afdd96119df6a164a26c6d376cade9041d3508b356';
const LG_ROOMS10 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS10_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS10_SHA) return { error: 'Rooms 10 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS10_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 10 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS10_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 10 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS10_CARDS.length) return { error: 'Rooms 10 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 10 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-11: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS11_FILE = 'governance/living-garden-rooms-11-use-2027-01-01.json';
const LG_ROOMS11_SHA = 'ef60ec5a10450c825ce19595da2932e227ddafbc03ac5f1544ee686b120a340e';
const LG_ROOMS11 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS11_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS11_SHA) return { error: 'Rooms 11 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS11_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 11 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS11_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 11 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS11_CARDS.length) return { error: 'Rooms 11 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 11 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-12: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS12_FILE = 'governance/living-garden-rooms-12-use-2027-01-02.json';
const LG_ROOMS12_SHA = '3874dc76c0a00ff73f6c45f4859173456722015826b766a1f1987061a3307752';
const LG_ROOMS12 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS12_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS12_SHA) return { error: 'Rooms 12 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS12_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-02')
      return { error: 'Rooms 12 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS12_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 12 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS12_CARDS.length) return { error: 'Rooms 12 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 12 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-13: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS13_FILE = 'governance/living-garden-rooms-13-use-2027-01-02.json';
const LG_ROOMS13_SHA = '3fbb14e9b879ee07caef1e60b28b9ed69edde1d8af043a1afe03fe417bad8405';
const LG_ROOMS13 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS13_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS13_SHA) return { error: 'Rooms 13 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS13_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-02')
      return { error: 'Rooms 13 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS13_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 13 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS13_CARDS.length) return { error: 'Rooms 13 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 13 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-14: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS14_FILE = 'governance/living-garden-rooms-14-use-2027-01-02.json';
const LG_ROOMS14_SHA = '15887a002bda35584bd3839dda626a0dc693dc130bcb4ce1bdc56bd5857f6128';
const LG_ROOMS14 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS14_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS14_SHA) return { error: 'Rooms 14 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS14_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-02')
      return { error: 'Rooms 14 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS14_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 14 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS14_CARDS.length) return { error: 'Rooms 14 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 14 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-03: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS03_FILE = 'governance/living-garden-rooms-03-use-2027-01-01.json';
const LG_ROOMS03_SHA = '80ff4060d071597691eed1ca1df2edd9bd9a592bc8a5c2d00faa8ed8fda1e9b5';
const LG_ROOMS03 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS03_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS03_SHA) return { error: 'Rooms 03 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS03_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 03 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS03_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 03 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS03_CARDS.length) return { error: 'Rooms 03 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 03 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-04: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS04_FILE = 'governance/living-garden-rooms-04-use-2027-01-01.json';
const LG_ROOMS04_SHA = '05a2865afafccb093db67686aa61d46ae3cae6a6eb8f18259a0e6a1ce149ec0d';
const LG_ROOMS04 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS04_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS04_SHA) return { error: 'Rooms 04 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS04_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 04 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS04_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 04 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS04_CARDS.length) return { error: 'Rooms 04 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 04 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-05: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_ROOMS05_FILE = 'governance/living-garden-rooms-05-use-2027-01-01.json';
const LG_ROOMS05_SHA = 'fdad6c1de96cf38fe05bc75b9ac43a888b34652c29330565734f04a444576409';
const LG_ROOMS05 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_ROOMS05_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_ROOMS05_SHA) return { error: 'Rooms 05 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_ROOMS05_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2027-01-01')
      return { error: 'Rooms 05 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_ROOMS05_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Rooms 05 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_ROOMS05_CARDS.length) return { error: 'Rooms 05 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Rooms 05 record unreadable (' + e.message + ')' }; }
})();
/* PN-FDR-2026-12-27-LIVING-GARDEN-SIGNATURE-36: pinned by SHA-256 and bound exactly as Batch 2 (lgUseBatch). */
const LG_SIG36_FILE = 'governance/living-garden-signature-36-use-2026-12-27.json';
const LG_SIG36_SHA = 'df3f7d36439b8324aca79306974f9881743182464948c297a528701040ab8775';
const LG_SIG36 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_SIG36_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_SIG36_SHA) return { error: 'Signature 36 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_SIG36_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-27')
      return { error: 'Signature 36 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_SIG36_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Signature 36 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_SIG36_CARDS.length) return { error: 'Signature 36 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Signature 36 record unreadable (' + e.message + ')' }; }
})();
const LG_B34_FILE = 'governance/living-garden-batch-34-use-2026-12-27.json';
const LG_B34_SHA = '07ad3bc855f4e766ced61785514ff6a8c8932b496cb4dc85abbc72b9f924c87d';
const LG_B34 = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_B34_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_B34_SHA) return { error: 'Batch 34 record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BATCH34_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-27')
      return { error: 'Batch 34 record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BATCH34_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `Batch 34 record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BATCH34_CARDS.length) return { error: 'Batch 34 record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'Batch 34 record unreadable (' + e.message + ')' }; }
})();
const LG_BIOBUILDS_FILE = 'governance/living-garden-biobuilds-exteriors-use-2026-12-29.json';
const LG_BIOBUILDS_SHA = 'd565a08915c6ffaef0b2aadc88803145aa4f90583b7bd1d700f62a603e260515';
const LG_BIOBUILDS = (() => {
  if (!LG_USE || LG_USE.absent || LG_USE.error || !LG_USE.data) return null;
  try {
    const raw = readFileSync(join(ROOT, LG_BIOBUILDS_FILE));
    if (createHash('sha256').update(raw).digest('hex') !== LG_BIOBUILDS_SHA) return { error: 'BIOBUILDS exteriors record does not match its pinned SHA-256' };
    const rec = JSON.parse(raw);
    if (rec.decision !== FOUNDER_LG_BIOBUILDS_DECISION || rec.page !== LG_PAGE || !/founder/.test(rec.approved_by || '') || rec.date !== '2026-12-29')
      return { error: 'BIOBUILDS exteriors record is not the pinned decision' };
    for (const i of rec.items) if (!FOUNDER_LG_BIOBUILDS_CARDS.some(c => c.asset === i.asset && c.sha256 === i.sha256 && c.product_id === i.atlas_product_id))
      return { error: `BIOBUILDS exteriors record names ${i.asset}, which the pinned cards do not` };
    if (rec.items.length !== FOUNDER_LG_BIOBUILDS_CARDS.length) return { error: 'BIOBUILDS exteriors record and pinned cards differ in number' };
    return { rec };
  } catch (e) { return { error: 'BIOBUILDS exteriors record unreadable (' + e.message + ')' }; }
})();
/* The same binding as lgUseB1, for a pinned batch record. */
const lgUseBatch = (B, r) => {
  if (!B || B.error || !r) return null;
  const it = B.rec.items.find(i => i.asset === r.asset);
  if (!it) return null;
  if (r.class !== 'AI_ILLUSTRATION' || r.sha256 !== it.sha256 || r.decision_ref !== B.rec.decision
      || r.atlas_product_id !== it.atlas_product_id || r.visible_caption !== it.visible_caption) return { ok: false, why: 'record differs from the approved use' };
  const src = x => ((x && x.img) || {}).src;
  const rooms = (LG_USE.data.products || []).filter(x => src(x) === r.asset);
  const homes = ((LG_USE.data.homes || {}).products || []).filter(x => src(x) === r.asset);
  const own = it.collection === 'homes' ? homes : rooms, other = it.collection === 'homes' ? rooms : homes;
  if (other.length) return { ok: false, why: 'shown outside its approved collection' };
  if (own.length !== 1 || own[0].id !== it.atlas_product_id) return { ok: false, why: 'not on exactly its own building' };
  if (own[0].img.kind !== 'ai' || own[0].img.caption !== it.visible_caption) return { ok: false, why: 'label or caption changed' };
  return { ok: true };
};

const shownPages = (asset) => {
  const out = new Set(found.get(asset) || []);
  for (const d of derivatives)
    if (d && d.derived_from && d.derived_from.asset === asset) for (const pg of (found.get(d.asset) || [])) out.add(pg);
  return out.size ? out : null;
};

/* STAGED COMPOSITES (H2, 20 Oct 2026). A locked composite whose provenance is
   recorded BEFORE it is published. It names no asset path, so it can never
   satisfy P1 for a file on a page: publishing it means moving it to records
   with an asset, where every P-check applies. Checked by P6 and P13. */
if (reg.staged_composites !== undefined && !Array.isArray(reg.staged_composites)) {
  refuse('the register has a staged_composites field that is not an array');
}
const staged = Array.isArray(reg.staged_composites) ? reg.staged_composites : [];

/* BRAND VECTOR DERIVATIVES (22 Oct 2026, founder-approved Atlas symbol C).
   A pure vector redrawn from brand artwork the register already holds, bound
   to each source's exact sha256. Like a derivative it inherits its sources'
   provenance state, declares nothing and is not counted in the backlog.
   Checked by P14. */
if (reg.brand_vector_derivatives !== undefined && !Array.isArray(reg.brand_vector_derivatives)) {
  refuse('the register has a brand_vector_derivatives field that is not an array');
}
const brandVectors = Array.isArray(reg.brand_vector_derivatives) ? reg.brand_vector_derivatives : [];
const brandSet = new Map();
for (const v of brandVectors) if (v && v.asset) brandSet.set(v.asset, v);

/* ── THE LICENSED-PHOTOGRAPHY EXCEPTION TO P6 AND P10 ──────────────────────
   Founder decision, H2, 20 Oct 2026 (approved in principle at the L6 audit):
   "a supplier name may sit beside the illustration ONLY as the required credit
   of a granted, modification-permitting photo record bound to that asset."

   P6 and P10 exist to stop an AI image passing as a real supplier's product.
   A composite that really does contain a supplier's photographed product,
   used with written permission to adapt it, is the one case where naming the
   supplier is the honest thing to do -- as a credit, and as nothing else.

   The exception is DERIVED, never claimed. A record qualifies only if every
   licensed_photographic_elements entry resolves to exactly one licence in
   image-adaptation-licences.json, ALL of them granted by the SAME organisation
   (22 Oct 2026: one composite may carry more than one written grant from one
   supplier -- TimberIN's hot-tub grant of 20 Oct and its sauna grant of 22 Oct --
   and every one of those licences is held to every rule below; a composite
   can never mix organisations) (NOT the rights manifest: a record there is
   a hot-link host grant and a supplier listing record, and this is neither),
   and each such licence:
     a. is a live grant in the gate's own vocabulary, not withdrawn;
     b. says modification_permitted === true and carries a required credit;
     c. points back at Atlas by its outreach ref and a PN-EVID evidence_ref;
     d. enumerates the element's source photograph BY SHA-256, with
        use 'adapted-into-composite' and bound_composite equal to this
        record's composite_id;
   and the composite_id is claimed by exactly one record or staged composite.
   The provenance register holds only the POINTER (organisation_code +
   atlas_permission_ref, as P4 does). It grants nothing: P11 still holds.

   What it relaxes, and only for the bound organisation:
     P6  a reference input that IS one of the bound source photographs (its
         url, or a string carrying its sha256); depicts_named_product may be
         true, because it truthfully is.
     P10 the organisation's name beside the asset, but only inside the exact
         required credit of EVERY bound licence -- and each of those credits
         must then be present.
   What it never relaxes: a prompt naming any supplier; any other
   organisation; any other reference input; depicts_named_organisation. */
/* 11 Nov 2026: the live-grant vocabulary and the grant-status rule come from the
   rights gate itself (validate-image-rights.js, loaded with require()), never
   from a second copy kept here: a hosted copy, a licence and an externally
   hosted image are judged by the same words. If the gate cannot be loaded,
   nothing can be shown to be live, so the guard refuses. */
let RIGHTS_GATE = null;
try { RIGHTS_GATE = createRequire(import.meta.url)(join(HERE, 'validate-image-rights.js')); }
catch (e) { refuse('the rights gate (validate-image-rights.js) could not be loaded for its grant rule: ' + e.message); }
if (!RIGHTS_GATE || typeof RIGHTS_GATE.grantStatus !== 'function' || !(RIGHTS_GATE.LIVE_GRANTS instanceof Set)) {
  refuse('the rights gate does not provide its grant rule (grantStatus, LIVE_GRANTS)');
}
const LIVE_GRANTS = [...RIGHTS_GATE.LIVE_GRANTS];
let licenceRows = [];
if (existsSync(LICENCES)) {
  try {
    const d = JSON.parse(readFileSync(LICENCES, 'utf8'));
    if (!Array.isArray(d.licences)) refuse('image-adaptation-licences.json has no licences array');
    licenceRows = d.licences;
  } catch (e) { refuse('image-adaptation-licences.json is not valid JSON: ' + e.message); }
}
let rightsRows = null;
function readRightsRows() {
  if (rightsRows !== null) return rightsRows;
  rightsRows = [];
  if (existsSync(RIGHTS)) {
    try {
      const d = JSON.parse(readFileSync(RIGHTS, 'utf8'));
      rightsRows = Array.isArray(d) ? d
        : (Object.values(d).find(v => Array.isArray(v) && v[0]
                                      && typeof v[0] === 'object') || []);
    } catch { rightsRows = []; }
  }
  return rightsRows;
}
const compositeClaims = new Map();
for (const r of [...records, ...staged]) {
  if (r && r.composite_id) compositeClaims.set(r.composite_id,
    (compositeClaims.get(r.composite_id) || 0) + 1);
}
/* -> { ok:true, row, rows, credits, sources:[{url, sha256}] } or { ok:false, why }
   row = the first bound licence; rows = every bound licence (same organisation). */
function licensedBinding(r) {
  const els = r && r.licensed_photographic_elements;
  if (els === undefined) return { ok: false, none: true, why: 'no licensed elements' };
  if (!Array.isArray(els) || !els.length) return { ok: false, why: 'licensed_photographic_elements is not a non-empty list' };
  if (!r.composite_id) return { ok: false, why: 'no composite_id to bind to' };
  if (compositeClaims.get(r.composite_id) !== 1) return { ok: false, why: `composite_id ${r.composite_id} is claimed ${compositeClaims.get(r.composite_id)} times` };
  const rows = licenceRows;
  let row = null;
  const rowsBound = [];
  const sources = [];
  for (const e of els) {
    const x = (e && e.rights_ref) || {};
    const hits = rows.filter(w => w.organisation_code && w.organisation_code === x.organisation_code
                                  && w.atlas_permission_ref === x.atlas_permission_ref);
    if (hits.length !== 1) return { ok: false, why: `rights_ref ${x.organisation_code}/${x.atlas_permission_ref} resolves to ${hits.length} licences` };
    if (row && hits[0].organisation_code !== row.organisation_code) return { ok: false, why: 'elements bind to licences of more than one organisation' };
    row = row || hits[0];
    const lic = hits[0];
    if (!rowsBound.includes(lic)) rowsBound.push(lic);
    const a = (lic.approved_assets || []).filter(s => s && s.sha256 && s.sha256 === e.source_sha256);
    if (a.length !== 1) return { ok: false, why: `source ${String(e.source_sha256).slice(0, 12)} is not enumerated once in the grant` };
    if (a[0].use !== 'adapted-into-composite') return { ok: false, why: `source ${a[0].id} is not granted for adaptation` };
    if (a[0].bound_composite !== r.composite_id) return { ok: false, why: `source ${a[0].id} is bound to ${a[0].bound_composite}, not ${r.composite_id}` };
    sources.push({ url: a[0].url, sha256: a[0].sha256 });
  }
  for (const lic of rowsBound) {
    const ref = lic.atlas_permission_ref;
    if (!LIVE_GRANTS.includes(lic.permission_outcome) || lic.withdrawal_effective_at) {
      return { ok: false, why: `the grant ${ref} is not live (${lic.permission_outcome}${lic.withdrawal_effective_at ? ', withdrawn' : ''})` };
    }
    if (lic.modification_permitted !== true) return { ok: false, why: `the grant ${ref} does not permit modification` };
    if (!lic.required_credit || !lic.organisation_name) return { ok: false, why: `the grant ${ref} carries no required credit` };
    if (lic.organisation_name !== row.organisation_name) return { ok: false, why: 'the bound licences name different organisations' };
    /* The licence file is PUBLIC (H2 founder review, 20 Oct 2026): it points
       back at Atlas by its outreach ref and a non-sensitive evidence_ref, never
       by correspondence identifiers. Both are still required. */
    if (!lic.atlas_permission_ref || !/^PN-EVID-[A-Z0-9-]+$/.test(String(lic.evidence_ref || ''))) {
      return { ok: false, why: `the grant ${ref} does not point back at Atlas and its evidence reference` };
    }
  }
  return { ok: true, row, rows: rowsBound, credits: rowsBound.map(l => String(l.required_credit)), sources };
}

console.log('\nIMAGE PROVENANCE GUARD · P1–P14');
console.log('='.repeat(74));
console.log(`  pages scanned        ${pages}`);
console.log(`  local images on them ${found.size}`);
console.log(`  declared records     ${records.length}`);
console.log(`  legacy undeclared    ${legacy.length}`);
console.log(`  derivatives          ${derivatives.length}  (not counted in the backlog)`);
console.log(`  staged composites    ${staged.length}  (locked, not published)`);
console.log(`  brand vectors        ${brandVectors.length}  (not counted in the backlog)`);
console.log('-'.repeat(74));

/* ── P1 · every local image on a published page is accounted for ──────── */
{
  /* THE RATCHET, AND THE WHOLE POINT OF THIS FILE. An image in neither the
     records nor the enumerated backlog is a NEW undeclared image, and it is
     refused. */
  const unaccounted = [...found.keys()]
    .filter(a => !byAsset.has(a) && !legacySet.has(a) && !derivSet.has(a) && !brandSet.has(a));
  unaccounted.length
    ? bad('P1 every local image on a published page is declared or enumerated',
          `${unaccounted.length} unaccounted: ${unaccounted.slice(0, 5).join(', ')}`)
    : ok('P1 every local image on a published page is declared or enumerated',
         `${found.size} checked`);
}

/* ── P2 · the hash binds the record to the bytes ──────────────────────── */
{
  /* A content-hash filename does not prevent a swap -- nothing recomputes
     it. Without this, a different image under a declared filename is
     invisible. */
  const wrong = [];
  for (const e of [...records, ...legacy]) {
    const p = join(ROOT, e.asset || '');
    if (!e.asset || !existsSync(p)) {
      if (e.asset && found.has(e.asset)) wrong.push(`${e.asset} (missing on disk)`);
      continue;
    }
    const h = createHash('sha256').update(readFileSync(p)).digest('hex');
    if (h !== e.sha256) wrong.push(`${e.asset} (${String(e.sha256).slice(0, 12)} != ${h.slice(0, 12)})`);
  }
  wrong.length
    ? bad('P2 every record’s sha256 matches the file on disk',
          `${wrong.length}: ${wrong.slice(0, 3).join('; ')}`)
    : ok('P2 every record’s sha256 matches the file on disk',
         `${records.length + legacy.length} hashed`);
}

/* ── P3 · the class vocabulary is closed ──────────────────────────────── */
{
  const badClass = records.filter(r => !ASSET_CLASSES.includes(r.class));
  const noImageAsClass = records.filter(r => r.class === 'NO_IMAGE');
  (!badClass.length && !noImageAsClass.length)
    ? ok('P3 every record carries a recognised asset class, and NO_IMAGE is '
         + 'not one of them')
    : bad('P3 every record carries a recognised asset class',
          `unrecognised=${badClass.length} NO_IMAGE-as-class=${noImageAsClass.length}`);
}

/* ── P4 · a SUPPLIER_IMAGE resolves to a live grant ───────────────────── */
{
  /* Routed through the EXISTING rights manifest's own vocabulary. This guard
     does not invent a second rights rule; it checks that the pointer lands
     on a row the rights gate already recognises.

     STRENGTHENED 11 Nov 2026 (founder brief, after the first hosted supplier
     images, NOOK Prefab): resolving to a row is not enough, because the
     rights gate never sees a local file. A hosted supplier image is accepted
     only while its ONE resolving row is a live grant that covers hosting:
       - live by the rights gate's OWN rule, grantStatus() (11 Nov 2026: one
         rule for hosted and externally hosted images): a recognised live
         outcome, no withdrawal, and no expired or malformed expiry
         (permission_expires_on / permission.expires_on);
       - public_visibility is PUBLISHABLE (the publication gate's derivation:
         permission state, 'feature' scope, review state);
       - permission.state is GRANTED and permission.scope includes both
         'imagery' and 'hosting' -- permission to show a supplier's images
         from its own site is not permission for PlotNua to host copies;
       - a hosted supplier VISUALISATION needs a grant that explicitly covers
         visualisations: 'label-visualisations' among permission.conditions
         (11 Nov 2026). A photograph needs no such condition. P4b separately
         keeps each image's Photograph / Visualisation label consistent.
     Nothing here grants anything (P11): every value is read from the row. */
  const sup = records.filter(r => r.class === 'SUPPLIER_IMAGE');
  if (!sup.length) {
    ok('P4 a SUPPLIER_IMAGE row resolves to a live grant',
       'no SUPPLIER_IMAGE rows yet; the check is live and has nothing to test');
  } else if (!existsSync(RIGHTS)) {
    bad('P4 a SUPPLIER_IMAGE row resolves to a live grant',
        'the rights manifest is missing, so the pointer cannot be resolved');
  } else {
    let rows = [];
    try {
      const d = JSON.parse(readFileSync(RIGHTS, 'utf8'));
      rows = Array.isArray(d) ? d
        : (Object.values(d).find(v => Array.isArray(v) && v[0]
                                      && typeof v[0] === 'object') || []);
    } catch { /* handled below */ }
    const today = new Date().toISOString().slice(0, 10);
    const why = new Map();      // asset -> first reason
    for (const r of sup) {
      const x = r.rights_ref || {};
      const hits = rows.filter(w => w.organisation_code && w.organisation_code === x.organisation_code
                                    && w.atlas_permission_ref === x.atlas_permission_ref);
      const fail = m => { if (!why.has(r.asset)) why.set(r.asset, m); };
      if (hits.length !== 1) { fail(`resolves to ${hits.length} grant rows`); continue; }
      const w = hits[0];
      const perm = (w.permission && typeof w.permission === 'object') ? w.permission : {};
      const scope = Array.isArray(perm.scope) ? perm.scope : [];
      const cond = Array.isArray(perm.conditions) ? perm.conditions : [];
      const status = RIGHTS_GATE.grantStatus(w, today);
      if (!status.live) fail(`grant is not live (${status.why})`);
      else if (w.public_visibility !== 'PUBLISHABLE') fail(`grant is not publishable (${w.public_visibility || 'no public_visibility'})`);
      else if (perm.state !== 'GRANTED') fail(`permission state is ${perm.state || 'missing'}`);
      else if (!scope.includes('imagery') || !scope.includes('hosting')) {
        const grant = w.wanderlust_supplied_media;
        const prefix = 'assets/suppliers/biobuilds/wanderlust/';
        const page = 'discovery-living-in-the-garden.html';
        const filename = r.asset.slice(prefix.length);
        const file = grant?.files?.find(entry => entry.filename === filename);
        const label = file?.kind === 'One-bedroom floor plan' ? 'Floor plan' : 'Photograph';
        const pages = found.get(r.asset);
        const permitted = grant?.product_code === 'PROD-000523'
          && grant.scope?.includes('plotnua.ie publication')
          && w.organisation_code === 'ORG-000153'
          && r.asset.startsWith(prefix)
          && file?.sha256 === r.sha256
          && r.supplier_label === label
          && pages?.size === 1 && pages.has(page);
        if (!permitted) { fail('permission scope does not cover hosting the imagery'); continue; }
        const body = readFileSync(join(ROOT, page), 'utf8').replace(/<!--[\s\S]*?-->/g, ' ');
        const figures = [...body.matchAll(/<figure\b[\s\S]*?<\/figure>/gi)].map(match => match[0]);
        const uses = figures.filter(figure => figure.includes('src="/' + r.asset + '"'));
        const credit = label === 'Floor plan' ? 'Plan: BIOBUILDS' : grant.photo_credit;
        if (uses.length !== 1 || !uses[0].includes('<a href="' + grant.credit_url + '">' + credit + '</a>')) {
          fail('Wanderlust asset must appear once with its linked BIOBUILDS credit');
        }
      }
      else if (r.supplier_label === 'Visualisation' && !cond.includes('label-visualisations'))
        fail('the grant does not cover supplier visualisations (no label-visualisations condition)');
      /* 19 Nov 2026 (founder brief, Hang-It): a supplier's LOGO is its trade mark, a different permission from its
         photographs. A hosted copy labelled 'Logo' is accepted only when the grant names it: 'logo' in
         permission.scope. Photographs and visualisations are unaffected. */
      else if (r.supplier_label === 'Logo' && !scope.includes('logo'))
        fail("the grant does not cover the supplier's logo (no 'logo' in permission.scope)");
    }
    const broken = [...why.entries()];
    broken.length
      ? bad('P4 a SUPPLIER_IMAGE row resolves to a live grant',
            `${broken.length} refused: ${broken.slice(0, 3).map(([a, m]) => a + ' (' + m + ')').join('; ')}`)
      : ok('P4 a SUPPLIER_IMAGE row resolves to a live grant',
           `${sup.length} checked: live, unexpired, publishable, hosting in scope, visualisations covered`);
  }
}

/* ── P4b · a hosted supplier image keeps its Photograph / Visualisation label ── */
{
  /* 11 Nov 2026. A supplier's photograph and a supplier's visualisation are
     different claims. Each SUPPLIER_IMAGE record carries supplier_label
     ('Photograph' or 'Visualisation'), and wherever a page shows the asset
     in an <img> or <picture>, that element carries the same label in
     data-kind. A missing or contradicting label fails. (A share-image meta
     tag is not a shown image and is not checked here.) */
  const sup = records.filter(r => r.class === 'SUPPLIER_IMAGE');
  const LABELS = ['Photograph', 'Visualisation', 'Logo'];   // 'Logo' added 19 Nov 2026 (P4 requires 'logo' in the grant's scope)
  const problems = [];
  const bodies = new Map();
  const bodyOf = page => {
    if (!bodies.has(page)) {
      let b = '';
      try { b = readFileSync(join(ROOT, page), 'utf8').replace(/<!--[\s\S]*?-->/g, ' '); } catch { b = ''; }
      bodies.set(page, b);
    }
    return bodies.get(page);
  };
  for (const r of sup) {
    if (!LABELS.includes(r.supplier_label) && !(r.supplier_label === 'Floor plan'
        && r.asset === 'assets/suppliers/biobuilds/wanderlust/BIOBUILDS-Wanderlust-48-plan-1-bedroom.png')) { problems.push(`${r.asset}: supplier_label ${JSON.stringify(r.supplier_label)}`); continue; }
    for (const page of found.get(r.asset) || []) {
      const body = bodyOf(page);
      // the page names the file relative to itself (a page in plotart/ writes assets/... for plotart/assets/...)
      const pdir = page.includes('/') ? page.slice(0, page.lastIndexOf('/') + 1) : '';
      const rel = pdir && r.asset.startsWith(pdir) ? r.asset.slice(pdir.length) : null;
      const blocks = [...body.matchAll(/<picture\b[\s\S]*?<\/picture>|<img\b[^>]*>/gi)].map(m => m[0])
        .filter(b => b.includes(r.asset) || (rel && new RegExp('["\'\\s,]' + rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(["\'\\s,]|$)').test(b)));
      for (const b of blocks) {
        const kinds = [...b.matchAll(/\bdata-kind\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
        if (!kinds.length) problems.push(`${r.asset} on ${page}: no data-kind label`);
        else if (kinds.some(k => k !== r.supplier_label)) problems.push(`${r.asset} on ${page}: shown as ${kinds.join('/')}, recorded as ${r.supplier_label}`);
      }
    }
  }
  !sup.length
    ? ok('P4b a hosted supplier image keeps its Photograph / Visualisation label', 'no SUPPLIER_IMAGE rows yet')
    : problems.length
      ? bad('P4b a hosted supplier image keeps its Photograph / Visualisation label', `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
      : ok('P4b a hosted supplier image keeps its Photograph / Visualisation label', `${sup.length} checked`);
}

/* ── P5 · an AI_ILLUSTRATION is fully declared ────────────────────────── */
{
  const ai = records.filter(r => r.class === 'AI_ILLUSTRATION');
  const problems = [];
  for (const r of ai) {
    const g = r.generated || {};
    if (!g.tool) problems.push(`${r.asset}: no tool`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(g.date || ''))) problems.push(`${r.asset}: no date`);
    const FA = attestedFor(r.sha256);
    const pinned = !!FA;
    /* GOVERNANCE 2.0 (founder directive, 30 Oct 2026, Rule 2): an AI illustration may be declared from
       VERIFIABLE METADATA without a founder signature or a pin. The origin must be proved by the file
       itself: its own bytes carry a C2PA manifest whose digital source type is trainedAlgorithmicMedia
       (checked here, not trusted from JSON). Unknowns stay unknown: prompt_status UNAVAILABLE and a
       reference_disclosure; never an invented prompt or an empty reference list. */
    const origin = r.origin || null;
    if (origin && origin.basis === 'C2PA_EMBEDDED') {
      let bytes = null;
      try { bytes = readFileSync(join(ROOT, r.asset)); } catch { /* missing: P2 reports it */ }
      if (!bytes || !bytes.includes(Buffer.from('jumdc2pa')) || !bytes.includes(Buffer.from('trainedAlgorithmicMedia')))
        problems.push(`${r.asset}: origin C2PA_EMBEDDED, but the file carries no AI-generation credential`);
      if (!String(origin.evidence || '').trim()) problems.push(`${r.asset}: origin has no evidence summary`);
      if ('prompt' in r || 'reference_inputs' in r) problems.push(`${r.asset}: metadata record also claims a prompt or reference_inputs`);
      if (r.prompt_status !== 'UNAVAILABLE') problems.push(`${r.asset}: prompt_status is not UNAVAILABLE`);
      const rd = r.reference_disclosure || {};
      const rdOk = ['UNCERTAIN', 'CREDENTIALED'].includes(rd.status) || (rd.status === 'FOUNDER_STATED' && founderCardException(r));
      if (!rdOk || !rd.statement) problems.push(`${r.asset}: references not disclosed`);
      if ([FOUNDER_EXCEPTION_CABIN17.decision, FOUNDER_MODERN_CARD_DECISION].includes(r.decision_ref) && !founderCardException(r))
        problems.push(`${r.asset}: claims ${r.decision_ref} but does not match its pinned file, product, surface, caption, reference or permission status`);
      continue;
    }
    if (origin) { problems.push(`${r.asset}: unknown origin basis ${origin.basis}`); continue; }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-PROMPT-UNAVAILABLE-3: exactly three pinned files, all of it or none of it. A record
       that claims the decision but matches no pinned card fails; a pinned card is held to every term of the decision. */
    if (r.decision_ref === FOUNDER_LG_PROMPT_UNAVAILABLE_DECISION) {
      const PU = promptUnavailableCard(r);
      if (!PU) { problems.push(`${r.asset}: claims ${FOUNDER_LG_PROMPT_UNAVAILABLE_DECISION} but is not one of its three pinned files`); continue; }
      const o = r.original || {}, c = o.c2pa || {};
      if ('prompt' in r) problems.push(`${r.asset}: the prompt is unavailable, so the record must not carry one`);
      if (r.prompt_status !== 'UNAVAILABLE' || !/unrecoverable/i.test(String(r.prompt_unavailable_statement || '')))
        problems.push(`${r.asset}: prompt_status UNAVAILABLE and the founder's statement are required`);
      if (!Array.isArray(r.reference_inputs) || r.reference_inputs.length) problems.push(`${r.asset}: reference_inputs must be []`);
      if (o.sha256 !== PU.original_sha256 || c.issuer !== 'OpenAI OpCo, LLC' || c.signed !== PU.c2pa_signed
          || c.digital_source_type !== 'trainedAlgorithmicMedia' || c.ingredients !== 0 || c.validation !== 'Valid')
        problems.push(`${r.asset}: the original's C2PA credential does not match its pin`);
      if (!founderCardException(r)) problems.push(`${r.asset}: does not match its pinned product, surface, caption, original or permission status`);
      const hr = r.human_review || {};
      if (!hr.reviewer || !hr.date || !hr.attests) problems.push(`${r.asset}: no named human review`);
      continue;
    }
    const attestedForm = 'prompt_status' in r || 'reference_disclosure' in r || 'resemblance_review' in r;
    if (pinned || attestedForm) {
      /* The one-image exception: all of it, or none of it. */
      const rd = r.reference_disclosure || {}, rv = r.resemblance_review || {};
      if (!pinned) problems.push(`${r.asset}: founder-attested form on an image outside ${FOUNDER_ATTESTED_ALL.map(x => x.decision).join(' / ')}`);
      if (pinned && !String(r.decision_ref || '').includes(FA.decision)) problems.push(`${r.asset}: no ${FA.decision}`);
      if ('prompt' in r || 'reference_inputs' in r) problems.push(`${r.asset}: attested record also claims a prompt or reference_inputs`);
      if (r.prompt_status !== 'UNAVAILABLE') problems.push(`${r.asset}: prompt_status is not UNAVAILABLE`);
      if (rd.status !== 'UNCERTAIN' || !rd.statement || !rd.evidence) problems.push(`${r.asset}: reference uncertainty not disclosed`);
      if (!rv.date || !rv.compared_against || !rv.verdict || !(rv.findings || []).length) problems.push(`${r.asset}: no resemblance review`);
      if (pinned && JSON.stringify(r.permitted_surfaces) !== JSON.stringify(FA.surfaces)) problems.push(`${r.asset}: attested image outside its decision's surface (${FA.surfaces.join(', ')})`);
    } else {
      if (!r.prompt || !String(r.prompt).trim()) problems.push(`${r.asset}: no prompt`);
      /* An ABSENT reference_inputs is indistinguishable from an unanswered
         question. An empty array is an assertion that nothing was fed in. */
      if (!Array.isArray(r.reference_inputs)) problems.push(`${r.asset}: reference_inputs absent, not []`);
    }
    if (ORIGINAL_CONCEPT_DECISIONS.includes(r.decision_ref) && founderCardException(r)) continue;
    const hr = r.human_review || {};
    if (!hr.reviewer || !hr.date || !hr.attests) problems.push(`${r.asset}: no named human review`);
  }
  (ai.length && !problems.length) ? ok('P5 every AI_ILLUSTRATION is fully declared', `${ai.length} checked`)
    : problems.length ? bad('P5 every AI_ILLUSTRATION is fully declared',
                            `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
    : ok('P5 every AI_ILLUSTRATION is fully declared',
         'no AI_ILLUSTRATION rows yet; the check is live and has nothing to test');
}

/* ── P5b · an ILLUSTRATION_VERIFIED_NOT_AI is fully declared (26 Oct 2026) ── */
{
  const na = records.filter(r => r.class === 'ILLUSTRATION_VERIFIED_NOT_AI');
  const problems = [];
  for (const r of na) {
    const g = r.generated || {};
    if (!g.tool || /chatgpt|dall|midjourney|gemini|imagen|flux|stable diffusion|firefly|sora/i.test(g.tool)) problems.push(`${r.asset}: no tool, or a generative tool`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(g.date || ''))) problems.push(`${r.asset}: no date`);
    if (!g.method) problems.push(`${r.asset}: no method record`);
    if ('prompt' in r || 'reference_inputs' in r) problems.push(`${r.asset}: a non-AI record claims a prompt`);
    const hr = r.human_review || {};
    if (!hr.reviewer || !hr.date || !hr.attests) problems.push(`${r.asset}: no named human review`);
  }
  problems.length ? bad('P5b every ILLUSTRATION_VERIFIED_NOT_AI is fully declared', `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
    : ok('P5b every ILLUSTRATION_VERIFIED_NOT_AI is fully declared', na.length ? `${na.length} checked` : 'none recorded; the check is live');
}

/* ── P5c · a FOUNDER_ORIGINAL_ARTWORK is fully declared (29 Oct 2026) ── */
{
  const fo = records.filter(r => r.class === 'FOUNDER_ORIGINAL_ARTWORK');
  const problems = [];
  for (const r of fo) {
    const a = r.artwork || {};
    if (!a.creator || !a.owner || !a.medium_note) problems.push(`${r.asset}: no creator, owner or description of the artwork`);
    const ph = r.photograph || {};
    if (!ph.photographer) problems.push(`${r.asset}: photographer not recorded (use "NOT YET CONFIRMED" until confirmed)`);
    if (!Array.isArray(ph.processing) || !ph.processing.length) problems.push(`${r.asset}: no processing record`);
    if ('prompt' in r || 'reference_inputs' in r || /chatgpt|dall|midjourney|gemini|imagen|flux|stable diffusion|firefly|sora/i.test(JSON.stringify(ph))) problems.push(`${r.asset}: a founder artwork record names a generative tool or prompt`);
    if (!r.credit) problems.push(`${r.asset}: no visible credit`);
    const hr = r.human_review || {};
    if (!hr.reviewer || !hr.date || !hr.attests) problems.push(`${r.asset}: no owner attestation`);
    if (!Array.isArray(r.permitted_surfaces) || !r.permitted_surfaces.length) problems.push(`${r.asset}: no permitted_surfaces`);
  }
  problems.length ? bad('P5c every FOUNDER_ORIGINAL_ARTWORK is fully declared', `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
    : ok('P5c every FOUNDER_ORIGINAL_ARTWORK is fully declared', fo.length ? `${fo.length} checked` : 'none recorded; the check is live');
}

/* ── P5d · an ARTIST_SUPPLIED_ARTWORK is fully declared (29 Oct 2026) ── */
{
  const ar = records.filter(r => r.class === 'ARTIST_SUPPLIED_ARTWORK');
  const problems = [];
  for (const r of ar) {
    const slug = String(r.artist_slug || '');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+){0,6}$/.test(slug)) problems.push(`${r.asset}: no valid artist slug`);
    else if (!String(r.asset).startsWith(`plotart/artists/${slug}/img/`)) problems.push(`${r.asset}: not inside its artist's gallery folder`);
    if (!['artwork', 'portrait'].includes(r.subject)) problems.push(`${r.asset}: subject must be artwork or portrait`);
    if (r.subject === 'artwork' && !r.work_slug) problems.push(`${r.asset}: an artwork image names no artwork`);
    if (!ARTIST_LICENCE_VERSIONS.includes(r.licence_version)) problems.push(`${r.asset}: no accepted Gallery Publication and Image Licence version`);
    if (!r.permission_ref) problems.push(`${r.asset}: no permission reference`);
    if (!['self', 'other_with_permission'].includes(r.photographer)) problems.push(`${r.asset}: who took the photograph is not declared`);
    if (r.photographer === 'other_with_permission' && !r.photo_credit) problems.push(`${r.asset}: a photographer's permission without a credit`);
    if (!['none', 'assisted', 'generated'].includes(r.ai_involvement)) problems.push(`${r.asset}: no AI declaration`);
    if (!/^[0-9a-f]{64}$/.test(String(r.source_sha256 || ''))) problems.push(`${r.asset}: no source fingerprint`);
    if (!Array.isArray(r.processing) || !r.processing.some(x => /metadata removed/.test(x))) problems.push(`${r.asset}: no record that metadata was removed`);
    if ('prompt' in r || 'reference_inputs' in r) problems.push(`${r.asset}: an artist image record carries a prompt`);
    if (/@|\+?\d[\d ]{8,}\d/.test(JSON.stringify({c: r.photo_credit, p: r.permission_ref, s: slug}))) problems.push(`${r.asset}: personal contact details in a public record`);
    if (!Array.isArray(r.permitted_surfaces) || !r.permitted_surfaces.length || r.permitted_surfaces.some(x => !/^plotart-/.test(x))) problems.push(`${r.asset}: artist images are permitted on PlotArt gallery surfaces only`);
  }
  problems.length ? bad('P5d every ARTIST_SUPPLIED_ARTWORK is fully declared', `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
    : ok('P5d every ARTIST_SUPPLIED_ARTWORK is fully declared', ar.length ? `${ar.length} checked` : 'none recorded; the check is live');
}

/* ── P5e · a BRAND_MARK is fully declared (31 Oct 2026) ── */
{
  const bm = records.filter(r => r.class === 'BRAND_MARK');
  const problems = [];
  for (const r of bm) {
    const b = r.brand || {}, o = r.origin || {};
    if (!b.name || !/^[0-9a-f]{64}$/.test(String(b.master_sha256 || ''))) problems.push(`${r.asset}: no brand name or master fingerprint`);
    if (!o.method || !/^\d{4}-\d{2}-\d{2}$/.test(String(o.date || ''))) problems.push(`${r.asset}: origin (how and when the master was made) not recorded`);
    if (/generated|ai/i.test(String(o.method)) && !o.c2pa_evidence) problems.push(`${r.asset}: an AI-made master without its content-credential evidence`);
    if (!Array.isArray(r.processing) || !r.processing.length) problems.push(`${r.asset}: no processing record`);
    const hr = r.human_review || {};
    if (!hr.reviewer || !hr.date || !hr.attests) problems.push(`${r.asset}: no founder approval`);
    if (!Array.isArray(r.permitted_surfaces) || !r.permitted_surfaces.length || r.permitted_surfaces.some(x => x !== 'brand')) problems.push(`${r.asset}: brand marks are permitted on brand surfaces only`);
    if (!String(r.asset).startsWith('assets/brand/') && !String(r.asset).startsWith('assets/og/')) problems.push(`${r.asset}: a brand mark lives in assets/brand/ or assets/og/`);
  }
  problems.length ? bad('P5e every BRAND_MARK is fully declared', `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
    : ok('P5e every BRAND_MARK is fully declared', bm.length ? `${bm.length} checked` : 'none recorded; the check is live');
}

/* ── P6 · anti-laundering ─────────────────────────────────────────────── */
{
  /* THE ONE ANTI-LAUNDERING CONTROL THAT CAN BE MECHANISED, and it is worth
     being precise about what it buys. It cannot look at two pictures and
     judge resemblance -- no check here can. What it does is make INTENT
     reviewable: a prompt naming a supplier, an organisation or a product is
     refused, and reference_inputs turns "did you feed it their photograph?"
     from an unanswerable question into a recorded assertion a named person
     signed. The resemblance judgement stays human, and P5 requires that the
     human attestation exists. It cannot require that it is true. */
  /* Staged composites are held to the same rule as published records. */
  const ai = [...records, ...staged].filter(r => r.class === 'AI_ILLUSTRATION');
  const orgs = new Set();
  /* An enumerated supplier photograph, by url or sha256, is a supplier
     reference input wherever it is hosted (H2: TimberIN's photographs live on
     woodenhottubsale.co.uk, which is not its permitted_domain). */
  const supplierPhotos = [];
  for (const r of [...readRightsRows(), ...licenceRows]) {
    if (r.organisation_name) orgs.add(String(r.organisation_name).toLowerCase());
    if (r.permitted_domain) orgs.add(String(r.permitted_domain).toLowerCase());
    if (r.organisation_domain) orgs.add(String(r.organisation_domain).toLowerCase());
    for (const a of (Array.isArray(r.approved_assets) ? r.approved_assets : [])) {
      if (a && a.url) supplierPhotos.push(String(a.url).toLowerCase());
      if (a && a.sha256) supplierPhotos.push(String(a.sha256).toLowerCase());
    }
  }
  const problems = [];
  for (const r of ai) {
    const id = r.asset || r.composite_id;
    const b = licensedBinding(r);
    if (!b.ok && !b.none) problems.push(`${id}: licensed-photography binding fails: ${b.why}`);
    const boundOrg = b.ok ? new Set([String(b.row.organisation_name).toLowerCase(),
                                     String(b.row.organisation_domain || '').toLowerCase()]) : new Set();
    const boundSrc = b.ok ? b.sources.flatMap(s => [String(s.url || '').toLowerCase(),
                                                    String(s.sha256).toLowerCase()]).filter(Boolean) : [];
    /* The attested form's free text is held to the same rule as a prompt. */
    const prompt = [r.prompt, r.creative_direction_reconstructed, r.reference_disclosure, r.resemblance_review]
      .filter(Boolean).map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ').toLowerCase()
      // PlotArt's own exact calculator CTA is a destination, not a supplier reference.
      // Keep supplier names, every reference input and lookalike URLs subject to P6.
      .replace(/(^|[\s"'(])(?:https?:\/\/)?plotnua\.ie\/plotart\/art-size-calculator\.html(?=$|[\s"',)])/g, '$1[own calculator link]');
    const card = founderCardException(r);
    const excOrg = card?.organisation.toLowerCase();
    // Exactly the approved six crops come from the same labelled generation sheet.
    const energySheetNames = card?.decision === ENERGY_DISCOVERY_REVAMP
      && card.original_sha256 === 'daf27285aeafdad35ce8eb9653f2d0b65e3b9b5e82b36557dd02d3638f85abb3'
      && r.original?.sha256 === card.original_sha256
      ? new Set(['pinergy', 'solar nrg', 'electric ireland superhomes', 'eurotech renewables', 'ohme', 'myenergi']) : new Set();
    for (const o of orgs) {
      if (o === excOrg || energySheetNames.has(o)) continue;
      if (o.length > 3 && prompt.includes(o)) {
        problems.push(`${id}: prompt names ${o}`);          // never excepted
      }
    }
    for (const src of (r.reference_inputs || [])) {
      const s = String(src).toLowerCase();
      /* Excepted ONLY if the input is itself one of the bound photographs. */
      const isBound = boundSrc.some(x => s === x || (x.length === 64 && s.includes(x)));
      for (const o of orgs) {
        if (o.includes('.') && s.includes(o) && !(isBound && boundOrg.has(o))) {
          problems.push(`${id}: reference input from ${o}`);
        }
      }
      if (!isBound && supplierPhotos.some(x => s.includes(x))) {
        problems.push(`${id}: reference input is an enumerated supplier photograph`);
      }
    }
    if (r.depicts_named_product !== false && !(b.ok && r.depicts_named_product === true)
        && !(founderCardException(r) && r.depicts_named_product === true)) {
      problems.push(`${id}: depicts_named_product not false`);
    }
    if (r.depicts_named_organisation !== false) problems.push(`${id}: depicts_named_organisation not false`);
  }
  const note = orgs.size
    ? `${orgs.size} organisation names and domains checked`
    : 'NO organisation list could be read, so prompts were not checked';
  if (!orgs.size && ai.length) {
    bad('P6 no AI prompt or reference input names a supplier', note);
  } else {
    problems.length
      ? bad('P6 no AI prompt or reference input names a supplier',
            `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
      : ok('P6 no AI prompt or reference input names a supplier', note);
  }
}

/* ── P7 · AI illustrations never reach a product card ─────────────────── */
{
  const ai = records.filter(r => r.class === 'AI_ILLUSTRATION');
  const problems = [];
  for (const r of ai) {
    const s = r.permitted_surfaces;
    if (!Array.isArray(s) || !s.length) { problems.push(`${r.asset}: no permitted_surfaces`); continue; }
    for (const surface of s) {
      /* product-card stays OUT of the vocabulary; only the pinned founder exception may name it. */
      if (surface === 'product-card' && founderCardException(r)) continue;
      if (!PERMITTED_SURFACES.includes(surface)) {
        problems.push(`${r.asset}: ${surface} is not a permitted surface`);
      }
    }
  }
  const hfaRoom = 'assets/disc023/img/art-room-possible.webp';
  const plotartRoom = 'plotart/assets/living/plotart-living-gallery-colin-macaulay-artwork.webp';
  for (const r of ai.filter(record => FOUNDER_ATTESTED_PLOTART_LG.sha256.has(record.sha256))) {
    const pages = [...(shownPages(r.asset) || [])];
    if (r.asset === hfaRoom && pages.length === 1 && pages[0] === 'discovery-a-home-for-art.html') continue;
    if (r.asset === plotartRoom && pages.length && pages.every(page => page.startsWith('plotart/'))) continue;
    problems.push(`${r.asset}: the Living Gallery room is outside its approved placements`);
  }
  const cardIsAvailable = PERMITTED_SURFACES.includes('product-card');
  (!problems.length && !cardIsAvailable)
    ? ok('P7 product-card is not an available surface, and every AI surface '
         + 'is recognised', `${PERMITTED_SURFACES.length} surfaces`)
    : bad('P7 product-card is not an available surface',
          `cardAvailable=${cardIsAvailable} problems=${problems.length}`);
}

/* H3 (20 Oct 2026): the labels of a LICENSED PHOTOGRAPHIC COMPOSITE. Such an
   image is not only AI-generated, so the generic AI label would understate it.
   Its record carries a visible caption and an accessible disclosure, and they
   qualify only if, against the licence the record is bound to:
     - the caption contains the required credit of EVERY bound licence exactly
       and says it is an illustration;
     - the disclosure says "AI-generated", says photography, names the
       licensed organisation, and is no longer than 200 characters.
   Returns { ok, caption, disclosure } or { ok:false, why }. */
function compositeLabels(r, b) {
  const cap = String(r.visible_caption || ''), dis = String(r.accessible_disclosure || '');
  if (!cap || !dis) return { ok: false, why: 'no visible_caption and accessible_disclosure' };
  for (const c of b.credits) if (!cap.includes(c)) return { ok: false, why: `the caption does not carry the exact credit "${c}"` };
  if (!/illustrat/i.test(cap)) return { ok: false, why: 'the caption does not say it is an illustration' };
  if (!dis.includes('AI-generated') || !/photograph/i.test(dis) || !dis.includes(String(b.row.organisation_name))) {
    return { ok: false, why: 'the disclosure does not say AI-generated, photography and whose' };
  }
  if (dis.length > 200) return { ok: false, why: 'the disclosure is longer than 200 characters' };
  return { ok: true, caption: cap, disclosure: dis };
}
const pageText = html => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

/* A Discovery's standalone supplier gallery keeps the original approval.
   Only these exact destinations are included; card and label checks still apply. */
function approvedDiscoveryGalleryPage(page, card) {
  if (!card) return false;
  if (page === card.page) return true;
  switch (card.decision) {
    case DRIVEWAY_DISCOVERY_REVAMP:
      return page === 'discovery-hidden-cars-suppliers-and-projects.html';
    case SELF_BUILD_DISCOVERY_REVAMP:
      return page === 'discovery-the-home-you-build-suppliers-and-projects.html';
    case POOL_DISCOVERY_REVAMP:
      return card.product_key !== 'possible' && page === 'discovery-underground-swimming-pool-suppliers-and-projects.html';
    case FOUNDER_ABOVE_IMAGES_DECISION:
    case FOUNDER_ABOVE_WOODEVER.decision:
      return page === 'discovery-above-and-beyond-raised-playhouses.html';
    default:
      return false;
  }
}

/* ── P8 · a declared AI illustration carries its visible label ────────── */
{
  /* The founder held the page captions back until records exist. So this
     check is LIVE and currently has nothing to assert -- and it says so,
     rather than passing quietly as though it had verified something. */
  const ai = records.filter(r => r.class === 'AI_ILLUSTRATION');
  const expected = (reg.labels || {}).AI_ILLUSTRATION;
  if (!expected) {
    bad('P8 a declared AI illustration carries its approved label',
        'the register declares no AI_ILLUSTRATION label');
  } else if (!ai.length) {
    ok('P8 a declared AI illustration carries its approved label',
       'no AI_ILLUSTRATION rows yet, so no caption is due; the check is live');
  } else {
    const missing = [];
    for (const r of ai) {
      const onPages = shownPages(r.asset);
      if (!onPages) continue;              // declared but not published: fine
      /* H3: a licensed photographic composite carries its own two labels
         instead; the generic AI label alone is not enough for it. */
      const b = licensedBinding(r);
      if (!b.none) {
        if (!b.ok) { missing.push(`${r.asset}: licensed binding fails (${b.why})`); continue; }
        const lab = compositeLabels(r, b);
        if (!lab.ok) { missing.push(`${r.asset}: ${lab.why}`); continue; }
        for (const page of onPages) {
          const text = pageText(readFileSync(join(ROOT, page), 'utf8'));
          if (!text.includes(lab.caption)) missing.push(`${r.asset} on ${page}: visible caption missing`);
          if (!text.includes(lab.disclosure)) missing.push(`${r.asset} on ${page}: accessible disclosure missing`);
        }
        continue;
      }
      /* The caption exceptions (PN-FDR-2026-10-30-FOUNDER-PORTRAIT-CAPTION; PN-FDR-2026-12-03-OAFE-POSTER-CAPTION): only an image whose SHA-256 is
         pinned to a decision that grants it, whose record names that same decision, and whose alt text discloses
         the AI edit on every page. Anything else falls through to the visible label below. */
      const cardException = founderCardException(r);
      if (cardException?.decision === FOUNDER_PODS_DECISION || cardException === TINYONE_PODS_CARD) {
        for (const page of onPages) {
          if (page !== cardException.page) {
            missing.push(`${r.asset}: shown on ${page}, outside its approved gallery`);
            continue;
          }
          const html = readFileSync(join(ROOT, page), 'utf8');
          const article = podsIllustrationCard(html, cardException);
          if (!article || !article.includes(`<h3>${cardException.title}</h3>`) ||
              !article.includes(`href="${cardException.product_source}"`) ||
              !article.includes(`<figcaption>${cardException.caption}</figcaption>`) ||
              !article.includes('alt="AI illustration of ')) {
            missing.push(`${r.asset} on ${page}: the approved listing, link or disclosure changed`);
          }
        }
        continue;
      }
      if (cardException?.decision === ENERGY_DISCOVERY_REVAMP) {
        for (const page of onPages) {
          const html = readFileSync(join(ROOT, page), 'utf8');
          const usage = html.split(`src="${r.asset}"`).length - 1;
          const isHome = page === 'discovery-house-as-power-station.html';
          if (cardException.product_key === 'hero-possible' && ['index.html', 'discoveries.html'].includes(page)) {
            const card = (html.match(/<a class="(?:home-discovery-card|lib-card)" href="discovery-house-as-power-station\.html"[^>]*>[\s\S]*?<\/a>/g) ?? [])[0];
            if (usage !== 1 || !card?.includes(`src="${r.asset}"`) || !card.includes('AI-generated'))
              missing.push(`${r.asset}: its Discovery Library card needs the approved image and AI disclosure`);
            continue;
          }
          if (usage !== 1 || (page !== cardException.page && !(isHome && cardException.thumbnail))) {
            missing.push(`${r.asset}: unexpected usage on ${page}`);
            continue;
          }
          if (cardException.product_key === 'hero-possible') {
            const hero = html.match(/<figure class="pn-compare pn-compare--hero" id="psHeroCompare"[\s\S]*?<\/figure>/)?.[0];
            if (!hero?.includes(`src="${r.asset}"`) || !hero.includes(cardException.caption))
              missing.push(`${r.asset}: the approved energy hero and AI disclosure must appear together`);
            continue;
          }
          const selector = page === cardException.page ? /<article class="supplier">[\s\S]*?<\/article>/g : /<a class="tile [^"]+">?[\s\S]*?<\/a>/g;
          const card = (html.match(selector) || []).find(markup => markup.includes(`src="${r.asset}"`));
          if (!card || (page === cardException.page &&
              (!card.includes(`<h2>${cardException.organisation}</h2>`) ||
               !card.includes(`href="${cardException.reference}"`) ||
               !card.includes(`alt="${cardException.alt}"`) || !card.includes(cardException.caption) ||
               r.product_source !== cardException.reference)))
            missing.push(`${r.asset}: its approved supplier card, source or disclosure is missing`);
        }
        continue;
      }
      if (cardException?.decision === HOME_EXTENSIONS_REVAMP) {
        for (const page of onPages) {
          const html = readFileSync(join(ROOT, page), 'utf8');
          const asset = `src="${r.asset}"`;
          const card = discoverySupplierIllustrationCard(html, cardException);
          const maker = cardException.organisation.replaceAll('&', '&amp;');
          if (page !== cardException.page || html.split(asset).length !== 2 ||
              !card?.includes(`<h4 class="practice">${maker}</h4>`) ||
              !card.includes(`href="${cardException.reference}"`) ||
              !card.includes(`href="${cardException.source}"`) ||
              !card.includes(cardException.caption) ||
              !card.includes(`alt="${cardException.alt}"`) || r.product_source !== cardException.reference) {
            missing.push(`${r.asset}: illustration must keep its approved gallery, company, AI disclosure and both source links`);
          }
        }
        continue;
      }
      if (cardException?.decision === SELF_BUILD_DISCOVERY_REVAMP || cardException?.decision === DRIVEWAY_DISCOVERY_REVAMP) {
        for (const page of onPages) {
          if (!approvedDiscoveryGalleryPage(page, cardException)) {
            missing.push(`${r.asset}: shown on ${page}, outside its approved gallery`);
            continue;
          }
          const html = readFileSync(join(ROOT, page), 'utf8');
          const asset = `src="${r.asset}"`;
          const card = discoverySupplierIllustrationCard(html, cardException);
          const maker = cardException.organisation.replaceAll('&', '&amp;');
          if (html.split(asset).length !== 2 || !card?.includes(`<h4>${maker}</h4>`) ||
              !card.includes(`href="${cardException.reference}"`) || !card.includes(cardException.caption) ||
              !card.includes(`alt="${cardException.alt}"`) || r.product_source !== cardException.reference)
            missing.push(`${r.asset}: the Discovery illustration needs its company, source and AI disclosure`);
        }
        continue;
      }
      if (cardException?.decision === POOL_DISCOVERY_REVAMP) {
        for (const page of onPages) {
          if (!approvedDiscoveryGalleryPage(page, cardException)) {
            missing.push(`${r.asset}: shown on ${page}, outside its approved gallery`);
            continue;
          }
          const html = readFileSync(join(ROOT, page), 'utf8');
          const usages = html.split(`src="${r.asset}"`).length - 1;
          if (cardException.product_key === 'possible') {
            const hero = html.match(/<figure class="pn-compare pn-compare--hero" id="upHeroCompare"[\s\S]*?<\/figure>/)?.[0];
            if (usages !== 1 || !hero?.includes(`src="${r.asset}"`) || !hero.includes(cardException.alt) || !hero.includes(cardException.caption))
              missing.push(`${r.asset}: the approved Possible image or its disclosure changed`);
            continue;
          }
          const entries = html.match(/<article class="card" data-pool-project="[^"]+">[\s\S]*?<\/article>/g) ?? [];
          const card = entries.find(entry => entry.startsWith(`<article class="card" data-pool-project="${cardException.product_key}">`));
          const maker = cardException.organisation.replaceAll('&', '&amp;');
          if (usages !== 1 || !card?.includes(`src="${r.asset}"`) || !card.includes(`<h4>${maker}</h4>`) ||
              !card.includes(`href="${cardException.reference}"`) || !card.includes(cardException.caption) ||
              !card.includes(`alt="${cardException.alt}"`) || r.product_source !== cardException.reference)
            missing.push(`${r.asset}: the pool illustration needs its company, project, source and AI disclosure`);
        }
        continue;
      }
      if (cardException?.decision === FOUNDER_HIDDEN_SHELTER_IMAGES_DECISION) {
        for (const page of onPages) {
          if (page !== cardException.page) {
            missing.push(`${r.asset}: shown on ${page}, outside its approved gallery`);
            continue;
          }
          const html = readFileSync(join(ROOT, page), 'utf8');
          const card = hiddenShelterIllustrationCard(html, cardException);
          const usages = html.split(`src="${r.asset}"`).length - 1;
          const maker = cardException.maker.replaceAll('&', '&amp;');
          if (!card || usages !== 1 ||
              !card.startsWith(`<li data-maker="${maker}">`) ||
              !card.includes(`<strong>${maker}</strong>`) ||
              !card.includes(`<span class="hs-company-model">${cardException.title}</span>`) ||
              !card.includes(`<span class="hs-company-caption">${cardException.caption}</span>`) ||
              !card.includes(`href="${cardException.reference}"`) ||
              !card.includes(`alt="${cardException.alt}"`) ||
              r.product_source !== cardException.reference) {
            missing.push(`${r.asset}: Hidden Shelter illustration needs its company, model, source link, alt text and visible AI caption`);
          }
        }
        continue;
      }
      if (cardException?.decision === FOUNDER_ABOVE_IMAGES_DECISION || cardException === FOUNDER_ABOVE_WOODEVER) {
        for (const page of onPages) {
          if (!approvedDiscoveryGalleryPage(page, cardException)) {
            missing.push(`${r.asset}: shown on ${page}, outside its approved gallery`);
            continue;
          }
          const html = readFileSync(join(ROOT, page), 'utf8');
          const card = aboveIllustrationCard(html, cardException);
          const usages = html.split(`src="${r.asset}"`).length - 1;
          const customQuote = cardException === FOUNDER_ABOVE_WOODEVER;
          const matchesMaker = customQuote
            ? card?.includes(`<p class="dg-meta">${cardException.maker}</p>`)
            : card?.startsWith(`<li data-maker="${cardException.maker}"`);
          const heading = customQuote ? 'h4' : 'h3';
          const source = customQuote && page !== cardException.page
            ? cardException.page + cardException.reference
            : cardException.reference;
          if (!card || usages !== 1 || !matchesMaker ||
              !card.includes(`<${heading} class="dg-name">${cardException.title}</${heading}>`) ||
              !card.includes(`href="${source}"`) ||
              !card.includes(`alt="${cardException.alt}"`) ||
              !card.includes('<span class="dg-chip">AI illustration</span>') ||
              !card.includes(`<p class="dg-cap">${cardException.caption}</p>`)) {
            missing.push(`${r.asset} on ${page}: the approved listing, link or disclosure changed`);
          }
        }
        continue;
      }
      const retreatHotTub = FOUNDER_RETREAT_HOT_TUB_CARDS.includes(cardException);
      const retreatColdPlunge = FOUNDER_RETREAT_COLD_PLUNGE_CARDS.includes(cardException);
      if (retreatColdPlunge || retreatHotTub || FOUNDER_RETREAT_SAUNA_CARDS.includes(cardException)) {
        for (const page of onPages) {
          if (page !== cardException.page) {
            missing.push(`${r.asset}: shown on ${page}, outside its decision's page`);
            continue;
          }
          const html = readFileSync(join(ROOT, page), 'utf8');
          const blockId = retreatColdPlunge ? 'retreat-cold-plunge-images'
            : retreatHotTub ? 'retreat-hot-tub-illustrations' : 'retreat-sauna-illustrations';
          const block = html.match(new RegExp('<script type="application/json"[^>]* id="' + blockId + '">([^<]+)</script>'));
          let entries;
          try { entries = block && JSON.parse(block[1]); } catch { entries = null; }
          const cards = Array.isArray(entries) ? entries.filter(entry => entry?.image?.src === r.asset) : [];
          const { id, image } = cards[0] || {};
          if (cards.length !== 1 || id !== cardException.product_key ||
              image.kind !== 'AI illustration' || image.credit !== cardException.caption ||
              image.alt !== cardException.alt || image.creditHref !== cardException.reference) {
            missing.push(`${r.asset} on ${page}: the approved listing, source link or illustration disclosure changed`);
          }
        }
        continue;
      }
      if ([FOUNDER_RETREAT_C11, RETREAT_SANNA_DELUXE, RETREAT_ROCK_2, RETREAT_IGLUCRAFT_SINGLE, RETREAT_ROUND_WINDOW, TINYONE_RETREAT_CARD, ...ZENTHERMA_CARDS].includes(cardException)) {
        for (const page of onPages) {
          if (page !== cardException.page) {
            missing.push(`${r.asset}: shown on ${page}, outside its decision's page`);
            continue;
          }
          const html = readFileSync(join(ROOT, page), 'utf8');
          const blockId = cardException.blockId || 'retreat-editorial-saunas';
          const block = html.match(new RegExp('<script type="application/json" id="' + blockId + '">([^<]+)</script>'));
          let entries;
          try { entries = block && JSON.parse(block[1]); } catch { entries = null; }
          const cards = Array.isArray(entries) ? entries.filter(item => item?.image?.src === r.asset) : [];
          const listed = cards[0];
          const expectedName = cardException.title || 'Mini Cube Sauna';
          const expectedLink = cardException.reference || 'https://c11recovery.com/product/mini-cube-sauna/';
          if (cards.length !== 1 || listed.id !== cardException.product_key ||
              listed.name !== expectedName || listed.maker !== cardException.organisation ||
              (cardException.preview
                ? listed.productUrl !== undefined || listed.amount !== null || !listed.featuredPreview || listed.image.creditHref !== expectedLink
                : listed.productUrl !== expectedLink) ||
              (cardException.alt && listed.image.alt !== cardException.alt) ||
              listed.image.kind !== 'AI illustration' || listed.image.credit !== cardException.caption ||
              !listed.image.alt?.startsWith('AI illustration of ')) {
            missing.push(`${r.asset} on ${page}: the approved listing, product link or illustration disclosure changed`);
          }
        }
        continue;
      }
      if (cardException) {
        for (const page of onPages) {
          if (page !== cardException.page) {
            /* PN-FDR-2026-12-21-LIVING-GARDEN-GALLERY-USE: the one further page, bound by lgUse(). */
            const g = page === LG_PAGE ? lgUse(r) : null;
            if (!g) { missing.push(`${r.asset}: shown on ${page}, outside its decision's page`); continue; }
            if (!g.ok) { missing.push(`${r.asset} on ${page}: ${g.why}`); continue; }
            if (!readFileSync(join(ROOT, page), 'utf8').includes(r.visible_caption)) missing.push(`${r.asset} on ${page}: caption missing`);
            continue;
          }
          if (!readFileSync(join(ROOT, page), 'utf8').includes(cardException.caption)) missing.push(`${r.asset} on ${page}: exception caption missing`);
        }
        continue;
      }
      const fa = attestedFor(r.sha256) || {}, ce = fa.caption_exception, rce = r.caption_exception;
      if (rce && !ce) { missing.push(`${r.asset}: record claims a caption exception that no pinned decision grants`); continue; }
      if (ce) {
        if (!rce || rce.decision !== ce.decision || !rce.approved_by || !rce.date || !rce.statement) {
          missing.push(`${r.asset}: caption exception ${ce.decision} not recorded with the founder's approval`); continue;
        }
        const file = r.asset.split('/').pop();
        for (const page of onPages) {
          const html = readFileSync(join(ROOT, page), 'utf8');
          const tags = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]).filter(t => t.includes(file));
          if (!tags.length) missing.push(`${r.asset} on ${page}: image tag not found`);
          for (const t of tags) {
            const alt = (t.match(/\balt\s*=\s*"([^"]*)"/i) || [])[1] || '';
            if (!alt.includes(ce.alt_disclosure)) missing.push(`${r.asset} on ${page}: alt text does not disclose "${ce.alt_disclosure}"`);
          }
        }
        continue;
      }
      for (const page of onPages) {
        const html = readFileSync(join(ROOT, page), 'utf8');
        /* Approved wordings (31 Oct 2026): the register's label, or one of its listed variants -- each an
           explicit AI disclosure the founder approved (labels.AI_ILLUSTRATION_VARIANTS); never free text. */
        const variants = [expected].concat(Array.isArray((reg.labels || {}).AI_ILLUSTRATION_VARIANTS) ? reg.labels.AI_ILLUSTRATION_VARIANTS : []);
        if (!variants.some(v => v && html.includes(v))) missing.push(`${r.asset} on ${page}`);
      }
    }
    missing.length
      ? bad('P8 a declared AI illustration carries its approved label',
            `${missing.length}: ${missing.slice(0, 3).join('; ')}`)
      : ok('P8 a declared AI illustration carries its approved label',
           `${ai.length} checked`);
  }
}

/* ── P9 · no record for an asset no page references ───────────────────── */
{
  /* A withdrawn image's record should go with it, or the register slowly
     fills with claims about files nobody can see. Legacy entries are exempt:
     the backlog is a census of what is ON DISK, and 28 of the 85 are
     referenced by no page -- which is a real finding, reported below, and
     not a reason to drop them from the ratchet. */
  const stale = records.filter(r => !shownPages(r.asset));
  stale.length
    ? bad('P9 no declared record describes an unreferenced asset',
          `${stale.length}: ${stale.slice(0, 3).map(r => r.asset).join(', ')}`)
    : ok('P9 no declared record describes an unreferenced asset');
}

/* ── P16 · Living in the Garden's gallery shows only founder-approved AI illustrations ── */
{
  /* PN-FDR-2026-12-21-LIVING-GARDEN-GALLERY-USE. Every approved illustration binds (lgUse), and every AI image in the page's
     gallery data is one the decision names. Supplier images there still answer to P4. */
  const N = 'P16 discovery-living-in-the-garden.html gallery shows only its approved AI illustrations';
  if (LG_USE && LG_USE.absent) ok(N, 'page not present');
  else if (!LG_USE || LG_USE.error || !LG_USE.data) bad(N, (LG_USE && LG_USE.error) || 'gallery data unreadable');
  else {
    const problems = [], named = LG_USE.rec.illustrations.items.map(i => i.asset);
    for (const a of named) { const g = lgUse(records.find(x => x.asset === a)); if (!g) problems.push(`${a}: no record`); else if (!g.ok) problems.push(`${a}: ${g.why}`); }
    /* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-1: nine more, each bound to its own building and collection by lgUseB1. */
    if (!LG_B1 || LG_B1.error) problems.push((LG_B1 && LG_B1.error) || 'batch 1 record unreadable');
    else for (const i of LG_B1.rec.items) {
      const g = lgUseB1(records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2: four more, bound the same way. */
    if (!LG_B2 || LG_B2.error) problems.push((LG_B2 && LG_B2.error) || 'batch 2 record unreadable');
    else for (const i of LG_B2.rec.items) {
      const g = lgUseBatch(LG_B2, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-2C: two more, bound the same way. */
    if (!LG_B2C || LG_B2C.error) problems.push((LG_B2C && LG_B2C.error) || 'batch 2c record unreadable');
    else for (const i of LG_B2C.rec.items) {
      const g = lgUseBatch(LG_B2C, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-22-LIVING-GARDEN-BATCH-3: four more, bound the same way. */
    if (!LG_B3 || LG_B3.error) problems.push((LG_B3 && LG_B3.error) || 'batch 3 record unreadable');
    else for (const i of LG_B3.rec.items) {
      const g = lgUseBatch(LG_B3, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-22-LIVING-GARDEN-C6-NOVA: one more, bound the same way. */
    if (!LG_C6 || LG_C6.error) problems.push((LG_C6 && LG_C6.error) || 'C6 record unreadable');
    else for (const i of LG_C6.rec.items) {
      const g = lgUseBatch(LG_C6, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-4: two more, bound the same way. */
    if (!LG_B4 || LG_B4.error) problems.push((LG_B4 && LG_B4.error) || 'Batch 4 record unreadable');
    else for (const i of LG_B4.rec.items) {
      const g = lgUseBatch(LG_B4, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-5: two more, bound the same way. */
    if (!LG_B5 || LG_B5.error) problems.push((LG_B5 && LG_B5.error) || 'Batch 5 record unreadable');
    else for (const i of LG_B5.rec.items) {
      const g = lgUseBatch(LG_B5, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-6: three more, bound the same way. */
    if (!LG_B6 || LG_B6.error) problems.push((LG_B6 && LG_B6.error) || 'Batch 6 record unreadable');
    else for (const i of LG_B6.rec.items) {
      const g = lgUseBatch(LG_B6, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-7: three more, bound the same way. */
    if (!LG_B7 || LG_B7.error) problems.push((LG_B7 && LG_B7.error) || 'Batch 7 record unreadable');
    else for (const i of LG_B7.rec.items) {
      const g = lgUseBatch(LG_B7, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-8: three more, bound the same way. */
    if (!LG_B8 || LG_B8.error) problems.push((LG_B8 && LG_B8.error) || 'Batch 8 record unreadable');
    else for (const i of LG_B8.rec.items) {
      const g = lgUseBatch(LG_B8, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-23-LIVING-GARDEN-BATCH-9: one more, bound the same way. */
    if (!LG_B9 || LG_B9.error) problems.push((LG_B9 && LG_B9.error) || 'Batch 9 record unreadable');
    else for (const i of LG_B9.rec.items) {
      const g = lgUseBatch(LG_B9, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-10: three more, bound the same way. */
    if (!LG_B10 || LG_B10.error) problems.push((LG_B10 && LG_B10.error) || 'Batch 10 record unreadable');
    else for (const i of LG_B10.rec.items) {
      const g = lgUseBatch(LG_B10, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-11: one more, bound the same way. */
    if (!LG_B11 || LG_B11.error) problems.push((LG_B11 && LG_B11.error) || 'Batch 11 record unreadable');
    else for (const i of LG_B11.rec.items) {
      const g = lgUseBatch(LG_B11, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-12: one more, bound the same way. */
    if (!LG_B12 || LG_B12.error) problems.push((LG_B12 && LG_B12.error) || 'Batch 12 record unreadable');
    else for (const i of LG_B12.rec.items) {
      const g = lgUseBatch(LG_B12, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-13: one more, bound the same way. */
    if (!LG_B13 || LG_B13.error) problems.push((LG_B13 && LG_B13.error) || 'Batch 13 record unreadable');
    else for (const i of LG_B13.rec.items) {
      const g = lgUseBatch(LG_B13, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-14: one more, bound the same way. */
    if (!LG_B14 || LG_B14.error) problems.push((LG_B14 && LG_B14.error) || 'Batch 14 record unreadable');
    else for (const i of LG_B14.rec.items) {
      const g = lgUseBatch(LG_B14, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-15: two more, bound the same way. */
    if (!LG_B15 || LG_B15.error) problems.push((LG_B15 && LG_B15.error) || 'Batch 15 record unreadable');
    else for (const i of LG_B15.rec.items) {
      const g = lgUseBatch(LG_B15, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-25-LIVING-GARDEN-BATCH-16: one more, bound the same way. */
    if (!LG_B16 || LG_B16.error) problems.push((LG_B16 && LG_B16.error) || 'Batch 16 record unreadable');
    else for (const i of LG_B16.rec.items) {
      const g = lgUseBatch(LG_B16, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-17: one more, bound the same way. */
    if (!LG_B17 || LG_B17.error) problems.push((LG_B17 && LG_B17.error) || 'Batch 17 record unreadable');
    else for (const i of LG_B17.rec.items) {
      const g = lgUseBatch(LG_B17, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-18: one more, bound the same way. */
    if (!LG_B18 || LG_B18.error) problems.push((LG_B18 && LG_B18.error) || 'Batch 18 record unreadable');
    else for (const i of LG_B18.rec.items) {
      const g = lgUseBatch(LG_B18, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-19: one more, bound the same way. */
    if (!LG_B19 || LG_B19.error) problems.push((LG_B19 && LG_B19.error) || 'Batch 19 record unreadable');
    else for (const i of LG_B19.rec.items) {
      const g = lgUseBatch(LG_B19, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-BATCH-23: four more, bound the same way. */
    if (!LG_B23 || LG_B23.error) problems.push((LG_B23 && LG_B23.error) || 'Batch 23 record unreadable');
    else for (const i of LG_B23.rec.items) {
      const g = lgUseBatch(LG_B23, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-PROMPT-UNAVAILABLE-3: three more, bound the same way. */
    if (!LG_PU || LG_PU.error) problems.push((LG_PU && LG_PU.error) || 'Prompt-unavailable record unreadable');
    else for (const i of LG_PU.rec.items) {
      const g = lgUseBatch(LG_PU, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-33: two more, bound the same way. */
    if (!LG_B33 || LG_B33.error) problems.push((LG_B33 && LG_B33.error) || 'Batch 33 record unreadable');
    else for (const i of LG_B33.rec.items) {
      const g = lgUseBatch(LG_B33, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    if (!LG_B34 || LG_B34.error) problems.push((LG_B34 && LG_B34.error) || 'Batch 34 record unreadable');
    else for (const i of LG_B34.rec.items) {
      const g = lgUseBatch(LG_B34, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-LUKA-NEST: one more, bound the same way. */
    if (!LG_LUKA || LG_LUKA.error) problems.push((LG_LUKA && LG_LUKA.error) || 'Luka Nest record unreadable');
    else for (const i of LG_LUKA.rec.items) {
      const g = lgUseBatch(LG_LUKA, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-26-LIVING-GARDEN-GPS-MEATH: one more, bound the same way. */
    if (!LG_GPS || LG_GPS.error) problems.push((LG_GPS && LG_GPS.error) || 'GPS Co. Meath record unreadable');
    else for (const i of LG_GPS.rec.items) {
      const g = lgUseBatch(LG_GPS, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-27-LIVING-GARDEN-MCD-APEX: one more, bound the same way. */
    if (!LG_MCD || LG_MCD.error) problems.push((LG_MCD && LG_MCD.error) || 'MCD Apex record unreadable');
    else for (const i of LG_MCD.rec.items) {
      const g = lgUseBatch(LG_MCD, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-27-LIVING-GARDEN-SIGNATURE-36: one more, bound the same way. */
    if (!LG_SIG36 || LG_SIG36.error) problems.push((LG_SIG36 && LG_SIG36.error) || 'Signature 36 record unreadable');
    else for (const i of LG_SIG36.rec.items) {
      const g = lgUseBatch(LG_SIG36, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-27-LIVING-GARDEN-BATCH-36: two more, bound the same way. */
    if (!LG_B36 || LG_B36.error) problems.push((LG_B36 && LG_B36.error) || 'Batch 36 record unreadable');
    else for (const i of LG_B36.rec.items) {
      const g = lgUseBatch(LG_B36, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2026-12-31-LIVING-GARDEN-ROOMS-01: twenty more, bound the same way. */
    if (!LG_ROOMS01 || LG_ROOMS01.error) problems.push((LG_ROOMS01 && LG_ROOMS01.error) || 'Rooms 01 record unreadable');
    else for (const i of LG_ROOMS01.rec.items) {
      const g = lgUseBatch(LG_ROOMS01, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-02: twenty-two more, bound the same way. */
    if (!LG_ROOMS02 || LG_ROOMS02.error) problems.push((LG_ROOMS02 && LG_ROOMS02.error) || 'Rooms 02 record unreadable');
    else for (const i of LG_ROOMS02.rec.items) {
      const g = lgUseBatch(LG_ROOMS02, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-06: sixteen more, bound the same way. */
    if (!LG_ROOMS06 || LG_ROOMS06.error) problems.push((LG_ROOMS06 && LG_ROOMS06.error) || 'Rooms 06 record unreadable');
    else for (const i of LG_ROOMS06.rec.items) {
      const g = lgUseBatch(LG_ROOMS06, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-07: seventeen more, bound the same way. */
    if (!LG_ROOMS07 || LG_ROOMS07.error) problems.push((LG_ROOMS07 && LG_ROOMS07.error) || 'Rooms 07 record unreadable');
    else for (const i of LG_ROOMS07.rec.items) {
      const g = lgUseBatch(LG_ROOMS07, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-08: fifteen more, bound the same way. */
    if (!LG_ROOMS08 || LG_ROOMS08.error) problems.push((LG_ROOMS08 && LG_ROOMS08.error) || 'Rooms 08 record unreadable');
    else for (const i of LG_ROOMS08.rec.items) {
      const g = lgUseBatch(LG_ROOMS08, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-09: fifty more, bound the same way. */
    if (!LG_ROOMS09 || LG_ROOMS09.error) problems.push((LG_ROOMS09 && LG_ROOMS09.error) || 'Rooms 09 record unreadable');
    else for (const i of LG_ROOMS09.rec.items) {
      const g = lgUseBatch(LG_ROOMS09, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-10: fifty more, bound the same way. */
    if (!LG_ROOMS10 || LG_ROOMS10.error) problems.push((LG_ROOMS10 && LG_ROOMS10.error) || 'Rooms 10 record unreadable');
    else for (const i of LG_ROOMS10.rec.items) {
      const g = lgUseBatch(LG_ROOMS10, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-11: fifty more, bound the same way. */
    if (!LG_ROOMS11 || LG_ROOMS11.error) problems.push((LG_ROOMS11 && LG_ROOMS11.error) || 'Rooms 11 record unreadable');
    else for (const i of LG_ROOMS11.rec.items) {
      const g = lgUseBatch(LG_ROOMS11, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-12: fifty more, bound the same way. */
    if (!LG_ROOMS12 || LG_ROOMS12.error) problems.push((LG_ROOMS12 && LG_ROOMS12.error) || 'Rooms 12 record unreadable');
    else for (const i of LG_ROOMS12.rec.items) {
      const g = lgUseBatch(LG_ROOMS12, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-13: fifty more, bound the same way. */
    if (!LG_ROOMS13 || LG_ROOMS13.error) problems.push((LG_ROOMS13 && LG_ROOMS13.error) || 'Rooms 13 record unreadable');
    else for (const i of LG_ROOMS13.rec.items) {
      const g = lgUseBatch(LG_ROOMS13, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-02-LIVING-GARDEN-ROOMS-14: fifty more, bound the same way. */
    if (!LG_ROOMS14 || LG_ROOMS14.error) problems.push((LG_ROOMS14 && LG_ROOMS14.error) || 'Rooms 14 record unreadable');
    else for (const i of LG_ROOMS14.rec.items) {
      const g = lgUseBatch(LG_ROOMS14, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-03: twenty more, bound the same way. */
    if (!LG_ROOMS03 || LG_ROOMS03.error) problems.push((LG_ROOMS03 && LG_ROOMS03.error) || 'Rooms 03 record unreadable');
    else for (const i of LG_ROOMS03.rec.items) {
      const g = lgUseBatch(LG_ROOMS03, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-04: twenty more, bound the same way. */
    if (!LG_ROOMS04 || LG_ROOMS04.error) problems.push((LG_ROOMS04 && LG_ROOMS04.error) || 'Rooms 04 record unreadable');
    else for (const i of LG_ROOMS04.rec.items) {
      const g = lgUseBatch(LG_ROOMS04, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-05: twenty more, bound the same way. */
    if (!LG_ROOMS05 || LG_ROOMS05.error) problems.push((LG_ROOMS05 && LG_ROOMS05.error) || 'Rooms 05 record unreadable');
    else for (const i of LG_ROOMS05.rec.items) {
      const g = lgUseBatch(LG_ROOMS05, records.find(x => x.asset === i.asset));
      if (!g) problems.push(`${i.asset}: no record`); else if (!g.ok) problems.push(`${i.asset}: ${g.why}`); else named.push(i.asset);
    }
    if (!LG_BIOBUILDS || LG_BIOBUILDS.error) problems.push(LG_BIOBUILDS?.error || 'BIOBUILDS exteriors record unreadable');
    else for (const item of LG_BIOBUILDS.rec.items) {
      const use = lgUseBatch(LG_BIOBUILDS, records.find(record => record.asset === item.asset));
      if (!use?.ok) problems.push(`${item.asset}: ${use?.why || 'no record'}`);
      else named.push(item.asset);
    }
    const all = [...(LG_USE.data.products || []), ...((LG_USE.data.homes || {}).products || [])].map(p => p.img).filter(Boolean);
    /* PN-FDR-2027-01-01-LIVING-GARDEN-ROOMS-06: superseded B5 must never return. */
    if (all.some(im => im.src === 'assets/img/5f987e5961dc06b4.webp') || records.some(r => r.asset === 'assets/img/5f987e5961dc06b4.webp')) problems.push('superseded DREUX B5 must not be used or re-declared');
    for (const im of all) if (im.kind === 'ai' && !named.includes(im.src)) problems.push(`${im.src}: an AI illustration the decision does not name`);
    /* The founder's BIOBUILDS Wanderlust exterior 04 confirmation: its own listing only (Garden Homes), as a photograph,
       with the confirmed credit and its link; its file is the recorded one. */
    const sp = LG_USE.rec.supplier_photographs;
    for (const it of (sp && sp.items) || []) {
      const rr = records.find(x => x.asset === it.asset);
      if (!rr || rr.sha256 !== it.sha256 || (rr.rights_ref || {}).atlas_permission_ref !== sp.atlas_permission_ref) { problems.push(`${it.asset}: record differs from the confirmation`); continue; }
      const homes = ((LG_USE.data.homes || {}).products || []).filter(x => ((x.img || {}).src) === it.asset);
      const rooms = (LG_USE.data.products || []).filter(x => ((x.img || {}).src) === it.asset);
      if (rooms.length || homes.length !== 1 || homes[0].id !== it.atlas_product_id) problems.push(`${it.asset}: not on exactly its own Garden Homes listing`);
      else if (homes[0].img.kind !== 'photo' || homes[0].img.credit !== sp.credit || homes[0].img.creditLink !== sp.credit_url) problems.push(`${it.asset}: credit or link differs from the confirmation`);
    }
    for (const im of all) if (im.src && !/^https?:/.test(im.src) && !records.some(x => x.asset === im.src)) problems.push(`${im.src}: undeclared`);
    if (problems.length) bad(N, problems.slice(0, 5).join('; '));
    else ok(N, `${named.length} approved illustrations (48 + Batch 1 + Batch 2 + Batch 2c + Batch 3 + C6 + Batch 4 + Batch 5 + Batch 6 + Batch 7 + Batch 8 + Batch 9 + Batch 10 + Batch 11 + Batch 12 + Batch 13 + Batch 14 + Batch 15 + Batch 16 + Batch 17 + Batch 18 + Batch 19 + Batch 23 + GPS Co. Meath + 3 prompt-unavailable + Luka Nest + MCD Apex + Batch 33 + Signature 36 + Batch 36 + Rooms 01 + Rooms 02 + Rooms 03 + Rooms 04 + Rooms 05 + Rooms 06 + Rooms 07 + Rooms 08 + Rooms 09 + Rooms 10 + Rooms 11 + Rooms 12 + Rooms 13 + Rooms 14), each on its own building with its label and caption; BIOBUILDS Wanderlust exterior 04 on its own listing with its linked credit`);
  }
}

/* ── P10 · no AI illustration shares a surface with a supplier name ───── */
/* WHAT COUNTS AS "BESIDE" (20 Dec 2026). In ordinary markup, the text within 1,200 characters either side of EVERY
   reference to the asset (previously only the first). Inside a <script type="application/json"> data block that a
   page renders from, character distance means nothing: the record before or after the image's own record is a
   different building, and is not shown with the image. There the association is the record that holds the image
   (the outermost array element that contains it) PLUS every object in the same block that the record refers to by key or id
   and that carries a name -- its maker, for example -- because those are what a renderer puts beside it. That is
   never narrower than what is on screen with the image: a record that names another supplier, or that points at
   another supplier's maker entry, is still caught. A data block that does not parse falls back to the window. */
function podsIllustrationCard(html, card) {
  const articles = [...html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)];
  const uses = articles.filter(([article]) => article.includes(`src="${card.asset}"`));
  if (uses.length !== 1) return null;
  const [article] = uses[0];
  return article.includes(`data-pod-design="${card.product_key}"`) ? article : null;
}

function discoverySupplierIllustrationCard(html, card) {
  const entries = html.match(/<article class="card">[\s\S]*?<\/article>/g) ?? [];
  const matches = entries.filter(entry => entry.includes(`src="${card.asset}"`));
  return matches.length === 1 ? matches[0] : null;
}

function associationText(html, asset) {
  const blocks = [];
  const re = /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (let m; (m = re.exec(html));) {
    const s = m.index + m[0].indexOf('>') + 1;
    blocks.push({ s, e: s + m[1].length, body: m[1] });
  }
  const parts = [];
  const doneBlocks = new Set();
  for (let i = html.indexOf(asset); i !== -1; i = html.indexOf(asset, i + asset.length)) {
    const b = blocks.find(x => i >= x.s && i < x.e);
    if (b) {
      if (doneBlocks.has(b)) continue;
      let data = null;
      try { data = JSON.parse(b.body); } catch { data = null; }
      if (data !== null) {
        doneBlocks.add(b);
        const named = new Map();               // key/id value -> object carrying a name
        const recs = [];
        const walk = (o, rec) => {
          if (Array.isArray(o)) { for (const v of o) walk(v, rec || ((v && typeof v === 'object') ? v : null)); return; }
          if (o && typeof o === 'object') {
            for (const k of ['key', 'id', 'slug']) {
              if (typeof o[k] === 'string' && (typeof o.name === 'string' || typeof o.title === 'string')) {
                named.set(o[k], o);
              }
            }
            for (const v of Object.values(o)) walk(v, rec);
            return;
          }
          if (typeof o === 'string' && o.includes(asset)) recs.push(rec || data);
        };
        walk(data, null);
        const strings = o => {
          const out = [];
          const w = x => { if (Array.isArray(x)) x.forEach(w);
                           else if (x && typeof x === 'object') Object.values(x).forEach(w);
                           else if (typeof x === 'string') out.push(x); };
          w(o); return out;
        };
        for (const rec of recs) {
          parts.push(JSON.stringify(rec));
          for (const v of strings(rec)) {
            const ref = named.get(v);
            if (ref && ref !== rec) parts.push(JSON.stringify(ref));
          }
        }
        continue;
      }
    }
    /* An image in the live page cannot be associated with an inert template that ends before it. */
    const before = html.lastIndexOf('</template>', i);
    const start = before < 0 ? 0 : before + '</template>'.length;
    parts.push(html.slice(Math.max(start, i - 1200), i + 1200));
  }
  return parts.length ? parts.join('\n') : null;
}
{
  const ai = records.filter(r => r.class === 'AI_ILLUSTRATION');
  if (!ai.length) {
    ok('P10 no AI illustration is presented as a named supplier’s product',
       'no AI_ILLUSTRATION rows yet; the check is live');
  } else {
    const problems = [];
    let orgNames = [];
    if (existsSync(RIGHTS)) {
      try {
        const d = JSON.parse(readFileSync(RIGHTS, 'utf8'));
        const rows = Array.isArray(d) ? d
          : (Object.values(d).find(v => Array.isArray(v) && v[0]
                                        && typeof v[0] === 'object') || []);
        orgNames = rows.map(r => r.organisation_name).filter(Boolean);
      } catch { /* empty */ }
    }
    for (const l of licenceRows) if (l.organisation_name) orgNames.push(l.organisation_name);
    for (const r of ai) {
      for (const page of (found.get(r.asset) || [])) {
        const html = readFileSync(join(ROOT, page), 'utf8');
        /* The same <figure>, caption or card as a supplier's name. Scoped to
           a window around the asset reference rather than the whole page, so
           a supplier mentioned elsewhere on a long page is not a violation. */
        const card = founderCardException(r);
        const pinnedCard = approvedDiscoveryGalleryPage(page, card)
          ? (card.decision === FOUNDER_PODS_DECISION || card === TINYONE_PODS_CARD)
            ? podsIllustrationCard(html, card)
            : card.decision === FOUNDER_ABOVE_IMAGES_DECISION || card === FOUNDER_ABOVE_WOODEVER
              ? aboveIllustrationCard(html, card)
              : card.decision === FOUNDER_HIDDEN_SHELTER_IMAGES_DECISION
                ? hiddenShelterIllustrationCard(html, card)
                : (card.decision === SELF_BUILD_DISCOVERY_REVAMP || card.decision === DRIVEWAY_DISCOVERY_REVAMP || card.decision === HOME_EXTENSIONS_REVAMP)
                  ? discoverySupplierIllustrationCard(html, card)
                  : null
          : null;
        const win = pinnedCard || associationText(html, r.asset);
        if (win === null) continue;
        /* The licensed-photography exception: the bound organisation's name
           may appear ONLY inside its exact required credit, and that credit
           must then be there. Every other organisation is refused as before. */
        const b = licensedBinding(r);
        if (!b.ok && !b.none) problems.push(`${r.asset}: licensed-photography binding fails: ${b.why}`);
        const credits = b.ok ? b.credits : [];
        for (const credit of credits) if (!win.includes(credit)) {
          problems.push(`${r.asset} on ${page} lacks its required credit "${credit}"`);
        }
        /* ...and inside its approved accessible disclosure, which P8 holds to
           its own rules (H3). */
        const lab = b.ok ? compositeLabels(r, b) : { ok: false };
        for (const o of orgNames) {
          if (o.length <= 3) continue;
          if (o === founderCardException(r)?.organisation) continue;
          let seen = win;
          if (credits.length && o === b.row.organisation_name) {
            for (const credit of credits) seen = seen.split(credit).join(' ');
            if (lab.ok) seen = seen.split(lab.disclosure).join(' ');
          }
          /* A whole name, not letters inside a longer one: "Nua Modular" is not beside an image captioned for
             "TeachNua Modular Living". A name followed by a possessive or punctuation still matches. */
          const esc = o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (new RegExp('(?<![\\p{L}\\p{N}])' + esc + '(?![\\p{L}\\p{N}])', 'u').test(seen)) {
            problems.push(`${r.asset} on ${page} sits beside ${o}`);
          }
        }
      }
    }
    problems.length
      ? bad('P10 no AI illustration is presented as a named supplier’s product',
            `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
      : ok('P10 no AI illustration is presented as a named supplier’s product');
  }
}

/* ── P11 · provenance NEVER grants a permission ───────────────────────── */
{
  /* "AI generation is not proof of rights" is otherwise a sentence in a
     document. Asserted at SOURCE, three ways:
       a. the rights gate does not read this register at all;
       b. this register carries no rights field it could be mistaken for;
       c. no record claims a permission of its own. */
  const gatePath = join(HERE, 'validate-image-rights.js');
  let gateClean = true, gateRead = false;
  if (existsSync(gatePath)) {
    gateRead = true;
    const gate = readFileSync(gatePath, 'utf8');
    gateClean = !/image-provenance/.test(gate);
  }
  const blob = JSON.stringify(reg);
  const leaked = ['permission_outcome', 'permitted_domain', 'required_credit',
                  'permitted_delivery_hosts', 'permission_date']
    .filter(k => blob.includes(k));
  const claiming = records.filter(r =>
    r.permission_outcome || r.permitted_domain || r.required_credit);
  if (!gateRead) {
    bad('P11 (source) a provenance record can never grant a permission',
        'validate-image-rights.js could not be read, so the separation was '
        + 'not established');
  } else {
    (gateClean && !leaked.length && !claiming.length)
      ? ok('P11 (source) a provenance record can never grant a permission',
           'the rights gate does not read this register; it carries no rights '
           + 'field')
      : bad('P11 (source) a provenance record can never grant a permission',
            `gateReadsRegister=${!gateClean} leakedFields=${leaked.join(',')} `
            + `claimingRecords=${claiming.length}`);
  }
}

/* ── P12 · a derivative is bound to its source and never outgrows it ──── */
{
  /* Added 16 Oct 2026 (SEO Phase 1b, founder-approved). The only way a new
     local file may avoid the ratchet is as a verified re-encoding of a file
     the register already holds. Every condition below is what makes that
     exemption narrow:
       a. it is not also a record or a backlog entry, and appears once;
       b. its source is in the register with the SAME sha256 it was made from
          (a changed source makes the derivative stale);
       c. its source is not itself a derivative (no chains);
       d. it is WebP and its method is from a closed vocabulary;
       e. no crop and no upscale: same aspect ratio, never wider than the
          source -- read from the file's own header, not trusted from JSON;
       f. its bytes match its recorded hash;
       g. every page that shows it also carries its source (the fallback),
          so a derivative can never reach a surface its source is not on;
       h. it declares nothing: no class, status, label or permitted surface;
       i. its source is not on provenance hold (derivative_holds), and it never
          claims an embedded signed credential (re-encoding removes C2PA). */
  const METHODS = ['webp-reencode', 'webp-resize'];
  /* GOVERNANCE 2.0 (founder directive, 30 Oct 2026, Rule 3): routine edits of authorised images are
     recorded derivatives, with no pin or signature: a closed vocabulary, hash-bound to an unchanged
     source, a written description, never an upscale, never a chain. NOT for supplier imagery, whose
     use stays within its grant (re-encode / resize only, as before). */
  const EDITS = ['crop', 'optimise', 'colour-correction', 'background-adjustment', 'artefact-removal', 'pair-preparation'];
  const problems = [];
  const jpegSize = (buf) => {
    if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xFF) { i++; continue; }
      const m = buf[i + 1], len = buf.readUInt16BE(i + 2);
      if ([0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF].includes(m))
        return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
      i += 2 + len;
    }
    return null;
  };
  /* Provenance holds (17 Oct 2026): a held source may not have a derivative. */
  if (reg.derivative_holds !== undefined && !Array.isArray(reg.derivative_holds)) {
    problems.push('derivative_holds is not an array');
  }
  const held = new Set((Array.isArray(reg.derivative_holds) ? reg.derivative_holds : [])
    .map(h => h && h.source).filter(Boolean));
  for (const d of derivatives) {
    if (d && d.derived_from && held.has(d.derived_from.asset))
      problems.push(`${d.asset}: its source ${d.derived_from.asset} is on provenance hold`);
    if (d && d.content_credentials && d.content_credentials.derivative_embeds_c2pa !== false)
      problems.push(`${d.asset}: claims or carries an embedded credential`);
  }
  const seen = new Set();
  const webpSize = (buf) => {
    if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF'
        || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    if (kind === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1];
    }
    if (kind === 'VP8X') return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
    return null;
  };
  for (const d of derivatives) {
    const a = d && d.asset;
    if (!a) { problems.push('an entry has no asset'); continue; }
    if (seen.has(a)) problems.push(`${a} listed twice`);
    seen.add(a);
    if (byAsset.has(a) || legacySet.has(a)) problems.push(`${a} is also a record/backlog entry`);
    const from = d.derived_from || {};
    const srcEntry = byAsset.get(from.asset) || legacySet.get(from.asset);
    if (!srcEntry) problems.push(`${a}: source ${from.asset} is not in the register`);
    else if (srcEntry.sha256 !== from.sha256) problems.push(`${a}: source ${from.asset} has changed since derivation`);
    if (derivSet.has(from.asset)) problems.push(`${a}: derived from another derivative`);
    const isEdit = EDITS.includes(d.method);
    if (isEdit) {
      if (!/\.(webp|jpe?g|png|avif)$/i.test(a)) problems.push(`${a}: not an image file`);
      if (!d.edit || !String(d.edit.description || '').trim()) problems.push(`${a}: an edit with no description`);
      if (srcEntry && srcEntry.class === 'SUPPLIER_IMAGE') problems.push(`${a}: supplier imagery may only be re-encoded or resized (its grant governs)`);
    } else if (!/\.webp$/i.test(a) || !METHODS.includes(d.method)) problems.push(`${a}: not a WebP re-encoding (${d.method})`);
    for (const k of ['class', 'status', 'label', 'permitted_surfaces'])
      if (k in d) problems.push(`${a}: declares "${k}"`);
    const full = join(ROOT, a);
    if (!existsSync(full)) {
      if (found.has(a)) problems.push(`${a}: on a page but missing on disk`);
    } else {
      const buf = readFileSync(full);
      if (createHash('sha256').update(buf).digest('hex') !== d.sha256) problems.push(`${a}: bytes do not match its hash`);
      const wh = webpSize(buf) || (isEdit && /\.jpe?g$/i.test(a) ? jpegSize(buf) : null);
      const sp = srcEntry && srcEntry.pixels;
      if (!wh && !(isEdit && /\.(png|avif)$/i.test(a))) problems.push(`${a}: not a readable ${isEdit ? 'image' : 'WebP'} file`);
      else if (Array.isArray(sp) && sp[0] && sp[1]) {
        if (wh[0] > sp[0]) problems.push(`${a}: wider than its source (upscaled)`);
        if (d.method !== 'crop' && Math.abs(wh[0] / wh[1] - sp[0] / sp[1]) > 0.005) problems.push(`${a}: aspect ratio differs from its source (cropped)`);
        if (d.method === 'crop' && wh[1] > sp[1]) problems.push(`${a}: taller than its source (upscaled)`);
      } else if (wh) problems.push(`${a}: source pixels unknown, crop/upscale cannot be ruled out`);
    }
    /* the fallback rule (g) protects re-encodings and supplier imagery; a routine edit of PlotNua's own
       image may stand on a page without its source (Governance 2.0, Rule 3) */
    if (isEdit && !(srcEntry && srcEntry.class === 'SUPPLIER_IMAGE')) continue;
    for (const page of (found.get(a) || [])) {
      if (!(found.get(from.asset) || new Set()).has(page))
        problems.push(`${a} is on ${page} without its source ${from.asset}`);
    }
  }
  problems.length
    ? bad('P12 every derivative is hash-bound to an unchanged source and never outgrows it',
          `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
    : ok('P12 every derivative is hash-bound to an unchanged source and never outgrows it',
         derivatives.length ? `${derivatives.length} checked` : 'no derivatives yet; the check is live');
}

/* The active L3 (H5C4, 22 Oct 2026; was "must be v2.1c"). Every superseded L3
   layer (L3_v2, L3_v2.1c, ...) is refused as the active L3 and as a chain step;
   the active L3 must be named by hash, and the version it replaced must record
   replaced_by === the active version, so a supersession is always explicit.
   L3_v2 must stay recorded (the original pavilion is never forgotten). */
function supersededL3(chain) {
  return Object.entries((chain && chain.superseded) || {})
    .filter(([k, v]) => /^L3_v[0-9.]+[a-z]?$/.test(k) && v && /^[0-9a-f]{64}$/.test(String(v.sha256 || '')))
    .map(([k, v]) => ({ key: k, sha256: v.sha256, replaced_by: v.replaced_by }));
}
function l3ChainProblems(chain) {
  const out = [];
  const L3 = ((chain && chain.active_layers) || {}).L3 || {};
  const sup = supersededL3(chain);
  if (!L3.version || !/^[0-9a-f]{64}$/.test(String(L3.sha256 || ''))) out.push('the lock chain does not name the active L3 by version and hash');
  if (!sup.some(x => x.key === 'L3_v2')) out.push('the superseded L3 v2 is not recorded');
  if (sup.some(x => x.sha256 === L3.sha256)) out.push('a superseded L3 is the active L3');
  if (!sup.some(x => x.replaced_by === L3.version)) out.push(`no superseded L3 records replaced_by ${L3.version}`);
  const steps = Array.isArray(chain && chain.chain) ? chain.chain : [];
  if (!steps.some(c => c.layer_sha256 === L3.sha256)) out.push('the chain does not apply the active L3 layer');
  if (steps.some(c => sup.some(x => x.sha256 === c.layer_sha256))) out.push('the chain applies a superseded L3 layer');
  return out;
}

/* ── P14 · a brand vector is bound to brand sources and is pure vector ── */
{
  /* Added 22 Oct 2026 (founder-approved Atlas symbol C: the approved ribbon
     artwork redrawn as a clean vector with the official P). The risk this
     exemption must not open: a new image escaping the ratchet, or a raster
     or photograph laundered into the brand folder. So:
       a. it is not also a record, backlog entry or derivative, and appears once;
       b. it lives in assets/brand/ and is an SVG;
       c. it names one or more sources, each in the register (record or
          backlog) with the SAME sha256, each in assets/brand/, none a
          derivative or brand vector itself (no chains);
       d. its bytes match its recorded hash;
       e. it is pure vector: no embedded or linked image, no script, no
          foreignObject, no external reference of any kind;
       f. it declares nothing: no class, status, label or permitted surface;
       g. its method is from a closed vocabulary and it records the founder
          approval it was made under;
       h. if it is on disk, a published page shows it (no orphan exemption). */
  const METHODS = ['vector-trace-and-compose'];
  const problems = [];
  const seen = new Set();
  for (const v of brandVectors) {
    const a = v && v.asset;
    if (!a) { problems.push('an entry has no asset'); continue; }
    if (seen.has(a)) problems.push(`${a} listed twice`);
    seen.add(a);
    if (byAsset.has(a) || legacySet.has(a) || derivSet.has(a)) problems.push(`${a} is also a record/backlog/derivative entry`);
    if (!/^assets\/brand\/[^/]+\.svg$/i.test(a)) problems.push(`${a}: not an SVG in assets/brand/`);
    const srcs = Array.isArray(v.derived_from) ? v.derived_from : [];
    if (!srcs.length) problems.push(`${a}: names no source`);
    for (const f of srcs) {
      const e = f && (byAsset.get(f.asset) || legacySet.get(f.asset));
      if (!e) problems.push(`${a}: source ${f && f.asset} is not in the register`);
      else if (e.sha256 !== f.sha256) problems.push(`${a}: source ${f.asset} has changed since derivation`);
      if (f && !/^assets\/brand\//.test(f.asset || '')) problems.push(`${a}: source ${f && f.asset} is not brand artwork`);
      if (f && (derivSet.has(f.asset) || brandSet.has(f.asset))) problems.push(`${a}: derived from another derivative`);
    }
    if (!METHODS.includes(v.method)) problems.push(`${a}: method outside the closed vocabulary (${v.method})`);
    if (!v.founder_approval || !v.founder_approval.date || !v.founder_approval.decision)
      problems.push(`${a}: records no founder approval`);
    for (const k of ['class', 'status', 'label', 'permitted_surfaces'])
      if (k in v) problems.push(`${a}: declares "${k}"`);
    const full = join(ROOT, a);
    if (!existsSync(full)) {
      if (found.has(a)) problems.push(`${a}: on a page but missing on disk`);
    } else {
      const buf = readFileSync(full);
      if (createHash('sha256').update(buf).digest('hex') !== v.sha256) problems.push(`${a}: bytes do not match its hash`);
      const t = buf.toString('utf8');
      if (/<image\b|<script\b|<foreignObject\b|<use\b[^>]*href|url\(|@import|(?:xlink:)?href\s*=/i.test(t))
        problems.push(`${a}: is not pure vector (embeds or links something)`);
      if (!found.has(a)) problems.push(`${a}: no published page shows it`);
    }
  }
  problems.length
    ? bad('P14 every brand vector is bound to unchanged brand sources and is pure vector',
          problems.slice(0, 4).join('; '))
    : ok('P14 every brand vector is bound to unchanged brand sources and is pure vector',
         brandVectors.length ? `${brandVectors.length} checked` : 'none recorded; the check is live');
}

/* ── P13 · a staged composite is declared, bound, unpublished, and on the
         authoritative lock chain ─────────────────────────────────────── */
{
  /* Added H2, 20 Oct 2026. A staged composite is a locked image recorded
     before publication. Conditions:
       a. fully declared as P5 requires of a published AI_ILLUSTRATION;
       b. names no asset path, so nothing on a page can be accounted for by
          it (publishing it means moving it to records, under every check);
       c. its composite_id is unique and not also a published record's;
       d. any licensed photographic elements bind (licensedBinding);
       e. its master is the ACTIVE master of possibility_reveal_lock_chain,
          the chain names the active L3 by hash (H5C4 since 22 Oct 2026), no
          superseded L3 version is the active one or a chain step, and the
          supersession is recorded (l3ChainProblems). The pixels themselves are verified offline by
          atlas-tools/verify-possibility-reveal-locks.py against the lock
          repository, which holds the images this tree must not carry. */
  const problems = [];
  const chain = reg.possibility_reveal_lock_chain;
  const ids = new Set();
  for (const s of staged) {
    const id = (s && s.composite_id) || '(no composite_id)';
    if (!s || !s.composite_id) problems.push('a staged composite has no composite_id');
    if (ids.has(id)) problems.push(`${id} staged twice`);
    ids.add(id);
    if (s && 'asset' in s) problems.push(`${id}: names an asset; a published image belongs in records`);
    if (records.some(r => r.composite_id === id)) problems.push(`${id}: is also a published record`);
    if (!ASSET_CLASSES.includes(s && s.class)) problems.push(`${id}: unrecognised class`);
    const g = (s && s.generated) || {};
    if (!g.tool || !/^\d{4}-\d{2}-\d{2}$/.test(String(g.date || ''))) problems.push(`${id}: generation not declared`);
    if (!s || !String(s.prompt || '').trim()) problems.push(`${id}: no prompt`);
    if (!s || !Array.isArray(s.reference_inputs)) problems.push(`${id}: reference_inputs absent, not []`);
    const hr = (s && s.human_review) || {};
    if (!hr.reviewer || !hr.date || !hr.attests) problems.push(`${id}: no named human review`);
    const b = licensedBinding(s);
    if (!b.ok && !b.none) problems.push(`${id}: ${b.why}`);
    const m = (s && s.master) || {};
    if (!chain || typeof chain !== 'object') { problems.push(`${id}: no possibility_reveal_lock_chain to check against`); continue; }
    const am = chain.active_master || {};
    if (!/^[0-9a-f]{64}$/.test(String(am.pixel_sha256 || ''))) problems.push('the lock chain has no active master pixel hash');
    if (m.pixel_sha256 !== am.pixel_sha256) problems.push(`${id}: master ${String(m.pixel_sha256).slice(0, 12)} is not the active master ${String(am.pixel_sha256).slice(0, 12)}`);
    for (const p of l3ChainProblems(chain)) problems.push(p);
    const steps = Array.isArray(chain.chain) ? chain.chain : [];
    const last = steps[steps.length - 1] || {};
    if (last.output_sha256 !== am.sha256) problems.push('the chain does not end at the active master');
  }
  /* H3 (20 Oct 2026): PUBLISHED Reveal layers stay on the lock chain too.
       f. a record with reveal_layer names the layer's LOCKED file by hash: the
          chain's active layer for L3 / L5 / L6 (L3 must be the active, explicitly superseding L3, never a
          superseded v2), or the locked layer carried in the base for L4;
       g. a published composite (composite_id) names the ACTIVE master. */
  if (chain && typeof chain === 'object') {
    const act = chain.active_layers || {}, inBase = chain.locked_layers_in_base || {};
    const supL3 = supersededL3(chain).map(x => x.sha256);
    for (const r of records) {
      const rl = r.reveal_layer;
      if (rl) {
        const want = (act[rl.id] || {}).sha256 || (inBase[rl.id] || {}).sha256;
        if (!want) problems.push(`${r.asset}: ${rl.id} is not a layer of the lock chain`);
        else if (rl.layer_sha256 !== want) problems.push(`${r.asset}: ${rl.id} is not the locked layer`);
        if (rl.id === 'L3' && (l3ChainProblems(chain).length || supL3.includes(rl.layer_sha256))) problems.push(`${r.asset}: L3 is not the active, explicitly superseding L3`);
      }
      if (r.composite_id) {
        const m = r.master || {};
        if (m.pixel_sha256 !== (chain.active_master || {}).pixel_sha256) problems.push(`${r.asset}: composite master is not the active master`);
      }
    }
  } else if (records.some(r => r.reveal_layer || r.composite_id)) {
    problems.push('published Reveal layers but no possibility_reveal_lock_chain');
  }
  problems.length
    ? bad('P13 every Reveal layer and composite, staged or published, is on the active lock chain',
          `${problems.length}: ${problems.slice(0, 3).join('; ')}`)
    : ok('P13 every Reveal layer and composite, staged or published, is on the active lock chain',
         `${staged.length} staged, ${records.filter(r => r.reveal_layer).length} published Reveal layer(s) on the chain`);
}

/* ── the backlog, visible on every run ────────────────────────────────── */
const unreferenced = legacy.filter(e => !(e.referenced_by || []).length);
console.log('-'.repeat(74));
console.log(`  LEGACY UNDECLARED: ${legacy.length} asset(s) awaiting a `
            + 'provenance declaration.');
console.log('  A legacy entry is NOT a declaration, NOT verified, and NOT '
            + 'authorised');
console.log('  supplier imagery. The count only goes down.');
if (unreferenced.length) {
  console.log(`  Of those, ${unreferenced.length} are referenced by no `
              + 'published page.');
}
if (process.env.GITHUB_STEP_SUMMARY) {
  try {
    const { appendFileSync } = await import('node:fs');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      `\n### Image provenance\n\n`
      + `- declared records: **${records.length}**\n`
      + `- legacy undeclared: **${legacy.length}**\n`
      + `- local images on published pages: **${found.size}**\n`
      + `\nA legacy entry is not a declaration and not an authorisation.\n`);
  } catch { /* the summary is a convenience, never the gate */ }
}

console.log('\n' + '='.repeat(74));
console.log(`${pass + fail} checks, ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
