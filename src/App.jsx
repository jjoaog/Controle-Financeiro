import { useEffect, useState } from 'react';
import { CATS, LIMITE, PCT, kind, sum, brl, mesKey, hoje, comprimir, exportarCSV, proximoDAS, projecao,
  fmtData, mesNome, iso, diasAte } from './lib.js';
import { supabase } from './supabase.js';
import { listar, criar, atualizar, apagar, urlFoto, exportarBackup, restaurarBackup } from './api.js';

function Form({ inicial, onSalvar, onCancelar, ocupado }) {
  const editando = !!inicial?.id;
  const [tipo, setTipo] = useState(inicial?.tipo || 'receita');
  const [valor, setValor] = useState(inicial?.valor != null ? String(inicial.valor).replace('.', ',') : '');
  const [data, setData] = useState(inicial?.data || hoje());
  const [cat, setCat] = useState(inicial?.tipo === 'despesa' && inicial?.cat ? inicial.cat : CATS[0][0]);
  const [desc, setDesc] = useState(inicial?.desc || '');
  const [foto, setFoto] = useState('');
  const [n, setN] = useState(0);
  const pick = async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try { setFoto(await comprimir(f)); } catch { /* ignora */ }
  };
  const salvarForm = async () => {
    const v = parseFloat(String(valor).replace(',', '.'));
    if (!(v > 0) || ocupado) return;
    const ok = await onSalvar({ tipo, valor: v, data, desc, cat: tipo === 'receita' ? 'Receita' : cat }, foto);
    if (ok && !editando) { setValor(''); setDesc(''); setFoto(''); setN(n + 1); }
  };
  return (
    <div className="card">
      {editando && <b>Editar lançamento</b>}
      <div className="row">
        <select value={tipo} onChange={e => setTipo(e.target.value)}>
          <option value="receita">Receita</option><option value="despesa">Despesa</option>
        </select>
        <input inputMode="decimal" placeholder="Valor (R$)" value={valor} onChange={e => setValor(e.target.value)} />
        <input type="date" value={data} onChange={e => setData(e.target.value)} />
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        {tipo === 'despesa' && (
          <select value={cat} onChange={e => setCat(e.target.value)}>
            {CATS.map(c => <option key={c[0]}>{c[0]}</option>)}
          </select>
        )}
        <input placeholder={tipo === 'receita' ? 'Cliente / descrição' : 'Descrição'} value={desc} onChange={e => setDesc(e.target.value)} />
      </div>
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
        <input key={n} type="file" accept="image/*" onChange={pick} />
        {foto && <img src={foto} alt="Comprovante" style={{ height: 44, borderRadius: 6 }} />}
      </div>
      {editando && inicial.foto && !foto && <div className="mut">Já tem comprovante. Escolha outra foto só se quiser substituir.</div>}
      <button className="btn" disabled={ocupado} onClick={salvarForm}>{ocupado ? 'Salvando…' : editando ? 'Salvar alterações' : 'Adicionar'}</button>
      {editando && <button className="btn" style={{ background: 'var(--bd)', color: 'var(--tx)' }} onClick={onCancelar}>Cancelar</button>}
    </div>
  );
}

