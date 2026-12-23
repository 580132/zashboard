<template>
  <DialogWrapper
    v-if="isReady"
    :model-value="visible"
    :title="$t('addToRule')"
    box-class="max-w-lg"
    wrapper-class="modal-above"
    @update:model-value="handleVisible"
  >
    <div
      v-if="state"
      class="flex flex-col gap-3 p-1 text-sm"
    >
      <div
        v-if="!hostname"
        class="text-warning"
      >
        {{ $t('addToRuleNoDomain') }}
      </div>

      <template v-else>
        <div class="flex items-center gap-1 break-all">
          <span class="text-base-content/60 shrink-0">{{ $t('host') }}:</span>
          <span class="font-mono">{{ hostname }}</span>
        </div>

        <label class="form-control w-full">
          <div class="label py-1 text-xs">{{ $t('addToRuleSelectFile') }}</div>
          <select
            v-model="selectedTag"
            class="select select-sm w-full"
            :disabled="loading"
          >
            <option
              v-if="!ruleFiles.length"
              value=""
            >
              {{ loading ? $t('addToRuleLoading') : $t('noData') }}
            </option>
            <option
              v-for="file in ruleFiles"
              :key="file.tag"
              :value="file.tag"
            >
              {{ file.tag }} ({{ file.count }})
            </option>
          </select>
        </label>

        <div
          v-if="errorText"
          class="text-error text-xs break-all"
        >
          {{ errorText }}
        </div>

        <details class="text-xs">
          <summary class="cursor-pointer select-none">{{ $t('addToRuleSettings') }}</summary>
          <div class="mt-2 flex flex-col gap-2">
            <label class="form-control w-full">
              <div class="label py-0.5 text-xs">{{ $t('addToRuleApiUrl') }}</div>
              <input
                v-model="apiUrl"
                class="input input-sm w-full"
                :placeholder="defaultApi"
              />
            </label>
            <label class="form-control w-full">
              <div class="label py-0.5 text-xs">{{ $t('addToRuleToken') }}</div>
              <input
                v-model="token"
                class="input input-sm w-full"
              />
            </label>
            <button
              type="button"
              class="btn btn-xs self-start"
              :disabled="loading"
              @click="loadRules"
            >
              {{ $t('refresh') }}
            </button>
          </div>
        </details>

        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="btn btn-sm"
            @click="handleVisible(false)"
          >
            {{ $t('cancel') }}
          </button>
          <button
            type="button"
            class="btn btn-sm btn-primary"
            :disabled="saving || loading || !selectedTag"
            @click="submit"
          >
            {{ $t('addToRule') }}
          </button>
        </div>
      </template>
    </div>
  </DialogWrapper>
</template>

<script setup lang="ts">
import DialogWrapper from '@/components/common/DialogWrapper.vue'
import {
  addToRuleDialogState,
  closeAddToRuleDialog,
  notifyAddToRuleSaved,
} from '@/helper/add-to-rule-dialog'
import {
  addGgRule,
  defaultGgRulesApi,
  getRuleHostname,
  ggRulesApi,
  ggRulesLastTag,
  ggRulesToken,
  guessGgRuleTag,
  listGgRules,
  type GgRuleFile,
} from '@/helper/gg-rules'
import { showNotification } from '@/helper/notification'
import { getRequestErrorMessage } from '@/helper/request-error'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

// DialogWrapper teleports to #app-content, the App root element, which is not in
// the document yet during the first render, so mount the dialog right after.
const isReady = ref(false)
onMounted(() => {
  isReady.value = true
})

const state = computed(() => addToRuleDialogState.value)
const hostname = computed(() => (state.value ? getRuleHostname(state.value.connection) : ''))

const visible = computed({
  get: () => !!state.value,
  set: (value: boolean | undefined) => {
    if (!value) closeAddToRuleDialog()
  },
})

const handleVisible = (value: boolean | undefined) => {
  visible.value = !!value
}

const ruleFiles = ref<GgRuleFile[]>([])
const selectedTag = ref('')
const loading = ref(false)
const saving = ref(false)
const errorText = ref('')

const apiUrl = computed({
  get: () => ggRulesApi.value,
  set: (value: string) => {
    ggRulesApi.value = value
  },
})

const token = computed({
  get: () => ggRulesToken.value,
  set: (value: string) => {
    ggRulesToken.value = value
  },
})

const defaultApi = computed(() => defaultGgRulesApi())

const loadRules = async () => {
  if (!hostname.value) return

  loading.value = true
  errorText.value = ''

  try {
    ruleFiles.value = await listGgRules()
    const tags = ruleFiles.value.map((file) => file.tag)

    if (!tags.includes(selectedTag.value)) {
      selectedTag.value = state.value
        ? guessGgRuleTag(ruleFiles.value, state.value.connection)
        : (tags[0] ?? '')
    }

    if (!ruleFiles.value.length) {
      errorText.value = t('addToRuleEmpty')
    }
  } catch (error) {
    ruleFiles.value = []
    selectedTag.value = ''
    errorText.value = t('addToRuleLoadFailed', { error: getRequestErrorMessage(error) })
  } finally {
    loading.value = false
  }
}

const submit = async () => {
  if (!hostname.value || !selectedTag.value || saving.value) return

  saving.value = true
  errorText.value = ''

  try {
    const result = await addGgRule(selectedTag.value, hostname.value)
    ggRulesLastTag.value = selectedTag.value
    notifyAddToRuleSaved()
    const params = { domain: hostname.value, tag: selectedTag.value }
    closeAddToRuleDialog()

    showNotification({
      content: result.added ? 'addToRuleAdded' : 'addToRuleAlready',
      params,
      type: result.added ? 'alert-success' : 'alert-info',
    })
  } catch (error) {
    errorText.value = t('addToRuleFailed', { error: getRequestErrorMessage(error) })
  } finally {
    saving.value = false
  }
}

watch(
  () => state.value,
  (request) => {
    if (!request) return

    errorText.value = ''
    ruleFiles.value = []
    selectedTag.value = ''

    if (hostname.value) loadRules()
  },
)
</script>
