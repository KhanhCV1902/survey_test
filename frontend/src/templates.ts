import { SurveyTab, SurveyMeta, makeTab, makeQuestion, makeOption, Question } from './types'

export interface SurveyTemplate {
  id: string
  icon: string
  title: string
  description: string
  meta: SurveyMeta
  tabs: SurveyTab[]
}

function createBlank(): SurveyTemplate {
  return {
    id: 'blank',
    icon: '✨',
    title: '汎用アンケート3',
    description: '',
    meta: { title: '', description: '' },
    tabs: [makeTab(1)]
  }
}

function createBlank4(): SurveyTemplate {
  return {
    id: 'blank4',
    icon: '📝',
    title: '汎用アンケート4',
    description: '',
    meta: { title: '', description: '' },
    tabs: [makeTab(1)]
  }
}

export const TEMPLATES: SurveyTemplate[] = [
  createBlank(),
  createBlank4()
]