function Lanc({ items, ano, preset, ocupado, onAdd, onEdit, onRemove, onVer }) {
  const [edit, setEdit] = useState(null);
  const ys = items.filter(i => i.data.startsWith(ano)).sort((a, b) => b.data.localeCompare(a.data));
  const salvarForm = async (c, f) => {
    if (edit) { const ok = await onEdit(edit, c, f); if (ok) setEdit(null); return ok; }
    return onAdd(c, f);
  };
  return (
    <div>
      <Form key={edit ? edit.id : 'novo'} inicial={edit || preset} onSalvar={salvarForm} onCancelar={() => setEdit(null)} ocupado={ocupado} />
      <div className="card">
        {ys.length === 0 && <div className="mut">Nenhum lançamento em {ano}.</div>}
        {ys.map(i => (
          <div className="it" key={i.id}>
            <div>
              <div>{i.desc || i.cat} {i.foto && <button className="x" title="Ver comprovante" onClick={() => onVer(i)}>📎</button>}</div>
              <div className="mut">{i.data.split('-').reverse().join('/')} · {i.cat}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className={i.tipo === 'receita' ? 'rec' : 'des'}>{i.tipo === 'receita' ? '+' : '−'} {brl(i.valor)}</span>
              <button className="x" title="Editar" onClick={() => { setEdit(i); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>✏️</button>
              <button className="x" title="Excluir" onClick={() => onRemove(i)}>×</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Backup({ items, onRestaurar }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const nFotos = items.filter(i => i.foto).length;
  const baixar = async () => {
    setBusy(true); setMsg('Preparando o backup…');
    try { await exportarBackup(items); setMsg('Backup baixado.'); } catch { setMsg('Não foi possível gerar o backup.'); }
    setBusy(false);
  };
  const escolher = async e => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true); setMsg('Restaurando…');
    setMsg(await onRestaurar(f));
    setBusy(false);
  };
  return (
    <div>
      <div className="card">
        <b>Cópia de segurança</b>
        <div className="mut" style={{ margin: '6px 0' }}>Seus dados ficam guardados na nuvem (Supabase). O plano gratuito não faz backup automático, então baixe uma cópia de vez em quando e guarde fora do app (Google Drive, por exemplo). O arquivo tem {items.length} lançamento(s) e {nFotos} comprovante(s).</div>
        <button className="btn" disabled={busy} onClick={baixar}>Baixar backup completo</button>
      </div>
      <div className="card">
        <b>Restaurar ou importar backup</b>
        <div className="mut" style={{ margin: '6px 0' }}>Aceita backups novos e também os da versão antiga do app (que guardava só no aparelho). Lançamentos que já existem não são duplicados.</div>
        <input type="file" accept="application/json,.json" disabled={busy} onChange={escolher} />
        {msg && <div style={{ marginTop: 8 }}><b>{msg}</b></div>}
      </div>
    </div>
  );
}

function Inicio({ items, ano, setTab, onDAS }) {
  const ys = items.filter(i => i.data.startsWith(ano));
  const rec = sum(ys.filter(i => i.tipo === 'receita')), des = sum(ys.filter(i => i.tipo === 'despesa'));
  const ag = new Date();
  const mm = items.filter(i => i.data.startsWith(mesKey(ag)));
  const mr = sum(mm.filter(i => i.tipo === 'receita')), md = sum(mm.filter(i => i.tipo === 'despesa'));
  const p = Math.min(100, rec / LIMITE * 100);
  const ms = [];
  for (let k = 5; k >= 0; k--) {
    const d = new Date(ag.getFullYear(), ag.getMonth() - k, 1);
    const l = items.filter(i => i.data.startsWith(mesKey(d)));
    ms.push({ n: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
      r: sum(l.filter(i => i.tipo === 'receita')), d: sum(l.filter(i => i.tipo === 'despesa')) });
  }
  const mx = Math.max(1, ...ms.map(m => Math.max(m.r, m.d)));
  const cats = CATS.map(c => [c[0], sum(ys.filter(i => i.tipo === 'despesa' && i.cat === c[0]))])
    .filter(c => c[1] > 0).sort((a, b) => b[1] - a[1]);
  const cm = Math.max(1, ...cats.map(c => c[1]));
  const sem = ys.filter(i => i.tipo === 'despesa' && !i.foto).length;
  const proj = projecao(rec, ano, ag);
  const das = proximoDAS(ag);
  const diasDas = diasAte(das.venc, ag);
  const dasPago = items.some(i => kind(i.cat) === 'das' && i.data > iso(das.anterior) && i.data <= iso(das.venc));
  const dasn = new Date(ag.getFullYear(), 4, 31);
  const diasDasn = diasAte(dasn, ag);
  const txtDias = d => d === 0 ? 'hoje' : d === 1 ? 'em 1 dia' : 'em ' + d + ' dias';
  return (
    <div>
      <div className="card">
        <b>DAS de {mesNome(das.comp)}</b>
        <div className="mut">Vence {txtDias(diasDas)} ({fmtData(das.venc)}). Se cair em fim de semana ou feriado, confira a data.</div>
        {dasPago
          ? <div className="rec" style={{ marginTop: 6 }}>Pagamento registrado</div>
          : <button className="btn" onClick={() => onDAS(mesNome(das.comp))}>Registrar pagamento</button>}
        {diasDasn >= 0 && <div className="mut" style={{ marginTop: 8 }}>Declaração anual do MEI (ano {ag.getFullYear() - 1}): até 31/05, {txtDias(diasDasn)}.</div>}
      </div>
      <div className="card">
        <b>Este mês</b>
        <div className="kv"><span>Receitas</span><span className="rec">{brl(mr)}</span></div>
        <div className="kv"><span>Despesas</span><span className="des">{brl(md)}</span></div>
        <div className="kv"><span>Saldo</span><b>{brl(mr - md)}</b></div>
      </div>
      <div className="card">
        <b>Limite do MEI em {ano}</b>
        <div className="bar"><i style={{ width: p + '%', background: p >= 80 ? 'var(--rd)' : 'var(--ac)' }} /></div>
        <div className="mut">{brl(rec)} de {brl(LIMITE)} ({p.toFixed(0)}%){p >= 80 ? ' · atenção: perto do limite' : ''}</div>
        {proj && <div className="mut" style={{ marginTop: 6 }}>
          {proj.estourou ? 'Você passou do limite anual do MEI. Confirme com um contador o que fazer.'
            : proj.atinge ? 'No ritmo atual, você chega ao limite em ' + mesNome(proj.atinge) + '.'
            : 'No ritmo atual, você termina o ano com ' + brl(proj.anual) + ' (' + (proj.anual / LIMITE * 100).toFixed(0) + '% do limite).'}
        </div>}
        <div className="kv" style={{ marginTop: 8 }}><span>Resultado no ano (receitas − despesas)</span><b>{brl(rec - des)}</b></div>
      </div>
      <div className="card">
        <b>Últimos 6 meses</b>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 8 }}>
          {ms.map(m => (
            <div key={m.n} style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: 90, justifyContent: 'center' }}>
                <i style={{ width: '38%', height: (m.r / mx * 100) + '%', background: 'var(--gn)', borderRadius: 3 }} />
                <i style={{ width: '38%', height: (m.d / mx * 100) + '%', background: 'var(--rd)', borderRadius: 3 }} />
              </div>
              <div className="mut">{m.n}</div>
            </div>
          ))}
        </div>
        <div className="mut">Verde: receitas · Vermelho: despesas</div>
      </div>
      <div className="card">
        <b>Despesas por categoria em {ano}</b>
        {cats.length === 0 && <div className="mut">Sem despesas ainda.</div>}
        {cats.map(c => (
          <div key={c[0]} style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{c[0]}</span><span>{brl(c[1])}</span></div>
            <div className="bar"><i style={{ width: (c[1] / cm * 100) + '%' }} /></div>
          </div>
        ))}
      </div>
      {sem > 0 && (
        <div className="card">
          <b>{sem} despesa{sem > 1 ? 's' : ''} sem comprovante</b>
          <div className="mut">Anexe a foto da nota ou do recibo ao lançar a despesa.</div>
          <button className="btn" onClick={() => setTab('lanc')}>Ir para lançamentos</button>
        </div>
      )}
    </div>
  );
}

function Resumo({ items, ano }) {
  const ys = items.filter(i => i.data.startsWith(ano));
  const rec = sum(ys.filter(i => i.tipo === 'receita')), des = sum(ys.filter(i => i.tipo === 'despesa'));
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return (
    <div>
      <div className="card">
        <div className="kv"><span>Receitas</span><span className="rec">{brl(rec)}</span></div>
        <div className="kv"><span>Despesas</span><span className="des">{brl(des)}</span></div>
        <div className="kv"><span>Saldo</span><b>{brl(rec - des)}</b></div>
      </div>
      <div className="card scroll">
        <b>Por mês</b>
        {meses.map((m, k) => {
          const mm = ys.filter(i => +i.data.slice(5, 7) === k + 1);
          return (
            <div className="kv" key={m}><span>{m}</span>
              <span><span className="rec">{brl(sum(mm.filter(i => i.tipo === 'receita')))}</span> · <span className="des">{brl(sum(mm.filter(i => i.tipo === 'despesa')))}</span></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IR({ items, ano }) {
  const [ativ, setAtiv] = useState('Serviços');
  const [ok, setOk] = useState('');
  const ys = items.filter(i => i.data.startsWith(ano));
  const rec = sum(ys.filter(i => i.tipo === 'receita'));
  const ds = ys.filter(i => i.tipo === 'despesa');
  const neg = sum(ds.filter(i => kind(i.cat) === 'neg'));
  const das = sum(ds.filter(i => kind(i.cat) === 'das'));
  const ded = ds.filter(i => kind(i.cat) === 'ded');
  const lucro = rec - neg - das;
  const isento = Math.max(0, rec * PCT[ativ] - das);
  const dif = Math.max(0, lucro - isento);
  const dedCats = CATS.filter(c => c[1] === 'ded');
  const txt = ['RESUMO ' + ano + ' (' + ativ + ')', 'Receita bruta: ' + brl(rec), 'Despesas do negócio: ' + brl(neg),
    'DAS pagos: ' + brl(das), 'Parcela isenta estimada: ' + brl(isento), 'Excedente a confirmar: ' + brl(dif),
    ...dedCats.map(c => c[0] + ' (dedutível): ' + brl(sum(ded.filter(i => i.cat === c[0]))))].join('\n');
  const copiar = async () => {
    try { await navigator.clipboard.writeText(txt); setOk('Copiado!'); } catch { setOk('Não foi possível copiar'); }
  };
  return (
    <div>
      <div className="card">
        <label className="mut">Tipo de atividade</label>
        <select value={ativ} onChange={e => setAtiv(e.target.value)}>
          {Object.keys(PCT).map(k => <option key={k}>{k}</option>)}
        </select>
        <div className="mut" style={{ marginTop: 6 }}>Percentual de lucro presumido: {(PCT[ativ] * 100).toFixed(0)}%</div>
      </div>
      <div className="card">
        <b>Atividade como MEI</b>
        <div className="kv"><span>Receita bruta no ano</span><span>{brl(rec)}</span></div>
        <div className="kv"><span>Despesas do negócio</span><span>{brl(neg)}</span></div>
        <div className="kv"><span>DAS pagos</span><span>{brl(das)}</span></div>
        <div className="kv"><span>Parcela isenta (estimativa)</span><b>{brl(isento)}</b></div>
        <div className="kv"><span>Lucro acima da parcela isenta</span><span>{brl(dif)}</span></div>
      </div>
      <div className="card">
        <b>Despesas dedutíveis (pessoa física)</b>
        {dedCats.map(c => <div className="kv" key={c[0]}><span>{c[0]}</span><span>{brl(sum(ded.filter(i => i.cat === c[0])))}</span></div>)}
      </div>
      <div className="card mut">Rascunho de apoio, não substitui a declaração oficial. Percentuais e limites mudam: confirme com a Receita Federal ou um contador. O excedente só é isento se houver escrituração contábil.</div>
      <button className="btn" onClick={copiar}>Copiar resumo</button>
      <div className="mut" style={{ textAlign: 'center', marginTop: 6 }}>{ok}</div>
      <button className="btn" onClick={() => exportarCSV(items, ano)}>Baixar lançamentos (CSV)</button>
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const entrar = async () => {
    setOcupado(true); setErro('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    setOcupado(false);
    if (error) setErro('E-mail ou senha incorretos, ou sem conexão com a internet.');
  };
  return (
    <div className="app">
      <h1>MEI Caixa</h1>
      <div className="card">
        <input type="email" autoComplete="username" placeholder="E-mail" value={email} onChange={e => setEmail(e.target.value)} />
        <input type="password" autoComplete="current-password" placeholder="Senha" style={{ marginTop: 8 }} value={senha}
          onChange={e => setSenha(e.target.value)} onKeyDown={e => e.key === 'Enter' && entrar()} />
        <button className="btn" disabled={ocupado} onClick={entrar}>{ocupado ? 'Entrando…' : 'Entrar'}</button>
        {erro && <div className="des" style={{ marginTop: 8 }}>{erro}</div>}
      </div>
    </div>
  );
}

function Principal({ sair }) {
  const [items, setItems] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [tab, setTab] = useState('ini');
  const [ano, setAno] = useState(String(new Date().getFullYear()));
  const [view, setView] = useState('');
  const [aviso, setAviso] = useState('');
  const [preset, setPreset] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const recarregar = async () => {
    try { setItems(await listar()); setAviso(''); }
    catch { setAviso('Não foi possível carregar os dados. Verifique a internet e tente de novo.'); }
    finally { setCarregando(false); }
  };
  useEffect(() => { recarregar(); }, []);

  const executar = async fn => {
    setOcupado(true);
    try { await fn(); return true; }
    catch (e) { setAviso('Não foi possível concluir: ' + (e?.message || 'verifique a internet.')); return false; }
    finally { setOcupado(false); }
  };
  const adicionar = (c, foto) => executar(async () => {
    const r = await criar(c, foto);
    setItems(l => [r.item, ...l]); setPreset(null);
    if (r.fotoErro) setAviso('O lançamento foi salvo, mas a foto não pôde ser enviada. Edite o lançamento para tentar de novo.');
  });
  const editar = (orig, c, foto) => executar(async () => {
    const r = await atualizar(orig, c, foto);
    setItems(l => l.map(x => x.id === orig.id ? r.item : x));
    if (r.fotoErro) setAviso('Os dados foram salvos, mas a nova foto não pôde ser enviada.');
  });
  const remover = i => executar(async () => { await apagar(i); setItems(l => l.filter(x => x.id !== i.id)); });
  const ver = i => executar(async () => { setView(await urlFoto(i)); });
  const restaurar = async f => {
    try { const n = await restaurarBackup(f); await recarregar(); return n + ' lançamento(s) restaurado(s).'; }
    catch { return 'Arquivo inválido ou não foi possível restaurar.'; }
  };
  const registrarDAS = comp => {
    setPreset({ tipo: 'despesa', cat: 'DAS (imposto MEI)', desc: 'DAS ' + comp });
    setTab('lanc');
  };

  const anos = [...new Set([String(new Date().getFullYear()), ...items.map(i => i.data.slice(0, 4))])].sort().reverse();
  const T = [['ini', 'Início'], ['lanc', 'Lançar'], ['res', 'Resumo'], ['ir', 'Imposto'], ['bkp', 'Backup']];
  return (
    <div className="app">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h1>MEI Caixa</h1>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select style={{ width: 'auto' }} value={ano} onChange={e => setAno(e.target.value)}>
            {anos.map(a => <option key={a}>{a}</option>)}
          </select>
          <button className="x" title="Sair" onClick={sair}>Sair</button>
        </div>
      </div>
      <div className="tabs">
        {T.map(t => <button key={t[0]} className={tab === t[0] ? 'on' : ''} onClick={() => setTab(t[0])}>{t[1]}</button>)}
      </div>
      {aviso && <div className="card"><b>{aviso}</b></div>}
      {carregando ? <div className="mut">Carregando…</div> : (
        <>
          {tab === 'ini' && <Inicio items={items} ano={ano} setTab={setTab} onDAS={registrarDAS} />}
          {tab === 'lanc' && <Lanc items={items} ano={ano} preset={preset} ocupado={ocupado} onAdd={adicionar} onEdit={editar} onRemove={remover} onVer={ver} />}
          {tab === 'res' && <Resumo items={items} ano={ano} />}
          {tab === 'ir' && <IR items={items} ano={ano} />}
          {tab === 'bkp' && <Backup items={items} onRestaurar={restaurar} />}
        </>
      )}
      {view && <div className="modal" onClick={() => setView('')}><img src={view} alt="Comprovante" /></div>}
    </div>
  );
}

function Raiz() {
  const [sessao, setSessao] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (sessao === undefined) return <div className="app"><div className="mut">Carregando…</div></div>;
  if (!sessao) return <Login />;
  return <Principal key={sessao.user.id} sair={() => supabase.auth.signOut()} />;
}

export default function App() {
  if (!supabase) {
    return <div className="app"><div className="card"><b>Faltam as chaves do Supabase.</b><div className="mut">Copie o arquivo .env.example para .env, preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY e reinicie. Veja o README.</div></div></div>;
  }
  return <Raiz />;
}
