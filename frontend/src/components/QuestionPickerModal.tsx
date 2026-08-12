import { useState, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { SurveyTab, SurveyMeta, Question } from '../types'

interface MasterQuestion {
  id: string
  question?: string
  title?: string
  type: string
  required: boolean
  description?: string
  hint?: string
  options?: any[]
  is_new?: boolean
  isNew?: boolean
  show_if?: any
  sub_fields?: any[]
  condition?: any
  allow_attachment?: boolean
  label_suffix?: string
}

interface MasterGroup {
  type: 'question_group'
  title: string
  questions: MasterQuestion[]
}

type MasterItem = MasterQuestion | MasterGroup

interface MasterTab {
  id?: string
  tab_id?: string
  label?: string
  tab_title?: string
  questions: MasterItem[]
}

interface QuestionPickerModalProps {
  masterQuestions: { id: number; name: string; question_schema: { meta: SurveyMeta; tabs: MasterTab[] } }[]
  onConfirm: (meta: SurveyMeta, tabs: SurveyTab[]) => void
  onClose: () => void
}

const TYPE_FIX: Record<string, string> = {
  text_group: 'multi_text',
  select: 'dropdown',
  multi_select: 'checkbox',
  text_area: 'area',
}

function flattenQuestions(items: MasterItem[]): MasterQuestion[] {
  const result: MasterQuestion[] = []
  for (const item of (items || [])) {
    if ((item as any).type === 'question_group') {
      result.push(...flattenQuestions((item as MasterGroup).questions || []))
    } else {
      result.push(item as MasterQuestion)
    }
  }
  return result
}

function convertQuestion(q: MasterQuestion): Question {
  return {
    id: q.id,
    title: q.title || q.question || '',
    type: ((TYPE_FIX[q.type] || q.type || 'text').toString().replace('_group', '')) as Question['type'],
    required: q.required,
    hint: q.hint || q.description || '',
    description: q.description || '',
    options: (() => {
      const opts = q.options || q.sub_fields || []
      if (!Array.isArray(opts)) return []
      const hasStart = opts.some((o: any) => o.start !== undefined)
          const hasEnd = opts.some((o: any) => o.end !== undefined)
          if (hasStart && hasEnd) {
            const startObj = opts.find((o: any) => o.start !== undefined)
            const endObj = opts.find((o: any) => o.end !== undefined)
            const startYear = parseInt(startObj.start, 10)
            const endYear = endObj.end === 'current_year' ? new Date().getFullYear() : parseInt(endObj.end, 10)
            const gen: any[] = []
            for (let y = endYear; y >= startYear; y--) {
              gen.push({ id: Math.random().toString(36).slice(2, 9), label: y + '\u5e74', value: y.toString() })
            }
            return gen
          }
          return opts.map((o: any) => ({
            id: o.id || Math.random().toString(36).slice(2, 9),
            label: o.label || o.title || (typeof o === 'string' ? o : ''),
            value: o.value || o.label || (typeof o === 'string' ? o : ''),
          }))
        })(),
    isNew: q.isNew || q.is_new || false,
    condition: (() => {
      if (q.condition) return Array.isArray(q.condition) ? q.condition : [q.condition]
      if (q.show_if?.conditions?.length > 0) {
        return q.show_if.conditions.map((c: any) => ({
          dependsOnId: c.depends_on || c.dependsOnId || '',
          operator: c.operator || '==',
          expectedValue: c.value || c.expectedValue || '',
        }))
      }
      return null
    })(),
    conditionOperator: q.show_if?.operator || 'AND',
    placeholder: '',
    minValue: 1,
    maxValue: 5,
    allowAttachment: q.allow_attachment || false,
    labelSuffix: q.label_suffix || '',
  }
}

export function QuestionPickerModal({ masterQuestions, onConfirm, onClose }: QuestionPickerModalProps) {
  const mq = masterQuestions.find(m => m.id === 1) || masterQuestions[0]
  const schema = mq?.question_schema
  const allTabs: MasterTab[] = schema?.tabs || []

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [openTab, setOpenTab] = useState<string>(allTabs[0]?.id || allTabs[0]?.tab_id || '')
  const [search, setSearch] = useState('')

  const allQuestionIds = useMemo(() =>
    allTabs.flatMap(t => flattenQuestions(t.questions).map(q => q.id)),
    [allTabs]
  )

  const filteredTabs = useMemo(() => {
    if (!search.trim()) return allTabs
    const sq = search.toLowerCase()
    return allTabs.map(t => {
      const newItems: MasterItem[] = []
      for (const item of (t.questions || [])) {
        if ((item as any).type === 'question_group') {
          const grp = item as MasterGroup
          const filtered = (grp.questions || []).filter(q => (q.title || q.question || '').toLowerCase().includes(sq))
          if (filtered.length > 0) newItems.push({ ...grp, questions: filtered })
        } else {
          const q = item as MasterQuestion
          if ((q.title || q.question || '').toLowerCase().includes(sq)) newItems.push(q)
        }
      }
      return { ...t, questions: newItems }
    }).filter(t => t.questions.length > 0)
  }, [allTabs, search])

  function toggleQuestion(id: string) {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }

  function toggleGroup(ids: string[]) {
    const allChecked = ids.every(id => selected.has(id))
    setSelected(prev => {
      const n = new Set(prev)
      allChecked ? ids.forEach(id => n.delete(id)) : ids.forEach(id => n.add(id))
      return n
    })
  }

  function toggleTab(tabId: string) {
    const tab = allTabs.find(t => (t.id || t.tab_id) === tabId)
    if (!tab) return
    const ids = flattenQuestions(tab.questions).map(q => q.id)
    const allChecked = ids.every(id => selected.has(id))
    setSelected(prev => {
      const n = new Set(prev)
      allChecked ? ids.forEach(id => n.delete(id)) : ids.forEach(id => n.add(id))
      return n
    })
  }

  function handleConfirm() {
    const resultTabs: SurveyTab[] = allTabs
      .map(t => {
        const questions: Question[] = []
        for (const item of (t.questions || []) as MasterItem[]) {
          if (item.type === 'question_group') {
            const grp = item as MasterGroup
            for (const sub of (grp.questions || [])) {
              if (selected.has(sub.id)) {
                questions.push({ ...convertQuestion(sub), groupTitle: grp.title })
              }
            }
          } else {
            const q = item as MasterQuestion
            if (selected.has(q.id)) {
              questions.push(convertQuestion(q))
            }
          }
        }
        return {
          id: t.id || t.tab_id || '',
          label: t.label || t.tab_title || '',
          description: '',
          questions,
        }
      })
      .filter(t => t.questions.length > 0)
    onConfirm(schema?.meta || { title: mq.name, description: '' }, resultTabs)
  }

  const tabCounts = useMemo(() =>
    Object.fromEntries(allTabs.map(t => [
      t.id || t.tab_id || '',
      flattenQuestions(t.questions).filter(q => selected.has(q.id)).length,
    ])),
    [allTabs, selected]
  )

  const currentTab = filteredTabs.find(t => (t.id || t.tab_id) === openTab) || filteredTabs[0]
  const currentTabFlatIds = currentTab ? flattenQuestions(currentTab.questions).map(q => q.id) : []

  function renderQuestionRow(q: MasterQuestion, idx: number, indented = false) {
    const isChecked = selected.has(q.id)
    return (
      <label
        key={q.id}
        style={{
          display: 'flex', alignItems: 'flex-start', gap: 12,
          padding: '10px 14px', borderRadius: 10,
          border: `1.5px solid ${isChecked ? '#6366f1' : '#e2e8f0'}`,
          background: isChecked ? '#eef2ff' : '#ffffff',
          cursor: 'pointer', transition: 'all 0.15s', userSelect: 'none',
          marginLeft: indented ? 16 : 0,
        }}
      >
        <input
          type="checkbox"
          checked={isChecked}
          onChange={() => toggleQuestion(q.id)}
          style={{ width: 15, height: 15, marginTop: 3, accentColor: '#6366f1', flexShrink: 0 }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 500 }}>#{idx + 1}</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>{q.title || q.question}</span>
            {q.required && <span style={{ fontSize: 10, background: '#fee2e2', color: '#ef4444', borderRadius: 6, padding: '2px 6px', fontWeight: 700 }}>必須</span>}
            {(q.isNew || q.is_new) && <span style={{ fontSize: 10, background: '#dcfce7', color: '#16a34a', borderRadius: 6, padding: '2px 6px', fontWeight: 700 }}>NEW</span>}
            <span style={{ fontSize: 10, background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: 6, padding: '2px 7px', color: '#64748b' }}>
              {TYPE_FIX[q.type] || q.type}
            </span>
          </div>
          {(q.hint || q.description) && (
            <p style={{ fontSize: 12, color: '#64748b', margin: '3px 0 0', lineHeight: 1.5 }}>
              {(q.hint || q.description || '').slice(0, 100)}{(q.hint || q.description || '').length > 100 ? '\u2026' : ''}
            </p>
          )}
        </div>
      </label>
    )
  }

  function renderGroupBlock(grp: MasterGroup, counter: { n: number }) {
    const ids = grp.questions.map(q => q.id)
    const checkedCount = ids.filter(id => selected.has(id)).length
    const allChecked = ids.length > 0 && checkedCount === ids.length
    const someChecked = checkedCount > 0 && !allChecked

    return (
      <div
        key={grp.title}
        style={{
          border: `1.5px solid ${allChecked ? '#6366f1' : someChecked ? '#a5b4fc' : '#e2e8f0'}`,
          borderRadius: 12, overflow: 'hidden',
          background: allChecked ? '#eef2ff' : '#ffffff',
          transition: 'all 0.15s',
        }}
      >
        <label
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 14px', cursor: 'pointer', userSelect: 'none',
            background: allChecked ? '#e0e7ff' : someChecked ? '#f5f3ff' : '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <input
            type="checkbox"
            checked={allChecked}
            ref={el => { if (el) el.indeterminate = someChecked }}
            onChange={() => toggleGroup(ids)}
            style={{ width: 15, height: 15, accentColor: '#6366f1', flexShrink: 0 }}
          />
          <span style={{ fontSize: 12, fontWeight: 800, color: '#4f46e5' }}>
            📦 {grp.title}
          </span>
          <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 'auto' }}>
            {checkedCount}/{ids.length}
          </span>
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '8px 10px 10px' }}>
          {grp.questions.map(q => {
            const row = renderQuestionRow(q, counter.n, true)
            counter.n++
            return row
          })}
        </div>
      </div>
    )
  }

  return createPortal(
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
      onClick={onClose}
    >
      <div
        style={{ background: '#ffffff', borderRadius: 20, width: '100%', maxWidth: 860, maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 24px 64px rgba(0,0,0,0.25)', overflow: 'hidden' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: '24px 28px 0', borderBottom: '1px solid #e2e8f0', background: '#ffffff' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
            <div>
              <h2 style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', margin: 0 }}>
                📋 {mq?.name || '\u6c4e\u7528\u30a2\u30f3\u30b1\u30fc\u30c83'} — \u8cea\u554f\u3092\u9078\u629e
              </h2>
              <p style={{ fontSize: 13, color: '#64748b', margin: '5px 0 0' }}>
                \u30d3\u30eb\u30c0\u30fc\u3067\u73fe\u5728\u306e\u30bb\u30af\u30b7\u30e7\u30f3\u306b\u8ffd\u52a0\u3059\u308b\u8cea\u554f\u3092\u30c1\u30a7\u30c3\u30af\u3057\u3066\u304f\u3060\u3055\u3044\u3002
              </p>
            </div>
            <button onClick={onClose} style={{ background: '#f1f5f9', border: 'none', borderRadius: 8, fontSize: 18, cursor: 'pointer', color: '#64748b', padding: '4px 10px', lineHeight: 1.5 }}>✕</button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
            <input
              placeholder="🔍  質問を検索..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ flex: 1, padding: '8px 14px', borderRadius: 10, border: '1.5px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', fontSize: 13, outline: 'none' }}
            />
            <button onClick={() => setSelected(new Set(allQuestionIds))} style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>すべて選択</button>
            <button onClick={() => setSelected(new Set())} style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>選択解除</button>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#6366f1', whiteSpace: 'nowrap' }}>{selected.size}/{allQuestionIds.length}</span>
          </div>

          <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 0 }}>
            {filteredTabs.map(t => (
              <button
                key={t.id || t.tab_id}
                onClick={() => setOpenTab(t.id || t.tab_id || '')}
                style={{
                  padding: '8px 14px', borderRadius: '10px 10px 0 0', border: 'none', cursor: 'pointer',
                  fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', transition: 'all 0.15s',
                  background: openTab === (t.id || t.tab_id) ? '#6366f1' : '#f1f5f9',
                  color: openTab === (t.id || t.tab_id) ? '#fff' : '#334155',
                }}
              >
                {t.label || t.tab_title}
                {tabCounts[t.id || t.tab_id || ''] > 0 && (
                  <span style={{ marginLeft: 6, background: openTab === (t.id || t.tab_id) ? 'rgba(255,255,255,0.3)' : '#6366f1', color: '#fff', borderRadius: 99, fontSize: 11, padding: '1px 7px' }}>
                    {tabCounts[t.id || t.tab_id || '']}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Question list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 28px', background: '#f8fafc' }}>
          {currentTab && (
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', userSelect: 'none', marginBottom: 12 }}>
                <input
                  type="checkbox"
                  checked={currentTabFlatIds.length > 0 && currentTabFlatIds.every(id => selected.has(id))}
                  onChange={() => toggleTab(currentTab.id || currentTab.tab_id || '')}
                  style={{ width: 16, height: 16, accentColor: '#6366f1' }}
                />
                <span style={{ fontSize: 13, fontWeight: 700, color: '#334155' }}>
                  このセクションのすべてを選択 ({currentTabFlatIds.length} 質問)
                </span>
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(() => {
                  const counter = { n: 0 }
                  return currentTab.questions.map(item => {
                    if ((item as any).type === 'question_group') {
                      return renderGroupBlock(item as MasterGroup, counter)
                    } else {
                      const row = renderQuestionRow(item as MasterQuestion, counter.n)
                      counter.n++
                      return row
                    }
                  })
                })()}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '14px 28px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff' }}>
          <span style={{ fontSize: 13, color: '#64748b' }}>
            {selected.size === 0 ? '質問が選択されていません' : `${selected.size} 質問を選択しました`}
          </span>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={onClose} style={{ padding: '9px 20px', borderRadius: 10, border: '1.5px solid #e2e8f0', background: '#f8fafc', color: '#334155', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>キャンセル</button>
            <button
              onClick={handleConfirm}
              disabled={selected.size === 0}
              style={{
                padding: '9px 20px', borderRadius: 10, border: 'none', fontSize: 13, fontWeight: 700,
                cursor: selected.size === 0 ? 'not-allowed' : 'pointer',
                background: selected.size === 0 ? '#e2e8f0' : '#6366f1',
                color: selected.size === 0 ? '#94a3b8' : '#fff',
              }}
            >
              ✅ 追加 {selected.size > 0 ? `${selected.size} 質問` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
