import type { Connection } from '@/types'
import { ref, type Ref } from 'vue'

type AddToRuleRequest = { connection: Connection }

const activeRequest = ref<AddToRuleRequest>()

// Bumped after a rule is saved so open views can re-check their matches.
const ruleAddedTick = ref(0)

export const addToRuleDialogState: Ref<AddToRuleRequest | undefined> = activeRequest
export const addToRuleRuleAddedTick: Ref<number> = ruleAddedTick

export const notifyAddToRuleSaved = () => {
  ruleAddedTick.value++
}

export const openAddToRuleDialog = (connection: Connection) => {
  activeRequest.value = { connection }
}

export const closeAddToRuleDialog = () => {
  activeRequest.value = undefined
}
