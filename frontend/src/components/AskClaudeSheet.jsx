// "Ask Claude" (lib/ask-claude.js): choose what to take, read the summary, copy it and open the
// Claude app or claude.ai, and bring a reply with workouts back as routines. The app has no
// account of Claude's and no API key: the person's own Claude login does the conversation, and
// nothing leaves the app until they copy or share the text.
import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn } from '../lib/i18n.js'
import { todayISO, exCount } from '../lib/format.js'
import { askSummary, parseRoutinesText, addRoutines, PERIODS, DEFAULT_ASK, GOAL_MAX, QUESTIONS } from '../lib/ask-claude.js'
import { copyText } from '../lib/clipboard.js'
import { MOBILE, shareExport } from '../lib/mobile.js'
import { DEFAULT_GLYPH } from '../lib/glyphs.js'
import { Button, Row, Segmented, Switch, TextArea } from './ui.jsx'
import Icon from './Icon.jsx'

const CLAUDE_URL = 'https://claude.ai/new'
const PERIOD_LABEL = d => (d === 30 ? t('30 days') : d === 90 ? t('90 days') : d === 365 ? t('1 year') : t('Everything'))
// The three starting questions, spelled out so each reads as one string in the packs.
const questionText = i => [t('Analyze my history and tell me where I am stuck.'), t('Review my current routines and suggest improvements.'), t("Build next week's workouts from what I did lately.")][i]

