'use client';
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type MouseEvent } from 'react';

const tools = [
  ['Heading', '\n## ', 'Section title', '\n'], ['Bold', '**', 'important text', '**'],
  ['Code', '\n```python\n', 'print("Hello, Melka!")', '\n```\n'],
  ['Link', '[', 'link text', '](https://example.com)'], ['List', '\n- ', 'First step', '\n- Second step\n'],
  ['Callout', '\n> **Note:** ', 'Helpful context for your reader.', '\n'],
] as const;
const codeSamples:Record<string,string>={python:'print("Hello, Melka!")',java:'System.out.println("Hello, Melka!");',javascript:'console.log("Hello, Melka!");',typescript:'console.log("Hello, Melka!");',bash:'echo "Hello, Melka!"',yaml:'name: melka',json:'{ "name": "melka" }',sql:'SELECT * FROM tutorials;',dockerfile:'FROM python:3.12-slim',plaintext:'Your code here'};

export default function TutorialEditor({ name, id, initial, draftKey, required=false }: { name:string; id:string; initial:string; draftKey:string; required?:boolean }) {
  const [value, setValue] = useState(initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [language, setLanguage] = useState('python');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [videoEmbed, setVideoEmbed] = useState('');
  const [videoError, setVideoError] = useState('');
  const [tableOpen, setTableOpen] = useState(false);
  const [tableHeaders, setTableHeaders] = useState<string[]>(['Feature', 'Description', 'Example']);
  const [tableRows, setTableRows] = useState<string[][]>([
    ['Item 1', 'Details here', 'Value 1'],
    ['Item 2', 'Details here', 'Value 2'],
  ]);
  const input = useRef<HTMLTextAreaElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const currentValue = useRef(initial);
  const selection = useRef({start: initial.length, end: initial.length});
  useEffect(()=>{
    try {const saved=localStorage.getItem(draftKey);if(saved && saved!==initial)setNotice('An unsaved browser backup is available. Choose Restore browser backup to recover it.');}catch{/* Browser storage may be unavailable. */}
  },[draftKey,initial]);
  function rememberSelection() {
    if (input.current) selection.current={start:input.current.selectionStart,end:input.current.selectionEnd};
  }
  function update(next:string) {
    currentValue.current=next;
    setValue(next);
    try { localStorage.setItem(draftKey, next); setNotice('Writing backed up in this browser. Use Save draft to save it to Melka.'); } catch { /* Storage may be disabled. */ }
  }
  function insert(before:string, placeholder:string, after:string) {
    const element = input.current;
    const source = currentValue.current;
    const start = Math.min(element?.selectionStart ?? selection.current.start,source.length), end = Math.min(element?.selectionEnd ?? selection.current.end,source.length);
    const selected = source.slice(start, end) || placeholder;
    update(source.slice(0,start) + before + selected + after + source.slice(end));
    setPreviewOpen(true);
    selection.current={start:start+before.length,end:start+before.length+selected.length};
    requestAnimationFrame(() => { element?.focus({preventScroll:true}); element?.setSelectionRange(selection.current.start,selection.current.end); });
  }
  function insertAtCursor(snippet: string) {
    const element = input.current;
    const source = currentValue.current;
    const pos = Math.min(element?.selectionEnd ?? selection.current.end, source.length);
    const next = source.slice(0, pos) + snippet + source.slice(pos);
    update(next);
    if (element) element.value = next;
    const nextPos = pos + snippet.length;
    selection.current = { start: nextPos, end: nextPos };
    setPreviewOpen(true);
    requestAnimationFrame(() => { element?.focus({preventScroll:true}); element?.setSelectionRange(nextPos, nextPos); });
  }
  function insertVideo() {
    const frame = new DOMParser().parseFromString(videoEmbed, 'text/html').querySelector('iframe');
    let url:URL;
    try { url = new URL(frame?.getAttribute('src') || ''); }
    catch { setVideoError('Paste the iframe embed code from YouTube’s Share → Embed option.'); return false; }
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !['www.youtube.com','youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(url.hostname) ||
        !/^\/embed\/[A-Za-z0-9_-]{11}$/.test(url.pathname)) {
      setVideoError('Please use a valid YouTube iframe embed code.'); return false;
    }
    const safeFrame = document.createElement('iframe');
    safeFrame.src = url.href;
    safeFrame.title = frame?.getAttribute('title') || 'YouTube video';
    safeFrame.setAttribute('allowfullscreen','');
    insertAtCursor(`\n\n${safeFrame.outerHTML}\n\n`);
    setVideoEmbed('');
    setVideoError('');
    setNotice('YouTube video inserted into the content. Save draft or Publish tutorial to save it to Melka.');
    return true;
  }
  function insertTable() {
    const clean = (cell: string) => (cell || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim() || ' ';
    const headerLine = `| ${tableHeaders.map(clean).join(' | ')} |`;
    const dividerLine = `| ${tableHeaders.map(() => '---').join(' | ')} |`;
    const bodyLines = tableRows.map(row => `| ${tableHeaders.map((_, colIdx) => clean(row[colIdx] || '')).join(' | ')} |`);
    insertAtCursor(`\n\n${[headerLine, dividerLine, ...bodyLines].join('\n')}\n\n`);
    setTableOpen(false);
    setNotice('Table inserted at cursor. Click Preview to inspect how it looks.');
  }
  function addTableColumn() {
    setTableHeaders(prev => [...prev, `Column ${prev.length + 1}`]);
    setTableRows(prev => prev.map(row => [...row, '']));
  }
  function removeTableColumn() {
    if (tableHeaders.length <= 2) return;
    setTableHeaders(prev => prev.slice(0, -1));
    setTableRows(prev => prev.map(row => row.slice(0, -1)));
  }
  function addTableRow() {
    setTableRows(prev => [...prev, tableHeaders.map(() => '')]);
  }
  function removeTableRow() {
    if (tableRows.length <= 1) return;
    setTableRows(prev => prev.slice(0, -1));
  }
  useEffect(() => {
    const editor = input.current?.closest('.tutorial-editor');
    if (!editor) return;
    function prepareSave(event:Event) {
      if (videoEmbed.trim() && !insertVideo()) event.preventDefault();
    }
    editor.addEventListener('prepare-tutorial-save', prepareSave);
    return () => editor.removeEventListener('prepare-tutorial-save', prepareSave);
  });
  useEffect(() => {
    if (!previewOpen) return;
    const controller = new AbortController();
    const timer=setTimeout(async () => {
      setPreviewBusy(true);
      try {
        const format = input.current?.form?.querySelector<HTMLSelectElement>('[name=content_format]')?.value || 'markdown';
        const response = await fetch('/tutorial-preview/', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({content:value,format}), signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
        if (!response.ok) throw new Error('Unable to render preview.');
        setPreview((await response.json()).html);
      } catch {
        if (!controller.signal.aborted) setNotice('Unable to load preview. Your writing is still here. Please try Preview again.');
      } finally { if (!controller.signal.aborted) setPreviewBusy(false); }
    },250);
    return () => {clearTimeout(timer);controller.abort();};
  },[value,previewOpen]);
  async function uploadFiles(files: FileList | File[]) {
    const list = Array.from(files).filter(file => file.type.startsWith('image/'));
    if (!list.length) return;
    setBusy(true);
    try {
      const csrfRes = await fetch('/api/frontend/csrf/', {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: AbortSignal.timeout(15000),
      });
      const { csrfToken } = await csrfRes.json();
      const snippets: string[] = [];
      for (const file of list) {
        const body = new FormData(); body.set('image',file);
        const response = await fetch('/api/frontend/tutorial-images/', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'X-CSRFToken': csrfToken },
          body,
          signal: AbortSignal.timeout(30000),
        });
        const contentType = response.headers.get('content-type') || '';
        const data = contentType.includes('application/json') ? await response.json() : {};
        if (!response.ok) throw new Error(data.detail || `Upload failed (HTTP ${response.status}).`);
        const alt = (file.name || 'Tutorial screenshot').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        snippets.push(`![${alt || 'Tutorial screenshot'}](${data.url})`);
      }
      insertAtCursor(`\n\n${snippets.join('\n\n')}\n\n`);
      setNotice(`${snippets.length} image${snippets.length === 1 ? '' : 's'} inserted at cursor.`);
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Upload failed.'); }
    finally { setBusy(false); }
  }
  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData?.files || []).filter(file => file.type.startsWith('image/'));
    if (!files.length) return;
    event.preventDefault();
    void uploadFiles(files);
  }
  function handleDrop(event: DragEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.dataTransfer?.files || []).filter(file => file.type.startsWith('image/'));
    if (!files.length) return;
    event.preventDefault();
    void uploadFiles(files);
  }
  async function copyPreviewCode(event:MouseEvent<HTMLElement>) {
    const target=event.target;
    if (!(target instanceof Element)) return;
    const button=target.closest<HTMLButtonElement>('[data-copy-tutorial-code]');
    if (!button) return;
    const code=button.closest('.tutorial-code-block')?.querySelector('pre code');
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent || '');
      button.textContent='Copied!';
      setTimeout(()=>{if(button.isConnected)button.textContent='Copy code';},1800);
    } catch {setNotice('Clipboard unavailable. Select and copy the code manually.');}
  }
  return <div className="tutorial-editor" data-uploading={busy}>
    <p style={{fontSize:13,color:'#536a80'}}>Place your cursor at any paragraph to insert formatting, tables, or multiple images (you can also paste or drag-and-drop screenshots directly). Your text is saved to Melka when you choose Save draft or Publish tutorial.</p>
    <div style={{padding:16,marginBottom:16,border:'1px solid #dce3ed',borderRadius:8}}>
      <label htmlFor={`${id}-youtube`} style={{display:'block',fontWeight:600,marginBottom:8}}>YouTube video embed</label>
      <p id={`${id}-youtube-help`} style={{fontSize:14,color:'#536a80'}}>On YouTube, choose Share → Embed and copy the iframe code. Paste it here. Save or Publish will include it automatically; Insert video adds it to the content and opens the preview now. Saved videos appear in the content below when you reopen the post.</p>
      <textarea id={`${id}-youtube`} className="form-control" rows={3} value={videoEmbed} onChange={e=>{setVideoEmbed(e.target.value);setVideoError('');}} placeholder={'<iframe src="https://www.youtube.com/embed/wORBqbpaY3w" title="YouTube video" allowfullscreen></iframe>'} aria-describedby={`${id}-youtube-help`} aria-invalid={!!videoError} />
      {videoError && <p role="alert" style={{color:'#b42318',marginTop:8}}>{videoError}</p>}
      <button type="button" className="btn btn-primary" style={{marginTop:10}} disabled={!videoEmbed.trim()} onClick={insertVideo}>Insert video</button>
    </div>
    <div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:10}} role="toolbar" aria-label="Tutorial formatting">
      {tools.map(([label,before,placeholder,after]) => <button className="btn btn-sm btn-light" type="button" key={label} title={`Insert ${label.toLowerCase()} formatting`} onPointerDown={e=>e.preventDefault()} onClick={()=>insert(label==='Code'?`\n\`\`\`${language}\n`:before,label==='Code'?codeSamples[language]:placeholder,after)}>{label}</button>)}
      <select aria-label="Code language" value={language} onChange={e=>setLanguage(e.target.value)} className="form-select form-select-sm" style={{width:'auto'}}>{['python','java','javascript','typescript','bash','yaml','json','sql','dockerfile','plaintext'].map(lang=><option value={lang} key={lang}>{lang}</option>)}</select>
      <button className="btn btn-sm btn-light" type="button" aria-expanded={tableOpen} onPointerDown={e=>e.preventDefault()} onClick={()=>setTableOpen(open=>!open)}>Table builder</button>
      <button className="btn btn-sm btn-light" type="button" disabled={busy} onPointerDown={e=>e.preventDefault()} onClick={()=>imageInput.current?.click()}>{busy?'Uploading…':'Insert image(s)'}</button>
      <input ref={imageInput} type="file" aria-label="Screenshot file" accept="image/png,image/jpeg,image/webp,image/gif" multiple disabled={busy} onChange={e=>{if(e.target.files)void uploadFiles(e.target.files); e.target.value='';}} hidden />
      <button className="btn btn-sm btn-outline-primary" type="button" aria-pressed={previewOpen} onClick={()=>{setPreviewOpen(true);}}>{previewBusy?'Rendering…':'Preview'}</button>
      {previewOpen && <button className="btn btn-sm btn-light" type="button" onClick={()=>setPreviewOpen(false)}>Hide preview</button>}
      <button className="btn btn-sm btn-light" type="button" onClick={()=>{try { const saved=localStorage.getItem(draftKey); if(saved!==null){currentValue.current=saved;setValue(saved);selection.current={start:saved.length,end:saved.length};setNotice('Browser backup restored.');}else setNotice('No browser backup found.'); } catch {setNotice('Browser storage unavailable.');}}}>Restore browser backup</button>
    </div>
    {tableOpen && (
      <div style={{padding:16,marginBottom:14,border:'1px solid #cbd5e1',borderRadius:10,background:'#f8fafc'}}>
        <div style={{display:'flex',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:10}}>
          <strong style={{fontSize:14}}>Table builder (inserts at your cursor position)</strong>
          <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
            <button type="button" className="btn btn-sm btn-light" onClick={addTableColumn}>+ Column</button>
            <button type="button" className="btn btn-sm btn-light" onClick={removeTableColumn} disabled={tableHeaders.length<=2}>- Column</button>
            <button type="button" className="btn btn-sm btn-light" onClick={addTableRow}>+ Row</button>
            <button type="button" className="btn btn-sm btn-light" onClick={removeTableRow} disabled={tableRows.length<=1}>- Row</button>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-bordered table-sm mb-2" style={{background:'#fff'}}>
            <thead>
              <tr>
                {tableHeaders.map((header, colIdx) => (
                  <th key={colIdx} style={{background:'#e2e8f0'}}>
                    <input
                      type="text"
                      className="form-control form-control-sm fw-semibold"
                      value={header}
                      aria-label={`Table header ${colIdx + 1}`}
                      onChange={e => setTableHeaders(prev => prev.map((h, i) => (i === colIdx ? e.target.value : h)))}
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {tableHeaders.map((_, colIdx) => (
                    <td key={colIdx}>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={row[colIdx] || ''}
                        aria-label={`Row ${rowIdx + 1} column ${colIdx + 1}`}
                        onChange={e =>
                          setTableRows(prev =>
                            prev.map((r, rIdx) =>
                              rIdx === rowIdx ? tableHeaders.map((__, cIdx) => (cIdx === colIdx ? e.target.value : r[cIdx] || '')) : r,
                            ),
                          )
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
          <button type="button" className="btn btn-sm btn-light" onClick={()=>setTableOpen(false)}>Cancel</button>
          <button type="button" className="btn btn-sm btn-primary" onClick={insertTable}>Insert table at cursor</button>
        </div>
      </div>
    )}
    <textarea ref={input} id={id} name={name} className="form-control" rows={18} required={required} value={value} onSelect={rememberSelection} onBlur={rememberSelection} onPaste={handlePaste} onDrop={handleDrop} onChange={e=>{update(e.target.value);rememberSelection();}} style={{fontFamily:'ui-monospace,monospace',fontSize:14,lineHeight:1.8,tabSize:2}} />
    <small style={{display:'block',marginTop:8,color:'#60748a'}}>{value.trim().split(/\s+/).filter(Boolean).length} words · approximately {Math.max(1,Math.ceil(value.trim().split(/\s+/).length/200))} min read</small>
    <p role="status" style={{fontSize:13,marginTop:8}}>{notice}</p>
    {previewOpen && <section className="tutorial-portal tutorial-editor-preview" aria-label="Tutorial preview" aria-busy={previewBusy} onClick={event=>void copyPreviewCode(event)}><header className="tutorial-preview-header"><div><span className="tutorial-preview-eyebrow">LIVE PREVIEW</span><h3>Reader preview</h3></div><span className="tutorial-preview-status">{previewBusy?'Updating…':'Ready'}</span></header>{preview!==null ? <div className="tutorial-prose" dangerouslySetInnerHTML={{__html:preview}} /> : <p>Rendering preview…</p>}</section>}
  </div>;
}
