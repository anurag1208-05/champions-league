// MongoDB when MONGODB_URI is set, otherwise a JSON file
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import mongoose from 'mongoose';

export async function mongoStore(uri) {
  await mongoose.connect(uri);
  const Tournament = mongoose.models.Tournament || mongoose.model('Tournament', new mongoose.Schema({
    _id: String, name: String, sport: String, category: String, lowerWins: Boolean, info: String, players: [mongoose.Schema.Types.Mixed], format: String, overs: Number,
    teams: [String], matches: [mongoose.Schema.Types.Mixed], createdAt: Number,
  }, { versionKey: false, minimize: false }));
  const plain = (d) => d && { ...d, id: d._id };
  return {
    list: async () => (await Tournament.find().sort({ createdAt: -1 }).lean()).map(plain),
    get: async (id) => plain(await Tournament.findById(id).lean()),
    save: async ({ id, _id, ...t }) => { await Tournament.replaceOne({ _id: id }, t, { upsert: true }); },
    remove: async (id) => (await Tournament.deleteOne({ _id: id })).deletedCount > 0,
  };
}

export async function fileStore(path) {
  let all = [];
  try { all = JSON.parse(await readFile(path, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  let queue = Promise.resolve();
  const flush = () => (queue = queue.then(async () => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path + '.tmp', JSON.stringify(all));
    await rename(path + '.tmp', path);
  }));
  return {
    list: async () => structuredClone(all).sort((a, b) => b.createdAt - a.createdAt),
    get: async (id) => structuredClone(all.find((t) => t.id === id)),
    save: async (t) => { all = [...all.filter((x) => x.id !== t.id), structuredClone(t)]; await flush(); },
    remove: async (id) => {
      const before = all.length;
      all = all.filter((t) => t.id !== id);
      await flush();
      return all.length < before;
    },
  };
}
