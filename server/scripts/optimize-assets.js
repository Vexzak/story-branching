// One-off: shrink existing story images (-> WebP) and audio (-> low-bitrate MP3)
// in the story-images bucket, then repoint every reference to the new files.
//
//   node scripts/optimize-assets.js            dry run: shows savings, changes nothing
//   node scripts/optimize-assets.js --apply    uploads new files and updates the database
//
// Originals are NEVER deleted, so you can roll back by restoring the old URLs.
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import ffmpegPath from 'ffmpeg-static';
import { supabaseAdmin } from '../supabase.js';

const BUCKET = 'story-images';
const APPLY = process.argv.includes('--apply');
const MIN_SAVING = 0.15; // only swap a file if it gets at least 15% smaller
const DIM = { cover: 1000, background: 1920, asset: 1200 };

const fmt = (n) => `${(n / 1048576).toFixed(2)} MB`;

async function listAll(prefix = '') {
  const out = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).list(prefix, { limit: 100, offset });
    if (error) throw error;
    for (const item of data) {
      if (item.id) out.push({ path: `${prefix}${item.name}`, size: item.metadata?.size ?? 0 });
      else out.push(...await listAll(`${prefix}${item.name}/`));
    }
    if (data.length < 100) return out;
  }
}

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, args, { stdio: 'ignore' });
    p.on('error', reject);
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });
}

async function shrink(file, buf, tmp) {
  const name = path.basename(file);
  if (/\.(png|jpe?g)$/i.test(name)) {
    const kind = name.split('-')[0];
    const body = await sharp(buf).rotate()
      .resize({ width: DIM[kind] ?? 1600, height: DIM[kind] ?? 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 }).toBuffer();
    return { body, mime: 'image/webp', newPath: file.replace(/\.[^.]+$/, '') + '-opt.webp' };
  }
  if (/\.mp3$/i.test(name)) {
    const input = path.join(tmp, 'in.mp3');
    const output = path.join(tmp, 'out.mp3');
    await writeFile(input, buf);
    const isMusic = name.startsWith('music-');
    await ffmpeg(['-y', '-i', input, '-vn', '-map_metadata', '-1', '-ac', isMusic ? '2' : '1', '-b:a', isMusic ? '96k' : '64k', output]);
    return { body: await readFile(output), mime: 'audio/mpeg', newPath: file.replace(/\.mp3$/i, '') + '-opt.mp3' };
  }
  return null; // already WebP or unknown: leave alone
}

async function replaceEverywhere(table, idCol, columns, map) {
  const { data, error } = await supabaseAdmin.from(table).select([idCol, ...columns].join(','));
  if (error) throw error;
  let changed = 0;
  for (const row of data) {
    const update = {};
    for (const col of columns) {
      const before = JSON.stringify(row[col]);
      if (before == null) continue;
      let after = before;
      for (const [from, to] of map) after = after.split(from).join(to);
      if (after !== before) update[col] = JSON.parse(after);
    }
    if (!Object.keys(update).length) continue;
    changed++;
    if (APPLY) {
      const { error: e } = await supabaseAdmin.from(table).update(update).eq(idCol, row[idCol]);
      if (e) throw e;
    }
  }
  console.log(`  ${table}: ${changed} row(s) ${APPLY ? 'updated' : 'would be updated'}`);
}

const files = (await listAll()).filter((f) => !/-opt\.(webp|mp3)$/.test(f.path));
const tmp = await mkdtemp(path.join(tmpdir(), 'assets-'));
const map = [];
let before = 0; let after = 0;

for (const f of files) {
  try {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(f.path);
    if (error) throw error;
    const buf = Buffer.from(await data.arrayBuffer());
    const result = await shrink(f.path, buf, tmp);
    if (!result || result.body.length > buf.length * (1 - MIN_SAVING)) {
      console.log(`skip   ${f.path} (${fmt(buf.length)})`);
      continue;
    }
    before += buf.length; after += result.body.length;
    console.log(`shrink ${f.path}: ${fmt(buf.length)} -> ${fmt(result.body.length)}`);
    if (APPLY) {
      const { error: upErr } = await supabaseAdmin.storage.from(BUCKET)
        .upload(result.newPath, result.body, { contentType: result.mime, upsert: true, cacheControl: '31536000' });
      if (upErr) throw upErr;
    }
    const url = (p) => supabaseAdmin.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
    map.push([url(f.path), url(result.newPath)]);
  } catch (err) {
    console.warn(`FAILED ${f.path}: ${err.message}`);
  }
}
await rm(tmp, { recursive: true, force: true });

console.log(`\nTotal: ${fmt(before)} -> ${fmt(after)} (${before ? Math.round((1 - after / before) * 100) : 0}% smaller) across ${map.length} file(s)`);
if (map.length) {
  console.log('\nReferences:');
  await replaceEverywhere('stories', 'id', ['cover_image_path', 'background_music_path'], map);
  await replaceEverywhere('scenes', 'id', ['background_image_path', 'sound_effect_path', 'character_config'], map);
  await replaceEverywhere('story_versions', 'id', ['content'], map);
}
if (!APPLY) console.log('\nDry run only. Re-run with --apply to make these changes.');
