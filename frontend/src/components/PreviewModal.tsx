import { useState, Fragment } from 'react'
import { createPortal } from 'react-dom'
import { SurveyTab, SurveyMeta, Question, Q_TYPES } from '../types.ts'

interface PreviewModalProps {
  meta: SurveyMeta
  tabs: SurveyTab[]
  onClose: () => void
  isModal?: boolean
}

export function extractFileId(payload: any): string | null {
  if (!payload) return null
  if (typeof payload === 'number') return String(payload)
  if (typeof payload === 'string') {
    try {
      const parsed = JSON.parse(payload)
      return extractFileId(parsed)
    } catch (e) {
      return payload
    }
  }
  if (Array.isArray(payload) && payload.length > 0) {
    return extractFileId(payload[0])
  }
  if (typeof payload === 'object' && payload.fileId) {
    return extractFileId(payload.fileId)
  }
  return null
}

export function PreviewModal({ meta, tabs, onClose, isModal = true }: PreviewModalProps) {
  const [activeTabId, setActiveTabId] = useState(tabs[0]?.id || '')
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({})
  const [submitted, setSubmitted] = useState(false)
  const [submitModal, setSubmitModal] = useState<{title: string, desc: string, type: 'success' | 'error'} | null>(null)

  async function handleSubmit() {
    try {
      const encodedSurveyId = '7bvfugr5k2'
      const lambDaURL = "https://lmnei1s6k5.execute-api.ap-northeast-1.amazonaws.com/dev"
      // Upload pdf_test.pdf
      let surveyPdfId = 'fileId'
      try {
        debugger
        const pdfBlob = new Blob(['%PDF-1.4\n%EOF\n'], { type: 'application/pdf' })
        const pdfFile = new File([pdfBlob], 'pdf_test.pdf', { type: 'application/pdf' })
        const fileType = '01'
        const fileName = encodeURIComponent(pdfFile.name)
        const uploadUrl = `${lambDaURL}/api/v1/glide/surveys/${encodedSurveyId}/files/${fileType}/?name=${fileName}`
        
        const uploadRes = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream'
          },
          body: pdfFile
        })
        
        if (uploadRes.ok) {
          const text = await uploadRes.text()
          const extracted = extractFileId(text)
          if (extracted) {
            surveyPdfId = extracted
          }
        } else {
          console.error('Upload pdf_test.pdf failed')
        }
      } catch (err) {
        console.error('Upload pdf_test.pdf error', err)
      }

      const url = `${lambDaURL}/api/v1/glide/surveys/${encodedSurveyId}/`
      const allQ = tabs.flatMap(t => t.questions)
      const plain: Record<string, any> = {}
      const custom: Record<string, any> = {}

      for (const [qId, val] of Object.entries(answers)) {
        const q = allQ.find(x => x.id === qId)
        if (q?.type === 'file') {
          let fileName = val as string
          let fileId = 'xxxxx'
          try {
            const parsed = JSON.parse(val as string)
            fileName = parsed.fileName
            fileId = parsed.fileId || 'xxxxx'
          } catch (e) {}
          
        } else {
          let finalVal = val
          if (typeof val === 'string' && val.trim() !== '') {
            if (qId === 'birthYear') finalVal = `${val}年`
            else if (qId === 'birthMonth') finalVal = `${val}月`
            else if (qId === 'birthDay') finalVal = `${val}日`
          }
          if (qId !== 'candidateName') {
            if (finalVal === '男') finalVal = '1'
            else if (finalVal === '女') finalVal = '2'
            else if (finalVal === 'その他') finalVal = '9'
            plain[qId] = finalVal
          }
        }
      }

      const body = {
        plain: plain,
        custom: {},
        surveyPdf: {fileId: surveyPdfId }
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      })
      debugger
      if (res.ok) {
        setSubmitModal({ title: '送信成功', desc: 'アンケートにご協力いただきありがとうございます。', type: 'success' })
      } else {
        const errorText = await res.text()
        console.error('Submit failed', errorText)
        setSubmitModal({ title: '送信失敗', desc: `エラー詳細: ${errorText}`, type: 'error' })
      }
    } catch (err) {
      console.error('Submit error', err)
      const errorMsg = err instanceof Error ? err.message : String(err)
      setSubmitModal({ title: '通信エラー', desc: `エラー詳細: ${errorMsg}`, type: 'error' })
    }
  }

  function setAnswer(qId: string, val: string | string[]) {
    setAnswers(prev => ({ ...prev, [qId]: val }))
  }
  function getStr(qId: string) {
    const v = answers[qId]; return typeof v === 'string' ? v : ''
  }
  function getArr(qId: string) {
    const v = answers[qId]; return Array.isArray(v) ? v : []
  }

  function evaluateCond(c: any, answers: any) {
    const { dependsOnId, operator, expectedValue } = c
    const val = answers[dependsOnId]
    if (operator === 'is_not_empty') return Array.isArray(val) ? val.length > 0 : !!val
    if (!val) return false 
    if (Array.isArray(val)) {
      if (operator === 'contains' || operator === '==') return val.includes(expectedValue)
      if (operator === 'not_contains' || operator === '!=') return !val.includes(expectedValue)
      return false
    }
    const strVal = String(val), strExp = String(expectedValue)
    const numVal = Number(val), numExp = Number(expectedValue)
    const isNum = !isNaN(numVal) && !isNaN(numExp) && strExp.trim() !== ''
    switch (operator) {
      case '==': return strVal === strExp
      case '!=': return strVal !== strExp
      case '>': return isNum ? numVal > numExp : strVal > strExp
      case '<': return isNum ? numVal < numExp : strVal < strExp
      case '>=': return isNum ? numVal >= numExp : strVal >= strExp
      case '<=': return isNum ? numVal <= numExp : strVal <= strExp
      case 'contains': return strVal.toLowerCase().includes(strExp.toLowerCase())
      case 'not_contains': return !strVal.toLowerCase().includes(strExp.toLowerCase())
      default: return false
    }
  }

  function isQuestionVisible(q: Question) {
    if (!q.condition || q.condition.length === 0) return true
    const results = q.condition.map(c => evaluateCond(c, answers))
    return q.conditionOperator === 'OR' ? results.some(r => r) : results.every(r => r)
  }

  // Flatten any question_group items into leaf questions (for progress counting)
  function flattenItems(items: any[]): Question[] {
    const result: Question[] = []
    for (const item of items) {
      if (item.type === 'question_group') {
        result.push(...flattenItems(item.questions || []))
      } else {
        result.push(item as Question)
      }
    }
    return result
  }

  const allVisibleQ = tabs.flatMap(t => flattenItems(t.questions as any[]).filter(isQuestionVisible))
  const totalQ = allVisibleQ.length
  const answered = allVisibleQ.filter(q => {
    const v = answers[q.id]
    return Array.isArray(v) ? v.length > 0 : v !== ''
  }).length
  const pct = totalQ > 0 ? Math.round((answered / totalQ) * 100) : 0

  if (submitted) {
    return (
      <div className={isModal ? "pv-overlay" : "respondent-view"} onClick={isModal ? onClose : undefined}>
        <div className={isModal ? "pv-shell" : "respondent-shell"} onClick={e => e.stopPropagation()} style={{ maxWidth: 540, alignItems: 'center', justifyContent: 'center' }}>
          <button className="pv-close" onClick={onClose}>{isModal ? '✕' : '閉じる'}</button>
          <div style={{ textAlign: 'center', padding: '48px 32px' }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-1)', marginBottom: 8 }}>
              ありがとうございます！
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.7, marginBottom: 28 }}>
              アンケートの回答が正常に記録されました。<br />
              <strong style={{ color: 'var(--text-2)' }}>{answered}/{totalQ}</strong> 質問に回答しました。
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={() => { setSubmitted(false); setAnswers({}) }}>
                ↩ やり直す
              </button>
              <button className="btn btn-primary" onClick={onClose}>✕ 閉じる</button>
            </div>
          </div>
        </div>
        {submitModal && createPortal(
          <div className="pv-overlay" style={{ zIndex: 99999, position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }} onClick={() => { setSubmitModal(null) }}>
            <div className="pv-shell slide-d" style={{ maxWidth: 720, padding: 32, textAlign: 'center', borderRadius: 24, background: '#fff', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }} onClick={e => e.stopPropagation()}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>{submitModal.type === 'success' ? '✅' : '❌'}</div>
              <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 12, color: 'var(--text-1)' }}>{submitModal.title}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-3)', marginBottom: 24, lineHeight: 1.6 }}>{submitModal.desc}</p>
              <button 
                className={`btn ${submitModal.type === 'success' ? 'btn-success' : 'btn-primary'}`} 
                style={{ width: '100%', padding: 12 }} 
                onClick={() => {
                  setSubmitModal(null)
                  if (submitModal.type === 'success') {
                    setSubmitted(true)
                  }
                }}
              >
                閉じる
              </button>
            </div>
          </div>,
          document.body
        )}
      </div>
    )
  }

  return (
    <div className={isModal ? "pv-overlay" : "respondent-view"} onClick={isModal ? onClose : undefined}>
      <div className={isModal ? "pv-shell" : "respondent-shell"} onClick={e => e.stopPropagation()}>
        
        {/* ── Banner (Only in respondent view) ── */}
        {!isModal && (
          <div style={{
            height: 120, width: '100%',
            background: 'linear-gradient(135deg, rgba(99,102,241,0.8), rgba(168,85,247,0.8))',
            position: 'relative'
          }}>
            <div style={{ position: 'absolute', bottom: -24, left: 32, fontSize: 48, filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.1))' }}>📋</div>
          </div>
        )}

        {/* ── Top bar ── */}
        <div className="pv-topbar" style={!isModal ? { paddingTop: 40, paddingLeft: 100, borderBottom: 'none' } : {}}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="navbar-logo" style={{ width: 28, height: 28, fontSize: 14 }}>📊</div>
            <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-1)' }}>
              {meta.title || (isModal ? 'アンケートのプレビュー' : 'アンケートに回答中')}
            </span>
          </div>

          {/* progress */}
          <div style={{ flex: 1, maxWidth: 320, display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1, height: 6, background: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{
                height: '100%', width: `${pct}%`,
                background: 'linear-gradient(90deg, var(--accent), #818cf8)',
                borderRadius: 99, transition: 'width 0.4s',
              }} />
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
              {pct}% · {answered}/{totalQ} 質問
            </span>
          </div>

          <button className="pv-close" onClick={onClose} id="pv-close-btn" style={!isModal ? { fontSize: 13, width: 'auto', padding: '0 12px', borderRadius: 16 } : {}}>
            {isModal ? '✕' : '閉じる'}
          </button>
        </div>


        {/* ── Sections Tabbar ── */}
        <div className="tab-bar" style={{ 
          margin: 0, width: '100%', maxWidth: 'none', flexWrap: 'nowrap',
          flexShrink: 0, borderRadius: 0, borderBottom: '1px solid var(--border-1)', background: 'var(--bg-surface)', padding: '8px 24px', overflow: 'hidden'
        }}>
          {tabs.map((t, i) => (
            <Fragment key={t.id}>
              <div
                className={`tab-item${activeTabId === t.id ? ' active' : ''}`}
                onClick={() => setActiveTabId(t.id)}
                style={{ flex: 1, minWidth: 0, justifyContent: 'center', padding: '0 8px' }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.label}
                </span>
              </div>
              
              {i < tabs.length - 1 && (
                <div className="tab-divider">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </div>
              )}
            </Fragment>
          ))}
        </div>

        {/* ── Scroll Area for Active Section ── */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {(() => {
            const t = tabs.find(x => x.id === activeTabId) || tabs[0]
            const tIdx = tabs.findIndex(x => x.id === t.id)
            
            return (
              <div key={t.id}>
                {/* ── Section header ── */}
                <div className="pv-section-header">
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-1)', marginBottom: 4 }}>
                      {t.label}
                    </div>
                    {t.description && (
                      <div style={{ fontSize: 13, color: 'var(--text-3)' }}>{t.description}</div>
                    )}
                  </div>
                  <span className="stat-pill pill-accent" style={{ flexShrink: 0 }}>
                    セクション {tIdx + 1}
                  </span>
                </div>

                {/* ── Questions ── */}
                <div className="pv-questions" style={{ overflowY: 'visible', flex: 'none' }}>
                  {flattenItems(t.questions as any[]).filter(isQuestionVisible).length === 0 ? (
                    <div className="empty">
                      <div className="empty-icon">📋</div>
                      <div className="empty-title">質問がありません</div>
                    </div>
                  ) : (() => {
                    let counter = 0

                    /** Gom các câu hỏi phẳng có cùng groupTitle thành block group */
                    function rebuildGroups(items: any[]): any[] {
                      const result: any[] = []
                      let curGroup: { type: 'question_group'; title: string; questions: any[] } | null = null
                      for (const item of items) {
                        if (item.type === 'question_group') {
                          if (curGroup) { result.push(curGroup); curGroup = null }
                          result.push(item)
                        } else if ((item as Question).groupTitle) {
                          const gt = (item as Question).groupTitle!
                          if ((curGroup as any)?.title === gt) {
                            (curGroup as any).questions.push(item)
                          } else {
                            if (curGroup) result.push(curGroup)
                            curGroup = { type: 'question_group', title: gt, questions: [item] }
                          }
                        } else {
                          if (curGroup) { result.push(curGroup); curGroup = null }
                          result.push(item)
                        }
                      }
                      if (curGroup) result.push(curGroup)
                      return result
                    }

                    function renderLeafQ(q: Question, isGrouped: boolean = false) {
                      const qi = counter++
                      
                      const isInlineLayout = isGrouped && (q.type === 'text' || q.type === 'number' || q.type === 'dropdown' || q.type === 'email' || q.type === 'phone');

                      return (
                        <div key={q.id} className={isGrouped ? "" : "pv-q-card anim"} style={isGrouped ? { padding: '12px 0', borderBottom: '1px solid #f1f5f9', display: isInlineLayout ? 'flex' : 'block', alignItems: isInlineLayout ? 'center' : 'stretch', gap: 16 } : {}}>
                          <div className={isGrouped ? "" : "pv-q-head"} style={isGrouped ? (isInlineLayout ? { width: '35%', minWidth: '150px' } : { marginBottom: 12 }) : {}}>
                            {!isGrouped && <div className="pv-q-num">{qi + 1}</div>}
                            <div style={{ flex: 1 }}>
                              <div className={isGrouped ? "" : "pv-q-title"} style={isGrouped ? { fontSize: 14, fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center' } : {}}>
                                {isGrouped && <span style={{ marginRight: 8, fontSize: 12, color: '#94a3b8' }}>{qi + 1}.</span>}
                                {q.title || <span style={{ color: 'var(--text-4)', fontStyle: 'italic' }}>質問 {qi + 1}</span>}
                                {q.required && <span style={{ color: '#ef4444', marginLeft: 4 }}>*</span>}
                                {q.isNew && <span className="pv-new-badge" style={isGrouped ? { marginLeft: 8 } : {}}>NEW</span>}
                              </div>
                              {q.hint && (
                                <div className="pv-hint" style={isGrouped ? { marginTop: 4 } : {}}>
                                  <span className="pv-hint-icon">💡</span>
                                  {q.hint}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className={isGrouped ? "" : "pv-q-body"} style={isGrouped ? (isInlineLayout ? { flex: 1 } : {}) : {}}>
                            <PreviewInput
                              question={q}
                              strVal={getStr(q.id)}
                              arrVal={getArr(q.id)}
                              onStr={v => setAnswer(q.id, v)}
                              onArr={v => setAnswer(q.id, v)}
                            />
                            {q.allowAttachment && (
                              <div style={{ marginTop: 16 }}>
                                <div style={{ fontSize: 13, fontWeight: 600, color: '#64748b', marginBottom: 8 }}>📎 添付ファイル (任意)</div>
                                <PreviewInput
                                  question={{...q, type: 'file'}}
                                  strVal={getStr(`${q.id}_file`)}
                                  arrVal={[]}
                                  onStr={v => setAnswer(`${q.id}_file`, v)}
                                  onArr={() => {}}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    }

                    function renderItem(item: any): React.ReactNode {
                      if (item.type === 'question_group') {
                        const visibleSubs = (item.questions || []).filter(isQuestionVisible)
                        if (visibleSubs.length === 0) return null
                        return (
                          <div key={item.title} className="pv-q-card anim" style={{ marginBottom: 16 }}>
                            <div className="pv-q-head" style={{ flexDirection: 'column' }}>
                              <span style={{ fontSize: 16, fontWeight: 700, color: '#0f172a', lineHeight: 1.5 }}>
                                {item.title}
                              </span>
                            </div>
                            <div className="pv-q-body" style={{ gap: 16, padding: '24px 32px' }}>
                              {visibleSubs.map((sub: Question) => renderLeafQ(sub, true))}
                            </div>
                          </div>
                        )
                      }
                      if (!isQuestionVisible(item as Question)) return null
                      return renderLeafQ(item as Question)
                    }

                    return rebuildGroups(t.questions as any[]).map(renderItem)
                  })()}
                </div>
              </div>
            )
          })()}
        </div>

        {/* ── Bottom nav ── */}
        <div className="pv-footer">
          <div style={{ fontSize: 12, color: 'var(--text-3)', flex: 1 }}>
            {allVisibleQ.filter(q => q.required && !answers[q.id]).length > 0 && (
              <span style={{ color: '#ef4444', fontSize: 11 }}>
                ⚠ {allVisibleQ.filter(q => q.required && !answers[q.id]).length} 個の必須質問が未回答です
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {!isModal && (
              <button className="btn btn-success" id="pv-submit"
                onClick={handleSubmit}
                disabled={allVisibleQ.filter(q => q.required && !answers[q.id]).length > 0}
              >
                ✓ アンケートを完了する
              </button>
            )}
          </div>
        </div>
        {submitModal && createPortal(
          <div className="pv-overlay" style={{ zIndex: 99999, position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }} onClick={() => { setSubmitModal(null) }}>
            <div className="pv-shell slide-d" style={{ maxWidth: 720, padding: 32, textAlign: 'center', borderRadius: 24, background: '#fff', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }} onClick={e => e.stopPropagation()}>
              <div style={{ fontSize: 56, marginBottom: 16 }}>{submitModal.type === 'success' ? '✅' : '❌'}</div>
              <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 12, color: 'var(--text-1)' }}>{submitModal.title}</h3>
              <p style={{ fontSize: 14, color: 'var(--text-3)', marginBottom: 24, lineHeight: 1.6 }}>{submitModal.desc}</p>
              <button 
                className={`btn ${submitModal.type === 'success' ? 'btn-success' : 'btn-primary'}`} 
                style={{ width: '100%', padding: 12 }} 
                onClick={() => {
                  setSubmitModal(null)
                  if (submitModal.type === 'success') {
                    setSubmitted(true)
                  }
                }}
              >
                閉じる
              </button>
            </div>
          </div>,
          document.body
        )}
      </div>
    </div>
  )
}

/* ── Answer input per question type ── */
interface PreviewInputProps {
  question: Question
  strVal: string
  arrVal: string[]
  onStr: (v: string) => void
  onArr: (v: string[]) => void
}

function PreviewInput({ question, strVal, arrVal, onStr, onArr }: PreviewInputProps) {
  const [uploadModal, setUploadModal] = useState<{title: string, desc: string, type: 'success' | 'error'} | null>(null)
  const [isUploading, setIsUploading] = useState(false)

  function toggleCb(val: string) {
    onArr(arrVal.includes(val) ? arrVal.filter(x => x !== val) : [...arrVal, val])
  }

  switch (question.type) {
        case 'multi_text': {
      let parsed: Record<string, string> = {}
      try { parsed = JSON.parse(strVal) } catch {}
      return (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {question.options.map(opt => (
            <div key={opt.id}>
              <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, marginBottom: 4 }}>{opt.label || 'Không tên'}</div>
              <input
                className="pv-input"
                type="text"
                value={parsed[opt.id] || ''}
                onChange={e => {
                  const next = { ...parsed, [opt.id]: e.target.value }
                  onStr(JSON.stringify(next))
                }}
              />
            </div>
          ))}
        </div>
      )
    }

    case 'email':
      return (
        <input className="pv-input" type="email"
          placeholder={question.placeholder || 'example@email.com'}
          value={strVal} onChange={e => onStr(e.target.value)} />
      )
    case 'phone':
      return (
        <input className="pv-input" type="tel"
          placeholder={question.placeholder || '090-1234-5678'}
          value={strVal} onChange={e => onStr(e.target.value)} />
      )
    case 'postal_code':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: '#64748b' }}>〒</span>
          <input className="pv-input" type="text"
            placeholder={question.placeholder || '100-0001'}
            value={strVal} onChange={e => onStr(e.target.value)}
            style={{ width: 140 }} />
        </div>
      )
    case 'address':
      return (
        <textarea className="pv-input pv-textarea"
          placeholder={question.placeholder || '都道府県、市区町村、番地、建物名など...'}
          value={strVal} onChange={e => onStr(e.target.value)} />
      )
    case 'japanese_date': {
      let parsed = { era: '西暦', year: '', month: '', day: '' }
      try { parsed = { ...parsed, ...JSON.parse(strVal) } } catch {}
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <select className="pv-select" style={{ width: 100 }} value={parsed.era}
            onChange={e => onStr(JSON.stringify({ ...parsed, era: e.target.value }))}>
            <option value="西暦">西暦</option>
            <option value="令和">令和</option>
            <option value="平成">平成</option>
            <option value="昭和">昭和</option>
            <option value="大正">大正</option>
            <option value="明治">明治</option>
          </select>
          <input className="pv-input" type="number" placeholder="年" style={{ width: 80 }}
            value={parsed.year} onChange={e => onStr(JSON.stringify({ ...parsed, year: e.target.value }))} />
          <span>年</span>
          <input className="pv-input" type="number" placeholder="月" style={{ width: 70 }}
            value={parsed.month} onChange={e => onStr(JSON.stringify({ ...parsed, month: e.target.value }))} />
          <span>月</span>
          <input className="pv-input" type="number" placeholder="日" style={{ width: 70 }}
            value={parsed.day} onChange={e => onStr(JSON.stringify({ ...parsed, day: e.target.value }))} />
          <span>日</span>
        </div>
      )
    }
    case 'text':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input className="pv-input" type="text"
            placeholder={question.placeholder || '回答を入力してください...'}
            value={strVal} onChange={e => onStr(e.target.value)}
            style={question.labelSuffix ? { flex: 1 } : {}} />
          {question.labelSuffix && <span style={{ fontSize: 14, fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>{question.labelSuffix}</span>}
        </div>
      )
    case 'number':
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input className="pv-input" type="number"
            placeholder={question.placeholder || '数字を入力してください...'}
            value={strVal} onChange={e => onStr(e.target.value)}
            style={question.labelSuffix ? { flex: 1 } : {}} />
          {question.labelSuffix && <span style={{ fontSize: 14, fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>{question.labelSuffix}</span>}
        </div>
      )
    case 'area':
      return (
        <textarea className="pv-input pv-textarea"
          placeholder={question.placeholder || 'テキストを入力してください...'}
          value={strVal} onChange={e => onStr(e.target.value)} />
      )
    case 'date':
      return (
        <input className="pv-input pv-date" type="date"
          value={strVal} onChange={e => onStr(e.target.value)} />
      )
    case 'dropdown':
      return (
        <select className="pv-select" value={strVal} onChange={e => onStr(e.target.value)}>
          <option value="">— 選択してください —</option>
          {question.options.map(o => {
            const val = o.value !== undefined ? o.value : o.label
            return <option key={o.id} value={val}>{o.label || '選択肢'}</option>
          })}
        </select>
      )
    case 'radio':
      return (
        <div className="pv-options-grid">
          {question.options.map(o => {
            const val = o.value !== undefined ? o.value : o.label
            return (
              <label key={o.id}
                className={`pv-option${strVal === val ? ' selected' : ''}`}
                onClick={() => onStr(val)}>
                <span className="pv-opt-mark">{strVal === val ? '●' : '○'}</span>
                <span>{o.label || '選択肢'}</span>
              </label>
            )
          })}
        </div>
      )
    case 'checkbox':
      return (
        <div className="pv-options-grid">
          {question.options.map(o => {
            const val = o.value !== undefined ? o.value : o.label
            return (
              <label key={o.id}
                className={`pv-option${arrVal.includes(val) ? ' selected' : ''}`}
                onClick={() => toggleCb(val)}>
                <span className="pv-opt-mark">{arrVal.includes(val) ? '✓' : '□'}</span>
                <span>{o.label || '選択肢'}</span>
              </label>
            )
          })}
        </div>
      )
    case 'rating': {
      const min = question.minValue ?? 1
      const max = question.maxValue ?? 5
      return (
        <div>
          <div className="pv-rating-row">
            {Array.from({ length: max - min + 1 }, (_, i) => {
              const val = String(min + i)
              return (
                <button key={val}
                  className={`pv-rating-btn${strVal === val ? ' selected' : ''}`}
                  onClick={() => onStr(val)}>
                  {val}
                </button>
              )
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-4)', marginTop: 6 }}>
            <span>不満</span><span>大変満足</span>
          </div>
        </div>
      )
    }
    case 'file': {
      const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setIsUploading(true)

        try {
          debugger
          const encodedSurveyId = '7bvfugr5k2'
          const lambDaURL = "https://lmnei1s6k5.execute-api.ap-northeast-1.amazonaws.com/dev"
          const fileType = '01'
          const fileName = encodeURIComponent(file.name)
          const url = `${lambDaURL}/api/v1/glide/surveys/${encodedSurveyId}/files/${fileType}/?name=${fileName}`

          const res = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/octet-stream'
            },
            body: file
          })
          if (!res.ok) throw new Error('API Error')

          let fileId = 'xxxxx'
          try {
            const text = await res.text()
            const extracted = extractFileId(text)
            if (extracted) {
              fileId = extracted
            }
          } catch (e) {}

          onStr(JSON.stringify({ fileName: file.name, fileId }))
          setUploadModal({ title: 'Tải file lên thành công', desc: `File "${file.name}" đã được tải lên server.`, type: 'success' })
        } catch (error) {
          console.error('Lỗi upload file:', error)
          setUploadModal({ title: 'Tải file lên thất bại', desc: 'Đã xảy ra lỗi khi tải file. Vui lòng thử lại.', type: 'error' })
        } finally {
          setIsUploading(false)
        }
      }

      return (
        <div style={{ position: 'relative' }}>
          <input 
            type="file" 
            onChange={handleFileUpload}
            disabled={isUploading}
            style={{ 
              padding: '12px 16px', 
              border: '1px dashed var(--border-2)', 
              borderRadius: 8, 
              width: '100%', 
              background: '#f8fafc',
              color: 'var(--text-3)',
              opacity: isUploading ? 0.6 : 1,
              cursor: isUploading ? 'not-allowed' : 'pointer'
            }} 
          />
          {isUploading && <span style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-3)', fontSize: 13, fontWeight: 600 }}>⏳ アップロード中...</span>}

          {/* Upload Status Modal */}
          {uploadModal && createPortal(
            <div className="pv-overlay" style={{ zIndex: 99999, position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }} onClick={() => setUploadModal(null)}>
              <div className="pv-shell slide-d" style={{ maxWidth: 360, padding: 32, textAlign: 'center', borderRadius: 24, background: '#fff', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }} onClick={e => e.stopPropagation()}>
                <div style={{ fontSize: 56, marginBottom: 16 }}>{uploadModal.type === 'success' ? '✅' : '❌'}</div>
                <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 12, color: 'var(--text-1)' }}>{uploadModal.title}</h3>
                <p style={{ fontSize: 14, color: 'var(--text-3)', marginBottom: 24, lineHeight: 1.6 }}>{uploadModal.desc}</p>
                <button 
                  className={`btn ${uploadModal.type === 'success' ? 'btn-success' : 'btn-primary'}`} 
                  style={{ width: '100%', padding: 12 }} 
                  onClick={() => setUploadModal(null)}
                >
                  Đóng
                </button>
              </div>
            </div>,
            document.body
          )}
        </div>
      )
    }
    default:
      return null
  }
}
