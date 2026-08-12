import { useState } from 'react'
import {
  Question, QuestionOption, QuestionType, QuestionCondition,
  Q_TYPES, hasOptions, makeOption,
} from '../types.ts'

/* ── Option Row ── */
interface OptionRowProps {
  opt: QuestionOption
  index: number
  qType: QuestionType
  onChange: (label: string) => void
  onDelete: () => void
}

function OptionRow({ opt, index, qType, onChange, onDelete }: OptionRowProps) {
  const symbol = qType === 'radio' ? '○' : qType === 'checkbox' ? '□' : qType === 'multi_text' ? '🔤' : `${index + 1}.`
  const placeholderText = qType === 'multi_text' ? `Tên trường ${index + 1}` : `Lựa chọn ${index + 1}`

  return (
    <div className="opt-row">
      <span className="opt-sym">{symbol}</span>
      <input
        className="fi f1"
        placeholder={placeholderText}
        value={opt.label}
        onChange={e => onChange(e.target.value)}
      />
      <button
        className="btn btn-ghost btn-icon btn-sm"
        onClick={onDelete}
        style={{ color: 'var(--accent-danger)' }}
        title="削除"
      >✕</button>
    </div>
  )
}

/* ── Question Card ── */
interface QCardProps {
  question: Question
  index: number
  total: number
  allInTab: Question[]
  isActive: boolean
  depth?: number
  onToggle: () => void
  onUpdate: (u: Partial<Question>) => void
  onDelete: () => void
  onMoveUp: () => void
  onMoveDown: () => void
}

