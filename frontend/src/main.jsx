// STATIO — tela única (React). Compilado por esbuild (ver frontend/package.json).
import React, { useState, useEffect, useMemo, useRef, useContext, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import * as L from 'lucide';

// Só os ícones usados entram no pacote (o lucide inteiro tem ~2.500).
const ICONES = {
  'alarm-clock': L.AlarmClock,
  'badge-check': L.BadgeCheck,
  'ban': L.Ban,
  'camera': L.Camera,
  'camera-off': L.CameraOff,
  'car': L.Car,
  'check': L.Check,
  'circle-help': L.CircleHelp,
  'clock': L.Clock,
  'copy': L.Copy,
  'credit-card': L.CreditCard,
  'home': L.House,
  'image': L.Image,
  'list': L.List,
  'list-checks': L.ListChecks,
  'loader-circle': L.LoaderCircle,
  'log-out': L.LogOut,
  'moon': L.Moon,
  'motorbike': L.Motorbike,
  'pencil': L.Pencil,
  'pie-chart': L.ChartPie,
  'plus': L.Plus,
  'qr-code': L.QrCode,
  'search': L.Search,
  'search-x': L.SearchX,
  'settings': L.Settings,
  'shield-check': L.ShieldCheck,
  'sun': L.Sun,
  'trash-2': L.Trash2,
  'wallet': L.Wallet,
  'x': L.X,
  'zap': L.Zap,
  'zap-off': L.ZapOff,
  'zoom-in': L.ZoomIn,
  'zoom-out': L.ZoomOut,
  'undo-2': L.Undo2,
  'palette': L.Palette,
  'map-pin': L.MapPin,
  'ticket': L.Ticket,
  'heart-handshake': L.HeartHandshake,
  'calendar': L.Calendar,
  'chart-column': L.ChartColumn,
  'clipboard-paste': L.ClipboardPaste,
  'scan-line': L.ScanLine,
  'arrow-up': L.ArrowUp,
  'arrow-down': L.ArrowDown,
  'users': L.Users,
  'rows-3': L.Rows3,
  'refresh-cw': L.RefreshCw,
  'circle-check': L.CircleCheck
};


function Icon({name, size = 20, className = ''}){
  const node = ICONES[name];
  if(!node){ console.warn('Ícone não registrado:', name); return null; }
  const cls = className || 'w-5 h-5';
  return (
    <span style={{display: 'inline-flex', width: size, height: size, alignItems: 'center', justifyContent: 'center'}} aria-hidden="true">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
           strokeLinecap="round" strokeLinejoin="round" className={cls}>
        {node.map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
      </svg>
    </span>
  );
}

const API_ROOT = (document.querySelector('meta[name="api-base"]')?.content || (window.Capacitor?.isNativePlatform?.() ? '/api' : '')).replace(/\/+$/, '');
const API_BASE = API_ROOT + '/Automoveis';

// "Início" já traz tudo que é preciso para operar (resumo + cadastro +
// lista), por isso não existe um botão "Placas" separado.
const ABAS = [
  { id:'inicio',     label:'Início',     icon:'home' },
  { id:'relatorios', label:'Relatórios', icon:'pie-chart' },
  { id:'qrcodes',    label:'QR Codes',   icon:'qr-code' },
  { id:'blacklist',  label:'Blacklist',  icon:'ban' },
  { id:'config',     label:'Ajustes',    icon:'settings' },
];

// Estas abrem em tela própria; o resto fica na inicial.
const TELAS_PROPRIAS = ['relatorios', 'qrcodes', 'blacklist', 'config'];

function navDoHash(){
  const h = (location.hash || '').replace('#', '');
  return ABAS.some(a => a.id === h) ? h : 'inicio';
}

const METODOS_PAGAMENTO = [
  { value: 'dinheiro', label: 'Dinheiro' },
  { value: 'pix', label: 'Pix' },
];

function formatBRL(value){
  if(value === '' || value === null || value === undefined) return '';
  const n = Number(value) || 0;
  return n.toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
}

function uuid(){
  return crypto?.randomUUID?.() || ('id-' + Math.random().toString(36).slice(2));
}

function metodoLabel(metodo){
  if(metodo === 'nao_informado') return 'Não informado';
  return METODOS_PAGAMENTO.find(m => m.value === metodo)?.label || metodo;
}

// Soma só a parte que quita a conta do veículo (o troco NÃO entra aqui).
function somaPagamentos(pagamentos){
  return (pagamentos || []).reduce((s, p) => s + (Number(p.valor) || 0), 0);
}

// Troco devolvido (dinheiro + Pix). Abate do caixa: valor final do veículo =
// soma dos pagamentos (o que o cliente entregou) - troco devolvido.
function somaTroco(pagamentos){
  return (pagamentos || []).reduce((s, p) => s + (Number(p.trocoDinheiro) || 0) + (Number(p.trocoPix) || 0), 0);
}

// Placa: guardamos só letras/números em maiúsculas (ABC1234 / ABC1D23), assim
// "ABC-1234" e "abc1234" são a MESMA placa na checagem de duplicidade e blacklist.
function normPlaca(v){ return (v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function formatPlaca(v){
  const n = normPlaca(v);
  return /^[A-Z]{3}[0-9]{4}$/.test(n) ? n.slice(0,3) + '-' + n.slice(3) : n;
}
function digitarPlaca(v){ return v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 8); }

// Maiúsculas SEMPRE (mesmo com Caps Lock desligado, teclado do celular ou colar texto),
// mantendo o cursor onde estava.
function handlePlaca(setter){
  return e => {
    const el = e.target, pos = el.selectionStart;
    setter(digitarPlaca(el.value));
    requestAnimationFrame(() => { try { el.setSelectionRange(pos, pos); } catch {} });
  };
}

function hojeISO(){ return new Date().toLocaleDateString('sv-SE'); } // AAAA-MM-DD, horário local

// ---- Pix (BR Code estático) ----
function crc16(str){
  let crc = 0xFFFF;
  for(let i = 0; i < str.length; i++){
    crc ^= str.charCodeAt(i) << 8;
    for(let j = 0; j < 8; j++) crc = ((crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1)) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function tlv(id, v){ return id + String(v.length).padStart(2, '0') + v; }
function semAcento(t){ return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().toUpperCase(); }
// Pix "copia e cola" para a chave + valor. Sem valor (0/vazio) o cliente digita no app do banco.
function brCode({chave, nome, cidade, valor}){
  const conta = tlv('00', 'br.gov.bcb.pix') + tlv('01', (chave || '').trim());
  let p = tlv('00', '01') + tlv('01', '11') + tlv('26', conta) + tlv('52', '0000') + tlv('53', '986');
  if(Number(valor) > 0) p += tlv('54', Number(valor).toFixed(2));
  p += tlv('58', 'BR') + tlv('59', semAcento(nome).slice(0, 25) || 'RECEBEDOR')
     + tlv('60', semAcento(cidade).slice(0, 15) || 'BRASIL') + tlv('62', tlv('05', '***')) + '6304';
  return p + crc16(p);
}

// Data curta (sem segundos) e tempo de permanência.
// Cores de veículo (as mais comuns na frota brasileira).
const CORES = [
  ['Branco', '#f5f5f4'], ['Preto', '#18181b'], ['Prata', '#c0c4c9'], ['Cinza', '#71717a'], ['Vermelho', '#dc2626'],
  ['Azul', '#2563eb'], ['Verde', '#16a34a'], ['Amarelo', '#facc15'], ['Marrom/Bege', '#a16207'],
];
function corHex(nome){ return (CORES.find(c => c[0] === nome) || [])[1]; }
function CorDot({cor, className = 'w-3 h-3'}){
  const hex = corHex(cor);
  if(!cor) return null;
  return <span title={cor} aria-label={'Cor ' + cor} className={'inline-block shrink-0 rounded-full ring-1 ring-zinc-400/60 ' + className}
               style={{ background: hex || 'conic-gradient(#dc2626,#facc15,#16a34a,#2563eb,#dc2626)' }}/>;
}
function CorPicker({valor, onChange, idBase}){
  return (
    <div role="radiogroup" aria-label="Cor do veículo" className="flex flex-wrap gap-1.5">
      {CORES.map(([nome]) => (
        <button type="button" key={nome} role="radio" aria-checked={valor === nome} id={idBase + nome}
                onClick={()=>onChange(valor === nome ? '' : nome)}
                className={'inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs transition ' + (valor === nome ? 'border-brand-600 bg-brand-600/15 font-semibold' : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')}>
          <CorDot cor={nome} />{nome}
        </button>
      ))}
    </div>
  );
}

// Próxima ficha livre entre os veículos que ainda estão no pátio.
function proximaFicha(items){
  const usadas = new Set(items.filter(i => !i.saida && i.ficha).map(i => i.ficha));
  let n = 1; while(usadas.has(n)) n++;
  return n;
}

// Modal acessível: foco entra no diálogo, Tab fica preso dentro dele e, ao
// fechar, o foco volta para quem abriu.
function useFocusTrap(ativo){
  const ref = useRef(null);
  useEffect(()=>{
    if(!ativo) return;
    const antes = document.activeElement;
    const el = ref.current;
    el?.focus({ preventScroll: true });
    function onKey(e){
      if(e.key !== 'Tab' || !el) return;
      const f = [...el.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,a[href],[tabindex]:not([tabindex="-1"])')]
        .filter(x => x.offsetParent !== null);
      if(!f.length) return;
      const prim = f[0], ult = f[f.length - 1];
      if(e.shiftKey && (document.activeElement === prim || document.activeElement === el)){ e.preventDefault(); ult.focus(); }
      else if(!e.shiftKey && document.activeElement === ult){ e.preventDefault(); prim.focus(); }
    }
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); antes?.focus?.({ preventScroll: true }); };
  }, [ativo]);
  return ref;
}

// "Pix copia e cola" (BR Code): confere o CRC e lê o valor fixo (campo 54), se houver.
function lerBrCode(txt){
  const t = (txt || '').trim();
  if(!/^000201/.test(t) || t.length < 30) return null;
  if(crc16(t.slice(0, -4)) !== t.slice(-4).toUpperCase()) return null;
  let i = 0, valor = 0;
  while(i + 4 <= t.length){
    const id = t.slice(i, i + 2), n = Number(t.slice(i + 2, i + 4));
    if(Number.isNaN(n)) break;
    if(id === '54') valor = Number(t.slice(i + 4, i + 4 + n)) || 0;
    i += 4 + n;
  }
  return { payload: t, valor };
}

// Lê o QR Code de uma foto: leitor nativo do aparelho, senão jsQR.
async function lerQrDeImagem(dataUrl){
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  if('BarcodeDetector' in window){
    try{
      const r = await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(img);
      if(r[0]?.rawValue) return r[0].rawValue;
    }catch{}
  }
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  return jsQR(d.data, d.width, d.height)?.data || null;
}

function fmtData(ms){ return new Date(ms).toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short' }); }
function fmtDuracao(ini, fim){
  const min = Math.max(0, Math.floor(((fim || Date.now()) - ini) / 60000));
  if(min < 60) return min + ' min';
  const h = Math.floor(min / 60), m = min % 60;
  return h + 'h' + (m ? ' ' + String(m).padStart(2, '0') + 'min' : '');
}

function round2(n){ return Math.round((Number(n) || 0) * 100) / 100; }

// ---- Modelo de edição (UI) ----
// Linha de pagamento na tela: { id, metodo, valor, trocos: [{id, tipo, valor}] }
// (tipo '' = ainda não escolhido). Ao salvar vira { trocoDinheiro, trocoPix }.
// Forma de pagamento que já vem marcada (Ajustes → Cobrança).
let METODO_PADRAO = 'pix';
function novaLinha(valor = ''){
  return { id: uuid(), metodo: METODO_PADRAO, valor, trocos: [] };
}

function linhaDoServidor(p){
  const trocos = [];
  if(Number(p.trocoDinheiro) > 0) trocos.push({ id: uuid(), tipo: 'dinheiro', valor: p.trocoDinheiro });
  if(Number(p.trocoPix) > 0) trocos.push({ id: uuid(), tipo: 'pix', valor: p.trocoPix });
  return {
    id: p.id || uuid(),
    metodo: p.metodo === 'nao_informado' ? 'pix' : p.metodo,
    valor: p.valor,
    trocos,
  };
}

function somaTrocosUI(linhas){
  return (linhas || []).reduce((s, l) => s + (l.trocos || []).reduce((t, x) => t + (Number(x.valor) || 0), 0), 0);
}

// Valida as linhas, calcula o valor final (recebido - troco) e, se diferir
// do previsto, pede confirmação. Retorna { erro } | { cancelado } | { pagamentos, valorFinal }.
function finalizarPagamento(linhas, previsto){
  if(!linhas || linhas.length === 0) return { erro: 'Adicione ao menos uma forma de pagamento.' };
  const pagamentos = [];
  for(const l of linhas){
    const t = { dinheiro: 0, pix: 0 };
    for(const tr of (l.trocos || [])){
      const v = Number(tr.valor) || 0;
      if(v <= 0) continue;
      if(!tr.tipo) return { erro: 'Escolha se o troco é em Dinheiro ou Pix.' };
      t[tr.tipo] += v;
    }
    pagamentos.push({
      id: l.id || uuid(),
      metodo: l.metodo,
      valor: Number(l.valor) || 0,
      trocoDinheiro: t.dinheiro,
      trocoPix: t.pix,
    });
  }
  const valorFinal = round2(somaPagamentos(pagamentos) - somaTroco(pagamentos));
  if(valorFinal <= 0) return { erro: 'O valor recebido (descontado o troco) precisa ser maior que zero.' };
  const prev = round2(previsto);
  if(Math.abs(valorFinal - prev) > 0.01){
    const ok = confirm('O valor recebido (' + formatBRL(valorFinal) + ') é diferente do previsto (' + formatBRL(prev) + '): '
            + (valorFinal > prev ? '+' : '-') + formatBRL(Math.abs(valorFinal - prev)) + '.\n\nConfirmar mesmo assim?');
    if(!ok) return { cancelado: true };
  }
  return { pagamentos, valorFinal };
}

// Redimensiona a foto no navegador (canvas nativo) antes de mandar pro
// servidor — sem isso uma foto de celular (4-8MB) viraria uma linha gigante
// de base64 no banco. Devolve um data URL JPEG já pequeno (1280px, boa p/ ler placa).
function resizeDataUrl(dataUrl, maxDim = 1280, quality = 0.8){
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Arquivo não é uma imagem válida.'));
    img.onload = () => {
      let { width, height } = img;
      if(width > maxDim || height > maxDim){
        const escala = maxDim / Math.max(width, height);
        width = Math.round(width * escala);
        height = Math.round(height * escala);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = dataUrl;
  });
}

function resizeImageFile(file, maxDim = 1280, quality = 0.8){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
    reader.onload = () => resizeDataUrl(reader.result, maxDim, quality).then(resolve, reject);
    reader.readAsDataURL(file);
  });
}

// Câmera ao vivo (getUserMedia) — usada só em computador (webcam) ou quando
// o aparelho não tem câmera nativa acessível. Tela cheia, HD, zoom e flash.
function CameraModal({onCapture, onFile, onClose, maxDim = 1280, quality = 0.8}){
  const trapRef = useFocusTrap(true);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [erro, setErro] = useState('');
  const [pronta, setPronta] = useState(false);
  const [temFlash, setTemFlash] = useState(false);
  const [flash, setFlash] = useState(false);
  const [flashErro, setFlashErro] = useState(false);
  const [zoomCap, setZoomCap] = useState(null);
  const [zoom, setZoom] = useState(1);
  const MSG = 'A câmera ao vivo não está disponível neste aplicativo/navegador. Use a câmera do aparelho:';

  useEffect(()=>{
    let ativo = true;
    (async ()=>{
      try{
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if(!ativo || !videoRef.current){ stream.getTracks().forEach(t=>t.stop()); return; }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setPronta(true);
        const track = stream.getVideoTracks()[0];
        const lerCaps = () => {
          const c = track?.getCapabilities?.() || {};
          if(c.torch) setTemFlash(true);
          if(c.zoom && c.zoom.max > c.zoom.min){
            setZoomCap({ min: c.zoom.min, max: c.zoom.max, step: c.zoom.step || 0.1 });
            setZoom(track.getSettings?.().zoom || c.zoom.min);
          }
          if(c.focusMode?.includes?.('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(()=>{});
        };
        // Alguns aparelhos só informam as capacidades alguns instantes depois do play().
        [0, 400, 1200].forEach(ms => setTimeout(()=>{ if(ativo) lerCaps(); }, ms));
      }catch(e){
        if(ativo) setErro(MSG);
      }
    })();
    // Alguns WebViews deixam o getUserMedia pendente para sempre (sem negar nem abrir).
    const t = setTimeout(()=>{ if(ativo && !streamRef.current) setErro(MSG); }, 6000);
    return ()=>{ ativo = false; clearTimeout(t); streamRef.current?.getTracks().forEach(t=>t.stop()); };
  }, []);

  useEffect(()=>{
    const onKey = e => { if(e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function alternarFlash(){
    const track = streamRef.current?.getVideoTracks()[0];
    const novo = !flash;
    try{
      await track.applyConstraints({ advanced: [{ torch: novo }] });
    }catch(e1){
      try{ await track.applyConstraints({ torch: novo }); }
      catch(e2){ setFlashErro(true); setTimeout(()=>setFlashErro(false), 2500); return; }
    }
    setFlash(novo);
  }

  function alterarZoom(v){
    setZoom(v);
    streamRef.current?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ zoom: v }] }).catch(()=>{});
  }

  // Captura exatamente o que aparece na tela (o vídeo é exibido com object-cover).
  function capturar(){
    const v = videoRef.current;
    if(!v || !v.videoWidth) return;
    const vw = v.videoWidth, vh = v.videoHeight;
    const ca = window.innerWidth / window.innerHeight, va = vw / vh;
    let sw = vw, sh = vh, sx = 0, sy = 0;
    if(va > ca){ sw = vh * ca; sx = (vw - sw) / 2; } else { sh = vw / ca; sy = (vh - sh) / 2; }
    const escala = Math.min(1, maxDim / Math.max(sw, sh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(sw * escala);
    canvas.height = Math.round(sh * escala);
    canvas.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    onCapture(canvas.toDataURL('image/jpeg', quality));
  }

  const btnRedondo = 'w-12 h-12 rounded-full inline-flex items-center justify-center backdrop-blur bg-black/40 text-white active:scale-95 transition';
  return (
    <div ref={trapRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Câmera" className="fixed inset-0 z-[70] bg-black outline-none">
      {erro
        ? <div className="absolute inset-0 text-white text-sm text-center p-6 grid gap-4 content-center justify-items-center">
            <div className="max-w-xs">{erro}</div>
            <label className="cursor-pointer px-5 py-3 rounded-2xl bg-white text-black font-semibold">
              Abrir câmera do aparelho
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile}/>
            </label>
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-white/15">Cancelar</button>
          </div>
        : <>
            <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover"/>
            {!pronta && <div className="absolute inset-0 flex items-center justify-center text-white/70 text-sm gap-2"><Icon name="loader-circle" className="w-4 h-4 animate-spin" /> Abrindo câmera…</div>}
            {/* Moldura-guia (placa é larga: ~3:1) */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92%] max-w-2xl aspect-[7/3] rounded-2xl border-2 border-white/60 shadow-[0_0_0_9999px_rgba(0,0,0,.35)]"></div>
            <div className="pointer-events-none absolute inset-x-0 top-1/2 mt-[calc(min(92vw,42rem)*3/14+1rem)] text-center text-xs text-white/80">Enquadre a placa dentro da moldura</div>

            <div className="absolute top-0 inset-x-0 flex items-center justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] bg-gradient-to-b from-black/60 to-transparent">
              <button type="button" onClick={onClose} aria-label="Fechar câmera" className={btnRedondo}>
                <Icon name="x" className="w-5 h-5" />
              </button>
              {temFlash && (
                <button type="button" onClick={alternarFlash} aria-pressed={flash} aria-label={flash ? 'Desligar flash' : 'Ligar flash'}
                        className={'w-12 h-12 rounded-full inline-flex items-center justify-center active:scale-95 transition ' + (flash ? 'bg-amber-400 text-black' : 'backdrop-blur bg-black/40 text-white')}>
                  <Icon name={flash ? 'zap' : 'zap-off'} className="w-5 h-5" />
                </button>
              )}
            </div>
            {flashErro && <div className="absolute top-20 inset-x-0 text-center text-xs text-white"><span className="px-3 py-1.5 rounded-full bg-black/70">Flash indisponível neste aparelho</span></div>}

            <div className="absolute bottom-0 inset-x-0 grid gap-4 justify-items-center p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/70 to-transparent">
              {zoomCap && (
                <div className="flex items-center gap-3 w-full max-w-xs text-white text-xs">
                  <Icon name="zoom-out" className="w-4 h-4 shrink-0" />
                  <input type="range" aria-label="Zoom" min={zoomCap.min} max={zoomCap.max} step={zoomCap.step} value={zoom}
                         onChange={e=>alterarZoom(Number(e.target.value))} className="flex-1 accent-amber-500"/>
                  <Icon name="zoom-in" className="w-4 h-4 shrink-0" />
                </div>
              )}
              <button type="button" onClick={capturar} disabled={!pronta} aria-label="Tirar foto"
                      className="w-20 h-20 rounded-full border-4 border-white p-1.5 disabled:opacity-40 active:scale-95 transition">
                <span className="block w-full h-full rounded-full bg-white"></span>
              </button>
            </div>
          </>}
    </div>
  )
}

// Botão único de foto. Ordem de preferência:
//  1) APK: câmera NATIVA do aparelho (plugin Camera do Capacitor) — foco, flash, zoom e HDR do próprio celular;
//  2) celular no navegador: app de câmera do aparelho (<input capture>);
//  3) computador: webcam ao vivo (CameraModal);
//  4) sem câmera: seletor de arquivos.
function BotaoFoto({temFoto, onFoto, onErro, className}){
  const inputRef = useRef(null);
  const [live, setLive] = useState(false);

  async function abrir(){
    const cam = window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.Camera;
    if(cam){
      try{
        const r = await cam.getPhoto({ quality: 85, width: 1600, allowEditing: false, resultType: 'dataUrl',
                                       source: 'CAMERA', correctOrientation: true, saveToGallery: false });
        onFoto(await resizeDataUrl(r.dataUrl));
      }catch(e){
        if(!/cancel/i.test(e?.message || '')) onErro(e?.message || 'Não foi possível abrir a câmera.');
      }
      return;
    }
    const celular = window.matchMedia?.('(pointer: coarse)').matches;
    if(celular || !navigator.mediaDevices?.getUserMedia){ inputRef.current?.click(); return; }
    setLive(true);
  }

  async function aoEscolherArquivo(e){
    const file = e.target.files?.[0];
    e.target.value = '';
    if(!file) return;
    try{ onFoto(await resizeImageFile(file)); }
    catch(err){ onErro(err.message || 'Falha ao processar a foto.'); }
  }

  return (
    <>
      <button type="button" onClick={abrir} className={className}>
        <Icon name="camera" className="w-4 h-4 shrink-0" />
        <span className="truncate">{temFoto ? 'Trocar foto' : 'Fotografar'}</span>
      </button>
      <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={aoEscolherArquivo}/>
      {live && <CameraModal onClose={()=>setLive(false)} onCapture={d=>{ onFoto(d); setLive(false); }}
                            onFile={e=>{ aoEscolherArquivo(e); setLive(false); }}/>}
    </>
  )
}

// Compatibiliza itens vindos do back-end antigo (campo único
// `metodoPagamento`) com o novo formato (`pagamentos: [...]`).
function migrateItem(item){
  let pagamentos;
  if(Array.isArray(item.pagamentos)){
    pagamentos = item.pagamentos.map(p => ({
      id: p.id || uuid(),
      metodo: p.metodo || p.metodoPagamento || 'nao_informado',
      valor: Number(p.valor) || 0,
      trocoDinheiro: Number(p.trocoDinheiro ?? p.troco) || 0,
      trocoPix: Number(p.trocoPix) || 0,
    }));
  } else if(item.pago && item.metodoPagamento){
    pagamentos = [{ id: uuid(), metodo: item.metodoPagamento, valor: Number(item.valor) || 0, trocoDinheiro: 0, trocoPix: 0 }];
  } else {
    pagamentos = [];
  }
  // Veículo marcado como pago no back-end mas sem detalhamento de método
  // (dados antigos): joga o valor num balde "não informado" para não sumir
  // do resumo — basta reabrir o veículo e escolher a forma correta.
  if(item.pago && pagamentos.length === 0){
    pagamentos = [{ id: uuid(), metodo: 'nao_informado', valor: Number(item.valor) || 0, trocoDinheiro: 0, trocoPix: 0 }];
  }
  const { metodoPagamento, ...rest } = item;
  return { ...rest, pagamentos };
}

async function parseErro(res, padrao){
  try{
    const data = await res.json();
    return data?.message || padrao;
  }catch{
    return padrao;
  }
}

// --------- Componentes ---------
function StatCard({icon, label, value, sub}){
  return (
          <div className="group h-full p-3 sm:p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40 shadow-sm hover:shadow-md transition animate-fadeIn">
            <div className="flex items-center gap-2 sm:gap-3">
          <span className="inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-brand-600/10 text-brand-700 dark:text-brand-300">
            <Icon name={icon} className="w-5 h-5" />
          </span>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] sm:text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate">{label}</div>
                {/* text-[15px] no celular: "R$ 1.234,56" não cabia em text-lg
                    dentro de um card de 2 colunas e saía cortado. */}
                <div className="text-[15px] sm:text-2xl font-semibold truncate">{value}</div>
                {sub && <div className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 sm:mt-1 whitespace-pre-line leading-snug">{sub}</div>}
              </div>
            </div>
          </div>
  )
}

const ConfigCtx = React.createContext({ precos: {}, pix: {}, qrcodes: [], isentos: [], patio: {} });

function QrSvg({texto, className}){
  const qr = useMemo(() => {
    try{
      const q = qrcode(0, 'M'); q.addData(texto); q.make();
      const n = q.getModuleCount(); let d = '';
      for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(q.isDark(r, c)) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
      return { n, d };
    }catch{ return null; }
  }, [texto]);
  if(!qr) return <div className="text-sm text-red-600 p-4">Não foi possível gerar o QR Code.</div>;
  return (
    <svg viewBox={'0 0 ' + (qr.n + 8) + ' ' + (qr.n + 8)} className={className} shapeRendering="crispEdges" role="img" aria-label="QR Code Pix">
      <rect width="100%" height="100%" fill="#fff"/><path d={qr.d} fill="#000"/>
    </svg>
  );
}

// Tela cheia para o cliente escanear: fundo branco, QR grande e valor em destaque.
function QrTela({titulo, valor, texto, imagem, onClose}){
  const [copiado, setCopiado] = useState(false);
  const ref = useFocusTrap(true);
  useEffect(()=>{
    const onKey = e => { if(e.key === 'Escape') onClose(); };
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = antes; };
  }, []);
  async function copiar(){
    try{ await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(()=>setCopiado(false), 2000); }
    catch{ alert('Não foi possível copiar neste aparelho.'); }
  }
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={'QR Code Pix ' + (titulo || '')} className="fixed inset-0 z-[80] outline-none bg-white text-zinc-900 flex flex-col items-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto">
      <button type="button" onClick={onClose} aria-label="Fechar" className="self-end p-3 rounded-full bg-zinc-100 hover:bg-zinc-200"><Icon name="x" className="w-5 h-5" /></button>
      <div className="flex-1 w-full max-w-md flex flex-col items-center justify-center gap-3 text-center">
        {titulo && <div className="text-lg font-semibold">{titulo}</div>}
        {Number(valor) > 0 && <div className="text-4xl font-extrabold tracking-tight">{formatBRL(valor)}</div>}
        {imagem
          ? <img src={imagem} alt={'QR Code ' + (titulo || '')} className="w-full max-w-[min(80vw,26rem)] aspect-square object-contain rounded-2xl border border-zinc-200"/>
          : <QrSvg texto={texto} className="w-full max-w-[min(80vw,26rem)] aspect-square rounded-2xl border border-zinc-200" />}
        <div className="text-sm text-zinc-500">Aponte a câmera ou o app do banco para pagar com Pix</div>
        {texto && !imagem && (
          <button type="button" onClick={copiar} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-zinc-300 text-sm font-medium hover:bg-zinc-50">
            <Icon name={copiado ? 'check' : 'copy'} className="w-4 h-4" />{copiado ? 'Copiado!' : 'Copiar Pix copia e cola'}
          </button>
        )}
      </div>
    </div>
  );
}

// ---- Aba QR Codes ----
function QrPainel({cfg, salvarCfg}){
  const pix = cfg.pix || {};
  const qrs = cfg.qrcodes || [];
  const [chave, setChave] = useState(pix.chave || '');
  const [nomeRec, setNomeRec] = useState(pix.nome || '');
  const [cidade, setCidade] = useState(pix.cidade || '');
  useEffect(()=>{ setChave(pix.chave || ''); setNomeRec(pix.nome || ''); setCidade(pix.cidade || ''); }, [pix.chave, pix.nome, pix.cidade]);

  const [avulso, setAvulso] = useState('');
  const [nome, setNome] = useState('');
  const [valor, setValor] = useState('');
  const [origem, setOrigem] = useState('gerado');
  const [imagem, setImagem] = useState(null);
  const [colado, setColado] = useState('');
  const [editId, setEditId] = useState(null);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState('');
  const [mostrar, setMostrar] = useState(null);
  const temPix = !!(pix.chave || '').trim();
  const inputCls = 'w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20';
  const cardCls = 'p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40';

  function salvarPix(e){
    e.preventDefault();
    if(!chave.trim()){ alert('Informe a chave Pix.'); return; }
    salvarCfg('pix', { chave: chave.trim(), nome: nomeRec.trim(), cidade: cidade.trim() });
  }
  function textoDe(q){ return brCode({ chave: pix.chave, nome: pix.nome, cidade: pix.cidade, valor: q.valor }); }
  function limparForm(){ setNome(''); setValor(''); setImagem(null); setColado(''); setErro(''); setEditId(null); setOrigem('gerado'); }
  function adicionar(e){
    e.preventDefault();
    if(!nome.trim()){ alert('Dê um nome ao QR Code (ex.: Carro R$ 20).'); return; }
    if(origem === 'gerado' && !temPix){ alert('Cadastre a chave Pix primeiro.'); return; }
    if(origem === 'imagem' && !imagem){ alert('Tire uma foto ou escolha a imagem do QR Code.'); return; }
    let payload = null;
    if(origem === 'colado'){
      const br = lerBrCode(colado);
      if(!br){ alert('Código Pix inválido. Cole o "Pix copia e cola" completo, do jeito que o banco gerou.'); return; }
      payload = br.payload;
    }
    const novo = { id: editId || uuid(), nome: nome.trim(), valor: Number(valor) || 0, tipo: origem,
                   imagem: origem === 'imagem' ? imagem : null, payload };
    salvarCfg('qrcodes', editId ? qrs.map(q => q.id === editId ? novo : q) : [...qrs, novo]);
    limparForm();
  }
  function editar(q){
    setEditId(q.id); setNome(q.nome); setValor(q.valor ? String(q.valor) : ''); setOrigem(q.tipo || 'gerado');
    setImagem(q.imagem || null); setColado(q.payload || ''); setErro('');
    document.getElementById('qr-nome')?.focus();
  }
  function aoColar(txt){
    setColado(txt);
    const br = lerBrCode(txt);
    if(br?.valor && !valor) setValor(String(br.valor));
  }
  // Foto do QR: tenta LER o código (fica nítido em qualquer tela); se não der, guarda a imagem.
  async function usarImagem(dataUrl){
    setErro(''); setLendo(true);
    try{
      const lido = await lerQrDeImagem(dataUrl);
      const br = lerBrCode(lido);
      if(br){ setOrigem('colado'); aoColar(br.payload); setImagem(null); return; }
      setImagem(dataUrl);
      if(lido) setErro('O QR Code foi lido, mas não é um Pix. A imagem será guardada como está.');
      else setErro('Não consegui ler o código da foto; a imagem será guardada como está.');
    }catch{ setImagem(dataUrl); }
    finally{ setLendo(false); }
  }
  function remover(q){
    if(!confirm('Remover o QR Code "' + q.nome + '"?')) return;
    salvarCfg('qrcodes', qrs.filter(x => x.id !== q.id));
  }
  async function escolherImagem(e){
    const f = e.target.files?.[0]; e.target.value = '';
    if(!f) return;
    try{ await usarImagem(await resizeImageFile(f, 1200, 0.92)); }
    catch(err){ setErro(err.message || 'Falha ao processar a imagem.'); }
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <form onSubmit={salvarPix} className={cardCls + ' grid gap-3'}>
        <div>
          <div className="font-semibold">Recebedor Pix</div>
          <div className="text-sm text-zinc-500 dark:text-zinc-400">Cadastre uma vez. Com a chave, o sistema gera o QR Code de qualquer valor.</div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-3">
            <label htmlFor="px-chave" className="text-xs text-zinc-500 dark:text-zinc-400">Chave Pix (CPF/CNPJ, e-mail, celular com +55 ou aleatória)</label>
            <input id="px-chave" value={chave} onChange={e=>setChave(e.target.value)} autoComplete="off" spellCheck={false} className={inputCls}/>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="px-nome" className="text-xs text-zinc-500 dark:text-zinc-400">Nome do recebedor</label>
            <input id="px-nome" value={nomeRec} onChange={e=>setNomeRec(e.target.value)} maxLength={25} className={inputCls}/>
          </div>
          <div>
            <label htmlFor="px-cidade" className="text-xs text-zinc-500 dark:text-zinc-400">Cidade</label>
            <input id="px-cidade" value={cidade} onChange={e=>setCidade(e.target.value)} maxLength={15} className={inputCls}/>
          </div>
        </div>
        <div><button className="px-4 py-2 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110">Salvar recebedor</button></div>
      </form>

      <div className={cardCls + ' grid gap-3'}>
        <div>
          <div className="font-semibold">Cobrança avulsa</div>
          <div className="text-sm text-zinc-500 dark:text-zinc-400">Digite o valor e mostre o QR Code ao cliente.</div>
        </div>
        <div className="flex items-end gap-2 flex-wrap">
          <div className="flex-1 min-w-[8rem]">
            <label htmlFor="px-avulso" className="text-xs text-zinc-500 dark:text-zinc-400">Valor (R$)</label>
            <input id="px-avulso" type="number" inputMode="decimal" step="0.01" min="0" placeholder="0,00" value={avulso}
                   onChange={e=>setAvulso(e.target.value.replace(',','.'))} className={inputCls}/>
          </div>
          <button type="button" disabled={!temPix || !(Number(avulso) > 0)}
                  onClick={()=>setMostrar({ titulo: 'Cobrança', valor: Number(avulso), texto: textoDe({ valor: avulso }) })}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110 disabled:opacity-40">
            <Icon name="qr-code" className="w-4 h-4" /> Mostrar QR
          </button>
        </div>
        {!temPix && <div className="text-xs text-orange-700 dark:text-orange-300">Cadastre a chave Pix acima para gerar QR Codes.</div>}
      </div>

      <form onSubmit={adicionar} className={cardCls + ' grid gap-3'}>
        <div>
          <div className="font-semibold">{editId ? 'Editar QR Code' : 'Novo QR Code salvo'}</div>
          <div className="text-sm text-zinc-500 dark:text-zinc-400">Atalhos com valor pronto (ex.: Carro, Moto, Evento), o "Pix copia e cola" do banco ou a foto de um QR Code que você já tem.</div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="qr-nome" className="text-xs text-zinc-500 dark:text-zinc-400">Nome</label>
            <input id="qr-nome" value={nome} onChange={e=>setNome(e.target.value)} placeholder="Ex.: Carro" className={inputCls}/>
          </div>
          <div>
            <label htmlFor="qr-valor" className="text-xs text-zinc-500 dark:text-zinc-400">Valor (R$, opcional)</label>
            <input id="qr-valor" type="number" inputMode="decimal" step="0.01" min="0" placeholder="0,00" value={valor}
                   onChange={e=>setValor(e.target.value.replace(',','.'))} className={inputCls}/>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap text-sm">
          {[['gerado','Gerar pela minha chave Pix'],['colado','Colar Pix copia e cola'],['imagem','Foto/imagem do QR Code']].map(([v,l]) => (
            <button type="button" key={v} onClick={()=>setOrigem(v)}
                    className={'px-3 py-2 rounded-xl border transition ' + (origem===v ? 'bg-brand-600 text-zinc-900 border-brand-600 font-semibold' : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')}>{l}</button>
          ))}
        </div>
        {origem === 'colado' && (
          <div>
            <label htmlFor="qr-colado" className="text-xs text-zinc-500 dark:text-zinc-400">Pix copia e cola</label>
            <textarea id="qr-colado" rows={3} value={colado} onChange={e=>aoColar(e.target.value)} spellCheck={false} placeholder="000201..."
                      className={inputCls + ' font-mono text-xs break-all'}/>
            {colado && <div className={'text-xs mt-1 ' + (lerBrCode(colado) ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600')}>
              {lerBrCode(colado) ? 'Código Pix válido' + (lerBrCode(colado).valor ? ' · valor fixo ' + formatBRL(lerBrCode(colado).valor) : ' · valor livre') : 'Código incompleto ou inválido'}</div>}
          </div>
        )}
        {origem === 'imagem' && (
          <div className="flex items-center gap-2 flex-wrap">
            <BotaoFoto temFoto={!!imagem} onFoto={usarImagem} onErro={setErro}
                       className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"/>
            <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <Icon name="image" className="w-4 h-4" /> Escolher imagem
              <input type="file" accept="image/*" className="hidden" onChange={escolherImagem}/>
            </label>
            {imagem && <img src={imagem} alt="Prévia do QR Code" className="w-16 h-16 rounded-lg object-contain bg-white border border-zinc-200"/>}
            {lendo && <div className="text-xs text-zinc-500">Lendo o QR Code…</div>}
            {erro && <div className="text-xs text-orange-700 dark:text-orange-300">{erro}</div>}
          </div>
        )}
        <div className="flex gap-2 flex-wrap">
          <button className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110"><Icon name={editId ? 'check' : 'plus'} className="w-4 h-4" />{editId ? 'Salvar alterações' : 'Salvar QR Code'}</button>
          {editId && <button type="button" onClick={limparForm} className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800">Cancelar edição</button>}
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {qrs.length === 0 && (
          <div className="lg:col-span-2 p-6 text-center rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 text-sm text-zinc-500 dark:text-zinc-400">Nenhum QR Code salvo ainda.</div>
        )}
        {qrs.map(q => {
          const gerado = q.tipo === 'gerado' || !q.tipo;
          const texto = q.tipo === 'colado' ? q.payload : (gerado && temPix ? textoDe(q) : null);
          return (
            <div key={q.id} className="p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40 flex items-center gap-3">
              <button type="button" onClick={()=>setMostrar({ titulo: q.nome, valor: q.valor, texto, imagem: q.imagem })} disabled={gerado && !temPix}
                      aria-label={'Mostrar QR Code ' + q.nome} className="w-20 h-20 shrink-0 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-white disabled:opacity-40">
                {q.tipo === 'imagem' ? <img src={q.imagem} alt="" className="w-full h-full object-contain"/> : (texto ? <QrSvg texto={texto} className="w-full h-full"/> : <Icon name="qr-code" className="w-6 h-6 text-zinc-400" />)}
              </button>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{q.nome}</div>
                <div className="text-sm text-zinc-500 dark:text-zinc-400">{q.valor > 0 ? formatBRL(q.valor) : 'Valor livre'} · {gerado ? 'gerado pela chave' : q.tipo === 'colado' ? 'copia e cola' : 'imagem'}</div>
              </div>
              <button type="button" onClick={()=>setMostrar({ titulo: q.nome, valor: q.valor, texto, imagem: q.imagem })} disabled={gerado && !temPix}
                      className="shrink-0 px-3 py-2 rounded-xl bg-brand-600 text-zinc-900 text-sm font-semibold hover:brightness-110 disabled:opacity-40">Mostrar</button>
              <button type="button" onClick={()=>editar(q)} title="Editar QR Code" aria-label={'Editar QR Code ' + q.nome} className="shrink-0 p-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"><Icon name="pencil" className="w-5 h-5" /></button>
              <button type="button" onClick={()=>remover(q)} title="Remover QR Code" aria-label="Remover QR Code" className="shrink-0 p-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600"><Icon name="trash-2" className="w-5 h-5" /></button>
            </div>
          );
        })}
      </div>

      {mostrar && <QrTela {...mostrar} onClose={()=>setMostrar(null)} />}
    </div>
  );
}

// ---- Preço do dia (Ajustes) ----
function PrecoDiaCard({cfg, salvarCfg}){
  const pr = cfg.precos || {};
  const [carro, setCarro] = useState(pr.carro ?? '');
  const [moto, setMoto] = useState(pr.moto ?? '');
  useEffect(()=>{ setCarro(pr.carro ?? ''); setMoto(pr.moto ?? ''); }, [pr.carro, pr.moto]);
  const num = v => (v === '' || v === null) ? '' : Number(v);
  const campo = 'w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20';
  function salvar(e){
    e.preventDefault();
    salvarCfg('precos', { carro: num(carro), moto: num(moto), data: hojeISO() });
  }
  const velho = pr.data && pr.data !== hojeISO();
  return (
    <form onSubmit={salvar} className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40 grid gap-3">
      <div>
        <div className="font-semibold">Preço do dia</div>
        <div className="text-sm text-zinc-500 dark:text-zinc-400">Entra sozinho em cada veículo novo. No cadastro ainda dá para apagar e digitar outro valor.</div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pd-carro" className="text-xs text-zinc-500 dark:text-zinc-400">Carro (R$)</label>
          <input id="pd-carro" type="number" inputMode="decimal" step="0.01" min="0" placeholder="0,00" value={carro} onChange={e=>setCarro(e.target.value.replace(',','.'))} className={campo}/>
        </div>
        <div>
          <label htmlFor="pd-moto" className="text-xs text-zinc-500 dark:text-zinc-400">Moto (R$)</label>
          <input id="pd-moto" type="number" inputMode="decimal" step="0.01" min="0" placeholder="0,00" value={moto} onChange={e=>setMoto(e.target.value.replace(',','.'))} className={campo}/>
        </div>
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <button className="px-4 py-2 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110">Salvar preço do dia</button>
        {pr.data && <span className={'text-xs ' + (velho ? 'text-orange-700 dark:text-orange-300' : 'text-zinc-500 dark:text-zinc-400')}>
          {velho ? 'Definido em ' + pr.data.split('-').reverse().join('/') + ' — confirme os valores de hoje.' : 'Definido hoje.'}</span>}
      </div>
    </form>
  );
}

// ---- Seleção em massa ----
function MassaBar({n, total, onTodos, onSair, onPagar, onCancelar}){
  const btn = 'px-3 py-2 rounded-xl text-sm font-semibold active:scale-95 transition disabled:opacity-40';
  return (
    <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 md:max-w-2xl md:mx-auto z-[45] p-3 rounded-2xl bg-zinc-900 text-zinc-100 border border-zinc-700 shadow-2xl flex items-center gap-2 flex-wrap">
      <div className="text-sm mr-auto"><b>{n}</b> selecionado{n === 1 ? '' : 's'}{total > 0 ? ' · ' + formatBRL(total) : ''}</div>
      <button type="button" onClick={onTodos} className={btn + ' border border-zinc-600 hover:bg-zinc-800'}>Todos</button>
      <button type="button" disabled={!n} onClick={onPagar} className={btn + ' bg-emerald-600 text-white hover:brightness-110'}>Pagos</button>
      <button type="button" disabled={!n} onClick={onSair} className={btn + ' bg-brand-600 text-zinc-900 hover:brightness-110'}>Saíram</button>
      <button type="button" onClick={onCancelar} aria-label="Cancelar seleção" className={btn + ' border border-zinc-600 hover:bg-zinc-800'}>✕</button>
    </div>
  );
}

function MassaPagarModal({alvos, onConfirmar, onClose}){
  const [metodo, setMetodo] = useState(METODO_PADRAO);
  const [sair, setSair] = useState(true);
  const pagaveis = alvos.filter(i => !i.pago && i.valor > 0);
  const total = pagaveis.reduce((s, i) => s + i.valor, 0);
  const ref = useFocusTrap(true);
  useEffect(()=>{
    const onKey = e => { if(e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50" onMouseDown={e=>{ if(e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Pagamento em massa" ref={ref} tabIndex={-1}
           className="outline-none w-full sm:max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] grid gap-4 animate-slideUp sm:animate-pop">
        <div>
          <div className="font-semibold text-lg">Marcar como pagos</div>
          <div className="text-sm text-zinc-500 dark:text-zinc-400">
            {pagaveis.length} veículo{pagaveis.length === 1 ? '' : 's'} · {formatBRL(total)} (valor previsto de cada um)
            {alvos.length > pagaveis.length && <span className="block text-orange-700 dark:text-orange-300">{alvos.length - pagaveis.length} já pago(s) ou sem valor serão ignorados.</span>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {METODOS_PAGAMENTO.map(m => (
            <button type="button" key={m.value} onClick={()=>setMetodo(m.value)}
                    className={'px-3 py-3 rounded-xl border font-semibold transition ' + (metodo===m.value ? 'bg-brand-600 text-zinc-900 border-brand-600' : 'border-zinc-200 dark:border-zinc-800')}>{m.label}</button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sair} onChange={e=>setSair(e.target.checked)} className="w-4 h-4 accent-amber-500"/>Marcar também como saíram</label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800">Cancelar</button>
          <button type="button" disabled={!pagaveis.length} onClick={()=>onConfirmar(metodo, sair)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:brightness-110 disabled:opacity-40">Confirmar</button>
        </div>
      </div>
    </div>
  );
}

function RelatorioCard({icon, titulo, t, destaque}){
  const {total, pago, dinheiro, pix, semMetodo, troco, pend, itens, isentos} = t;
  const linha = (rotulo, valor, sub, cls='') => (
    <li className={'flex justify-between gap-3 ' + cls}>
      <span className={sub ? 'pl-4 text-zinc-500 dark:text-zinc-400' : ''}>{rotulo}</span>
      <span className="font-semibold shrink-0">{valor}</span>
    </li>
  );
  return (
    <div className={'p-4 rounded-2xl border bg-white/70 dark:bg-zinc-900/40 ' + (destaque ? 'border-brand-500/60' : 'border-zinc-200 dark:border-zinc-800')}>
      <h3 className="font-semibold mb-2 flex items-center gap-2"><Icon name={icon} className="w-5 h-5" />{titulo}</h3>
      <ul className="text-sm grid grid-cols-1 gap-1">
        {linha('Total no pátio (pago + pendente)', formatBRL(total))}
        {linha('Arrecadado (pagos)', formatBRL(pago))}
        {linha('Dinheiro', formatBRL(dinheiro), true)}
        {linha('Pix', formatBRL(pix), true)}
        {semMetodo > 0 && linha('Não informado', formatBRL(semMetodo), true)}
        {troco > 0 && linha('Troco devolvido (já abatido)', formatBRL(troco), true, 'text-sky-700 dark:text-sky-300')}
        {linha('Pendente', formatBRL(pend))}
        {linha('Veículos', itens)}
        {isentos > 0 && linha('Isentos (cortesia)', isentos, true)}
      </ul>
    </div>
  )
}

// Totais de uma lista de veículos (Resumo e Relatórios usam a mesma conta).
// Caixa por método = entregue naquele método MENOS o troco devolvido nele.
function totais(lista){
  const soma = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  const pagos = lista.filter(i => i.pago);
  const pags = pagos.flatMap(i => i.pagamentos || []);
  const trocoDinheiro = soma(pags, p => p.trocoDinheiro), trocoPix = soma(pags, p => p.trocoPix);
  const metodo = m => soma(pags.filter(p => p.metodo === m), p => p.valor) - (m === 'dinheiro' ? trocoDinheiro : m === 'pix' ? trocoPix : 0);
  return {
    total: soma(lista, i => i.valor), pago: soma(pagos, i => i.valor),
    dinheiro: metodo('dinheiro'), pix: metodo('pix'), semMetodo: metodo('nao_informado'),
    troco: soma(pagos, i => somaTroco(i.pagamentos)), trocoDinheiro, trocoPix,
    pend: soma(lista.filter(i => !i.pago), i => i.valor),
    itens: lista.length, noPatio: lista.filter(i => !i.saida).length, isentos: lista.filter(i => i.isento).length,
  };
}

const PERIODOS = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['7d', '7 dias'], ['tudo', 'Tudo']];
function diaISO(ms){ return new Date(ms).toLocaleDateString('sv-SE'); }
function noPeriodo(item, periodo, data){
  if(periodo === 'tudo') return true;
  const d = diaISO(item.entrada);
  if(periodo === 'data') return d === data;
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const ini = new Date(hoje);
  if(periodo === 'ontem'){ ini.setDate(ini.getDate() - 1); return d === diaISO(ini); }
  if(periodo === '7d'){ ini.setDate(ini.getDate() - 6); return item.entrada >= ini.getTime(); }
  return d === diaISO(hoje);
}

// Colunas simples (uma série): toque/hover mostra o valor; tabela para leitura sem cor.
function GraficoColunas({titulo, dados, formato = v => v, rotuloVazio}){
  const [ativo, setAtivo] = useState(null);
  const max = Math.max(0, ...dados.map(d => d.valor));
  const totalG = dados.reduce((s, d) => s + d.valor, 0);
  const passo = Math.ceil(dados.length / 8);
  const sel = ativo != null ? dados[ativo] : null;
  return (
    <figure className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40 min-w-0">
      <figcaption className="flex items-baseline justify-between gap-2 mb-3">
        <span className="font-semibold">{titulo}</span>
        <span className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">{sel ? sel.rotulo + ': ' + formato(sel.valor) : 'Total ' + formato(totalG)}</span>
      </figcaption>
      {max === 0 ? <div className="h-32 grid place-items-center text-sm text-zinc-500 dark:text-zinc-400">{rotuloVazio || 'Sem dados no período.'}</div> : (
        <div className="flex items-end gap-[2px] h-32 border-b border-zinc-300 dark:border-zinc-700" onMouseLeave={()=>setAtivo(null)}>
          {dados.map((d, i) => (
            <button type="button" key={d.rotulo} aria-label={d.rotulo + ': ' + formato(d.valor)}
                    onMouseEnter={()=>setAtivo(i)} onFocus={()=>setAtivo(i)} onClick={()=>setAtivo(i)}
                    className="flex-1 h-full flex items-end min-w-0 outline-none group">
              <span className={'w-full rounded-t-[4px] transition ' + (ativo === i ? 'bg-amber-700 dark:bg-amber-300' : 'bg-amber-600 dark:bg-amber-500 group-hover:brightness-110')}
                    style={{ height: d.valor ? Math.max(2, d.valor / max * 100) + '%' : 0 }}/>
            </button>
          ))}
        </div>
      )}
      {max > 0 && (
        <div className="flex gap-[2px] mt-1 text-[10px] text-zinc-500 dark:text-zinc-400" aria-hidden="true">
          {dados.map((d, i) => <span key={d.rotulo} className="flex-1 min-w-0 text-center overflow-visible whitespace-nowrap">{i % passo === 0 ? d.curto || d.rotulo : ''}</span>)}
        </div>
      )}
      {max > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-zinc-500 dark:text-zinc-400 text-xs">Ver tabela</summary>
          <table className="mt-2 w-full text-xs tabular-nums">
            <tbody>{dados.filter(d => d.valor).map(d => <tr key={d.rotulo} className="border-t border-zinc-200 dark:border-zinc-800"><td className="py-1">{d.rotulo}</td><td className="py-1 text-right font-semibold">{formato(d.valor)}</td></tr>)}</tbody>
          </table>
        </details>
      )}
    </figure>
  );
}

// Dinheiro x Pix: barra única dividida, com legenda e valores (identidade não depende só da cor).
function GraficoMetodos({dinheiro, pix}){
  const tot = dinheiro + pix;
  const seg = [['Dinheiro', dinheiro, 'bg-emerald-600 dark:bg-emerald-500'], ['Pix', pix, 'bg-sky-600 dark:bg-sky-500']];
  return (
    <figure className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40">
      <figcaption className="font-semibold mb-3">Arrecadado por forma de pagamento</figcaption>
      {tot <= 0 ? <div className="text-sm text-zinc-500 dark:text-zinc-400">Nenhum pagamento no período.</div> : (
        <>
          <div className="flex gap-[2px] h-4" role="img" aria-label={seg.map(([n, v]) => n + ' ' + formatBRL(v)).join(', ')}>
            {seg.filter(([, v]) => v > 0).map(([n, v, cls]) => <span key={n} title={n + ': ' + formatBRL(v)} className={'rounded-[4px] ' + cls} style={{ width: v / tot * 100 + '%' }}/>)}
          </div>
          <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            {seg.map(([n, v, cls]) => (
              <li key={n} className="flex items-center gap-2 min-w-0">
                <span className={'w-2.5 h-2.5 rounded-full shrink-0 ' + cls}></span>
                <span className="truncate">{n}</span>
                <span className="ml-auto font-semibold tabular-nums">{formatBRL(v)}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">{Math.round(v / tot * 100)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </figure>
  );
}

function Relatorios({items}){
  const [periodo, setPeriodo] = useState('hoje');
  const [data, setData] = useState(hojeISO());
  const lista = useMemo(() => items.filter(i => noPeriodo(i, periodo, data)), [items, periodo, data]);
  const tCar = totais(lista.filter(i => i.tipo === 'carro'));
  const tMoto = totais(lista.filter(i => i.tipo === 'moto'));
  const tTot = totais(lista);
  const porHora = Array.from({ length: 24 }, (_, h) => ({ rotulo: String(h).padStart(2, '0') + 'h', curto: String(h), valor: lista.filter(i => new Date(i.entrada).getHours() === h).length }));
  const dias = [...new Set(lista.map(i => diaISO(i.entrada)))].sort().slice(-14);
  const porDia = dias.map(d => ({ rotulo: d.split('-').reverse().join('/'), curto: d.slice(8) + '/' + d.slice(5, 7),
    valor: lista.filter(i => i.pago && diaISO(i.entrada) === d).reduce((s, i) => s + i.valor, 0) }));
  const chip = on => 'shrink-0 min-h-[40px] px-3 py-2 rounded-xl border text-sm transition ' + (on ? 'bg-brand-600 text-zinc-900 border-brand-600 font-semibold' : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800');
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Período">
        {PERIODOS.map(([id, l]) => <button type="button" key={id} aria-pressed={periodo === id} onClick={()=>setPeriodo(id)} className={chip(periodo === id)}>{l}</button>)}
        <label className={chip(periodo === 'data') + ' inline-flex items-center gap-2'}>
          <Icon name="calendar" className="w-4 h-4" />
          <span className="sr-only">Escolher data</span>
          <input type="date" value={data} max={hojeISO()} onChange={e=>{ setData(e.target.value); setPeriodo('data'); }} className="bg-transparent outline-none text-sm"/>
        </label>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GraficoColunas titulo="Entradas por hora" dados={porHora} formato={v => v + (v === 1 ? ' veículo' : ' veículos')} />
        {dias.length > 1
          ? <GraficoColunas titulo="Arrecadado por dia" dados={porDia} formato={formatBRL} />
          : <GraficoMetodos dinheiro={tTot.dinheiro} pix={tTot.pix} />}
        {dias.length > 1 && <div className="md:col-span-2"><GraficoMetodos dinheiro={tTot.dinheiro} pix={tTot.pix} /></div>}
        <RelatorioCard icon="car" titulo="Carros" t={tCar} />
        <RelatorioCard icon="motorbike" titulo="Motos" t={tMoto} />
        <div className="md:col-span-2"><RelatorioCard icon="wallet" titulo="Total geral" t={tTot} destaque /></div>
      </div>
    </div>
  );
}

function Splash(){
  return (
    <div id="splash" role="status" aria-live="polite">
      <div className="sp-c">
        <img src="logo.png" alt="" width="96" height="96" />
        <div className="sp-n">STATIO</div>
        <div className="sp-t">Gestão de estacionamentos</div>
      </div>
      <div className="sp-b"><div className="sp-l"><i></i></div><div className="sp-s">Carregando…</div></div>
    </div>
  )
}

function Tabs({tab, setTab}){
  const tabs = [
    {id:'todos', label:'Todos', icon:'list'},
    {id:'carro', label:'Carros', icon:'car'},
    {id:'moto', label:'Motos', icon:'motorbike'},
    {id:'sairam', label:'Saíram', icon:'log-out'},
  ];
  return (
          <>
            {tabs.map(t => (
                    <button key={t.id} aria-pressed={tab===t.id}
                            onClick={() => setTab(t.id)}
                            className={
                                    'shrink-0 flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-2xl border text-sm transition ' +
                                    (tab===t.id
                                            ? 'bg-brand-600 text-zinc-900 font-semibold border-brand-600 shadow-glow'
                                            : 'bg-white/70 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')
                            }>
                      <Icon name={t.icon} className="w-4 h-4" />
                      <span>{t.label}</span>
                    </button>
            ))}
          </>
  )
}

function PaymentFilter({paymentFilter, setPaymentFilter}){
  const filters = [
    {id:'todos', label:'Todos', icon:'list'},
    {id:'pagos', label:'Pagos', icon:'badge-check'},
    {id:'pendentes', label:'Pendentes', icon:'clock'},
  ];
  return (
          <>
            {filters.map(f => (
                    <button key={f.id} aria-pressed={paymentFilter===f.id}
                            onClick={() => setPaymentFilter(f.id)}
                            className={
                                    'shrink-0 flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-2xl border text-sm transition ' +
                                    (paymentFilter===f.id
                                            ? 'bg-brand-600 text-zinc-900 font-semibold border-brand-600 shadow-glow'
                                            : 'bg-white/70 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')
                            }>
                      <Icon name={f.icon} className="w-4 h-4" />
                      <span>{f.label}</span>
                    </button>
            ))}
          </>
  )
}

// Editor de pagamento dividido. `valor` de cada linha = o que o cliente
// ENTREGOU naquela forma; o troco devolvido (dinheiro e/ou Pix) é descontado.
// Valor final = soma das linhas - trocos. Não precisa bater com o previsto:
// se for diferente, o salvamento pede confirmação.
function PaymentSplitEditor({valorPrevisto, pagamentos, setPagamentos}){
  const bruto = somaPagamentos(pagamentos);
  const trocoTotal = somaTrocosUI(pagamentos);
  const liquido = round2(bruto - trocoTotal);
  const previsto = round2(valorPrevisto);
  const dif = round2(liquido - previsto);
  const restante = round2(previsto - liquido);

  function addLinha(){
    setPagamentos(prev => [...prev, novaLinha(restante > 0 ? restante : '')]);
  }
  function patchLinha(id, fn){
    setPagamentos(prev => prev.map(l => l.id === id ? fn(l) : l));
  }
  function updateLinha(id, field, value){
    patchLinha(id, l => ({ ...l, [field]: value }));
  }
  function removeLinha(id){
    setPagamentos(prev => prev.filter(l => l.id !== id));
  }
  function addTroco(id){
    patchLinha(id, l => ({ ...l, trocos: [...(l.trocos || []), { id: uuid(), tipo: '', valor: '' }] }));
  }
  function updateTroco(id, tid, field, value){
    patchLinha(id, l => ({ ...l, trocos: l.trocos.map(t => t.id === tid ? { ...t, [field]: value } : t) }));
  }
  function removeTroco(id, tid){
    patchLinha(id, l => ({ ...l, trocos: l.trocos.filter(t => t.id !== tid) }));
  }

  const inputCls = "w-full min-w-0 px-2 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm outline-none focus:ring-4 focus:ring-brand-500/20";
  const trocoInputCls = "w-full min-w-0 px-2 py-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-white dark:bg-zinc-900 text-sm outline-none focus:ring-4 focus:ring-amber-500/20";

  return (
          <div className="grid grid-cols-1 gap-2 p-3 rounded-xl bg-zinc-100/70 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700">
            {pagamentos.length === 0 && (
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Nenhuma forma de pagamento adicionada ainda.</div>
            )}
            {pagamentos.map(l => (
                    <div key={l.id} className="grid grid-cols-1 gap-2 pb-2 border-b border-zinc-200/70 dark:border-zinc-700/70 last:border-b-0 last:pb-0">
                      <div className="flex items-start gap-2">
                        <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
                          <select value={l.metodo} onChange={e=>updateLinha(l.id,'metodo',e.target.value)}
                                  className="flex-1 min-w-[84px] px-2 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm">
                            {METODOS_PAGAMENTO.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                          </select>
                          <label className="flex items-center gap-1 flex-1 min-w-[96px]" title="Valor que o cliente entregou nesta forma de pagamento">
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">R$</span>
                            <input type="number" step="0.01" min="0" placeholder="0,00" value={l.valor}
                                   onChange={e=>updateLinha(l.id,'valor', e.target.value.replace(',','.'))}
                                   className={inputCls}/>
                          </label>
                        </div>
                        <button type="button" onClick={()=>removeLinha(l.id)} title="Remover" aria-label="Remover"
                                className="shrink-0 p-3 sm:p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600">
                          <Icon name="x" className="w-4 h-4" />
                        </button>
                      </div>

                      {(l.trocos || []).map(t => (
                              <div key={t.id} className="flex items-center gap-2 pl-3 border-l-2 border-amber-300 dark:border-amber-700/60">
                                <span className="text-[11px] text-sky-700 dark:text-sky-300 shrink-0">Troco</span>
                                <select value={t.tipo} onChange={e=>updateTroco(l.id,t.id,'tipo',e.target.value)}
                                        className="flex-1 min-w-[84px] px-2 py-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-white dark:bg-zinc-900 text-sm">
                                  <option value="">Escolha…</option>
                                  {METODOS_PAGAMENTO.map(m => (
                                          <option key={m.value} value={m.value}
                                                  disabled={(l.trocos||[]).some(o => o.id !== t.id && o.tipo === m.value)}>{m.label}</option>
                                  ))}
                                </select>
                                <input type="number" step="0.01" min="0" placeholder="0,00" value={t.valor}
                                       onChange={e=>updateTroco(l.id,t.id,'valor', e.target.value.replace(',','.'))}
                                       className={trocoInputCls + " flex-1"}/>
                                <button type="button" onClick={()=>removeTroco(l.id,t.id)} title="Remover troco" aria-label="Remover troco"
                                        className="shrink-0 p-3 sm:p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600">
                                  <Icon name="x" className="w-4 h-4" />
                                </button>
                              </div>
                      ))}
                      {(l.trocos || []).length < 2 && (
                              <button type="button" onClick={()=>addTroco(l.id)}
                                      className="justify-self-start inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-sky-300 hover:underline">
                                <Icon name="plus" className="w-3 h-3" /> Troco
                              </button>
                      )}
                    </div>
            ))}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
              <button type="button" onClick={addLinha}
                      className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 dark:text-brand-400 hover:underline">
                <Icon name="plus" className="w-3.5 h-3.5" /> Adicionar forma de pagamento
              </button>
              <div className="flex items-center gap-2 flex-wrap">
                {trocoTotal > 0 && (
                        <span className="text-xs font-semibold px-2 py-1 rounded-lg text-orange-700 bg-orange-100 dark:text-orange-300 dark:bg-orange-900/30">
                          Troco {formatBRL(trocoTotal)}
                        </span>
                )}
                <span className="text-xs font-semibold px-2 py-1 rounded-lg text-zinc-700 bg-zinc-200 dark:text-zinc-200 dark:bg-zinc-700">
                  Recebido {formatBRL(liquido)}
                </span>
                <span className={'text-xs font-semibold px-2 py-1 rounded-lg '+(Math.abs(dif) < 0.01 ? 'text-emerald-700 bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-900/30' : 'text-orange-700 bg-orange-100 dark:text-orange-300 dark:bg-orange-900/30')}>
                  {Math.abs(dif) < 0.01 ? 'Igual ao previsto ✓' : ((dif > 0 ? '+' : '-') + formatBRL(Math.abs(dif)) + ' vs previsto')}
                </span>
              </div>
            </div>
          </div>
  )
}

function AddForm({onAdd, precos, onAjustes, items}){
  const cfg = useContext(ConfigCtx);
  const [placa, setPlaca] = useState('');
  // Placa cadastrada como isenta em Ajustes: entra sem cobrança, com o motivo registrado.
  const isentoCad = (cfg.isentos || []).find(x => normPlaca(x.placa) && normPlaca(x.placa) === normPlaca(placa));
  const isento = !!isentoCad;
  const fichaSugerida = proximaFicha(items || []);
  const [tipo, setTipo] = useState('carro');
  const [valor, setValor] = useState('');
  const [pago, setPago] = useState(false);
  const [pagamentos, setPagamentos] = useState([]);
  const [saving, setSaving] = useState(false);
  const [valorManual, setValorManual] = useState(false);

  // Preço do dia entra sozinho (por tipo) até o operador digitar outro valor.
  useEffect(()=>{
    if(valorManual) return;
    const pr = precos?.[tipo];
    setValor(pr !== undefined && pr !== '' && pr !== null ? String(pr) : '');
  }, [tipo, precos, valorManual]);

  function togglePago(checked){
    setPago(checked);
    if(checked && pagamentos.length === 0){
      setPagamentos([novaLinha(valor || '')]);
    }
    if(!checked){
      setPagamentos([]);
    }
  }

  async function handleSubmit(e){
    e.preventDefault();
    if(!normPlaca(placa) || saving) return;
    const motivoFinal = isentoCad?.motivo || null;
    const fichaFinal = cfg.patio?.fichaAuto ? fichaSugerida : null;
    // Lotação (Ajustes → Geral): avisa quando o pátio daquele tipo está cheio.
    const vagas = Number(cfg.geral?.[tipo === 'moto' ? 'vagasMoto' : 'vagasCarro']) || 0;
    const ocupadas = (items || []).filter(i => !i.saida && i.tipo === tipo).length;
    if(vagas && ocupadas >= vagas && !confirm('Pátio de ' + (tipo === 'moto' ? 'motos' : 'carros') + ' cheio (' + ocupadas + '/' + vagas + ' vagas). Adicionar mesmo assim?')) return;

    let pagamentosFinal = [];
    let valorEnvio = Number(valor) || 0;
    let valorPrevisto = null;
    if(pago && !isento){
      const r = finalizarPagamento(pagamentos, valor);
      if(r.erro){ alert(r.erro); return; }
      if(r.cancelado) return;
      pagamentosFinal = r.pagamentos;
      valorPrevisto = Number(valor) || 0;
      valorEnvio = r.valorFinal;
    }

    const novo = {
      id: uuid(),
      placa: normPlaca(placa),
      tipo,
      valor: isento ? 0 : valorEnvio,
      valorPrevisto: isento ? null : valorPrevisto,
      pago: isento ? false : pago,
      pagamentos: isento ? [] : pagamentosFinal,
      entrada: Date.now(),
      ficha: fichaFinal,
      isento,
      motivoIsencao: isento ? motivoFinal : null,
    };

    setSaving(true);
    try{
      if(await onAdd(novo)){
        setPlaca('');
        setValorManual(false);
        setPago(false);
        setTipo('carro');
        setPagamentos([]);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 min-w-0 p-3 sm:p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40 animate-fadeIn">
            <div className="grid grid-cols-1 gap-3 min-w-0 sm:grid-cols-2 md:grid-cols-12 md:items-end">
              <div className="md:col-span-3">
                <label htmlFor="add-placa" className="text-xs text-zinc-500 dark:text-zinc-400">Placa</label>
                <input id="add-placa" value={placa} onChange={handlePlaca(setPlaca)} placeholder="ABC1D23" maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                       className="w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 uppercase tracking-wide outline-none focus:ring-4 focus:ring-brand-500/20"/>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="add-tipo" className="text-xs text-zinc-500 dark:text-zinc-400">Tipo</label>
                <select id="add-tipo" value={tipo} onChange={e=>setTipo(e.target.value)}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20">
                  <option value="carro">Carro</option>
                  <option value="moto">Moto</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="add-valor" className="text-xs text-zinc-500 dark:text-zinc-400">Valor previsto (R$)</label>
                <input id="add-valor" inputMode="decimal" value={isento ? '0' : valor} disabled={isento} onChange={e=>{ setValor(e.target.value.replace(',','.')); setValorManual(true); }} type="number" step="0.01" min="0" placeholder="0,00"
                       className="w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20"/>
                {precos?.[tipo] ? (
                  <button type="button" onClick={onAjustes} className={'mt-1 text-[11px] text-left hover:underline ' + (precos.data && precos.data !== hojeISO() ? 'text-orange-700 dark:text-orange-300' : 'text-zinc-500 dark:text-zinc-400')}>
                    Preço do dia: {formatBRL(precos[tipo])}{precos.data && precos.data !== hojeISO() ? ' (de ' + precos.data.split('-').reverse().join('/') + ' — confirmar)' : ''}
                  </button>
                ) : (
                  <button type="button" onClick={onAjustes} className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 hover:underline">Definir preço do dia em Ajustes</button>
                )}
              </div>
              <div className="flex items-center gap-2 sm:col-span-2 md:col-span-5">
                <input id="pago" type="checkbox" checked={pago && !isento} disabled={isento} onChange={e=>togglePago(e.target.checked)} className="w-4 h-4 rounded border-zinc-300 text-brand-600 accent-amber-500"/>
                <label htmlFor="pago" className={'text-sm' + (isento ? ' opacity-50' : '')}>Pagamento recebido</label>
              </div>
            </div>

            {isentoCad && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-violet-500/10 text-violet-800 dark:text-violet-200 text-sm">
                <Icon name="heart-handshake" className="w-4 h-4 shrink-0" />
                <span className="min-w-0">Isento cadastrado: <b>{isentoCad.motivo}</b> — entra sem cobrança.</span>
              </div>
            )}

            {pago && !isento && (
                    <PaymentSplitEditor valorPrevisto={Number(valor)||0} pagamentos={pagamentos} setPagamentos={setPagamentos} />
            )}
            <div className="flex justify-end">
              <button disabled={saving} className="w-full md:w-auto md:min-w-[12rem] inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110 active:scale-95 transition disabled:opacity-50">
                <Icon name="plus" className="w-4 h-4" />
                {saving ? 'Salvando…' : 'Adicionar'}
              </button>
            </div>
          </form>
  )
}

function Row({item, onUpdate, onDelete, modoSel, sel, onToggle}){
  const cfg = useContext(ConfigCtx);
  const temPixCfg = !!(cfg.pix?.chave || '').trim();
  const [verQr, setVerQr] = useState(false);
  const selecionado = !!(sel && sel.includes(item.id));
  const [editing, setEditing] = useState(false);
  const [tempPlaca, setTempPlaca] = useState(item.placa);
  const [tempTipo, setTempTipo] = useState(item.tipo);
  const [tempValor, setTempValor] = useState(item.valor);
  const [tempPago, setTempPago] = useState(item.pago);
  const [tempPagamentos, setTempPagamentos] = useState([]);
  const [saving, setSaving] = useState(false);
  const snapshot = useRef('');
  const dialogRef = useFocusTrap(editing);
  const [tempCor, setTempCor] = useState(item.cor || '');
  const [tempFileira, setTempFileira] = useState(item.fileira || '');
  const [tempFicha, setTempFicha] = useState(item.ficha || '');
  const [tempIsento, setTempIsento] = useState(!!item.isento); // definido pela lista de isentos (Ajustes)
  const [tempMotivo, setTempMotivo] = useState(item.motivoIsencao || '');
  const [tempFoto, setTempFoto] = useState(item.foto || null);
  const [erroFoto, setErroFoto] = useState('');
  const [verFoto, setVerFoto] = useState(false);

  const trocoLinha = somaTroco(item.pagamentos);
  // Veículo pago: `valor` é o valor final recebido; `valorPrevisto` o da chegada.
  const previstoItem = (item.pago && item.valorPrevisto != null) ? Number(item.valorPrevisto) : null;

  function estadoAtual(){
    return JSON.stringify({ tempPlaca, tempTipo, tempValor, tempPago, tempPagamentos, tempFoto, tempCor, tempFileira, tempFicha, tempIsento, tempMotivo });
  }

  // Abre o popup sempre a partir do estado atual do veículo. Um veículo já
  // pago PODE ser reeditado (valor, método, troco) — podem ocorrer correções.
  function abrirEditor(){
    const placa = item.placa;
    const tipo = item.tipo;
    const valor = previstoItem != null ? previstoItem : item.valor;
    const pagamentos = (item.pagamentos && item.pagamentos.length)
            ? item.pagamentos.map(linhaDoServidor)
            : [novaLinha(valor)];
    setTempPlaca(placa);
    setTempTipo(tipo);
    setTempValor(valor);
    setTempPago(item.pago);
    setTempPagamentos(pagamentos);
    setTempFoto(item.foto || null);
    setTempCor(item.cor || ''); setTempFileira(item.fileira || ''); setTempFicha(item.ficha || '');
    setTempIsento(!!item.isento); setTempMotivo(item.motivoIsencao || '');
    setErroFoto('');
    snapshot.current = JSON.stringify({ tempPlaca: placa, tempTipo: tipo, tempValor: valor, tempPago: item.pago, tempPagamentos: pagamentos, tempFoto: item.foto || null,
      tempCor: item.cor || '', tempFileira: item.fileira || '', tempFicha: item.ficha || '', tempIsento: !!item.isento, tempMotivo: item.motivoIsencao || '' });
    setEditing(true);
  }

  function tentarFechar(){
    if(saving) return;
    if(estadoAtual() !== snapshot.current && !confirm('Descartar as alterações deste veículo?')) return;
    setEditing(false);
  }

  // Esc fecha o popup; o corpo da página não rola enquanto ele está aberto.
  useEffect(()=>{
    if(!editing) return;
    const onKey = e => { if(e.key === 'Escape') tentarFechar(); };
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflowAnterior;
    };
  });


  function togglePago(checked){
    setTempPago(checked);
    if(checked && tempPagamentos.length === 0){
      setTempPagamentos([novaLinha(tempValor || '')]);
    }
    if(!checked){
      setTempPagamentos([]);
    }
  }

  async function salvar(){
    if(saving) return;
    if(!normPlaca(tempPlaca)){ alert('Informe a placa.'); return; }
    if(tempIsento && !tempMotivo.trim()){ alert('Informe o motivo da cortesia.'); return; }
    const valorNum = Number(tempValor) || 0;
    let pagamentosFinal = [];
    let valorEnvio = valorNum;
    let valorPrevisto = null;
    if(tempPago && !tempIsento){
      const r = finalizarPagamento(tempPagamentos, valorNum);
      if(r.erro){ alert(r.erro); return; }
      if(r.cancelado) return;
      pagamentosFinal = r.pagamentos;
      valorEnvio = r.valorFinal;
      valorPrevisto = valorNum;
    }
    setSaving(true);
    try{
      await onUpdate(item.id, {
        placa: normPlaca(tempPlaca),
        tipo: tempTipo,
        valor: tempIsento ? 0 : valorEnvio,
        valorPrevisto: tempIsento ? null : valorPrevisto,
        pago: tempIsento ? false : tempPago,
        pagamentos: tempIsento ? [] : pagamentosFinal,
        foto: tempFoto || '', // '' = sem foto / remover
        cor: tempCor,          // '' = sem cor
        fileira: tempFileira,  // '' = sem fileira
        ficha: tempFicha === '' ? 0 : Number(tempFicha), // 0 = sem ficha
        isento: tempIsento,
        motivoIsencao: tempIsento ? tempMotivo.trim() : null,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  const fieldCls = "w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20";

  return (
          <div onClick={modoSel ? (()=>onToggle(item.id)) : undefined}
               className={'p-3 rounded-2xl border bg-white/70 dark:bg-zinc-900/40 hover:shadow-sm transition animate-fadeIn ' + (modoSel ? 'cursor-pointer ' : '') + (selecionado ? 'border-brand-500 ring-2 ring-brand-500/40' : 'border-zinc-200 dark:border-zinc-800')}>
            <div className="flex items-center gap-3">
          {modoSel && <input type="checkbox" checked={selecionado} readOnly aria-label={'Selecionar ' + formatPlaca(item.placa)} className="w-5 h-5 shrink-0 accent-amber-500 pointer-events-none"/>}
          {item.foto ? (
            <button type="button" onClick={()=>setVerFoto(true)} title="Ver foto" aria-label="Ver foto" className="w-10 h-10 shrink-0 rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800">
              <img src={item.foto} alt={'Foto de ' + formatPlaca(item.placa)} className="w-full h-full object-cover"/>
            </button>
          ) : (
          <span className={'inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-xl '+(item.tipo==='carro' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300')}>
            <Icon name={item.tipo==='carro'?'car':'motorbike'} className="w-5 h-5" />
          </span>
          )}
              <div className="flex-1 min-w-0">
                <div className="font-semibold tracking-wide flex items-center gap-1.5 min-w-0">
                  <CorDot cor={item.cor} />
                  <span className="truncate">{formatPlaca(item.placa)}</span>
                  {(item.fileira || item.ficha) && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold tracking-normal text-zinc-700 dark:text-zinc-200">
                      <Icon name="map-pin" size={12} className="w-3 h-3" />
                      {[item.fileira && 'Fil. ' + item.fileira, item.ficha && 'Ficha ' + item.ficha].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{fmtData(item.entrada)} · {item.saida ? 'ficou ' + fmtDuracao(item.entrada, item.saida) : 'há ' + fmtDuracao(item.entrada)}</div>
              </div>
              <button type="button" onClick={()=>onUpdate(item.id, { saida: item.saida ? 0 : Date.now() })}
                      title={item.saida ? 'Voltar ao pátio' : 'Marcar que saiu'}
                      className={"shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800" + (modoSel ? " pointer-events-none opacity-40" : "")}>
                <Icon name="log-out" className="w-4 h-4" />
                {item.saida ? 'Voltar' : 'Saiu'}
              </button>
            </div>

            {/* Linha 2: status (pode ser longo/quebrar) à esquerda, valor+ações
                SEMPRE juntos à direita — evita os botões "flutuarem" sozinhos
                numa linha separada quando o texto do status é grande (pagamento
                dividido + troco). */}
            <div className="mt-2 flex items-start justify-between gap-3 flex-wrap">
              <div className={"text-sm font-medium min-w-0 "+(item.isento ? 'text-violet-700 dark:text-violet-300' : item.pago?'text-emerald-600 dark:text-emerald-400':'text-orange-600 dark:text-orange-400')}>
 {item.isento ? <span className="inline-flex items-center gap-1"><Icon name="heart-handshake" size={16} className="w-4 h-4" />Isento · {item.motivoIsencao}</span>
                        : item.pago
                        ? ('Pago (' + (item.pagamentos||[]).map(p => metodoLabel(p.metodo) + ' ' + formatBRL(p.valor)).join(' + ')
                                + (trocoLinha > 0 ? ' · troco ' + formatBRL(trocoLinha) : '') + ')')
                        : 'Pendente'}
                {previstoItem != null && Math.abs(previstoItem - item.valor) > 0.01 && (
                        <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">previsto {formatBRL(previstoItem)}</span>
                )}
              </div>
              <div className={"flex items-center gap-3 shrink-0 ml-auto" + (modoSel ? " pointer-events-none opacity-40" : "")}>
                <div className="text-lg font-semibold">{formatBRL(item.valor)}</div>
                <div className="flex items-center gap-1">
                  {!item.pago && temPixCfg && item.valor > 0 && (
                    <button type="button" onClick={()=>setVerQr(true)} title="Mostrar QR Code Pix" aria-label="Mostrar QR Code Pix" className="p-2.5 rounded-xl transition hover:bg-zinc-100 dark:hover:bg-zinc-800"><Icon name="qr-code" className="w-5 h-5" /></button>
                  )}
                  <button onClick={abrirEditor} title={item.pago ? 'Editar veículo / pagamento' : 'Confirmar pagamento / editar'} aria-label={item.pago ? 'Editar veículo ou pagamento' : 'Confirmar pagamento ou editar'}
                          className="p-2.5 rounded-xl transition hover:bg-zinc-100 dark:hover:bg-zinc-800">
                    <Icon name={item.pago ? 'pencil' : 'badge-check'} className="w-5 h-5" />
                  </button>
                  <button onClick={()=>onDelete(item.id)} title="Remover" aria-label="Remover" className="p-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600"><Icon name="trash-2" className="w-5 h-5" /></button>
                </div>
              </div>
            </div>

            {editing && (
                    // Popup: modal centralizado no desktop, "gaveta" que sobe de baixo no celular.
                    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50"
                         onMouseDown={e=>{ if(e.target === e.currentTarget) tentarFechar(); }}>
                      <div role="dialog" aria-modal="true" aria-label={'Pagamento ' + formatPlaca(item.placa)} ref={dialogRef} tabIndex={-1}
                           className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto outline-none bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 p-4 sm:p-5 animate-slideUp sm:animate-pop">
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="min-w-0">
                            <div className="font-semibold tracking-wide text-lg">{formatPlaca(item.placa)}</div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400">Entrada {fmtData(item.entrada)}</div>
                          </div>
                          <button type="button" onClick={tentarFechar} title="Fechar (Esc)" aria-label="Fechar (Esc)"
                                  className="shrink-0 p-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
                            <Icon name="x" className="w-5 h-5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div>
                              <label htmlFor={'ed-placa-'+item.id} className="text-xs text-zinc-500 dark:text-zinc-400">Placa</label>
                              <input id={'ed-placa-'+item.id} value={tempPlaca} onChange={handlePlaca(setTempPlaca)} maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} className={fieldCls + ' uppercase tracking-wide'}/>
                            </div>
                            <div>
                              <label htmlFor={'ed-tipo-'+item.id} className="text-xs text-zinc-500 dark:text-zinc-400">Tipo</label>
                              <select id={'ed-tipo-'+item.id} value={tempTipo} onChange={e=>setTempTipo(e.target.value)} className={fieldCls}>
                                <option value="carro">Carro</option>
                                <option value="moto">Moto</option>
                              </select>
                            </div>
                            <div>
                              <label htmlFor={'ed-valor-'+item.id} className="text-xs text-zinc-500 dark:text-zinc-400">Valor previsto (R$)</label>
                              <input id={'ed-valor-'+item.id} inputMode="decimal" type="number" step="0.01" min="0" value={tempValor}
                                     onChange={e=>setTempValor(e.target.value.replace(',','.'))} className={fieldCls}/>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label htmlFor={'ed-fil-'+item.id} className="text-xs text-zinc-500 dark:text-zinc-400">Fileira</label>
                              <select id={'ed-fil-'+item.id} value={tempFileira} onChange={e=>setTempFileira(e.target.value)} className={fieldCls}>
                                <option value="">—</option>
                                {(cfg.patio?.fileiras || []).map(f => <option key={f.id} value={f.nome}>{f.nome}</option>)}
                                {tempFileira && !(cfg.patio?.fileiras || []).some(f => f.nome === tempFileira) && <option value={tempFileira}>{tempFileira}</option>}
                              </select>
                            </div>
                            <div>
                              <label htmlFor={'ed-ficha-'+item.id} className="text-xs text-zinc-500 dark:text-zinc-400">Ficha nº</label>
                              <input id={'ed-ficha-'+item.id} type="number" inputMode="numeric" min="1" value={tempFicha} onChange={e=>setTempFicha(e.target.value.replace(/\D/g, ''))} className={fieldCls}/>
                            </div>
                          </div>

                          <div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Cor</div>
                            <CorPicker valor={tempCor} onChange={setTempCor} idBase={'ed-cor-' + item.id + '-'} />
                          </div>

                          {tempIsento && (
                            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-violet-500/10 text-violet-800 dark:text-violet-200 text-sm">
                              <Icon name="heart-handshake" className="w-4 h-4 shrink-0" />
                              <span className="min-w-0">Isento · {tempMotivo} <span className="opacity-70">(lista de isentos em Ajustes)</span></span>
                            </div>
                          )}

                          <div className="flex items-center gap-3 flex-wrap">
                            <BotaoFoto temFoto={!!tempFoto} onFoto={d=>{ setErroFoto(''); setTempFoto(d); }} onErro={setErroFoto}
                                       className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"/>
                            {tempFoto && (
                              <>
                                <img src={tempFoto} alt="Prévia" className="w-12 h-12 rounded-xl object-cover border border-zinc-200 dark:border-zinc-800"/>
                                <button type="button" onClick={()=>setTempFoto(null)} className="text-xs text-red-600 hover:underline">Remover foto</button>
                              </>
                            )}
                            {erroFoto && <div className="text-xs text-red-600">{erroFoto}</div>}
                          </div>

                          {!tempIsento && <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={tempPago} onChange={e=>togglePago(e.target.checked)} className="w-4 h-4 rounded border-zinc-300 text-brand-600 accent-amber-500"/>
                            Pagamento recebido
                          </label>}

                          {tempPago && !tempIsento && (
                                  <PaymentSplitEditor valorPrevisto={Number(tempValor)||0} pagamentos={tempPagamentos} setPagamentos={setTempPagamentos} />
                          )}

                          <div className="sticky bottom-0 -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 px-4 sm:px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2 flex-wrap">
                            <button type="button" onClick={tentarFechar} className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800">Cancelar</button>
                            <button type="button" onClick={salvar} disabled={saving} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:brightness-110 disabled:opacity-50">
                              {saving ? 'Salvando…' : 'Salvar'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
            )}

            {verQr && <QrTela titulo={formatPlaca(item.placa)} valor={item.valor} texto={brCode({ ...cfg.pix, valor: item.valor })} onClose={()=>setVerQr(false)} />}

            {verFoto && item.foto && (
              <div onClick={()=>setVerFoto(false)} className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4 animate-fadeIn">
                <img src={item.foto} alt={'Foto de ' + formatPlaca(item.placa)} className="max-w-full max-h-full rounded-xl object-contain"/>
              </div>
            )}
          </div>
  )
}

// Busca por placa ou pelo número da ficha; isento conta como resolvido (não pendente).
function filtrarItens(items, search, tab, paymentFilter, fileira = ''){
  const busca = normPlaca(search);
  return items.filter(it =>
          (tab==='sairam' ? !!it.saida : (!it.saida && (tab==='todos' || it.tipo===tab))) &&
          (normPlaca(it.placa).includes(busca) || (/^\d+$/.test(busca) && String(it.ficha || '') === busca)) &&
          (!fileira || it.fileira === fileira) &&
          (paymentFilter==='todos' ||
                  (paymentFilter==='pagos' && (it.pago || it.isento)) ||
                  (paymentFilter==='pendentes' && !it.pago && !it.isento))
  );
}

function List({items, search, tab, paymentFilter, fileira, ...handlers}){
  const filtered = filtrarItens(items, search, tab, paymentFilter, fileira);

  return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {filtered.length === 0 && (
                    <div className="lg:col-span-2 p-6 text-center rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 animate-fadeIn">
                      <div className="mx-auto w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-800 mb-2 flex items-center justify-center"><Icon name="search-x" className="w-5 h-5" /></div>
                      <p className="text-sm text-zinc-500 dark:text-zinc-400">Nenhum veículo encontrado. Tente outra placa ou adicione um veículo.</p>
                    </div>
            )}
            {filtered.map(item => (
                    <Row key={item.id} item={item} {...handlers} />
            ))}
          </div>
  )
}

// ---- Blacklist: veículos que saíram sem pagar, com foto opcional ----

function BlacklistForm({onAdd}){
  const [placa, setPlaca] = useState('');
  const [motivo, setMotivo] = useState('');
  const [foto, setFoto] = useState(null);
  const [erroFoto, setErroFoto] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e){
    e.preventDefault();
    if(!normPlaca(placa) || saving) return;
    setSaving(true);
    try{
      await onAdd({
        id: uuid(),
        placa: normPlaca(placa),
        motivo: motivo.trim(),
        foto,
        criadoEm: Date.now(),
      });
      setPlaca(''); setMotivo(''); setFoto(null); setErroFoto('');
      e.target.reset();
    } finally {
      setSaving(false);
    }
  }

  return (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 min-w-0 p-3 sm:p-4 rounded-2xl border border-red-200 dark:border-red-900/40 bg-white/70 dark:bg-zinc-900/40 animate-fadeIn">
            <div className="grid grid-cols-1 gap-3 min-w-0 sm:grid-cols-2 md:grid-cols-12 md:items-end">
              <div className="md:col-span-3">
                <label htmlFor="bl-placa" className="text-xs text-zinc-500 dark:text-zinc-400">Placa</label>
                <input id="bl-placa" value={placa} onChange={handlePlaca(setPlaca)} placeholder="ABC1D23" maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false}
                       className="w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 uppercase tracking-wide outline-none focus:ring-4 focus:ring-red-500/20"/>
              </div>
              <div className="md:col-span-4">
                <label htmlFor="bl-motivo" className="text-xs text-zinc-500 dark:text-zinc-400">Motivo (opcional)</label>
                <input id="bl-motivo" value={motivo} onChange={e=>setMotivo(e.target.value)} placeholder="Ex.: saiu sem pagar R$ 25"
                       className="w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-red-500/20"/>
              </div>
              <div className="md:col-span-3 min-w-0">
                <label className="text-xs text-zinc-500 dark:text-zinc-400">Foto (opcional)</label>
                {/* input de arquivo escondido + label estilizado: o input
                    nativo tem largura mínima grande ("Escolher arquivo /
                    Nenhum arquivo selecionado") e estourava a tela no
                    celular. Mesmo padrão já usado no Importar das Configs. */}
                <div className="mt-1">
                  <BotaoFoto temFoto={!!foto} onFoto={d=>{ setErroFoto(''); setFoto(d); }} onErro={setErroFoto}
                             className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"/>
                </div>
              </div>
              <div className="md:col-span-2 flex justify-end">
                <button disabled={saving} className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white hover:brightness-110 active:scale-95 transition disabled:opacity-50">
                  <Icon name="ban" className="w-4 h-4" />
                  {saving ? 'Salvando…' : 'Adicionar'}
                </button>
              </div>
            </div>
            {erroFoto && <div className="text-xs text-red-600">{erroFoto}</div>}
            {foto && (
                    <div className="flex items-center gap-2">
                      <img src={foto} alt="Prévia da foto" className="w-16 h-16 rounded-xl object-cover border border-zinc-200 dark:border-zinc-800"/>
                      <button type="button" onClick={()=>setFoto(null)} className="text-xs text-red-600 hover:underline">Remover foto</button>
                    </div>
            )}
          </form>
  )
}

function BlacklistRow({item, onDelete}){
  return (
          <div className="p-3 rounded-2xl border border-red-200/60 dark:border-red-900/40 bg-white/70 dark:bg-zinc-900/40 hover:shadow-sm transition animate-fadeIn flex items-center gap-3">
            {item.foto ? (
                    <img src={item.foto} alt={'Foto de ' + formatPlaca(item.placa)} className="w-14 h-14 rounded-xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-800"/>
            ) : (
                    <span className="w-14 h-14 shrink-0 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center">
                      <Icon name="camera-off" className="w-5 h-5" />
                    </span>
            )}
            <div className="flex-1 min-w-0">
              <div className="font-semibold tracking-wide">{formatPlaca(item.placa)}</div>
              {item.motivo && <div className="text-sm text-zinc-600 dark:text-zinc-300 break-words">{item.motivo}</div>}
              <div className="text-xs text-zinc-500 dark:text-zinc-400">{fmtData(item.criadoEm)}</div>
            </div>
            <button onClick={()=>onDelete(item.id)} title="Remover da blacklist" aria-label="Remover da blacklist"
                    className="shrink-0 p-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600"><Icon name="trash-2" className="w-5 h-5" /></button>
          </div>
  )
}

function BlacklistList({blacklist, onDelete}){
  return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {blacklist.length === 0 && (
                    <div className="lg:col-span-2 p-6 text-center rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 animate-fadeIn">
                      <div className="mx-auto w-10 h-10 rounded-full bg-zinc-200 dark:bg-zinc-800 mb-2 flex items-center justify-center"><Icon name="shield-check" className="w-5 h-5" /></div>
                      <p className="text-sm text-zinc-500 dark:text-zinc-400">Nenhum veículo na blacklist.</p>
                    </div>
            )}
            {blacklist.map(item => (
                    <BlacklistRow key={item.id} item={item} onDelete={onDelete} />
            ))}
          </div>
  )
}

// ---- Navegação (uma aba = uma tela) ----

function Header({navId, irPara, theme, setTheme, nome}){
  return (
          <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-white/70 dark:supports-[backdrop-filter]:bg-zinc-900/60 border-b border-zinc-200/60 dark:border-zinc-800">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
              <button onClick={()=>irPara('inicio')} className="flex items-center gap-2 font-extrabold tracking-tight text-lg sm:text-xl hover:opacity-80 transition shrink-0">
                <img src="logo.png" alt="STATIO" className="w-8 h-8 rounded-lg shadow-glow animate-pop" />
                <span className="flex flex-col items-start leading-none min-w-0">
                  STATIO
                  {nome && <span className="text-[11px] font-medium tracking-normal text-zinc-500 dark:text-zinc-400 mt-0.5 truncate max-w-[11rem] sm:max-w-xs">{nome}</span>}
                </span>
              </button>

              <nav className="ml-auto hidden md:flex items-center gap-1 text-sm">
                {ABAS.map(a => (
                        <button key={a.id} onClick={()=>irPara(a.id)}
                                className={'px-3 py-1.5 rounded-xl transition '+(navId===a.id
                                        ? 'bg-brand-600 text-zinc-900 font-semibold'
                                        : 'hover:bg-zinc-100 dark:hover:bg-zinc-800')}>
                          {a.label}
                        </button>
                ))}
              </nav>

              <button onClick={()=>setTheme(theme==='dark'?'light':'dark')} title="Alternar tema" aria-label="Alternar tema"
                      className="ml-auto md:ml-2 shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition text-sm">
                <Icon name={theme==='dark' ? 'moon' : 'sun'} className="w-4 h-4" />
                <span className="hidden sm:inline">Tema</span>
              </button>
            </div>
          </header>
  )
}

function BottomNav({navId, irPara}){
  return (
          <footer className="sticky bottom-0 z-40 md:hidden pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-white/80 dark:supports-[backdrop-filter]:bg-zinc-900/80 border-t border-zinc-200/60 dark:border-zinc-800">
            <div className="max-w-6xl mx-auto px-1 py-1 flex items-stretch">
              {ABAS.map(a => (
                      <button key={a.id} onClick={()=>irPara(a.id)}
                              className={'flex-1 min-w-0 flex flex-col items-center gap-0.5 px-0.5 py-2 rounded-xl active:scale-95 transition '+(navId===a.id
                                      ? 'text-brand-700 dark:text-brand-400 font-semibold'
                                      : 'text-zinc-500 dark:text-zinc-400')}>
                        <Icon name={a.icon} className="w-5 h-5" />
                        <span className="text-[10px] leading-tight truncate w-full text-center">{a.label}</span>
                      </button>
              ))}
            </div>
          </footer>
  )
}

const cardAj = 'p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40 grid grid-cols-[minmax(0,1fr)] gap-3';
const campoAj = 'w-full mt-1 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20';

function IsentosCard({cfg, salvarCfg}){
  const lista = cfg.isentos || [];
  const [placa, setPlaca] = useState('');
  const [motivo, setMotivo] = useState('');
  function adicionar(e){
    e.preventDefault();
    const p = normPlaca(placa);
    if(!p || !motivo.trim()){ alert('Informe a placa e quem é (ex.: Família — João).'); return; }
    if(lista.some(x => normPlaca(x.placa) === p)){ alert('Essa placa já está na lista.'); return; }
    salvarCfg('isentos', [...lista, { id: uuid(), placa: p, motivo: motivo.trim() }]);
    setPlaca(''); setMotivo('');
  }
  return (
    <form onSubmit={adicionar} className={cardAj}>
      <div>
        <div className="font-semibold flex items-center gap-2"><Icon name="heart-handshake" className="w-5 h-5" />Placas isentas</div>
        <div className="text-sm text-zinc-500 dark:text-zinc-400">Quem sempre entra de graça (família, vizinhos). Ao digitar a placa no cadastro, entra com valor zero e o motivo fica registrado — ninguém confunde com erro de caixa.</div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:items-end">
        <div className="sm:col-span-3">
          <label htmlFor="is-placa" className="text-xs text-zinc-500 dark:text-zinc-400">Placa</label>
          <input id="is-placa" value={placa} onChange={handlePlaca(setPlaca)} maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="ABC1D23" className={campoAj + ' uppercase tracking-wide'}/>
        </div>
        <div className="sm:col-span-6">
          <label htmlFor="is-motivo" className="text-xs text-zinc-500 dark:text-zinc-400">Quem é / motivo</label>
          <input id="is-motivo" value={motivo} onChange={e=>setMotivo(e.target.value)} maxLength={200} placeholder="Ex.: Vizinho — Seu Carlos" className={campoAj}/>
        </div>
        <div className="sm:col-span-3"><button className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110"><Icon name="plus" className="w-4 h-4" />Adicionar</button></div>
      </div>
      {lista.length > 0 && (
        <ul className="grid gap-2">
          {lista.map(x => (
            <li key={x.id} className="flex items-center gap-3 p-2 pl-3 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <span className="font-semibold tracking-wide shrink-0">{formatPlaca(x.placa)}</span>
              <span className="text-sm text-zinc-600 dark:text-zinc-300 flex-1 min-w-0 truncate">{x.motivo}</span>
              <button type="button" onClick={()=>{ if(confirm('Tirar ' + formatPlaca(x.placa) + ' dos isentos?')) salvarCfg('isentos', lista.filter(y => y.id !== x.id)); }}
                      aria-label={'Remover ' + formatPlaca(x.placa) + ' dos isentos'} className="shrink-0 p-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600"><Icon name="trash-2" className="w-5 h-5" /></button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

// Fileiras do pátio: nome livre e ordem definida pelo operador. Renomear
// também atualiza os veículos que estão no pátio naquela fileira.
function FileirasCard({cfg, salvarCfg, items, onUpdate}){
  const patio = cfg.patio || {};
  const salvas = patio.fileiras || [];
  const [lista, setLista] = useState(salvas);
  const [nova, setNova] = useState('');
  useEffect(()=>{ setLista(salvas); }, [JSON.stringify(salvas)]);
  const mudou = JSON.stringify(lista) !== JSON.stringify(salvas);
  function mover(i, d){ const l = [...lista]; [l[i], l[i + d]] = [l[i + d], l[i]]; setLista(l); }
  function adicionar(e){
    e.preventDefault();
    const n = nova.trim();
    if(!n) return;
    if(lista.some(f => f.nome.toLowerCase() === n.toLowerCase())){ alert('Já existe uma fileira com esse nome.'); return; }
    setLista([...lista, { id: uuid(), nome: n }]); setNova('');
  }
  async function salvar(){
    const limpa = lista.map(f => ({ ...f, nome: f.nome.trim() })).filter(f => f.nome);
    if(new Set(limpa.map(f => f.nome.toLowerCase())).size !== limpa.length){ alert('Há fileiras com o mesmo nome.'); return; }
    await salvarCfg('patio', { ...patio, fileiras: limpa });
    for(const f of limpa){
      const antiga = salvas.find(x => x.id === f.id);
      if(antiga && antiga.nome !== f.nome){
        for(const i of items.filter(i => !i.saida && i.fileira === antiga.nome)) onUpdate(i.id, { fileira: f.nome });
      }
    }
  }
  return (
    <div className={cardAj}>
      <div>
        <div className="font-semibold flex items-center gap-2"><Icon name="map-pin" className="w-5 h-5" />Fileiras do pátio e fichas</div>
        <div className="text-sm text-zinc-500 dark:text-zinc-400">Dê o nome que quiser (A, B, Portão, Fundo…) e coloque na ordem do seu pátio. Aparece junto da placa para achar o carro.</div>
      </div>
      {lista.length > 0 && (
        <ol className="flex flex-col gap-2">
          {lista.map((f, i) => (
            <li key={f.id} className="flex items-center gap-2">
              <span className="w-6 text-center text-xs text-zinc-500 tabular-nums shrink-0">{i + 1}</span>
              <input value={f.nome} maxLength={40} aria-label={'Nome da fileira ' + (i + 1)} onChange={e=>setLista(lista.map(x => x.id === f.id ? { ...x, nome: e.target.value } : x))}
                     className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20"/>
              <button type="button" disabled={i === 0} onClick={()=>mover(i, -1)} aria-label={'Subir ' + f.nome} className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 disabled:opacity-30"><Icon name="arrow-up" className="w-4 h-4" /></button>
              <button type="button" disabled={i === lista.length - 1} onClick={()=>mover(i, 1)} aria-label={'Descer ' + f.nome} className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 disabled:opacity-30"><Icon name="arrow-down" className="w-4 h-4" /></button>
              <button type="button" onClick={()=>setLista(lista.filter(x => x.id !== f.id))} aria-label={'Remover ' + f.nome} className="p-2.5 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"><Icon name="trash-2" className="w-4 h-4" /></button>
            </li>
          ))}
        </ol>
      )}
      <form onSubmit={adicionar} className="flex gap-2">
        <input value={nova} onChange={e=>setNova(e.target.value)} maxLength={40} placeholder={lista.length ? 'Nova fileira' : 'Ex.: A'} aria-label="Nova fileira"
               className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20"/>
        <button className="shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"><Icon name="plus" className="w-4 h-4" />Adicionar</button>
      </form>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!patio.fichaAuto} onChange={e=>salvarCfg('patio', { ...patio, fileiras: salvas, fichaAuto: e.target.checked })} className="w-4 h-4 accent-amber-500"/>
        Numerar fichas sozinho (próximo número livre) — para quem entrega cartãozinho
      </label>
      {mudou && <div><button type="button" onClick={salvar} className="px-4 py-2 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110">Salvar fileiras</button></div>}
    </div>
  );
}

const ABAS_AJUSTES = [
  ['cobranca', 'Cobrança', 'wallet'],
  ['patio', 'Pátio', 'map-pin'],
  ['geral', 'Geral', 'settings'],
  ['aparencia', 'Aparência', 'palette'],
  ['dados', 'Dados', 'shield-check'],
];

function GeralCard({cfg, salvarCfg, items}){
  const g = cfg.geral || {};
  const [nome, setNome] = useState(g.nome || '');
  const [vc, setVc] = useState(g.vagasCarro ?? '');
  const [vm, setVm] = useState(g.vagasMoto ?? '');
  useEffect(()=>{ setNome(g.nome || ''); setVc(g.vagasCarro ?? ''); setVm(g.vagasMoto ?? ''); }, [g.nome, g.vagasCarro, g.vagasMoto]);
  const ocup = t => items.filter(i => !i.saida && i.tipo === t).length;
  function salvar(e){
    e.preventDefault();
    salvarCfg('geral', { ...g, nome: nome.trim(), vagasCarro: vc === '' ? '' : Number(vc), vagasMoto: vm === '' ? '' : Number(vm) });
  }
  return (
    <form onSubmit={salvar} className={cardAj}>
      <div>
        <div className="font-semibold">Estacionamento</div>
        <div className="text-sm text-zinc-500 dark:text-zinc-400">Nome que aparece no topo e quantas vagas o pátio tem. Com vagas definidas, o Resumo mostra a lotação e o cadastro avisa quando encher.</div>
      </div>
      <div>
        <label htmlFor="g-nome" className="text-xs text-zinc-500 dark:text-zinc-400">Nome do estacionamento</label>
        <input id="g-nome" value={nome} onChange={e=>setNome(e.target.value)} maxLength={40} placeholder="Ex.: Estacionamento do Estádio" className={campoAj}/>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="g-vc" className="text-xs text-zinc-500 dark:text-zinc-400">Vagas para carros</label>
          <input id="g-vc" type="number" inputMode="numeric" min="0" value={vc} onChange={e=>setVc(e.target.value.replace(/\D/g, ''))} placeholder="sem limite" className={campoAj}/>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">Ocupadas agora: {ocup('carro')}</div>
        </div>
        <div>
          <label htmlFor="g-vm" className="text-xs text-zinc-500 dark:text-zinc-400">Vagas para motos</label>
          <input id="g-vm" type="number" inputMode="numeric" min="0" value={vm} onChange={e=>setVm(e.target.value.replace(/\D/g, ''))} placeholder="sem limite" className={campoAj}/>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">Ocupadas agora: {ocup('moto')}</div>
        </div>
      </div>
      <div><button className="px-4 py-2 rounded-xl bg-brand-600 text-zinc-900 font-semibold hover:brightness-110">Salvar</button></div>
    </form>
  );
}

function MetodoPadraoCard({cfg, salvarCfg}){
  const g = cfg.geral || {};
  const atual = g.metodoPadrao || 'pix';
  return (
    <div className={cardAj}>
      <div>
        <div className="font-semibold">Forma de pagamento padrão</div>
        <div className="text-sm text-zinc-500 dark:text-zinc-400">Já vem marcada ao confirmar um pagamento (dá para trocar na hora).</div>
      </div>
      <div className="grid grid-cols-2 gap-2 max-w-sm" role="radiogroup" aria-label="Forma de pagamento padrão">
        {METODOS_PAGAMENTO.map(m => (
          <button type="button" key={m.value} role="radio" aria-checked={atual === m.value} onClick={()=>salvarCfg('geral', { ...g, metodoPadrao: m.value })}
                  className={'min-h-[44px] px-3 py-2 rounded-xl border font-semibold transition ' + (atual === m.value ? 'bg-brand-600 text-zinc-900 border-brand-600' : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')}>{m.label}</button>
        ))}
      </div>
    </div>
  );
}

// Tamanho do texto: por aparelho (útil no sol / para quem enxerga pior).
function useFonte(){
  const [fonte, setFonte] = useState(() => { try { return localStorage.getItem('fonte') || 'normal'; } catch { return 'normal'; } });
  useEffect(()=>{
    document.documentElement.style.fontSize = fonte === 'grande' ? '112.5%' : '';
    try { localStorage.setItem('fonte', fonte); } catch {}
  }, [fonte]);
  return [fonte, setFonte];
}

function Opcoes({rotulo, valor, opcoes, onChange}){
  return (
    <div className="flex items-center gap-2 flex-wrap" role="radiogroup" aria-label={rotulo}>
      {opcoes.map(([v, l, ic]) => (
        <button type="button" key={v} role="radio" aria-checked={valor === v} onClick={()=>onChange(v)}
                className={'inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border transition ' + (valor === v ? 'bg-brand-600 text-zinc-900 font-semibold border-brand-600' : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')}>
          {ic && <Icon name={ic} className="w-4 h-4" />}{l}
        </button>
      ))}
    </div>
  );
}

function ConfigPainel({theme, setTheme, items, loadItems, clearAll, limparSaidas, cfg, salvarCfg, onUpdate}){
  const [sub, setSub] = useState(() => { try { return sessionStorage.getItem('ajustesAba') || 'cobranca'; } catch { return 'cobranca'; } });
  const [fonte, setFonte] = useFonte();
  function irSub(id){ setSub(id); try { sessionStorage.setItem('ajustesAba', id); } catch {} }
  const nSairam = items.filter(i => i.saida).length;
  return (
          <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[13rem_minmax(0,1fr)] gap-4 md:gap-6 items-start">
            {/* Abas: linha que rola no celular, coluna lateral no computador. */}
            <nav role="tablist" aria-label="Seções de ajustes" aria-orientation="vertical"
                 className="flex md:flex-col gap-2 min-w-0 overflow-x-auto no-scrollbar pb-1 md:sticky md:top-24">
              {ABAS_AJUSTES.map(([id, l, ic]) => (
                <button key={id} role="tab" aria-selected={sub === id} aria-controls={'aj-' + id} onClick={()=>irSub(id)}
                        className={'shrink-0 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-sm text-left transition ' + (sub === id ? 'bg-brand-600 text-zinc-900 font-semibold border-brand-600' : 'bg-white/70 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')}>
                  <Icon name={ic} className="w-4 h-4" />{l}
                </button>
              ))}
            </nav>

            <div id={'aj-' + sub} role="tabpanel" className="grid grid-cols-1 gap-4 min-w-0 animate-fadeIn">
              {sub === 'cobranca' && <>
                <PrecoDiaCard cfg={cfg} salvarCfg={salvarCfg} />
                <MetodoPadraoCard cfg={cfg} salvarCfg={salvarCfg} />
                <IsentosCard cfg={cfg} salvarCfg={salvarCfg} />
              </>}

              {sub === 'patio' && <FileirasCard cfg={cfg} salvarCfg={salvarCfg} items={items} onUpdate={onUpdate} />}

              {sub === 'geral' && <GeralCard cfg={cfg} salvarCfg={salvarCfg} items={items} />}

              {sub === 'aparencia' && <>
                <div className={cardAj}>
                  <div>
                    <div className="font-semibold">Tema</div>
                    <div className="text-sm text-zinc-500 dark:text-zinc-400">Vale só para este aparelho.</div>
                  </div>
                  <Opcoes rotulo="Tema" valor={theme} onChange={setTheme} opcoes={[['light', 'Claro', 'sun'], ['dark', 'Escuro', 'moon']]} />
                </div>
                <div className={cardAj}>
                  <div>
                    <div className="font-semibold">Tamanho do texto</div>
                    <div className="text-sm text-zinc-500 dark:text-zinc-400">Texto maior ajuda no sol e à distância. Vale só para este aparelho.</div>
                  </div>
                  <Opcoes rotulo="Tamanho do texto" valor={fonte} onChange={setFonte} opcoes={[['normal', 'Normal'], ['grande', 'Grande']]} />
                </div>
              </>}

              {sub === 'dados' && <>
            <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-900/40">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <div className="font-semibold">Dados</div>
                  <div className="text-sm text-zinc-500 dark:text-zinc-400">Salve uma cópia dos veículos em um arquivo ou restaure a partir dele</div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={()=>{
                    const blob = new Blob([JSON.stringify(items, null, 2)], {type:'application/json'});
                    const url = URL.createObjectURL(blob);
                    const a = Object.assign(document.createElement('a'), { href:url, download:'backup_statio.json' });
                    a.click(); URL.revokeObjectURL(url);
                  }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold hover:brightness-110">Salvar cópia</button>
                  <label className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 cursor-pointer">
                    Restaurar cópia
                    <input type="file" accept="application/json" className="hidden" onChange={e=>{
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if(!file) return;
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try{
                          const raw = JSON.parse(reader.result);
                          const data = Array.isArray(raw) ? raw : (Array.isArray(raw?.items) ? raw.items : null);
                          if(!data){ alert('Arquivo inválido.'); return; }
                          const itensMigrados = data.map(migrateItem);
                          let ok = 0;
                          for(const item of itensMigrados){
                            const r = await fetch(API_BASE + '/Add', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ ...item, placa: normPlaca(item.placa) })
                            });
                            if(r.ok) ok++;
                          }
                          await loadItems();
                          alert('Restauração concluída: ' + ok + ' de ' + itensMigrados.length + ' veículos.'
                                + (ok < itensMigrados.length ? '\nOs demais já existiam ou foram recusados.' : ''));
                        }
                        catch{ alert('Falha ao restaurar a cópia.'); }
                      };
                      reader.readAsText(file);
                    }}/>
                  </label>

                </div>
              </div>
            </div>
                <div className={cardAj}>
                  <div>
                    <div className="font-semibold">Fim do dia</div>
                    <div className="text-sm text-zinc-500 dark:text-zinc-400">Tira da lista os veículos que já saíram ({nSairam}). Salve uma cópia antes se quiser guardar o histórico.</div>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <button onClick={limparSaidas} disabled={!nSairam} className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40">Remover os que saíram</button>
                  </div>
                </div>
                <div className={cardAj + ' border-red-200 dark:border-red-900/50'}>
                  <div>
                    <div className="font-semibold text-red-700 dark:text-red-400">Zona de perigo</div>
                    <div className="text-sm text-zinc-500 dark:text-zinc-400">Apaga todos os veículos de todos os aparelhos. Não dá para desfazer.</div>
                  </div>
                  <div><button onClick={clearAll} className="px-3 py-2 rounded-xl bg-red-600 text-white hover:brightness-110">Limpar tudo</button></div>
                </div>
                <div className={cardAj}>
                  <div>
                    <div className="font-semibold">App Android</div>
                    <div className="text-sm text-zinc-500 dark:text-zinc-400">Baixe o aplicativo mais recente para instalar no celular.</div>
                  </div>
                  <div><a href={API_ROOT + '/baixar-apk'} className="inline-flex items-center px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800">Baixar app (APK)</a></div>
                </div>
              </>}
            </div>
          </div>
  )
}

function Section({id, title, subtitle, children, action}){
  return (
          // min-w-0: como itens de grid não encolhem por padrão, sem isso
          // qualquer conteúdo largo aqui dentro alargaria a página inteira.
          <section id={id} className="scroll-mt-24 min-w-0 py-6">
            <div className="flex items-end justify-between mb-3 gap-2 flex-wrap">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{title}</h2>
                {subtitle && <p className="text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
              </div>
              {action}
            </div>
            {children}
          </section>
  )
}

// localStorage pode lançar (aba anônima, WebView, política corporativa) —
// sem isso o React desmontava o app inteiro (tela em branco, sem aviso).
function useTheme(){
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('theme');
      if(saved) return saved;
    } catch {}
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  useEffect(()=>{
    const root = document.documentElement;
    if(theme==='dark') root.classList.add('dark'); else root.classList.remove('dark');
    try { localStorage.setItem('theme', theme); } catch {}
  }, [theme]);
  return [theme, setTheme];
}

function App(){
  const [theme, setTheme] = useTheme();
  const [items, setItems] = useState([]);
  const [blacklist, setBlacklist] = useState([]);
  // `loading` só é usado na primeira carga (tela cheia de "Carregando…").
  // As atualizações em segundo plano (silent) NÃO mexem em `loading`: nunca
  // desmontam a tela, então o que o usuário digita não some.
const [loading, setLoading] = useState(true);
const [tab, setTab] = useState('todos');
const [search, setSearch] = useState('');
const [paymentFilter, setPaymentFilter] = useState('todos');
const [filtroFileira, setFiltroFileira] = useState('');

  // Configurações compartilhadas (preço do dia, Pix, QR Codes): servidor + cópia local.
  const [cfg, setCfg] = useState(() => {
    const base = { precos: {}, pix: {}, qrcodes: [], isentos: [], patio: {}, geral: {} };
    try { return { ...base, ...JSON.parse(localStorage.getItem('cfg') || '{}') }; } catch { return base; }
  });
  function persistirCfgLocal(c){ try { localStorage.setItem('cfg', JSON.stringify(c)); } catch {} }
  async function loadConfig(){
    try{
      const res = await fetch(API_ROOT + '/Config');
      if(!res.ok) return;
      const mapa = await res.json();
      const lidos = {};
      for(const k of ['precos', 'pix', 'qrcodes', 'isentos', 'patio', 'geral']){
        if(mapa[k]) { try { lidos[k] = JSON.parse(mapa[k]); } catch {} }
      }
      setCfg(prev => { const novo = { ...prev, ...lidos }; persistirCfgLocal(novo); return novo; });
    }catch(err){ console.error('Falha ao carregar configurações:', err); }
  }
  async function salvarCfg(chave, valor){
    setCfg(prev => { const novo = { ...prev, [chave]: valor }; persistirCfgLocal(novo); return novo; });
    marcarAcaoLocal();
    try{
      const res = await fetch(API_ROOT + '/Config/' + chave, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ valor: JSON.stringify(valor) })
      });
      if(!res.ok) throw new Error();
    }catch{
      alert('Salvo só neste aparelho: não foi possível sincronizar com o servidor.');
    }
  }

  // Desfazer: a exclusão só vai ao servidor depois de alguns segundos. Até lá
  // o item fica escondido (também das recargas vindas de outro aparelho).
  const ocultos = useRef(new Set());
  const pendenteDesfazer = useRef(null);
  const [aviso, setAviso] = useState(null);
  function oferecerDesfazer(texto, aoDesfazer, aoConfirmar){
    if(pendenteDesfazer.current){ clearTimeout(pendenteDesfazer.current.t); pendenteDesfazer.current.confirmar(); }
    const fim = () => { pendenteDesfazer.current = null; setAviso(null); };
    const t = setTimeout(() => { fim(); aoConfirmar(); }, 5000);
    pendenteDesfazer.current = { t, confirmar: aoConfirmar };
    setAviso({ texto, desfazer: () => { clearTimeout(t); fim(); aoDesfazer(); } });
  }
  // App fechado durante a janela de desfazer: confirma na hora (o fetch keepalive termina mesmo assim).
  useEffect(()=>{
    const flush = () => { if(pendenteDesfazer.current){ clearTimeout(pendenteDesfazer.current.t); pendenteDesfazer.current.confirmar(); pendenteDesfazer.current = null; } };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  // Seleção em massa (saída/pagamento de vários de uma vez).
  const [modoSel, setModoSel] = useState(false);
  const [sel, setSel] = useState([]);
  const [massaPagar, setMassaPagar] = useState(false);
  function sairDoModoSel(){ setModoSel(false); setSel([]); setMassaPagar(false); }
  function toggleSel(id){ setSel(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]); }

  // `navId` = item do menu clicado (para destacar). A TELA é derivada dele:
  // só Relatórios e Blacklist têm tela própria; o resto fica na inicial.
  const [navId, setNavId] = useState(navDoHash);
  const aba = TELAS_PROPRIAS.includes(navId) ? navId : 'inicio';

  function irPara(id){
    setNavId(id);
    try { history.replaceState(null, '', '#' + id); } catch {}
    if(TELAS_PROPRIAS.includes(id)){
      window.scrollTo(0, 0);
      return;
    }
    // Volta pra inicial e rola até a seção. O setTimeout deixa o React
    // renderizar a tela inicial antes de procurar o elemento.
    setTimeout(() => {
      const alvo = document.getElementById(id);
      if(alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo(0, 0);
    }, 0);
  }

  useEffect(()=>{
    const onHash = () => setNavId(navDoHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Cada mutação local deixa um "carimbo" aqui. O evento SSE que o próprio
  // servidor devolve por causa dessa mutação é consumido (não dispara um
  // reload da lista inteira) — a tela já foi atualizada com a resposta do
  // POST/PUT. Eventos de OUTROS dispositivos passam direto e recarregam.
  const ecosLocais = useRef([]);
  function marcarAcaoLocal(){
    ecosLocais.current.push(Date.now());
  }

  useEffect(()=>{ loadItems(); loadBlacklist(); loadConfig(); }, []);

  // Atualização em tempo real via Server-Sent Events. Reconecta automaticamente
  // em background sem bloquear a UI. Mantém a tela operável durante cold start.
  useEffect(()=>{
    let vivo = true;
    let timer = null;      // debounce do reload
    let timerCon = null;   // reconexão
    let src = null;
    let tentativas = 0;
    let jaConectou = false;

    function conectar(){
      if(!vivo) return;
      src = new EventSource(API_ROOT + '/eventos');

      // O servidor manda "conectado" ao abrir. Numa RE-conexão, recarrega para
      // pegar o que mudou enquanto o stream estava fora (timeout de 5 min,
      // cold start do Render, app em segundo plano).
      src.addEventListener('conectado', ()=>{
        tentativas = 0;
        if(jaConectou) agendarReload(true);
        jaConectou = true;
      });
      // Evento com o próprio veículo: aplica na hora, sem baixar a lista inteira
      // (que traz as fotos). Outros avisos (blacklist, ajustes) recarregam.
      src.addEventListener('atualizacao', e => {
        let m = null;
        try { m = JSON.parse(e.data); } catch {}
        if(m && m.tipo === 'auto' && m.dados){
          if(m.acao === 'removido') setItems(prev => prev.filter(i => i.id !== m.dados.id));
          else if(m.acao === 'salvo' && !ocultos.current.has(m.dados.id)){
            const it = migrateItem(m.dados);
            setItems(prev => prev.some(i => i.id === it.id) ? prev.map(i => i.id === it.id ? it : i) : [it, ...prev]);
          }
          return;
        }
        agendarReload(false);
      });

      src.onerror = ()=>{
        src.close();
        if(!vivo) return;
        tentativas++;
        const atraso = Math.min(1000 * Math.pow(2, tentativas - 1), 30000);
        timerCon = setTimeout(conectar, atraso);
      };
    }

    function agendarReload(forcar){
      if(timer) clearTimeout(timer);
      timer = setTimeout(()=>{
        if(!vivo) return;
        if(!forcar){
          const agora = Date.now();
          ecosLocais.current = ecosLocais.current.filter(t => agora - t < 4000);
          if(ecosLocais.current.length > 0){
            ecosLocais.current.shift();
            return;
          }
        }
        loadItems({ silent: true });
        loadBlacklist();
        loadConfig();
      }, 120);
    }

    // Celular/WebView volta do segundo plano: o stream pode ter morrido sem
    // avisar. Recarrega e, se a conexão caiu, reconecta já.
    function aoVoltar(){
      if(document.visibilityState !== 'visible' || !vivo) return;
      agendarReload(true);
      if(!src || src.readyState === 2){ clearTimeout(timerCon); tentativas = 0; conectar(); }
    }
    document.addEventListener('visibilitychange', aoVoltar);

    conectar();

    return () => {
      vivo = false;
      if(timer) clearTimeout(timer);
      clearTimeout(timerCon);
      document.removeEventListener('visibilitychange', aoVoltar);
      if(src) src.close();
    };
  }, []);

  // `silent = true` é usado nas atualizações vindas de outro dispositivo:
  // busca os dados novos e atualiza a lista SEM trocar a tela toda por um
  // spinner e sem interromper o que o usuário estiver fazendo.
  async function loadItems({ silent = false } = {}){
    if(!silent) setLoading(true);
    try {
      const res = await fetch(API_BASE);
      if (!res.ok) throw new Error(await parseErro(res, 'Falha ao carregar dados'));
      const data = await res.json();
      // API devolve { automoveis: [...], total } (AutoListResponse)
      const lista = Array.isArray(data) ? data : (data.automoveis || []);
      setItems(lista.map(migrateItem).filter(i => !ocultos.current.has(i.id)));
    } catch (err) {
      // Sem aviso ao usuário (ex.: servidor acordando): tenta de novo sozinho.
      console.error('Falha ao carregar dados:', err);
      setTimeout(()=>loadItems({ silent: true }), 5000);
    } finally {
      if(!silent) setLoading(false);
    }
  }

  // Devolve true só quando o veículo realmente entrou — o formulário só
  // limpa os campos nesse caso (antes limpava até quando dava erro).
  async function addItem(novo){
    const placaNova = normPlaca(novo.placa);
    if(items.some(i => normPlaca(i.placa) === placaNova)){
      alert('A placa ' + formatPlaca(placaNova) + ' já está cadastrada.');
      return false;
    }

    if(novo.ficha && items.some(i => !i.saida && i.ficha === novo.ficha)
            && !confirm('A ficha ' + novo.ficha + ' já está com outro veículo no pátio. Usar mesmo assim?')) return false;

    // A blacklist NÃO bloqueia a entrada: o veículo pode voltar a usar o
    // estacionamento. Só avisa o operador do que aconteceu antes, com data,
    // e pede confirmação.
    const ocorrencias = blacklist.filter(b => normPlaca(b.placa) === placaNova);
    if(ocorrencias.length > 0){
      const historico = ocorrencias
              .map(b => '• ' + fmtData(b.criadoEm)
                      + (b.motivo ? ' — ' + b.motivo : ' — (sem motivo registrado)'))
              .join('\n');
      const confirmado = confirm(
              'ATENÇÃO: a placa ' + formatPlaca(placaNova) + ' está na BLACKLIST.\n\n'
              + historico
              + '\n\nDeseja cadastrar este veículo mesmo assim?'
      );
      if(!confirmado) return false;
    }

    try {
      const res = await fetch(API_BASE + '/Add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(novo)
      });
      if (!res.ok) throw new Error(await parseErro(res, 'Erro ao adicionar'));
      const saved = await res.json();
      // o evento do servidor pode chegar antes desta resposta: não duplica
      setItems(prev => [migrateItem(saved), ...prev.filter(i => i.id !== saved.id)]);
      return true;
    } catch (err) {
      alert(err.message || 'Erro ao adicionar');
      return false;
    }
  }

  // Edição unificada do veículo: placa, tipo, valor, status de pagamento e
  // formas de pagamento (com troco). Funciona também para veículos já pagos —
  // não há mais trava; correções acontecem.
  async function updateItem(id, patch){
    const item = items.find(i => i.id === id);
    if (!item) return;
    const placaNova = normPlaca(patch.placa);
    if (placaNova && placaNova !== normPlaca(item.placa)
            && items.some(i => i.id !== id && normPlaca(i.placa) === placaNova)){
      alert('A placa ' + formatPlaca(placaNova) + ' já está cadastrada.');
      return;
    }
    const updated = { ...item, ...patch };
    // Otimista: aplica na tela na hora e concilia com a resposta do servidor
    // (ou desfaz se der erro). A ida ao Render+Supabase não trava a UI.
    const anterior = items;
    setItems(prev => prev.map(i => i.id === id ? migrateItem(updated) : i));
    try {
      const res = await fetch(API_BASE + '/' + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      if (!res.ok) throw new Error(await parseErro(res, 'Erro ao salvar'));
      const saved = await res.json();
      setItems(prev => prev.map(i => i.id === id ? migrateItem(saved) : i));
    } catch (err) {
      setItems(anterior);
      alert(err.message || 'Erro ao salvar');
    }
  }

  async function removeItem(id){
    const alvo = items.find(i => i.id === id);
    if(!alvo) return;
    ocultos.current.add(id);
    setItems(prev => prev.filter(i => i.id !== id));
    const voltar = () => { ocultos.current.delete(id); setItems(prev => prev.some(i => i.id === id) ? prev : [alvo, ...prev]); };
    oferecerDesfazer('Veículo ' + formatPlaca(alvo.placa) + ' removido', voltar, async () => {
      try {
        const res = await fetch(API_BASE + '/' + id, { method: 'DELETE', keepalive: true });
        if (!res.ok && res.status !== 204 && res.status !== 404) throw new Error(await parseErro(res, 'Erro ao remover'));
        ocultos.current.delete(id);
      } catch (err) {
        voltar();
        alert(err.message || 'Erro ao remover');
      }
    });
  }

  async function clearAll(){
    if(!confirm('Apagar TODOS os veículos? Esta ação não pode ser desfeita.')) return;
    const anterior = items;
    setItems([]);
    try {
      await Promise.all(anterior.map(item => fetch(API_BASE + '/' + item.id, { method: 'DELETE' })));
    } catch (err) {
      setItems(anterior);
      alert(err.message || 'Erro ao limpar');
    }
  }

  async function limparSaidas(){
    const alvos = items.filter(i => i.saida);
    if(!alvos.length || !confirm('Remover ' + alvos.length + ' veículo(s) que já saíram? Esta ação não pode ser desfeita.')) return;
    setItems(prev => prev.filter(i => !i.saida));
    const r = await Promise.allSettled(alvos.map(i => fetch(API_BASE + '/' + i.id, { method: 'DELETE' })));
    if(r.some(x => x.status === 'rejected' || (x.value && !x.value.ok && x.value.status !== 404))){ alert('Alguns não foram removidos no servidor.'); loadItems({ silent: true }); }
  }

  async function loadBlacklist(){
    try {
      const res = await fetch(API_ROOT + '/Blacklist');
      if (!res.ok) throw new Error(await parseErro(res, 'Falha ao carregar blacklist'));
      setBlacklist((await res.json()).filter(b => !ocultos.current.has(b.id)));
    } catch (err) {
      console.error('Falha ao carregar blacklist:', err);
    }
  }

  async function addBlacklistEntry(novo){
    try {
      const res = await fetch(API_ROOT + '/Blacklist/Add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(novo)
      });
      if (!res.ok) throw new Error(await parseErro(res, 'Erro ao adicionar à blacklist'));
      const saved = await res.json();
      marcarAcaoLocal();
      setBlacklist(prev => [saved, ...prev]);
    } catch (err) {
      alert(err.message || 'Erro ao adicionar à blacklist');
    }
  }

  async function removeBlacklistEntry(id){
    const alvo = blacklist.find(i => i.id === id);
    if(!alvo) return;
    ocultos.current.add(id);
    setBlacklist(prev => prev.filter(i => i.id !== id));
    const voltar = () => { ocultos.current.delete(id); setBlacklist(prev => prev.some(i => i.id === id) ? prev : [alvo, ...prev]); };
    oferecerDesfazer(formatPlaca(alvo.placa) + ' removida da blacklist', voltar, async () => {
      marcarAcaoLocal();
      try {
        const res = await fetch(API_ROOT + '/Blacklist/' + id, { method: 'DELETE', keepalive: true });
        if (!res.ok && res.status !== 204 && res.status !== 404) throw new Error(await parseErro(res, 'Erro ao remover'));
        ocultos.current.delete(id);
      } catch (err) {
        voltar();
        alert(err.message || 'Erro ao remover');
      }
    });
  }

  const visiveis = filtrarItens(items, search, tab, paymentFilter, filtroFileira);
  const selItens = items.filter(i => sel.includes(i.id));

  async function saidaEmMassa(){
    const alvos = selItens.filter(i => !i.saida);
    if(!alvos.length){ alert('Os selecionados já saíram.'); return; }
    const pend = alvos.filter(i => !i.pago);
    if(pend.length && !confirm(pend.length + ' dos ' + alvos.length + ' ainda estão PENDENTES de pagamento (' + formatBRL(pend.reduce((s,i)=>s+i.valor,0)) + '). Marcar a saída mesmo assim?')) return;
    const agora = Date.now();
    await Promise.all(alvos.map(i => updateItem(i.id, { saida: agora })));
    sairDoModoSel();
  }

  async function pagamentoEmMassa(metodo, tambemSair){
    const alvos = selItens.filter(i => !i.pago && i.valor > 0);
    const agora = Date.now();
    await Promise.all(alvos.map(i => updateItem(i.id, {
      pago: true, valorPrevisto: i.valor,
      pagamentos: [{ id: uuid(), metodo, valor: i.valor, trocoDinheiro: 0, trocoPix: 0 }],
      ...(tambemSair && !i.saida ? { saida: agora } : {}),
    })));
    sairDoModoSel();
  }

  const tCar = useMemo(()=> totais(items.filter(i=>i.tipo==='carro')), [items]);
  const tMoto = useMemo(()=> totais(items.filter(i=>i.tipo==='moto')), [items]);
  const tTot = useMemo(()=> totais(items), [items]);

  METODO_PADRAO = cfg.geral?.metodoPadrao || 'pix';
  const vagas = t => Number(cfg.geral?.[t === 'moto' ? 'vagasMoto' : 'vagasCarro']) || 0;
  const patioTxt = (n, t) => vagas(t) ? `${n}/${vagas(t)} vagas` : `${n} no pátio`;

  // Primeira carga: mesma tela do HTML (logo + nome + barra embaixo).
  if(loading) return <Splash />;

  return (
          <ConfigCtx.Provider value={cfg}>
          <div className="app-shell flex flex-col">
            <Header navId={navId} irPara={irPara} theme={theme} setTheme={setTheme} nome={cfg.geral?.nome} />

            {/* pb-24 no mobile: espaço para o menu fixo de baixo não cobrir
                o último item quando a tela é curta. */}
            <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8">
            {aba === 'inicio' && (
            <div className="grid grid-cols-1 gap-8">
            <Section id="inicio" title="Resumo" subtitle="Visão geral rápida do caixa e movimentação">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                <StatCard icon="car" label="Carros" value={formatBRL(tCar.total)} sub={`${patioTxt(tCar.noPatio, 'carro')}\n${formatBRL(tCar.pago)} pago`} />
                <StatCard icon="motorbike" label="Motos" value={formatBRL(tMoto.total)} sub={`${patioTxt(tMoto.noPatio, 'moto')}\n${formatBRL(tMoto.pago)} pago`} />
                <StatCard icon="badge-check" label="Arrecadado" value={formatBRL(tTot.pago)} sub={'Carros + motos pagos' + (tTot.isentos ? `\n${tTot.isentos} isento${tTot.isentos === 1 ? '' : 's'}` : '')} />
                <StatCard icon="alarm-clock" label="Pendente" value={formatBRL(tTot.pend)} sub={`Carro ${formatBRL(tCar.pend)}\nMoto ${formatBRL(tMoto.pend)}`} />
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-3">
                <StatCard icon="wallet" label="Dinheiro" value={formatBRL(tTot.dinheiro)} sub={`Carro ${formatBRL(tCar.dinheiro)} · Moto ${formatBRL(tMoto.dinheiro)}${tTot.trocoDinheiro>0 ? '\nTroco abatido '+formatBRL(tTot.trocoDinheiro) : ''}`} />
                <StatCard icon="credit-card" label="Pix" value={formatBRL(tTot.pix)} sub={`Carro ${formatBRL(tCar.pix)} · Moto ${formatBRL(tMoto.pix)}${tTot.trocoPix>0 ? '\nTroco abatido '+formatBRL(tTot.trocoPix) : ''}`} />
              </div>

              {tTot.semMetodo > 0 && (
                      <div className="mt-3 text-xs text-orange-700 dark:text-orange-300 flex items-center gap-1.5">
                        <Icon name="circle-help" className="w-3.5 h-3.5 shrink-0" />
                        Há veículos pagos sem método informado — detalhe em Relatórios.
                      </div>
              )}
            </Section>

            <Section id="placas" title="Placas" subtitle="Gerencie entradas, pagamentos e valores" action={
              <button onClick={()=>irPara('relatorios')} className="hidden md:inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <Icon name="pie-chart" className="w-4 h-4" />
                Ir para Relatórios
              </button>
            }>
              <div className="grid grid-cols-1 gap-4 min-w-0">
                <AddForm onAdd={addItem} precos={cfg.precos} onAjustes={()=>irPara('config')} items={items} />

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center min-w-0">
                  {/* Tipo e pagamento numa linha só (rola para o lado no celular). */}
                  <div className="flex min-w-0 flex-1 items-center overflow-x-auto no-scrollbar gap-2 pb-1 [mask-image:linear-gradient(to_right,#000_88%,transparent)] sm:[mask-image:none]" role="group" aria-label="Filtros">
                    <Tabs tab={tab} setTab={setTab} />
                    <span className="w-px self-stretch my-1.5 bg-zinc-300 dark:bg-zinc-700 shrink-0" aria-hidden="true"></span>
                    <PaymentFilter paymentFilter={paymentFilter} setPaymentFilter={setPaymentFilter} />
                  </div>
                  {(cfg.patio?.fileiras || []).length > 0 && (
                    <select value={filtroFileira} onChange={e=>setFiltroFileira(e.target.value)} aria-label="Filtrar por fileira"
                            className="shrink-0 min-h-[40px] px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm">
                      <option value="">Todas as fileiras</option>
                      {cfg.patio.fileiras.map(f => <option key={f.id} value={f.nome}>Fileira {f.nome}</option>)}
                    </select>
                  )}
                  <button type="button" onClick={()=> modoSel ? sairDoModoSel() : setModoSel(true)} aria-pressed={modoSel}
                          className={'shrink-0 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-sm transition ' + (modoSel ? 'bg-brand-600 text-zinc-900 border-brand-600 font-semibold' : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800')}>
                    <Icon name="list-checks" className="w-4 h-4" />{modoSel ? 'Concluir' : 'Selecionar'}
                  </button>
                  <div className="relative min-w-0">
                    <Icon name="search" className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input value={search} onChange={handlePlaca(setSearch)} autoCapitalize="characters" placeholder="Buscar placa ou ficha…" aria-label="Buscar placa ou número da ficha"
                           className="w-full min-w-0 sm:w-64 pl-9 pr-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 outline-none focus:ring-4 focus:ring-brand-500/20"/>
                  </div>
                </div>

                <List items={items} search={search} tab={tab} paymentFilter={paymentFilter} fileira={filtroFileira}
                      onUpdate={updateItem} onDelete={removeItem}
                      modoSel={modoSel} sel={sel} onToggle={toggleSel}
                />
                {modoSel && (
                  <MassaBar n={sel.length} total={selItens.reduce((s,i)=>s+i.valor,0)}
                            onTodos={()=>setSel(sel.length === visiveis.length ? [] : visiveis.map(i=>i.id))}
                            onSair={saidaEmMassa} onPagar={()=>setMassaPagar(true)} onCancelar={sairDoModoSel} />
                )}
                {massaPagar && <MassaPagarModal alvos={selItens} onClose={()=>setMassaPagar(false)} onConfirmar={pagamentoEmMassa} />}
              </div>
            </Section>
            </div>
            )}

            {aba === 'config' && (
            <Section id="config" title="Ajustes" subtitle="Cobrança, pátio, estacionamento, aparência e dados">
              <ConfigPainel theme={theme} setTheme={setTheme} items={items} loadItems={loadItems} clearAll={clearAll} limparSaidas={limparSaidas} cfg={cfg} salvarCfg={salvarCfg} onUpdate={updateItem} />
            </Section>
            )}

            {aba === 'relatorios' && (
            <Section id="relatorios" title="Relatórios" subtitle="Movimento e caixa por período, tipo e forma de pagamento">
              <Relatorios items={items} />
            </Section>
            )}

            {aba === 'qrcodes' && (
            <Section id="qrcodes" title="QR Codes" subtitle="Cobrança por Pix sem ditar a chave na fila">
              <QrPainel cfg={cfg} salvarCfg={salvarCfg} />
            </Section>
            )}

            {aba === 'blacklist' && (
            <Section id="blacklist" title="Blacklist" subtitle="Veículos que saíram sem pagar">
              <div className="grid grid-cols-1 gap-4">
                <BlacklistForm onAdd={addBlacklistEntry} />
                <BlacklistList blacklist={blacklist} onDelete={removeBlacklistEntry} />
              </div>
            </Section>
            )}

            </main>

            {aviso && (
              <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 md:max-w-md md:mx-auto z-[55] p-3 pl-4 rounded-2xl bg-zinc-900 text-zinc-100 border border-zinc-700 shadow-2xl flex items-center gap-3 animate-slideUp">
                <span className="text-sm flex-1 min-w-0">{aviso.texto}</span>
                <button type="button" onClick={aviso.desfazer} className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-brand-600 text-zinc-900 text-sm font-semibold hover:brightness-110">
                  <Icon name="undo-2" className="w-4 h-4" />Desfazer
                </button>
              </div>
            )}

            <BottomNav navId={navId} irPara={irPara} />
          </div>
          </ConfigCtx.Provider>
  )
}

createRoot(document.getElementById('root')).render(<App />);
