import { useState, useEffect, Fragment } from 'react'
import { SurveyTab, SurveyMeta, defaultTabs, makeTab } from './types.ts'
import { TabContent } from './components/TabContent.tsx'
import { PreviewModal } from './components/PreviewModal.tsx'
import { QuestionPickerModal } from './components/QuestionPickerModal.tsx'
import { TEMPLATES, SurveyTemplate } from './templates.ts'

export interface SavedSurvey {
  id: string
  meta: SurveyMeta
  tabs: SurveyTab[]
  updatedAt: number
}

const DEFAULT_META: SurveyMeta = { title: '', description: '' }

export default function App() {
  const [activeScreen, setActiveScreen] = useState<'home' | 'builder' | 'survey-list'>('home')
  const [meta, setMeta]           = useState<SurveyMeta>(DEFAULT_META)
  const [tabs, setTabs]           = useState<SurveyTab[]>(defaultTabs)
  const [activeId, setActiveId]   = useState<string>(tabs[0]?.id || '')
  const [showPreview, setShowPreview] = useState(false)
  const [respondentSurvey, setRespondentSurvey] = useState<SavedSurvey | null>(null)
  
  const [savedSurveys, setSavedSurveys] = useState<SavedSurvey[]>([])
  const [publishedSurveys, setPublishedSurveys] = useState<SavedSurvey[]>([])
  const [currentSurveyId, setCurrentSurveyId] = useState<string | null>(null)
  const [surveyToDelete, setSurveyToDelete] = useState<string | null>(null)
  const [publishStatus, setPublishStatus] = useState<{ isError: boolean; message: string } | null>(null)
  const [masterQuestions, setMasterQuestions] = useState<any[]>([])
  const [showQuestionPicker, setShowQuestionPicker] = useState(false)

  const publishSurvey = async () => {
    try {
      const payload = {
        master_question_id: 1, // dummy value
        company_id: 1,
        survey_name: meta.title || "無題のアンケート",
        description: meta.description || "",
        question_schema: {
          meta: meta,
          tabs: tabs
        },
        created_by: 1
      };
      const isExisting = publishedSurveys.some(s => s.id === currentSurveyId);
      const method = isExisting ? 'PUT' : 'POST';
      const url = isExisting 
        ? `http://localhost:4000/api/surveys/${currentSurveyId}`
        : 'http://localhost:4000/api/surveys';

      const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      let data;
      try {
        data = await res.json();
      } catch (e) {
        throw new Error("サーバーに接続できません");
      }

      if (!res.ok || data.success === false) {
        throw new Error(data?.message || "APIエラー");
      }
      
      setPublishStatus({ isError: false, message: "公開に成功しました！アンケートの構造がデータベースに保存されました。" });
    } catch(err) {
      console.error(err);
      setPublishStatus({ isError: true, message: "アンケートの公開中にエラーが発生しました: " + (err instanceof Error ? err.message : String(err)) });
    }
  };

  useEffect(() => {
    // Load master questions
    fetch('http://localhost:4000/api/master-questions')
      .then(r => r.json())
      .then(data => { if (data.success) setMasterQuestions(data.data) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const local = localStorage.getItem('surveys')
    if (local) {
      try {
        setSavedSurveys(JSON.parse(local))
      } catch (e) {
        console.error(e)
      }
    }
  }, [])

  useEffect(() => {
    if (activeScreen === 'survey-list' || activeScreen === 'home') {
      const loadPublishedSurveys = async () => {
        try {
          const res = await fetch('http://localhost:4000/api/surveys')
          const data = await res.json()
          if (data.success && Array.isArray(data.data)) {
            const parseItem = (q: any): any => {
              if (q.type === 'question_group') {
                // Flatten group and annotate each sub-question with groupTitle
                return (q.questions || []).map((sub: any) => parseItem({ ...sub, groupTitle: sub.groupTitle || q.title }))
              }
              return {
                id: q.id || Math.random().toString(36).slice(2, 9),
                title: q.title || q.question || '',
                hint: q.hint || q.description || '',
                isNew: q.isNew || q.is_new || false,
                description: q.description || '',
                type: (TYPE_FIX[q.type] || q.type || 'text').replace('_group', ''),
                required: q.required || false,
                options: (q.options || q.sub_fields || []).map((o: any) => ({
                  id: o.id || Math.random().toString(36).slice(2, 9),
                  label: o.label || o.title || '',
                  value: o.value
                })),
                placeholder: q.placeholder || '',
                minValue: q.minValue || 1,
                maxValue: q.maxValue || 5,
                condition: q.condition || null,
                groupTitle: q.groupTitle || undefined,
              }
            }
            const parsed = data.data.map((row: any) => ({
              id: row.id.toString(),
              meta: row.question_schema?.meta || { title: row.survey_name, description: '' },
              tabs: (row.question_schema?.tabs || []).map((t: any) => ({
                id: t.id || t.tab_id || Math.random().toString(36).slice(2, 9),
                label: t.label || t.tab_title || 'Unnamed Tab',
                description: t.description || '',
                questions: (t.questions || []).map(parseItem)
              })),
              updatedAt: Date.now()
            }))
            setPublishedSurveys(parsed)
          }
        } catch (e) {
          console.error(e)
        }
      }
      loadPublishedSurveys()
    }
  }, [activeScreen])


  function saveCurrentSurvey() {
    if (activeScreen === 'builder' && currentSurveyId) {
      const updated: SavedSurvey = { id: currentSurveyId, meta, tabs, updatedAt: Date.now() }
      setSavedSurveys(prev => {
        const next = [updated, ...prev.filter(s => s.id !== currentSurveyId)]
        localStorage.setItem('surveys', JSON.stringify(next))
        return next
      })
    }
  }

  function deleteSavedSurvey(e: React.MouseEvent, id: string) {
    e.stopPropagation()
    setSurveyToDelete(id)
  }

  async function confirmDeleteSurvey() {
    if (!surveyToDelete) return
    
    try {
      const res = await fetch(`http://localhost:4000/api/surveys/${surveyToDelete}`, {
        method: 'DELETE'
      })
      
      if (res.ok) {
        setPublishedSurveys(prev => prev.filter(s => s.id !== surveyToDelete))
        
        setSavedSurveys(prev => {
          const next = prev.filter(s => s.id !== surveyToDelete)
          localStorage.setItem('surveys', JSON.stringify(next))
          return next
        })
      } else {
        alert("サーバー上のアンケート削除中にエラーが発生しました。")
      }
    } catch (e) {
      console.error(e)
      alert("アンケート削除中の通信エラーです。")
    }
    
    setSurveyToDelete(null)
  }

  function goHome() {
    saveCurrentSurvey()
    setActiveScreen('home')
    setCurrentSurveyId(null)
  }

  function loadSavedSurvey(s: SavedSurvey) {
    setMeta(s.meta)
    setTabs(s.tabs)
    setActiveId(s.tabs[0]?.id || '')
    setCurrentSurveyId(s.id)
    setActiveScreen('builder')
  }

  const TYPE_FIX: Record<string, string> = { text_group: 'name_input', select: 'dropdown', multi_select: 'checkbox', text_area: 'area' }

  function loadMasterTemplate(mq: any) {
    const schema = mq.question_schema || {}
    const meta: SurveyMeta = schema.meta || { title: mq.name, description: mq.description || '' }

    function flattenWithGroup(items: any[], inheritGroupTitle?: string): any[] {
      const result: any[] = []
      for (const item of items) {
        if (item.type === 'question_group') {
          result.push(...flattenWithGroup(item.questions || [], item.title))
        } else {
          result.push({
            id: item.id || Math.random().toString(36).slice(2, 9),
            title: item.title || item.question || '',
            hint: item.hint || item.description || '',
            description: item.description || '',
            type: (TYPE_FIX[item.type] || item.type || 'text') as any,
            required: item.required || false,
            options: item.options || [],
            isNew: item.isNew || item.is_new || false,
            condition: item.condition || null,
            placeholder: item.placeholder || '',
            minValue: 1,
            maxValue: 5,
            groupTitle: inheritGroupTitle || item.groupTitle || undefined,
          })
        }
      }
      return result
    }

    const rawTabs: SurveyTab[] = (schema.tabs || []).map((t: any) => ({
      id: t.id || t.tab_id || Math.random().toString(36).slice(2, 9),
      label: t.label || t.tab_title || 'Tab',
      description: t.description || '',
      questions: flattenWithGroup(t.questions || [])
    }))
    setMeta(meta)
    setTabs(rawTabs.length > 0 ? rawTabs : defaultTabs())
    setActiveId(rawTabs[0]?.id || '')
    setCurrentSurveyId(Date.now().toString())
    setActiveScreen('builder')
  }

  function loadTemplate(t: SurveyTemplate) {
    setMeta(t.meta)
    const clonedTabs = JSON.parse(JSON.stringify(t.tabs))
    setTabs(clonedTabs)
    setActiveId(clonedTabs[0].id)
    setCurrentSurveyId(Date.now().toString())
    setActiveScreen('builder')
  }

  /* ── Tab ops ── */
  function addTab() {
    const t = makeTab(tabs.length + 1)
    setTabs(prev => [...prev, t])
    setActiveId(t.id)
  }

  function removeTab(id: string) {
    if (tabs.length <= 1) return
    const newTabs = tabs.filter(t => t.id !== id)
    setTabs(newTabs)
    if (activeId === id) {
      setActiveId(newTabs[0].id)
    }
  }

  function updateTab(id: string, updates: Partial<SurveyTab>) {
    setTabs(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t))
  }

  const activeIdx = tabs.findIndex(t => t.id === activeId)
  const activeTab = tabs[activeIdx] ?? tabs[0]

  const totalQ    = tabs.reduce((s, t) => s + t.questions.length, 0)
  const totalBranch = tabs.reduce((s, t) => s + t.questions.filter(q => q.condition !== null).length, 0)

  return (
    <div className="app">
      {activeScreen === 'home' && (
        <div className="home-screen anim" style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', top: 24, right: 24 }}>
            <button className="btn btn-secondary" onClick={() => setActiveScreen('survey-list')}>
              📋 アンケートリスト
            </button>
          </div>
          <div className="home-header">
            <div className="navbar-logo" style={{ width: 48, height: 48, fontSize: 24, margin: '0 auto 16px' }}>📊</div>
            <h1 className="home-title">今日はどのアンケートを作成しますか？</h1>
            <p className="home-subtitle">テンプレートから始めるか、最初から作成します</p>
          </div>
          <div className="template-grid">
            {/* Static templates */}
            {TEMPLATES.map(t => (
              <div key={t.id} className="template-card" onClick={() => loadTemplate(t)}>
                <div className="template-icon">{t.icon}</div>
                <div className="template-info">
                  <h3>{t.title}</h3>
                  <p>{t.description}</p>
                </div>
              </div>
            ))}
          </div>

          {savedSurveys.length > 0 && (
            <div style={{ marginTop: 64, width: '100%', maxWidth: 1000 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-1)', marginBottom: 20 }}>
                下書き (ローカル保存)
              </h2>
              <div className="template-grid">
                {savedSurveys.slice(0, 4).map(s => (
                  <div key={s.id} className="template-card" onClick={() => loadSavedSurvey(s)}>
                    <div className="template-icon" style={{ background: '#f3f4f6', fontSize: 24 }}>📝</div>
                    <div className="template-info" style={{ flex: 1 }}>
                      <h3>{s.meta.title || '無題のフォーム'}</h3>
                      <p>更新日: {new Date(s.updatedAt).toLocaleString('ja-JP')}</p>
                    </div>
                    <button 
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '8px', color: '#ef4444', alignSelf: 'center' }}
                      onClick={(e) => deleteSavedSurvey(e, s.id)}
                      title="アンケートを削除"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {publishedSurveys.length > 0 && (
            <div style={{ marginTop: 64, width: '100%', maxWidth: 1000 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-1)', marginBottom: 20 }}>
                最近作成したアンケート
              </h2>
              <div className="template-grid">
                {publishedSurveys.slice(0, 2).map(s => (
                  <div key={s.id} className="template-card" onClick={() => loadSavedSurvey(s)}>
                    <div className="template-icon" style={{ background: '#f3f4f6', fontSize: 24 }}>📝</div>
                    <div className="template-info" style={{ flex: 1 }}>
                      <h3>{s.meta.title || '無題のフォーム'}</h3>
                      <p>更新日: {new Date(s.updatedAt).toLocaleString('ja-JP')}</p>
                    </div>
                    <button 
                      className="btn btn-ghost btn-sm"
                      style={{ padding: '8px', color: '#ef4444', alignSelf: 'center' }}
                      onClick={(e) => deleteSavedSurvey(e, s.id)}
                      title="アンケートを削除"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeScreen === 'survey-list' && (
        <div className="home-screen anim" style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', top: 24, left: 24 }}>
            <button className="btn btn-secondary" onClick={() => setActiveScreen('home')}>
              ← 戻る
            </button>
          </div>
          <div className="home-header">
            <div className="navbar-logo" style={{ width: 48, height: 48, fontSize: 24, margin: '0 auto 16px' }}>📋</div>
            <h1 className="home-title">作成されたアンケート</h1>
            <p className="home-subtitle">アンケートを選択して回答を開始 (実際のユーザーとして)</p>
          </div>
          <div className="template-grid" style={{ marginTop: 24 }}>
            {publishedSurveys.length > 0 ? publishedSurveys.map(s => (
              <div key={s.id} className="template-card" onClick={() => setRespondentSurvey(s)}>
                <div className="template-icon" style={{ background: '#f3f4f6', fontSize: 24 }}>📝</div>
                <div className="template-info" style={{ flex: 1 }}>
                  <h3>{s.meta.title || '無題のフォーム'}</h3>
                  <p>更新日: {new Date(s.updatedAt).toLocaleString('ja-JP')}</p>
                </div>
              </div>
            )) : (
              <div style={{ textAlign: 'center', color: 'var(--text-4)', gridColumn: '1 / -1', padding: 40 }}>
                サーバーに公開されたアンケートはまだありません。
              </div>
            )}
          </div>
        </div>
      )}

      {activeScreen === 'builder' && (
        <>
          {/* ── Navbar ── */}
          <nav className="navbar">
            {/* Brand */}
            <div className="navbar-logo" style={{ cursor: 'pointer' }} onClick={goHome} title="ホームへ">📊</div>
            <span className="navbar-name" style={{ cursor: 'pointer' }} onClick={goHome}>SurveyBuilder</span>
        <div className="navbar-sep" />

        {/* Survey title (inline editable) */}
        <div className="navbar-survey-title">
          <input
            id="survey-title-input"
            className="survey-title-input"
            placeholder="アンケートのタイトル..."
            value={meta.title}
            onChange={e => setMeta(m => ({ ...m, title: e.target.value }))}
          />
        </div>

        {/* Global counters */}
        <span className="stat-pill pill-accent">{tabs.length} セクション · {totalQ} 質問</span>
        {totalBranch > 0 && (
          <span className="stat-pill pill-pink">🔀 {totalBranch} 分岐</span>
        )}

        {/* Actions */}
        <div className="navbar-right">
          <button className="btn btn-secondary btn-sm" id="btn-preview" onClick={() => setShowPreview(true)}>👁️ プレビュー</button>
          {masterQuestions.length > 0 && (
            <button className="btn btn-secondary btn-sm" onClick={() => setShowQuestionPicker(true)}>📚 既存の質問</button>
          )}
          <button className="btn btn-success btn-sm" id="btn-publish" onClick={publishSurvey}>🚀 公開</button>
        </div>
      </nav>

      {/* ── Builder body ── */}
      <div className="builder-body">
        {/* ── Tab Bar ── */}
        <div className="tab-bar" role="tablist">
          {tabs.map((tab, i) => (
            <Fragment key={tab.id}>
              <div
                id={`tab-${tab.id}`}
                className={`tab-item${tab.id === activeId ? ' active' : ''}`}
                role="tab"
                tabIndex={0}
                onClick={() => setActiveId(tab.id)}
                onKeyDown={e => e.key === 'Enter' && setActiveId(tab.id)}
              >
                <span style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {tab.label}
                </span>
                {tabs.length > 1 && (
                  <span 
                    className="tab-delete" 
                    onClick={(e) => { e.stopPropagation(); removeTab(tab.id); }}
                    title="このセクションを削除"
                  >
                    ✕
                  </span>
                )}
              </div>
              
              <div className="tab-divider">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </div>
            </Fragment>
          ))}

          {/* Add tab */}
          <button
            id="btn-add-tab"
            className="tab-add-btn"
            onClick={addTab}
          >
            ＋ 追加
          </button>
        </div>

        {/* ── Section content ── */}
        {activeTab && (
          <TabContent
            key={activeTab.id}
            tab={activeTab}
            tabIndex={activeIdx}
            totalTabs={tabs.length}
            onUpdate={updates => updateTab(activeId, updates)}
          />
        )}

      </div>

          {/* Preview Modal for Builder */}
          {showPreview && (
            <PreviewModal
              meta={meta}
              tabs={tabs}
              onClose={() => setShowPreview(false)}
            />
          )}
        </>
      )}

      {/* Real Respondent View (reusing PreviewModal logic) */}
      {respondentSurvey && (
        <PreviewModal
          meta={respondentSurvey.meta}
          tabs={respondentSurvey.tabs}
          onClose={() => setRespondentSurvey(null)}
          isModal={false}
        />
      )}

      {/* Delete Confirmation Modal */}
      {surveyToDelete && (
        <div className="pv-overlay" onClick={() => setSurveyToDelete(null)} style={{ zIndex: 9999 }}>
          <div className="pv-shell slide-d" onClick={e => e.stopPropagation()} style={{ maxWidth: 400, padding: 32, textAlign: 'center', borderRadius: 20 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
            <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 12, color: 'var(--text-1)' }}>削除の確認</h3>
            <p style={{ fontSize: 14, color: 'var(--text-3)', marginBottom: 24, lineHeight: 1.6 }}>
              このアンケートを削除してもよろしいですか？削除後は復元できません。
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={() => setSurveyToDelete(null)}>キャンセル</button>
              <button 
                className="btn btn-primary" 
                style={{ background: '#ef4444', borderColor: '#ef4444', boxShadow: '0 4px 12px rgba(239, 68, 68, 0.2)' }}
                onClick={confirmDeleteSurvey}
              >
                削除する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Publish Status Modal */}
      {publishStatus && (
        <div className="pv-overlay" onClick={() => setPublishStatus(null)} style={{ zIndex: 9999 }}>
          <div className="pv-shell slide-d" onClick={e => e.stopPropagation()} style={{ maxWidth: 400, padding: 32, textAlign: 'center', borderRadius: 20 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>
              {publishStatus.isError ? '❌' : '✅'}
            </div>
            <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 12, color: 'var(--text-1)' }}>
              {publishStatus.isError ? '公開エラー' : '成功'}
            </h3>
            <p style={{ fontSize: 14, color: 'var(--text-3)', marginBottom: 24, lineHeight: 1.6 }}>
              {publishStatus.message}
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button 
                className="btn btn-primary" 
                onClick={() => setPublishStatus(null)}
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Question Picker Modal */}
      {showQuestionPicker && masterQuestions.length > 0 && (
        <QuestionPickerModal
          masterQuestions={masterQuestions}
          onClose={() => setShowQuestionPicker(false)}
          onConfirm={(_, pickedTabs) => {
            setShowQuestionPicker(false)
            if (pickedTabs.length === 0) return
            // Append all selected questions into the currently active tab
            const allPickedQ = pickedTabs.flatMap(t => t.questions).map(q => ({
              ...q,
              id: Math.random().toString(36).slice(2, 9)
            }))
            if (allPickedQ.length === 0) return
            setTabs(prev => prev.map(t =>
              t.id === activeId
                ? { ...t, questions: [...t.questions, ...allPickedQ] }
                : t
            ))
          }}
        />
      )}
    </div>
  )
}