export function QuestionCard({
  question, index, total, allInTab,
  isActive, depth = 0, onToggle, onUpdate, onDelete, onMoveUp, onMoveDown,
}: QCardProps) {
  const meta = Q_TYPES.find(t => t.type === question.type) || Q_TYPES.find(t => t.type === 'text')!
  const showOpts = hasOptions(question.type)

  // Any previous question can be used for logic
  const validDependencyQuestions = allInTab.slice(0, index)
// activeDependency logic moved inside map

  const OPERATORS: { val: string, label: string }[] = [
    { val: '==', label: '等しい (==)' },
    { val: '!=', label: '等しくない (!=)' },
    { val: '>', label: 'より大きい (>)' },
    { val: '<', label: 'より小さい (<)' },
    { val: '>=', label: '以上 (>=)' },
    { val: '<=', label: '以下 (<=)' },
    { val: 'contains', label: '含む' },
    { val: 'not_contains', label: '含まない' },
    { val: 'is_not_empty', label: '回答済み (空ではない)' },
  ]

  function changeType(type: QuestionType) {
    const updates: Partial<Question> = { type }
    if (hasOptions(type) && question.options.length === 0)
      updates.options = [makeOption(), makeOption()]
    onUpdate(updates)
  }

  return (
    <div 
      className={`q-card${isActive ? ' active' : ''}`} 
      id={`qcard-${question.id}`}
      style={{ marginLeft: depth * 40, transition: 'margin-left 0.3s' }}
    >

      {/* ── Header ── */}
      <div className="q-head" onClick={onToggle}>
        <span className="q-drag-handle" title="ドラッグして並び替え">⠿</span>
        <div className="q-num-badge">{index + 1}</div>
        <div className="q-preview">
          <div className="q-preview-title">
            {question.title
              ? question.title
              : <span style={{ color: 'var(--text-4)', fontWeight: 400, fontStyle: 'italic' }}></span>
            }
          </div>
          <div className="q-chips-row">
            <span className={`qchip qchip-${question.type}`}>{meta.icon} {meta.label}</span>
            {question.isNew && <span className="qchip-new">✦ New</span>}
            {question.required && <span className="qchip-req">* 必須</span>}
            {question.allowAttachment && <span className="qchip-new" style={{background: "#e0f2fe", color: "#0284c7"}}>📎 添付可</span>}
            {question.condition && <span className="qchip qchip-condition">👁️ 条件付き</span>}
            {showOpts && question.options.length > 0 && (
              <span style={{ fontSize: 10, color: 'var(--text-4)' }}>
                {question.options.length} 選択肢
              </span>
            )}
          </div>
        </div>
        <div className="q-head-btns">
          <button className="btn btn-ghost btn-icon btn-sm"
            onClick={e => { e.stopPropagation(); onMoveUp() }} disabled={index === 0}>↑</button>
          <button className="btn btn-ghost btn-icon btn-sm"
            onClick={e => { e.stopPropagation(); onMoveDown() }} disabled={index === total - 1}>↓</button>
          <button className="btn btn-danger btn-icon btn-sm"
            onClick={e => { e.stopPropagation(); onDelete() }}>✕</button>
        </div>
        <span className="q-chevron">▾</span>
      </div>

      {/* ── Body ── */}
      {isActive && (
        <div className="q-body slide-d">

          {/* Row 1: Title and Type */}
          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
              <input
                id={`qtitle-${question.id}`}
                className="fi-title"
                placeholder="質問の内容を入力..."
                value={question.title}
                onChange={e => onUpdate({ title: e.target.value })}
              />
            </div>
            <div style={{ width: 220, flexShrink: 0 }}>
              <div className="type-select-wrap">
                <select
                  id={`qtype-sel-${question.id}`}
                  className="fs type-select-input"
                  value={question.type}
                  onChange={e => changeType(e.target.value as QuestionType)}
                >
                  {Q_TYPES.map(qt => (
                    <option key={qt.type} value={qt.type}>
                      {qt.icon}  {qt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Hint & Suffix inputs */}
          <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
            <div className="hint-input-wrap" style={{ flex: 2 }}>
              <span className="hint-input-icon">💡</span>
              <input
                className="fi hint-input"
                placeholder="質問のヒント/説明を追加 (任意)..."
                value={question.hint}
                onChange={e => onUpdate({ hint: e.target.value })}
              />
            </div>
            
            <div className="hint-input-wrap" style={{ flex: 1, minWidth: 200 }}>
              <span className="hint-input-icon">🔤</span>
              <input
                className="fi hint-input"
                placeholder="単位・接尾辞 (例: 円, 人)..."
                value={question.labelSuffix || ''}
                onChange={e => onUpdate({ labelSuffix: e.target.value })}
              />
            </div>
          </div>

          <div style={{ marginBottom: 24 }}>

            {/* Rating range */}
            {question.type === 'rating' && (
              <div className="row">
                <div className="col f1">
                  <label className="flabel">最小スコア</label>
                  <input className="fi" type="number" value={question.minValue}
                    onChange={e => onUpdate({ minValue: +e.target.value })} />
                </div>
                <div className="col f1">
                  <label className="flabel">最大スコア</label>
                  <input className="fi" type="number" value={question.maxValue}
                    onChange={e => onUpdate({ maxValue: +e.target.value })} />
                </div>
              </div>
            )}

            {/* File Upload Dummy */}
            {question.type === 'file' && (
              <div style={{ padding: '24px', border: '1px dashed var(--border-2)', borderRadius: 12, textAlign: 'center', color: 'var(--text-3)' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📁</div>
                回答者はここにファイルをアップロードできます。
              </div>
            )}

            {/* Options */}
            {showOpts && (
              <div className="col">
                <div className="opts-list">
                  {question.options.map((opt, oi) => (
                    <OptionRow
                      key={opt.id}
                      opt={opt} index={oi}
                      qType={question.type}
                      onChange={label => onUpdate({ options: question.options.map(o => o.id === opt.id ? { ...o, label } : o) })}
                      onDelete={() => onUpdate({ options: question.options.filter(o => o.id !== opt.id) })}
                    />
                  ))}
                  <button className="add-opt-btn"
                    onClick={() => onUpdate({ options: [...question.options, makeOption()] })}>
                    {question.type === 'multi_text' ? '＋ Thêm trường nhập liệu' : '＋ Thêm lựa chọn'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-1)', margin: '16px -20px' }} />

          {/* Footer Toggles */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 20, alignItems: 'center' }}>

            {/* isNew toggle */}
            <label className="tog-row" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: question.isNew ? '#ef4444' : 'var(--text-3)', transition: 'color var(--t)' }}>
                ✨ 新規としてマーク
              </span>
              <div className="tog">
                <input type="checkbox" checked={question.isNew}
                  onChange={e => onUpdate({ isNew: e.target.checked })} />
                <span className="tog-sl" />
              </div>
            </label>

            
            <div style={{ width: 1, height: 24, background: 'var(--border-2)' }} />

            <label className="tog-row" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: question.allowAttachment ? '#0284c7' : 'var(--text-3)', transition: 'color var(--t)' }}>
                📎 添付ファイル
              </span>
              <div className="tog">
                <input type="checkbox" checked={question.allowAttachment || false}
                  onChange={e => onUpdate({ allowAttachment: e.target.checked })} />
                <span className="tog-sl" />
              </div>
            </label>


            <label className="tog-row" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: question.condition ? 'var(--accent)' : 'var(--text-3)', transition: 'color var(--t)' }}>
                👁️ 表示条件
              </span>
              <div className="tog">
                <input type="checkbox" checked={!!(question.condition && question.condition.length > 0)}
                  onChange={e => {
                    if (e.target.checked) {
                      const firstValid = validDependencyQuestions[0]
                      if (firstValid) {
                        onUpdate({ 
                          condition: [{ 
                            dependsOnId: firstValid.id, 
                            operator: '==', 
                            expectedValue: hasOptions(firstValid.type) ? (firstValid.options[0]?.label || '') : '' 
                          }],
                          conditionOperator: 'AND'
                        })
                      } else {
                        alert('条件にする前の質問がありません。')
                      }
                    } else {
                      onUpdate({ condition: null })
                    }
                  }} />
                <span className="tog-sl" />
              </div>
            </label>

            <div style={{ width: 1, height: 24, background: 'var(--border-2)' }} />

            <label className="tog-row" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: question.required ? 'var(--text-1)' : 'var(--text-3)', transition: 'color var(--t)' }}>
                回答必須
              </span>
              <div className="tog">
                <input type="checkbox" checked={question.required}
                  onChange={e => onUpdate({ required: e.target.checked })} />
                <span className="tog-sl" />
              </div>
            </label>
          </div>

          {/* Condition Logic Box (Displays below footer if enabled) */}
          {question.condition && question.condition.length > 0 && (
            <div className="condition-box" style={{ marginTop: 16, marginBottom: 0 }}>
              {question.condition.length > 1 && (
                <div style={{ marginBottom: 12 }}>
                  <select className="fs condition-select" value={question.conditionOperator || 'AND'} onChange={e => onUpdate({ conditionOperator: e.target.value as any })}>
                    <option value="AND">すべての条件を満たす (AND)</option>
                    <option value="OR">いずれかの条件を満たす (OR)</option>
                  </select>
                </div>
              )}
              {question.condition.map((cond, cIdx) => {
                const activeDependency = validDependencyQuestions.find(q => q.id === cond.dependsOnId)
                return (
                <div key={cIdx} className="condition-logic-row anim" style={{ flexWrap: 'wrap', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-3)' }}><strong>条件 {cIdx + 1}:</strong></span>
                  
                  <select 
                    className="fs condition-select"
                    style={{ flex: 1, minWidth: 200 }}
                    value={cond.dependsOnId}
                    onChange={e => {
                      const newDep = validDependencyQuestions.find(q => q.id === e.target.value)
                      if (newDep) {
                        const newCond = [...question.condition!]
                        newCond[cIdx] = { 
                          ...cond, 
                          dependsOnId: newDep.id, 
                          expectedValue: hasOptions(newDep.type) ? (newDep.options[0]?.label || '') : '' 
                        }
                        onUpdate({ condition: newCond })
                      }
                    }}
                  >
                    {validDependencyQuestions.map(q => (
                      <option key={q.id} value={q.id}>
                        [質問 {allInTab.indexOf(q) + 1}] {(q.title || '無題').slice(0, 40)}
                      </option>
                    ))}
                    {validDependencyQuestions.length === 0 && <option value="">(前の質問がありません)</option>}
                  </select>
                  <select
                    className="fs condition-select"
                    style={{ width: 'auto' }}
                    value={cond.operator}
                    onChange={e => {
                      const newCond = [...question.condition!]
                      newCond[cIdx] = { ...cond, operator: e.target.value as any }
                      onUpdate({ condition: newCond })
                    }}
                  >
                    {OPERATORS.map(op => (
                      <option key={op.val} value={op.val}>{op.label}</option>
                    ))}
                  </select>
                  
                  {cond.operator !== 'is_not_empty' && (
                    <>
                      {activeDependency && hasOptions(activeDependency.type) ? (
                        <select 
                          className="fs condition-select"
                          style={{ flex: 1, minWidth: 150 }}
                          value={cond.expectedValue}
                          onChange={e => {
                            const newCond = [...question.condition!]
                            newCond[cIdx] = { ...cond, expectedValue: e.target.value }
                            onUpdate({ condition: newCond })
                          }}
                        >
                          {activeDependency.options.map(opt => (
                            <option key={opt.id} value={opt.label}>
                              {opt.label || '(空の選択肢)'}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className="fi"
                          style={{ padding: '6px 12px', fontSize: 13, height: 'auto', flex: 1, minWidth: 150 }}
                          placeholder="比較値を入力..."
                          value={cond.expectedValue}
                          onChange={e => {
                            const newCond = [...question.condition!]
                            newCond[cIdx] = { ...cond, expectedValue: e.target.value }
                            onUpdate({ condition: newCond })
                          }}
                          disabled={!activeDependency}
                        />
                      )}
                    </>
                  )}
                  <button className="btn btn-ghost btn-sm btn-icon" onClick={() => {
                    const newCond = question.condition!.filter((_, i) => i !== cIdx)
                    onUpdate({ condition: newCond.length > 0 ? newCond : null })
                  }} style={{marginLeft: 8, color: 'var(--accent-danger)'}}>✕</button>
                </div>
                )
              })}
              <button className="add-opt-btn" style={{marginTop: 8}} onClick={() => {
                const firstValid = validDependencyQuestions[0]
                if (firstValid) {
                  onUpdate({ 
                    condition: [...question.condition!, { 
                      dependsOnId: firstValid.id, 
                      operator: '==', 
                      expectedValue: hasOptions(firstValid.type) ? (firstValid.options[0]?.label || '') : '' 
                    }]
                  })
                }
              }}>＋ 条件を追加</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
