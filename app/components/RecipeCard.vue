<script setup lang="ts">
type RecipeRow = {
  id: string
  name: string
  image_url: string | null
  prep_time_minutes: number | null
  cook_time_minutes: number | null
  is_favorite: boolean
  is_interested: boolean
  recipe_category_links: { recipe_categories: { id: string; name: string; parent_id: string | null } | null }[]
  recipe_tag_links: { recipe_tags: { id: string; name: string } | null }[]
}

const props = defineProps<{
  recipe: RecipeRow
  displayMode: 'row' | 'tile'
}>()

defineEmits<{ delete: [] }>()

const imageFailed = ref(false)
watch(() => props.recipe.image_url, () => {
  imageFailed.value = false
})
</script>

<template>
  <div
    v-if="displayMode === 'row'"
    class="flex items-center justify-between rounded border border-default px-3 py-2"
  >
    <NuxtLink :to="`/recipes/${recipe.id}`" class="flex flex-1 items-center gap-2">
      <div class="bg-elevated flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded">
        <img
          v-if="recipe.image_url && !imageFailed"
          :src="recipe.image_url"
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          class="h-full w-full object-cover"
          @error="imageFailed = true"
        />
        <UIcon v-else name="i-lucide-cooking-pot" class="text-muted size-5" />
      </div>
      <div class="flex flex-wrap items-center gap-1">
        <span class="font-medium">{{ recipe.name }}</span>
        <UIcon v-if="recipe.is_favorite" name="i-lucide-heart" class="text-red-500" />
        <UIcon v-if="recipe.is_interested" name="i-lucide-bookmark" class="text-amber-500" />
        <UBadge
          v-for="rc in recipe.recipe_category_links"
          :key="rc.recipe_categories!.id"
          size="sm"
          :variant="rc.recipe_categories!.parent_id ? 'subtle' : 'solid'"
        >
          {{ rc.recipe_categories!.name }}
        </UBadge>
        <UBadge v-for="t in recipe.recipe_tag_links" :key="t.recipe_tags!.id" size="sm" variant="outline">
          {{ t.recipe_tags!.name }}
        </UBadge>
        <span v-if="recipe.prep_time_minutes || recipe.cook_time_minutes" class="text-muted text-sm">
          <span v-if="recipe.prep_time_minutes">Prep {{ recipe.prep_time_minutes }}m</span>
          <span v-if="recipe.prep_time_minutes && recipe.cook_time_minutes"> &middot;</span>
          <span v-if="recipe.cook_time_minutes"> Cook {{ recipe.cook_time_minutes }}m</span>
        </span>
      </div>
    </NuxtLink>
    <UButton size="sm" variant="ghost" color="error" icon="i-lucide-trash-2" @click="$emit('delete')" />
  </div>

  <div v-else class="flex flex-col overflow-hidden rounded border border-default">
    <NuxtLink :to="`/recipes/${recipe.id}`" class="flex flex-1 flex-col">
      <div class="bg-elevated flex aspect-[4/3] w-full items-center justify-center overflow-hidden">
        <img
          v-if="recipe.image_url && !imageFailed"
          :src="recipe.image_url"
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
          class="h-full w-full object-cover"
          @error="imageFailed = true"
        />
        <UIcon v-else name="i-lucide-cooking-pot" class="text-muted size-8" />
      </div>
      <div class="flex flex-1 flex-col gap-1 p-3">
        <span class="font-medium">
          {{ recipe.name }}
          <UIcon v-if="recipe.is_favorite" name="i-lucide-heart" class="text-red-500" />
          <UIcon v-if="recipe.is_interested" name="i-lucide-bookmark" class="text-amber-500" />
        </span>
        <div v-if="recipe.recipe_category_links.length > 0 || recipe.recipe_tag_links.length > 0" class="flex flex-wrap gap-1">
          <UBadge
            v-for="rc in recipe.recipe_category_links"
            :key="rc.recipe_categories!.id"
            size="sm"
            :variant="rc.recipe_categories!.parent_id ? 'subtle' : 'solid'"
          >
            {{ rc.recipe_categories!.name }}
          </UBadge>
          <UBadge v-for="t in recipe.recipe_tag_links" :key="t.recipe_tags!.id" size="sm" variant="outline">
            {{ t.recipe_tags!.name }}
          </UBadge>
        </div>
        <span v-if="recipe.prep_time_minutes || recipe.cook_time_minutes" class="text-muted text-xs">
          <span v-if="recipe.prep_time_minutes">Prep {{ recipe.prep_time_minutes }}m</span>
          <span v-if="recipe.prep_time_minutes && recipe.cook_time_minutes"> &middot;</span>
          <span v-if="recipe.cook_time_minutes"> Cook {{ recipe.cook_time_minutes }}m</span>
        </span>
      </div>
    </NuxtLink>
    <div class="flex justify-end border-t border-default px-2 py-1">
      <UButton size="sm" variant="ghost" color="error" icon="i-lucide-trash-2" @click="$emit('delete')" />
    </div>
  </div>
</template>
