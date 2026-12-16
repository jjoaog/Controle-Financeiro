import { supabase } from './supabase.js';
import { hoje } from './lib.js';

const BUCKET = 'comprovantes';
const deRow = r => ({ id: r.id, tipo: r.tipo, valor: Number(r.valor), data: r.data, desc: r.descricao || '',
  cat: r.categoria, foto: !!r.foto_path, fotoPath: r.foto_path || null });
const paraRow = c => ({ tipo: c.tipo, valor: c.valor, data: c.data, descricao: c.desc || '', categoria: c.cat });
const uid = async () => (await supabase.auth.getSession()).data.session.user.id;
const blobDe = async dataUrl => (await fetch(dataUrl)).blob();

export async function listar() {
  let todos = [], de = 0;
  for (;;) {
    const { data, error } = await supabase.from('lancamentos').select('*').order('data', { ascending: false }).range(de, de + 999);
    if (error) throw error;
    todos = todos.concat(data);
    if (data.length < 1000) break;
    de += 1000;
  }
  return todos.map(deRow);
}

async function enviarFoto(id, dataUrl) {
  const path = (await uid()) + '/' + id + '.jpg';
  const { error } = await supabase.storage.from(BUCKET).upload(path, await blobDe(dataUrl), { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  const { data, error: e2 } = await supabase.from('lancamentos').update({ foto_path: path }).eq('id', id).select().single();
  if (e2) throw e2;
  return data;
}

export async function criar(c, foto, idFixo) {
  const linha = idFixo ? { ...paraRow(c), id: idFixo } : paraRow(c);
  const { data, error } = await supabase.from('lancamentos').insert(linha).select().single();
  if (error) throw error;
  let row = data, fotoErro = false;
  if (foto) { try { row = await enviarFoto(data.id, foto); } catch { fotoErro = true; } }
  return { item: deRow(row), fotoErro };
}

export async function atualizar(orig, c, foto) {
  const { data, error } = await supabase.from('lancamentos').update(paraRow(c)).eq('id', orig.id).select().single();
  if (error) throw error;
  let row = data, fotoErro = false;
  if (foto) { try { row = await enviarFoto(orig.id, foto); } catch { fotoErro = true; } }
  return { item: deRow(row), fotoErro };
}

export async function apagar(i) {
  if (i.fotoPath) await supabase.storage.from(BUCKET).remove([i.fotoPath]);
  const { error } = await supabase.from('lancamentos').delete().eq('id', i.id);
  if (error) throw error;
}

export async function urlFoto(i) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(i.fotoPath, 300);
  if (error) throw error;
  return data.signedUrl;
}

// ---- Backup completo (lançamentos + fotos), para guardar fora do Supabase ----
const comoDataUrl = blob => new Promise((ok, err) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = err; r.readAsDataURL(blob); });

export async function exportarBackup(items) {
  const fotos = {};
  for (const i of items) {
    if (!i.fotoPath) continue;
    const { data: blob, error } = await supabase.storage.from(BUCKET).download(i.fotoPath);
    if (!error && blob) fotos[i.id] = await comoDataUrl(blob);
  }
  const itens = items.map(i => ({ id: i.id, tipo: i.tipo, valor: i.valor, data: i.data, desc: i.desc, cat: i.cat }));
  const json = JSON.stringify({ app: 'mei-caixa', versao: 2, gerado: new Date().toISOString(), itens, fotos });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = 'mei-caixa-backup-' + hoje() + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
}

// Aceita backups desta versão e também os da versão antiga (dados só no aparelho)
export async function restaurarBackup(file) {
  const d = JSON.parse(await file.text());
  if (d.app !== 'mei-caixa' || !Array.isArray(d.itens)) throw new Error('Arquivo inválido');
  const existentes = new Set((await listar()).map(i => i.id));
  let n = 0;
  for (const i of d.itens) {
    if (!i || !(i.valor > 0)) continue;
    const ehUuid = /^[0-9a-f-]{36}$/i.test(String(i.id));
    if (ehUuid && existentes.has(i.id)) continue;
    await criar({ tipo: i.tipo, valor: i.valor, data: i.data, desc: i.desc, cat: i.cat }, d.fotos?.[i.id] || '', ehUuid ? i.id : undefined);
    n++;
  }
  return n;
}
