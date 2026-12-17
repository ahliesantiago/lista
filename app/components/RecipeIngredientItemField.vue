<script setup lang="ts">
// An ingredient's linked item is read-only (name + status badge) once it's
// either an existing master item or has been explicitly confirmed as a new
// one - the pencil re-opens the picker.
type Option = { id: string; name: string; plural_name?: string | null; aka?: string | null }
const ITEM_FILTER_FIELDS = ['name', 'plural_name', 'aka']

defineProps<{ itemOptions: Option[] }>()

const item = defineModel<Option | null>('item', { default: null })
const confirmed = defineModel<boolean>('confirmed', { default: false })

const forceEdit = ref(!item.value?.id)
const isReadOnly = computed(() => !forceEdit.value && !!item.value && (!!item.value.id || confirmed.value))

// handles picking an existing item directly from the dropdown; onCreate
// handles the new-item path itself
watch(item, (val) => {
  if (val?.id) forceEdit.value = false
})

const itemPickerOpen = ref(false)

function onCreate(searchTerm: string) {
  item.value = { id: '', name: searchTerm.trim() }
  confirmed.value = true
  forceEdit.value = false
  // picking "Create" only emits `create`, never `update:model-value`, so
  // AutoCloseInputMenu's own auto-close never kicks in for this path
  itemPickerOpen.value = false
}

function edit() {
  forceEdit.value = true
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <template v-if="isReadOnly">
      <span class="font-medium">{{ item!.name }}</span>
      <UBadge v-if="item!.id" size="sm" variant="subtle" color="success">In master list</UBadge>
      <UBadge v-else size="sm" variant="subtle" color="warning">New — added to master list</UBadge>
      <UButton type="button" size="sm" variant="ghost" icon="i-lucide-pencil" @click="edit" />
    </template>
    <template v-else>
      <AutoCloseInputMenu
        v-model="item"
        v-model:open="itemPickerOpen"
        :items="itemOptions"
        create-item
        label-key="name"
        :filter-fields="ITEM_FILTER_FIELDS"
        placeholder="Item name"
        class="min-w-40 flex-1"
        @create="onCreate"
      />
    </template>
  </div>
</template>