export default function AskClaudeSheet({ close, start = 'opts' }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const toast = useUI(s => s.toast)
  const [view, setView] = useState(start)
  const [o, setO] = useState(DEFAULT_ASK)
  const [q, setQ] = useState(0)
  const [reply, setReply] = useState('')
  const [read, setRead] = useState(null)       // routines read from the reply
  const [note, setNote] = useState('')
  const set = (k, v) => setO(x => ({ ...x, [k]: v }))
  const sum = useMemo(() => (view === 'text' ? askSummary(S, o, todayISO()) : null), [view, S, o])
  const full = () => sum.text + '\n' + questionText(q)

  const copyAndOpen = async () => {
    const ok = await copyText(full())
    toast?.(ok ? t('Summary copied. Paste it into the conversation.') : t('Could not copy. Share it as a file instead.'))
    if (ok) window.open(CLAUDE_URL, '_blank', 'noopener,noreferrer')
  }
  const copyOnly = async () => toast?.((await copyText(full())) ? t('Summary copied. Paste it into the conversation.') : t('Could not copy. Share it as a file instead.'))
  const shareFile = async () => {
    const name = 'opengym-summary-' + todayISO() + '.txt'
    if (MOBILE) { try { await shareExport(full(), name) } catch (e) { /* share sheet dismissed */ } return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([full()], { type: 'text/plain' })); a.download = name; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  }
  const readReply = () => {
    const { routines, empty } = parseRoutinesText(S, reply)
    if (empty) { setNote(t('Nothing could be read from that reply.')); return }
    setNote('')
    setRead(routines.map((r, i) => ({ ...r, key: i })))
  }
  const save = () => {
    const keep = read.filter(r => r.ex.length)
    update(s => { addRoutines(s, keep, DEFAULT_GLYPH) })
    toast?.(tn('{0} routine saved', '{0} routines saved', keep.length))
    close()
  }

  if (view === 'opts') return <>
    <h3>{t('Ask Claude')}</h3>
    <div className="muted small" style={{ marginBottom: 12 }}>{t('Take your history to a conversation and ask for analysis or your next workout.')}</div>
    <div className="small dim" style={{ margin: '0 2px 6px' }}>{t('Period')}</div>
    <Segmented options={PERIODS.map(d => ({ value: d, label: PERIOD_LABEL(d) }))} value={o.days} onChange={v => set('days', v)} />
    <div className="small dim" style={{ margin: '14px 2px 6px' }}>{t('What to include')}</div>
    <div className="sect-b" style={{ marginBottom: 8 }}>
      {[['workouts', 'Workouts and sets'], ['records', 'Records (estimated 1RM)'], ['body', 'Body weight'], ['plan', 'Current routines'], ['notes', 'Your notes']].map(([k, label]) =>
        <Row key={k} title={t(label)}><Switch checked={!!o[k]} onChange={v => set(k, v)} aria-label={t(label)} /></Row>)}
    </div>
    <div className="small dim" style={{ margin: '0 2px 10px' }}>{t('Photos and videos are never included.')}</div>
    <div className="small dim" style={{ margin: '0 2px 6px' }}>{t('Your goal (optional)')}</div>
    <TextArea rows={2} maxLength={GOAL_MAX} value={o.goal} onChange={e => set('goal', e.target.value)} aria-label={t('Your goal (optional)')} />
    <div style={{ height: 12 }} />
    <Button variant="primary" icon="sparkles" onClick={() => setView('text')}>{t('Create summary')}</Button>
    <Button variant="ghost" icon="clipboard" onClick={() => setView('reply')}>{t('Paste the reply')}</Button>
    <Button variant="ghost" className="dim" onClick={close}>{t('Cancel')}</Button>
  </>

  if (view === 'text') return <>
    <h3>{t('Summary')}</h3>
    <div className="muted small" style={{ marginBottom: 8 }}>{tn('{0} workout · about {1} words', '{0} workouts · about {1} words', sum.workouts, sum.words)}</div>
    <pre className="card" data-ask-text style={{ maxHeight: 240, overflow: 'auto', whiteSpace: 'pre-wrap', fontSize: 'var(--fs-caption)', margin: '0 0 10px' }}>{sum.text}</pre>
    <div className="small dim" style={{ margin: '0 2px 6px' }}>{t('Starting question')}</div>
    <Segmented options={QUESTIONS.map((_, i) => ({ value: i, label: String(i + 1) }))} value={q} onChange={setQ} />
    <div className="small" style={{ margin: '8px 2px 12px' }}>{questionText(q)}</div>
    <Button variant="primary" icon="share" onClick={copyAndOpen}>{t('Copy and open Claude')}</Button>
    <Button variant="ghost" onClick={copyOnly}>{t('Copy only')}</Button>
    <Button variant="ghost" onClick={shareFile}>{t('Share as a file (.txt)')}</Button>
    <div className="small dim" style={{ margin: '4px 2px 6px', textAlign: 'center' }}>{t('Nothing leaves the app until you copy or share.')}</div>
    <Button variant="ghost" className="dim" onClick={() => setView('opts')}>{t('Back')}</Button>
  </>

  // 'reply': paste the assistant's answer, read it, review, save.
  return <>
    <h3>{t('Paste the reply')}</h3>
    {!read ? <>
      <div className="muted small" style={{ marginBottom: 10 }}>{t('Paste Claude’s reply here: a title line before each workout, one exercise per line, like “Bench press 4x8”.')}</div>
      <TextArea rows={8} value={reply} onChange={e => { setReply(e.target.value); setNote('') }} aria-label={t('Paste the reply')} />
      {note && <div className="small" style={{ color: 'var(--orange)', margin: '6px 2px 0' }}>{note}</div>}
      <div style={{ height: 10 }} />
      <Button variant="primary" disabled={!reply.trim()} onClick={readReply}>{t('Read workouts')}</Button>
      <Button variant="ghost" className="dim" onClick={() => setView('opts')}>{t('Back')}</Button>
    </> : <>
      <div className="sect-b" style={{ marginBottom: 10 }}>
        {read.map(r => <div key={r.key} className="item" data-read-routine>
          <div className="grow">
            <div className="tt">{r.name}</div>
            <div className="small dim">{exCount(r.ex.length)}</div>
            {r.unmatched.length > 0 && <div className="small" style={{ color: 'var(--orange)' }}>{t('Not in the library: {0}', r.unmatched.join(', '))}</div>}
          </div>
          <button type="button" className="iconbtn" aria-label={t('Remove')} onClick={() => setRead(x => x.filter(y => y.key !== r.key))}><Icon name="trash" /></button>
        </div>)}
      </div>
      <Button variant="primary" disabled={!read.some(r => r.ex.length)} onClick={save}>{tn('Save {0} routine', 'Save {0} routines', read.filter(r => r.ex.length).length)}</Button>
      <Button variant="ghost" className="dim" onClick={() => setRead(null)}>{t('Back')}</Button>
    </>}
  </>
}

export const askClaudeSheet = (start = 'opts') => useUI.getState().openSheet(close => <AskClaudeSheet close={close} start={start} />)
