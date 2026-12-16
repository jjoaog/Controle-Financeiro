// Regras e configurações. Confira limites e percentuais todo ano com a Receita Federal ou um contador.
export const LIMITE = 81000;
export const PCT = {
  'Serviços': 0.32,
  'Comércio / indústria': 0.08,
  'Transporte de cargas': 0.08,
  'Transporte de passageiros': 0.16
};
// [nome, tipo]: neg = despesa do negócio, das = imposto MEI, ded = dedutível na pessoa física, pes = pessoal
export const CATS = [
  ['Material / estoque', 'neg'], ['Transporte', 'neg'], ['Internet e telefone', 'neg'],
  ['Outras do negócio', 'neg'], ['DAS (imposto MEI)', 'das'], ['Saúde', 'ded'],
  ['Educação', 'ded'], ['Previdência privada', 'ded'], ['Pessoal', 'pes']
];

export const kind = c => (CATS.find(x => x[0] === c) || [0, 'neg'])[1];
export const sum = a => a.reduce((s, i) => s + i.valor, 0);
export const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const mesKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
export const hoje = () => { const d = new Date(); return mesKey(d) + '-' + String(d.getDate()).padStart(2, '0'); };

// Reduz a foto antes de guardar
export const comprimir = f => new Promise((ok, err) => {
  const r = new FileReader();
  r.onerror = err;
  r.onload = () => {
    const im = new Image();
    im.onerror = err;
    im.onload = () => {
      const k = Math.min(1, 1400 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k);
      c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      ok(c.toDataURL('image/jpeg', 0.8));
    };
    im.src = r.result;
  };
  r.readAsDataURL(f);
});

export function exportarCSV(items, ano) {
  const linhas = [['data', 'tipo', 'categoria', 'descricao', 'valor'],
    ...items.filter(i => i.data.startsWith(ano)).sort((a, b) => a.data.localeCompare(b.data))
      .map(i => [i.data, i.tipo, i.cat, i.desc || '', String(i.valor).replace('.', ',')])];
  const csv = '\ufeff' + linhas.map(l => l.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'mei-caixa-' + ano + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

// ---- Datas, DAS e projeção do limite ----
export const iso = d => mesKey(d) + '-' + String(d.getDate()).padStart(2, '0');
export const fmtData = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
export const mesNome = d => d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
export const diasAte = (d, ag = new Date()) => Math.round((d - new Date(ag.getFullYear(), ag.getMonth(), ag.getDate())) / 864e5);

// DAS vence todo dia 20 e se refere ao mês anterior. Se cair em fim de semana ou feriado, confira a data.
export function proximoDAS(ag = new Date()) {
  const hojeZ = new Date(ag.getFullYear(), ag.getMonth(), ag.getDate());
  let venc = new Date(ag.getFullYear(), ag.getMonth(), 20);
  if (hojeZ > venc) venc = new Date(ag.getFullYear(), ag.getMonth() + 1, 20);
  return {
    venc,
    anterior: new Date(venc.getFullYear(), venc.getMonth() - 1, 20),
    comp: new Date(venc.getFullYear(), venc.getMonth() - 1, 1)
  };
}

// Projeção simples: mantém o ritmo de receitas do ano até hoje
export function projecao(rec, ano, ag = new Date()) {
  if (String(ag.getFullYear()) !== String(ano) || rec <= 0) return null;
  const ini = new Date(ag.getFullYear(), 0, 1);
  const dia = Math.max(1, Math.floor((ag - ini) / 864e5) + 1);
  const diasAno = (new Date(ag.getFullYear() + 1, 0, 1) - ini) / 864e5;
  const anual = rec / dia * diasAno;
  if (rec >= LIMITE) return { estourou: true, anual };
  if (anual > LIMITE) return { atinge: new Date(ini.getTime() + (LIMITE / rec * dia) * 864e5), anual };
  return { anual };
}
