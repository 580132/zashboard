import type { Connection } from '@/types'
import { ref, type Ref } from 'vue'

type AddToRuleRequest = { connection: Connection }

const activeRequest = ref<AddToRuleRequest>()

export const addToRuleDialogState: Ref<AddToRuleRequest | undefined> = activeRequest

export const openAddToRuleDialog = (connection: Connection) => {
  activeRequest.value = { connection }
}

export const closeAddToRuleDialog = () => {
  activeRequest.value = undefined
}
