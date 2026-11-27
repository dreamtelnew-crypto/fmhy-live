<script setup lang="ts">
import type { DisplayMode } from '../themes/types'
import { useData } from 'vitepress'
import {
  appearanceSettings,
  isStudioOpen,
  randomizeMirrorThemeAndFont,
  updateMirrorAppearance
} from '../composables/mirrorAppearance'
import { getAlternateMirrorInfo } from '../composables/mirrorLinkHealth'
import { useTheme } from '../themes/themeHandler'
import { revealThemeChange } from '../themes/themeTransition'
import ColorPicker from './ColorPicker.vue'

const props = withDefaults(defineProps<{ closeOnSelect?: boolean }>(), {
  closeOnSelect: false
})

const emit = defineEmits<{ requestClose: [] }>()

const { mode, amoledEnabled, setAppearance } = useTheme()
const { isDark } = useData()

interface ModeChoice {
  mode: DisplayMode
  label: string
  icon: string
  isAmoled?: boolean
}

const modeChoices: ModeChoice[] = [
  { mode: 'light', label: 'Light', icon: 'i-ph-sun-duotone' },
  { mode: 'dark', label: 'Dark', icon: 'i-ph-moon-duotone' },
  {
    mode: 'dark',
    label: 'AMOLED',
    icon: 'i-ph-moon-stars-duotone',
    isAmoled: true
  }
]

const isActiveChoice = (choice: ModeChoice) => {
  if (choice.isAmoled) {
    return mode.value === 'dark' && amoledEnabled.value
  }

  return choice.mode === mode.value && !choice.isAmoled && !amoledEnabled.value
}

const requestClose = () => {
  if (props.closeOnSelect) emit('requestClose')
}

const openStudio = () => {
  isStudioOpen.value = true
  emit('requestClose')
}

const mirrorTarget = () => getAlternateMirrorInfo()

const selectMode = async (choice: ModeChoice, event: MouseEvent) => {
  event.stopPropagation()
  requestClose()

  if (isActiveChoice(choice)) return

  await revealThemeChange(event, choice.mode === 'dark', () => {
    setAppearance(choice.mode, Boolean(choice.isAmoled))
    isDark.value = choice.mode === 'dark'
  })

  requestClose()
}
</script>

<template>
  <div class="appearance-panel">
    <div class="appearance-panel-title">Appearance</div>
    <div role="group" aria-label="Display mode">
      <button
        v-for="choice in modeChoices"
        :key="choice.label"
        type="button"
        class="appearance-panel-item"
        :class="{ active: isActiveChoice(choice) }"
        :aria-pressed="isActiveChoice(choice)"
        @click="selectMode(choice, $event)"
      >
        <div :class="[choice.icon, 'text-lg']" aria-hidden="true" />
        <span>{{ choice.label }}</span>
        <div
          v-if="isActiveChoice(choice)"
          class="i-ph-check text-base ml-auto"
          aria-hidden="true"
        />
      </button>
    </div>

    <div class="appearance-panel-divider" />

    <div class="appearance-panel-colors">
      <ColorPicker compact @select="requestClose" />
    </div>

    <div class="appearance-panel-divider" />

    <div class="appearance-panel-studio">
      <div class="appearance-panel-size-row">
        <span class="text-xs text-[var(--vp-c-text-2)]">Text Size</span>
        <div class="appearance-panel-size-btns">
          <button
            type="button"
            class="appearance-mini-btn"
            aria-label="Decrease font size"
            @click.stop="
              updateMirrorAppearance({
                fontSizePx: Math.max(12, appearanceSettings.fontSizePx - 1)
              })
            "
          >
            A-
          </button>
          <span class="text-xs font-semibold">
            {{ appearanceSettings.fontSizePx }}px
          </span>
          <button
            type="button"
            class="appearance-mini-btn"
            aria-label="Increase font size"
            @click.stop="
              updateMirrorAppearance({
                fontSizePx: Math.min(26, appearanceSettings.fontSizePx + 1)
              })
            "
          >
            A+
          </button>
        </div>
      </div>

      <button
        type="button"
        class="appearance-studio-cta primary"
        @click.stop="openStudio"
      >
        🎨 1,200+ Themes &amp; 2,070+ Fonts
      </button>
      <button
        type="button"
        class="appearance-studio-cta"
        @click.stop="randomizeMirrorThemeAndFont(true)"
      >
        🎲 Surprise Theme &amp; Font
      </button>
      <a
        :href="mirrorTarget().targetUrl"
        class="appearance-studio-cta"
      >
        ⇄ {{ mirrorTarget().label }}
      </a>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.appearance-panel {
  --appearance-panel-content-width: 180px;
  --appearance-panel-inline-padding: 8px;
  --appearance-panel-accent-subtle: color-mix(
    in srgb,
    var(--vp-c-brand-1) 7%,
    var(--vp-c-bg)
  );

  width: 100%;
  min-width: var(--appearance-panel-content-width);
}

.appearance-panel-title {
  padding: 6px var(--appearance-panel-inline-padding) 4px;
  color: var(--vp-c-text-3);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.appearance-panel-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px 12px;
  color: var(--vp-c-text-1);
  font-size: 14px;
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover {
    background: var(--appearance-panel-accent-subtle);
  }

  &.active {
    color: var(--vp-c-brand-1);
    font-weight: 500;
  }

  span {
    flex: 1;
  }
}

.appearance-panel-divider {
  height: 1px;
  margin: 6px 0;
  background: var(--vp-c-divider);
}

.appearance-panel-colors {
  padding: 4px var(--appearance-panel-inline-padding) 6px;
}

.appearance-panel-studio {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px var(--appearance-panel-inline-padding) 6px;
}

.appearance-panel-size-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.appearance-panel-size-btns {
  display: flex;
  align-items: center;
  gap: 5px;
}

.appearance-mini-btn {
  padding: 2px 7px;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.appearance-studio-cta {
  width: 100%;
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
  cursor: pointer;

  &.primary {
    color: #fff;
    background: var(--vp-c-brand-1);
    border-color: var(--vp-c-brand-1);
  }
}
</style>
