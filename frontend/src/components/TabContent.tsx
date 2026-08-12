import { useState } from 'react'
import { SurveyTab, Question, makeQuestion, Q_TYPES } from '../types.ts'
import { QuestionCard } from './QuestionCard.tsx'

interface TabContentProps {
  tab: SurveyTab
  tabIndex: number
  totalTabs: number
  onUpdate: (updates: Partial<SurveyTab>) => void
}

export function TabContent({ tab, tabIndex, totalTabs, onUpdate }: TabContentProps) {
  const [activeQId, setActiveQId] = useState<string | null>(null)

  function addQuestion() {
    const q = makeQuestion(tab.questions.length + 1)
    onUpdate({ questions: [...tab.questions, q] })
    setActiveQId(q.id)
  }

  function updateQ(id: string, updates: Partial<Question>) {
    onUpdate({ questions: tab.questions.map(q => q.id === id ? { ...q, ...updates } : q) })
  }

  function deleteQ(id: string) {
    const next = tab.questions.filter(q => q.id !== id)
    onUpdate({ questions: next })
    if (activeQId === id) setActiveQId(next.length > 0 ? next[next.length - 1].id : null)
  }

  function moveQ(idx: number, dir: -1 | 1) {
    const arr = [...tab.questions]
    const t = idx + dir
    if (t < 0 || t >= arr.length) return;
    [arr[idx], arr[t]] = [arr[t], arr[idx]]
    onUpdate({ questions: arr })
  }

  // Stats
  const totalRequired = tab.questions.filter(q => q.required).length
  const totalBranch   = tab.questions.filter(q => q.condition !== null).length
  const typeDist = tab.questions.reduce<Record<string, number>>((acc, q) => {
    acc[q.type] = (acc[q.type] ?? 0) + 1; return acc
  }, {})

  return (
    <div className="section-workspace">
      {/* Section header */}
      <div className="section-header">
        <div className="section-header-row">
          <div className="f1">
            <input
              id={`tab-title-${tab.id}`}
              className="section-title-input"
              placeholder={`セクション ${tabIndex + 1} — セクション名を入力...`}
              value={tab.label}
              onChange={e => onUpdate({ label: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <span className="stat-pill pill-accent">❓ {tab.questions.length} 質問</span>
              {totalRequired > 0 && (
                <span className="stat-pill" style={{ background: '#fce7f3', color: '#db2777', border: '1px solid #fbcfe8' }}>
                  ★ {totalRequired} 必須
                </span>
              )}
              {totalBranch > 0 && (
                <span className="stat-pill pill-pink">🔀 {totalBranch} 分岐</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Questions list */}
      <div className="questions-scroll">
        {tab.questions.map((q, i) => {
          const getDepth = (q: Question, visited = new Set<string>()): number => {
            if (!q.condition || q.condition.length === 0) return 0;
            if (visited.has(q.id)) return 0; // Cycle protection
            visited.add(q.id);
            const parent = tab.questions.find(x => x.id === q.condition![0].dependsOnId);
            if (!parent) return 1;
            return 1 + getDepth(parent, visited);
          }
          
          return (
            <QuestionCard
              key={q.id}
              question={q}
              index={i}
              total={tab.questions.length}
              allInTab={tab.questions}
              isActive={activeQId === q.id}
              depth={getDepth(q)}
            onToggle={() => setActiveQId(activeQId === q.id ? null : q.id)}
            onUpdate={u => updateQ(q.id, u)}
            onDelete={() => deleteQ(q.id)}
            onMoveUp={() => moveQ(i, -1)}
            onMoveDown={() => moveQ(i, 1)}
          />
          )
        })}

        <button className="btn-add-q" onClick={addQuestion} id={`btn-add-q-${tab.id}`}>
          ＋ このセクションに質問を追加
        </button>
      </div>
    </div>
  )
}
